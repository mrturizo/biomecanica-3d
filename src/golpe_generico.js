// v0.9: motor GENÉRICO para golpes distintos del drive (revés a dos manos, revés a una mano, saque). El drive sigue con su motor
// propio (golpe.js) sin ningún cambio. Este motor reutiliza la cinemática (esqueleto.js), las curvas PCHIP, la tabla de referencias,
// el panel de ángulos y las comprobaciones de la interfaz, pero no los optimizadores del drive (Martin 2020, Choi y Kim 2005, Roaas
// por estancia…), que solo valen para el drive. Pasos: 1) pies fijos (marcas del JSON) → 2) ángulos geométricos publicados
// (restricciones angulo_geom) → 3) pelvis: cuadros clave con «raiz» (reparto entre los pies, ilustrativo, y altura que da la
// flexión de rodilla del cuadro) → PCHIP → dentro de la base y con las dos piernas llegando → 4) brazo de la raqueta hacia los
// objetivos de raqueta (punto de impacto publicado o ilustrativo) → 5) pendiente de la raqueta (si hay dato) → 6) muestreo,
// comprobaciones físicas (duras) y comprobaciones con la literatura (blandas).
import { Vector3, Quaternion } from "three";
import { Golpe, ORIGEN, pchip, baseApoyo, distBase, proyectarBase } from "./golpe.js";
import { cinematica, DIM } from "./esqueleto.js";
import { GEOM } from "./angulos.js";

const RADIO_BOLA = 0.0335, g = 9.81, D2R = Math.PI / 180;
function valor(x) {
  if (Array.isArray(x)) { const o = x[1]; const tipo = o === "ilustrativo" ? ORIGEN.ILUS : o === "derivado" ? ORIGEN.DER : ORIGEN.REF; return { v: x[0], tipo, fila: tipo === ORIGEN.REF ? o : null, nota: x[2] || null }; }
  if (x && typeof x === "object" && "v" in x) return x;
  return { v: x, tipo: ORIGEN.ILUS, fila: null, nota: null };
}
// Límites pasivos (Soucie et al. 2011, hombres de 20–44 años, goniómetro; doi:10.1111/j.1365-2516.2010.02399.x) y cadera (Roaas y
// Andersson 1982, los mismos que usa el drive)
export const LIMITES = { codo_flex_max: 144.6, codo_ext_max: 0.8, rodilla_flex_max: 137.7, rodilla_ext_max: 1.0, cadera_ext_max: 35, cadera_abd_max: 55 };

const DOF_YAW_G = ["pelvis_yaw", "pelvis_tilt", "cadera_der_flex", "cadera_der_abd", "cadera_der_rot"];
export class GolpeGenerico extends Golpe {
  /** ¿se cumple una condición {grupo: [ids]} con la selección actual? */
  cumple(c) { return !c || Object.entries(c).every(([gr, l]) => l.includes(this.sel[gr])); }
  construir() { this.construir1(); return this; }
  /** v0.9: un grado de libertad que falta en un cuadro clave NO se arrastra del cuadro anterior (eso congelaba el tronco entre
   *  la MER o el fin del backswing y el pre-impacto y luego lo hacía girar de golpe): la curva PCHIP se arma solo con los cuadros
   *  que sí lo tienen. El drive (clase Golpe) sigue igual. */
  prepararCurvas() {
    this.curvas = {};
    for (const d of this.dofs) {
      const ks = this.kf.filter((k) => k.pose[d]);
      this.curvas[d] = ks.length ? pchip(ks.map((k) => k.t), ks.map((k) => k.pose[d].v)) : () => 0;
    }
    const firma = JSON.stringify(this.kf.map((k) => DOF_YAW_G.map((d) => k.pose[d]?.v ?? null)));
    if (firma !== this._firmaYaw) { this._yawTab = null; this._firmaYaw = firma; }
  }
  construir1() {
    const def = this.def;
    this.kf = def.keyframes.map((k) => ({ id: k.id, nombre: k.nombre, t: k.t, nota: k.nota, nota_tiempo: k.nota_tiempo, raiz: k.raiz ? Object.fromEntries(Object.entries(k.raiz).map(([a, b]) => [a, typeof b === "string" ? b : valor(b)])) : null,
      pose: Object.fromEntries(Object.entries(k.pose).map(([d, x]) => [d, valor(x)])) }));
    this.avisos = []; this.talonPelvis = null; this.ajusteAltura = null; this.ajustesRaiz = null; this.resultadoRestricciones = []; this.ajustesBrazo = [];
    for (const grupo of Object.keys(def.variantes || {})) {
      const v = this.variante(grupo); if (!v) continue;
      if (v.solo_si && !this.cumple(v.solo_si)) { if (v.aviso_solo_si) this.avisos.push(v.aviso_solo_si); continue; }
      for (const [kid, mods] of Object.entries(v.poses || {})) { const k = this.kf.find((x) => x.id === kid); if (!k) continue; for (const [d, x] of Object.entries(mods)) k.pose[d] = valor(x); }
      for (const [kid, r] of Object.entries(v.raiz || {})) { const k = this.kf.find((x) => x.id === kid); if (k) k.raiz = { ...(k.raiz || {}), ...Object.fromEntries(Object.entries(r).map(([a, b]) => [a, typeof b === "string" ? b : valor(b)])) }; }
      for (const [kid, x] of Object.entries(v.tiempos || {})) { const k = this.kf.find((q) => q.id === kid); if (k) { const tv = valor(x); k.t = tv.v; k.nota_tiempo = tv.nota || k.nota_tiempo; } }
      if (v.aviso) this.avisos.push(v.aviso);
    }
    this.kf.sort((a, b) => a.t - b.t);
    this.dofs = [...new Set(this.kf.flatMap((k) => Object.keys(k.pose)))];
    const est = this.variante("estancia"), efp = this.variante("efecto"), pies = est?.pies || efp?.pies || def.pies;
    this.pies = { der: [...valor(pies.der).v], izq: [...valor(pies.izq).v] };
    const yaw = valor(est?.pie_der_yaw ?? efp?.pie_der_yaw ?? def.pie_der_yaw ?? 0).v * D2R; this.dirPieB = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)); this.yawB = yaw / D2R;
    this.pies.pivDer = new Vector3(...this.pies.der).setY(0).addScaledVector(this.dirPieB, 0.18).toArray(); // metatarsianos fijos: el pie derecho no gira ni se arrastra
    this.marcaIzq = [...this.pies.izq]; this.aperturaPie = 0; this.antepie = 0;
    this.torsionMax = def.apoyo?.torsion_rodilla_pie_max ?? 45;
    this.tablaRaiz = null; this.prepararCurvas();
    { const ks = this.kf.filter((k) => k.raiz); const v = ks.map((k) => k.raiz.talon_izq?.v ?? 0); this.curvaTalonIzq = v.some((x) => x > 0) ? pchip(ks.map((k) => k.t), v) : null; } // talón izquierdo elevado (m), ilustrativo
    this.ajustesGeom = (def.restricciones || []).filter((r) => r.tipo === "angulo_geom" && this.cumple(r.si)).map((r) => this.resolverAnguloGeom(r));
    this.construirRaizGen();
    for (const o of def.objetivos_raqueta || []) if (this.cumple(o.si)) this.ajustesBrazo.push(this.resolverBrazo(o));
    this.repararManoIzq(def.objetivos_raqueta?.[0]?.dofs); if (this.auxiliares) this.construirRaizGen();
    const ef = this.variante("efecto");
    const tr = [...(def.restricciones || []), ...(ef?.restricciones || [])].find((r) => r.tipo === "trayectoria_raqueta" && this.cumple(r.si));
    if (tr) this.resultadoRestricciones.push(this.resolverTrayectoria(tr));
    this.muestrear();
    return this;
  }
  kin(dof, mirar = null, raiz) {
    const c = this.def.calibracion_modelo || {}; const t = dof?.__t;
    if (raiz === undefined) raiz = t !== undefined && this.tablaRaiz ? this.raizEn(t) : null;
    const ap = t !== undefined && this.curvaTalonIzq ? Math.max(0, this.curvaTalonIzq(t)) : 0;
    return cinematica({ ...dof }, { pies: this.pies, mirar, anguloMango: c.angulo_mango, raiz, antepieIzq: ap, dirPieDer: this.dirPieB, torsionMax: this.torsionMax, caraDorso: !!this.def.cara_dorso, manoIzq: this.def.dos_manos || null });
  }
  dirPieEn() { return this.dirPieB; }
  antepieEn() { return 0; }

  /** Pelvis: en los cuadros con «raiz» el centro de la pelvis va en la línea entre los tobillos (fracción w desde el derecho,
   *  ILUSTRATIVA salvo que se cite) y a la altura que da la flexión de rodilla pedida (con fuente si la hay). Entre cuadros, PCHIP;
   *  en cada muestra, dentro de la base de apoyo y bajando lo justo para que lleguen las dos piernas. */
  construirRaizGen() {
    const d = this.def, hz = 240, margen = d.apoyo?.margen_base_m ?? 0.02; this.tablaRaiz = null;
    const med = (t, r) => { const K = this.kin(this.dof(t), null, r); const c = K.P.centro_pelvis; return { K, exc: Math.max(K.M.excesoDer, K.M.excesoIzq), base: distBase(baseApoyo(K), c.x, c.z), der: GEOM.flex_rodilla_der(K.P), izq: GEOM.flex_rodilla_izq(K.P) }; };
    const tD = new Vector3(...this.pies.der).setY(0), tI = new Vector3(...this.pies.izq).setY(0);
    const yMaxEn = (t, r) => { let lo = 0.3, hi = 1.05; if (med(t, new Vector3(r.x, hi, r.z)).exc <= 0) return hi; for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (med(t, new Vector3(r.x, m, r.z)).exc > 0) hi = m; else lo = m; } return lo; };
    this.raicesKf = {}; this.rodillasKf = {};
    const nudos = this.kf.filter((k) => k.raiz).map((k) => {
      const R = k.raiz, r = tD.clone().lerp(tI, R.w?.v ?? 0.5); r.x += R.dx?.v || 0; r.z += R.dz?.v || 0; r.y = 0.85;
      let e = med(k.t, r); if (e.base < margen) { const [x, z] = proyectarBase(baseApoyo(e.K), r.x, r.z, margen + 0.0005); r.x = x; r.z = z; }
      const yM = yMaxEn(k.t, r), lado = R.rodilla || "izq", obj = R.flex?.v ?? 20;
      let a = 0.3, b = yM; for (let j = 0; j < 32; j++) { const m = (a + b) / 2; if (med(k.t, new Vector3(r.x, m, r.z))[lado] > obj) a = m; else b = m; }
      r.y = (a + b) / 2; const logr = med(k.t, r)[lado];
      this.raicesKf[k.id] = r.clone(); this.rodillasKf[k.id] = { lado, objetivo: obj, logrado: logr, ok: Math.abs(logr - obj) < 1, origen: R.flex };
      return { t: k.t, r };
    });
    const ts = nudos.map((q) => q.t), cx = pchip(ts, nudos.map((q) => q.r.x)), cy = pchip(ts, nudos.map((q) => q.r.y)), cz = pchip(ts, nudos.map((q) => q.r.z));
    const n = Math.round((d.t_fin - d.t_inicio) * hz) + 1, p = []; this.ajustesRaiz = { nudos: nudos.length, bajar: 0, proyeccion: 0, subir: 0, monotonia: 0 };
    for (let i = 0; i < n; i++) {
      const t = d.t_inicio + i / hz, r = new Vector3(cx(t), cy(t), cz(t)); let e = med(t, r);
      if (e.base < margen) { const [x, z] = proyectarBase(baseApoyo(e.K), r.x, r.z, margen + 0.0005); r.x = x; r.z = z; e = med(t, r); this.ajustesRaiz.proyeccion++; }
      if (e.exc > 0) { let lo = 0.3, hi = r.y; for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (med(t, new Vector3(r.x, m, r.z)).exc > 0) hi = m; else lo = m; } r.y = lo; e = med(t, r); this.ajustesRaiz.bajar++; }
      if (Math.max(e.der, e.izq) > LIMITES.rodilla_flex_max - 0.5) { const yM = yMaxEn(t, r); let lo = r.y, hi = yM; for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; const q = med(t, new Vector3(r.x, m, r.z)); if (Math.max(q.der, q.izq) > LIMITES.rodilla_flex_max - 0.5) lo = m; else hi = m; } r.y = hi; this.ajustesRaiz.subir++; }
      p.push(r);
    }
    this.tablaRaiz = { t0: d.t_inicio, hz, p };
  }

  /** Punto de un objetivo de raqueta: {x|y|z: {desde, m}}; x = +izquierda del jugador, z = +hacia la red, y = +arriba. */
  puntoObjetivo(o, K) {
    if (o.abs) return o.abs.clone();
    const P = K.P, out = new Vector3(), ref = (n) => (n === "suelo" ? new Vector3() : P[n]);
    for (const ax of ["x", "y", "z"]) { const c = o.punto[ax]; if (!c) continue; out[ax] = (ref(c.desde)?.[ax] ?? 0) + valor(c.m).v; }
    return out;
  }
  /** Brazo derecho hacia un objetivo de raqueta en un cuadro clave (rejilla + búsqueda por patrones sobre hombro: flexión,
   *  abducción y rotación; codo, antebrazo y muñeca se quedan con su valor). Coste: distancia de la bola (centro de la cuerda + radio)
   *  al objetivo, dirección de la normal o del eje si se piden (ilustrativas), mano izquierda que no llega al mango y
   *  penetración de la raqueta o del antebrazo en el tronco. */
  resolverBrazo(o) {
    const k = this.kf.find((x) => x.id === o.kf); if (!k) return { ...o, ok: false };
    // los DOF con valor publicado o derivado en este cuadro NO se mueven (solo los ilustrativos)
    const dofs = (o.dofs || ["hombro_der_flex", "hombro_der_abd", "hombro_der_rot"]).filter((dn) => !k.pose[dn] || k.pose[dn].tipo === ORIGEN.ILUS || k.pose[dn].tipo === ORIGEN.AJUSTE), lim = o.limites || { hombro_der_flex: [-60, 170], hombro_der_abd: [-70, 150], hombro_der_rot: [-180, 120], antebrazo_pron: [-90, 90], muneca_der_desv: [-25, 25], codo_der_flex: [0, 140], muneca_der_ext: [-60, 60] };
    const d0 = this.dof(k.t); const base = Object.fromEntries(dofs.map((d) => [d, k.pose[d]?.v ?? d0[d] ?? 0]));
    const K0 = this.kin(d0); const obj = this.puntoObjetivo(o, K0);
    // continuidad: se penaliza alejarse de la solución del cuadro ajustado anterior (evita saltos de la rotación del hombro entre cuadros)
    const kPrev = [...this.kf].filter((q) => q.t < k.t - 1e-6 && q.ajustado).pop(); const prev = kPrev ? Object.fromEntries(dofs.map((dn) => [dn, kPrev.pose[dn]?.v ?? base[dn]])) : null;
    const wCont = o.peso_continuidad ?? (k.id === "impacto" ? 1e-5 : 5e-5);
    const nObj = o.normal ? new Vector3(...valor(o.normal).v).normalize() : null, eObj = o.eje ? new Vector3(...valor(o.eje).v).normalize() : null;
    const pen = (K) => penetracion(K, false).prof;
    const coste = (x) => { const dd = { ...d0, ...x }; Object.defineProperty(dd, "__t", { value: k.t, enumerable: false }); const K = this.kin(dd);
      const nb = K.raqueta.normal.clone(); if (nb.z < 0) nb.negate(); const bola = K.raqueta.centro.clone().addScaledVector(nb, RADIO_BOLA + 0.012);
      const pe = o.peso_ejes || {}; let c = ((bola.x - obj.x) ** 2 * (pe.x ?? 1) + (bola.y - obj.y) ** 2 * (pe.y ?? 1) + (bola.z - obj.z) ** 2 * (pe.z ?? 1)) * 100;
      if (nObj) c += (1 - K.raqueta.normal.dot(nObj)) * (o.peso_normal ?? 0.5);
      if (eObj) c += (1 - K.raqueta.eje.dot(eObj)) * (o.peso_eje ?? 0.5);
      if (K.M.errorManoIzq > 0.002) c += 1000 * K.M.errorManoIzq ** 2 + 0.05;
      if (K.M.brazoIzq?.agarra) { const fi = GEOM.flex_codo_izq(K.P); if (fi > LIMITES.codo_flex_max - 2) c += 0.01 * (fi - LIMITES.codo_flex_max + 2) ** 2; }
      c += 50 * pen(K) + (K.raqueta.punta.y < 0.05 ? 10 * (0.05 - K.raqueta.punta.y) : 0);
      for (const g of o.geom_obj || []) c += (g.peso ?? 0.05) * ((GEOM[g.geom](K.P) - valor(g.grados).v) / 5) ** 2;
      for (const dn of dofs) c += 1e-6 * (x[dn] - base[dn]) ** 2 + (prev ? wCont * (x[dn] - prev[dn]) ** 2 : 0);
      return c; };
    let mejor = { c: coste(base), x: { ...base } };
    const pasos = dofs.map((dn) => { const [a, b] = lim[dn] || [-180, 180]; return { dn, a, b }; });
    const nG = Math.min(3, pasos.length); const rec = (i, x) => { if (i === nG) { const c = coste(x); if (c < mejor.c) mejor = { c, x: { ...x } }; return; }
      const { dn, a, b } = pasos[i]; const st = (b - a) / 16; for (let v = a; v <= b + 1e-9; v += st) { x[dn] = v; rec(i + 1, x); } };
    if (prev) { const cP = coste(prev); if (cP < mejor.c) mejor = { c: cP, x: { ...prev } }; } // búsqueda local desde el cuadro anterior: misma «rama» de ángulos, interpolación suave
    if (!prev || (o.rejilla ?? k.id === "impacto")) rec(0, { ...base }); // el impacto (punto publicado) también prueba la rejilla
    for (const st of [12, 6, 3, 1.5, 0.5, 0.2]) { let mejoro = true; let it = 0; while (mejoro && it++ < 80) { mejoro = false;
      for (const dn of dofs) for (const sg of [-1, 1]) { const x = { ...mejor.x, [dn]: mejor.x[dn] + sg * st }; const [a, b] = lim[dn] || [-180, 180]; if (x[dn] < a || x[dn] > b) continue; const c = coste(x); if (c < mejor.c - 1e-12) { mejor = { c, x }; mejoro = true; } } } }
    const nota = o.nota || `elegido para que la bola quede en el objetivo de raqueta del cuadro (${o.texto || "ilustrativo"})`;
    k.ajustado = true;
    for (const dn of dofs) k.pose[dn] = { v: mejor.x[dn], tipo: ORIGEN.AJUSTE, fila: null, nota: `ilustrativo (sin dato), ${nota}` };
    if (!this.dofs.includes("antebrazo_pron")) this.dofs.push(...dofs.filter((dn) => !this.dofs.includes(dn)));
    this.prepararCurvas();
    const K = this.kin(this.dof(k.t)); const nb = K.raqueta.normal.clone(); if (nb.z < 0) nb.negate(); const bola = K.raqueta.centro.clone().addScaledVector(nb, RADIO_BOLA + 0.012);
    const geoms = (o.geom_obj || []).map((g) => ({ geom: g.geom, objetivo: valor(g.grados).v, logrado: GEOM[g.geom](K.P) }));
    return { ...o, objetivo: obj, logrado: bola, error: bola.distanceTo(obj), ok: bola.distanceTo(obj) < 0.03, x: mejor.x, geoms };
  }

  /** Pendiente de la raqueta al llegar al impacto (objetivo sin DE): se mueve solo el brazo del PRE-IMPACTO (DOF ilustrativos),
   *  sin penetraciones y con la mano izquierda en el mango si es a dos manos; el impacto (punto publicado) no se toca. */
  resolverTrayectoria(r) {
    const kP = this.kf.find((x) => x.id === "pre_impacto"); if (!kP) return { ...r, logrado: this.pendienteRaqueta(), ok: false };
    const dofs = ["hombro_der_flex", "hombro_der_abd", "hombro_der_rot", "antebrazo_pron", "muneca_der_desv"].filter((dn) => !kP.pose[dn] || kP.pose[dn].tipo === ORIGEN.ILUS || kP.pose[dn].tipo === ORIGEN.AJUSTE);
    for (const dn of dofs) if (!this.dofs.includes(dn)) this.dofs.push(dn);
    const d0 = this.dof(kP.t), base = Object.fromEntries(dofs.map((dn) => [dn, kP.pose[dn]?.v ?? d0[dn] ?? 0]));
    const poner = (x) => { for (const dn of dofs) kP.pose[dn] = { ...(kP.pose[dn] || {}), v: x[dn], tipo: ORIGEN.AJUSTE, fila: null, nota: `ilustrativo (sin dato), ajustado para acercar la pendiente de la raqueta al objetivo ${r.grados}° (${r.ref}, sin DE)` }; this.prepararCurvas(); };
    const coste = (x) => { poner(x); const dd = this.dof(kP.t); const K = this.kin(dd); let c = ((this.pendienteRaqueta() - r.grados) / 2) ** 2;
      c += 2000 * penetracion(K, false).prof + (K.M.errorManoIzq > 0.002 ? 1e4 * K.M.errorManoIzq : 0) + (K.raqueta.punta.y < 0.05 ? 100 : 0);
      for (const dn of dofs) c += 1e-4 * (x[dn] - base[dn]) ** 2; return c; };
    let mejor = { c: coste(base), x: { ...base } };
    for (const st of [16, 8, 4, 2, 1, 0.5]) { let mejoro = true, it = 0; while (mejoro && it++ < 40) { mejoro = false;
      for (const dn of dofs) for (const sg of [-1, 1]) { const x = { ...mejor.x, [dn]: mejor.x[dn] + sg * st }; const c = coste(x); if (c < mejor.c - 1e-12) { mejor = { c, x }; mejoro = true; } } } }
    poner(mejor.x); const logrado = this.pendienteRaqueta();
    return { ...r, logrado, ok: Math.abs(logrado - r.grados) < 2 };
  }
  /** Dos manos: si entre dos cuadros clave la mano izquierda no llega al mango (> 3 mm), se añade un cuadro AUXILIAR en el peor
   *  instante, con la pose interpolada y el brazo derecho reajustado para que la bola siga donde estaba y la izquierda llegue. */
  repararManoIzq(dofs) {
    this.auxiliares = 0;
    for (let it = 0; it < 8; it++) {
      const d = this.def; let peor = { e: 0, t: null };
      for (let t = d.t_inicio; t <= d.t_fin + 1e-9; t += 1 / 120) { const K = this.kin(this.dof(t)); const e = Math.max((K.M.errorManoIzq || 0) - 0.002, penetracion(K, false).prof - 0.003); if (e > peor.e) peor = { e, t }; }
      if (peor.e <= 0.0005) break;
      const t = Math.round(peor.t * 1000) / 1000; const cerca = this.kf.find((k) => Math.abs(k.t - t) < 0.006);
      const dd = this.dof(t), K = this.kin(dd); const nb = K.raqueta.normal.clone(); if (nb.z < 0) nb.negate();
      if (cerca && (!cerca.reparado || Math.abs(cerca.t - t) < 0.002)) { if (cerca.reparado) break; cerca.reparado = true; const kc = this.kin(this.dof(cerca.t)); const nc = kc.raqueta.normal.clone(); if (nc.z < 0) nc.negate();
        this.resolverBrazo({ kf: cerca.id, abs: kc.raqueta.centro.clone().addScaledVector(nc, RADIO_BOLA + 0.012), dofs, texto: "reajuste físico", peso_ejes: { x: 0.05, y: 0.05, z: 0.05 } }); continue; }
      const id = "aux_" + it; const pose = Object.fromEntries(this.dofs.map((n) => [n, { v: dd[n], tipo: ORIGEN.AJUSTE, fila: null, nota: "cuadro auxiliar (interpolado) para que la mano izquierda llegue al mango o la raqueta y el antebrazo no atraviesen el cuerpo" }]));
      const i = this.kf.findIndex((k) => k.t > t); this.kf.splice(i, 0, { id, nombre: "Auxiliar (física)", t, pose, auxiliar: true, raiz: null });
      this.prepararCurvas(); this.auxiliares++;
      this.resolverBrazo({ kf: id, abs: K.raqueta.centro.clone().addScaledVector(nb, RADIO_BOLA + 0.012), dofs, texto: "cuadro auxiliar", peso_ejes: { x: 0.3, y: 0.3, z: 0.3 } });
    }
  }
  muestrear(hz = 240) {
    const d = this.def; this.hz = hz; this.muestras = []; const n = Math.round((d.t_fin - d.t_inicio) * hz) + 1;
    for (let i = 0; i < n; i++) { const t = d.t_inicio + i / hz; const k = this.kin(this.dof(t)); const c = k.P.centro_pelvis;
      this.muestras.push({ t, raqueta: k.raqueta.centro.clone(), P: k.P, K: k, piv: k.M.pivoteDer, ef: { ...k.M.efectivo }, torsion: k.M.torsionPie, exD: k.M.excesoDer, exI: k.M.excesoIzq, objIzq: k.M.objetivoPieIzq, base: distBase(baseApoyo(k), c.x, c.z), manoIzq: k.M.errorManoIzq ?? null }); }
    const imp = this.kin(this.dof(0)); this.impacto = { centro: imp.raqueta.centro.clone(), normal: imp.raqueta.normal.clone(), P: imp.P };
    this.prepararBola(); this.fisicas = this.comprobarFisicas(); this.blandas = this.comprobarBlandas();
    for (const m of this.muestras) delete m.K;
  }

  /** Bola ILUSTRATIVA: con bote (golpes de fondo) o lanzada por la mano izquierda (saque). La velocidad de salida del saque es la de
   *  Fleisig 2003 si el JSON la cita; el resto (bote, ángulo de salida, efecto) es ilustrativo. */
  prepararBola() {
    const b = this.def.bola || {}, ef = this.variante("efecto"), di = this.variante("direccion");
    const n = this.impacto.normal.clone(); if (n.z < 0) n.negate();
    const pImp = this.impacto.centro.clone().addScaledVector(n, RADIO_BOLA + 0.012);
    const sal = valor(ef?.bola?.salida_grados ?? b.salida_grados ?? 8).v * D2R, vel = valor(b.velocidad ?? 24).v, ang = valor(di?.bola_dir_grados ?? b.dir_grados ?? 0).v * D2R;
    const dir = new Vector3(Math.sin(ang), 0, Math.cos(ang)); const vOut = dir.multiplyScalar(vel * Math.cos(sal)); vOut.y = vel * Math.sin(sal);
    if (b.tipo === "saque") {
      const tR = valor(b.t_suelta ?? -0.9).v; const R = this.kin(this.dof(tR)).P.indice_izq.clone(); const T = -tR;
      const v0 = pImp.clone().sub(R).divideScalar(T); v0.y += 0.5 * g * T;
      this.bola = { pImp, tipo: "saque", R, tR, v0, vOut, efecto: ef?.bola?.efecto, rpm: valor(ef?.bola?.rpm ?? b.rpm ?? 0).v, apice: R.y + v0.y * v0.y / (2 * g) };
    } else {
      const tb = -0.40, B = new Vector3(pImp.x + valor(b.bote_dx ?? -0.5).v, RADIO_BOLA, pImp.z + 6.0);
      const T = -tb; const v1 = pImp.clone().sub(B).divideScalar(T); v1.y += 0.5 * g * T; const v0 = v1.clone(); v0.y = -v1.y / 0.75;
      this.bola = { pImp, B, tb, v0, v1, vOut, efecto: ef?.bola?.efecto, rpm: valor(ef?.bola?.rpm ?? b.rpm ?? 0).v };
    }
  }
  bolaEn(t) {
    const b = this.bola; if (!b) return null;
    if (b.tipo === "saque") {
      if (t <= b.tR) return this.kin(this.dof(t)).P.indice_izq.clone().add(new Vector3(0, 0.035, 0));
      if (t <= 0) { const s = t - b.tR; return b.R.clone().addScaledVector(b.v0, s).add(new Vector3(0, -0.5 * g * s * s, 0)); }
      return b.pImp.clone().addScaledVector(b.vOut, t).add(new Vector3(0, -0.5 * g * t * t, 0));
    }
    return super.bolaEn(t);
  }

  /** Restricciones DURAS (solo físicas), en todas las muestras. */
  comprobarFisicas() {
    const s = this.muestras, mg = this.def.apoyo?.margen_base_m ?? 0.02, L = LIMITES, f1 = (x) => x.toFixed(1).replace(".", ","), ft = (t) => (t ?? 0).toFixed(3).replace(".", ",");
    const v0 = s[0].piv; let arr = 0, izq = 0, exD = -1, exI = -1, base = { d: 1e9, t: 0 }, suelo = { v: 1e9, t: 0, n: "" }, pen = { prof: 0, t: null, que: "" }, mano = { v: 0, t: null };
    const mx = (o, v, t) => (v > o.v ? { v, t } : o); let codoD = { v: -1e9 }, codoI = { v: -1e9 }, rodD = { v: -1e9 }, rodI = { v: -1e9 }, extC = { v: -1e9 }, abdC = { v: -1e9 }, tor = { v: 0 }, codoHip = { v: -1e9 };
    for (const m of s) { const P = m.P, K = m.K;
      arr = Math.max(arr, m.piv.distanceTo(v0)); izq = Math.max(izq, P.tobillo_izq.distanceTo(m.objIzq)); exD = Math.max(exD, m.exD); exI = Math.max(exI, m.exI);
      if (m.base < base.d) base = { d: m.base, t: m.t };
      for (const [nn, p] of Object.entries(P)) if (p.y < suelo.v) suelo = { v: p.y, t: m.t, n: nn };
      for (const p of puntosRaqueta(K.raqueta)) if (p.y < suelo.v) suelo = { v: p.y, t: m.t, n: "raqueta" };
      const pe = penetracion(K, false); if (pe.prof > pen.prof) pen = { ...pe, t: m.t };
      if (m.manoIzq !== null && m.manoIzq > mano.v) mano = { v: m.manoIzq, t: m.t };
      codoD = mx(codoD, GEOM.flex_codo_der(P), m.t); codoI = mx(codoI, GEOM.flex_codo_izq(P), m.t); rodD = mx(rodD, GEOM.flex_rodilla_der(P), m.t); rodI = mx(rodI, GEOM.flex_rodilla_izq(P), m.t);
      codoHip = mx(codoHip, -(this.dof(m.t).codo_der_flex ?? 0), m.t);
      if (m.ef) { extC = mx(extC, -m.ef.cadera_der_flex, m.t); abdC = mx(abdC, m.ef.cadera_der_abd, m.t); }
      if (Math.abs(m.torsion || 0) > Math.abs(tor.v)) tor = { v: m.torsion, t: m.t };
    }
    const mm = (x) => (x * 1000).toFixed(1).replace(".", ","), T = this.torsionMax;
    const out = [
      { id: "pierna_der", n: "Pierna derecha llega a su pie (IK, toda la animación)", ok: exD <= 1e-6, t: exD <= 1e-6 ? "llega en todos los cuadros" : `no llega: faltan ${(exD * 100).toFixed(1)} cm` },
      { id: "pie_izq", n: "Pie izquierdo en su marca, sin flotar (toda la animación)", ok: izq < 0.002 && exI <= 1e-6, t: exI <= 1e-6 ? `la pierna llega en todos los cuadros (desplazamiento máx. ${mm(izq)} mm)` : `no llega: faltan ${(exI * 100).toFixed(1)} cm` },
      { id: "pivote", n: "Pie derecho plantado (sin arrastre ni giro)", ok: arr < 0.001, t: `metatarsianos ${mm(arr)} mm` },
      { id: "pelvis_base", n: `Centro de la pelvis dentro de la base de apoyo (margen ${(mg * 100).toFixed(0)} cm, todos los cuadros)`, ok: base.d >= mg - 0.001, t: `distancia mínima al borde ${f1(base.d * 100)} cm (t = ${ft(base.t)} s)` },
      { id: "suelo", n: "Nada atraviesa el suelo (cuerpo y raqueta)", ok: suelo.v > -0.002, t: `punto más bajo ${f1(suelo.v * 100)} cm (${suelo.n}, t = ${ft(suelo.t)} s)` },
      { id: "penetracion", n: "Raqueta y antebrazos sin atravesar tronco, pelvis, cabeza ni muslos", ok: pen.prof < 0.005, t: pen.prof < 0.005 ? `sin penetración (máx. ${mm(pen.prof)} mm, tolerancia 5 mm)` : `${pen.que} entra ${mm(pen.prof)} mm (t = ${ft(pen.t)} s)` },
      { id: "codos", n: `Codos dentro de su rango (flexión ≤ ${f1(L.codo_flex_max)}°, hiperextensión ≤ ${f1(L.codo_ext_max)}°; Soucie 2011)`, ok: codoD.v <= L.codo_flex_max && codoI.v <= L.codo_flex_max && codoHip.v <= L.codo_ext_max, t: `derecho máx. ${f1(codoD.v)}° (t = ${ft(codoD.t)} s) · izquierdo máx. ${f1(codoI.v)}° · hiperextensión der. ${f1(Math.max(0, codoHip.v))}°` },
      { id: "rodillas", n: `Rodillas dentro de su rango (flexión ≤ ${f1(L.rodilla_flex_max)}°; Soucie 2011)`, ok: rodD.v <= L.rodilla_flex_max && rodI.v <= L.rodilla_flex_max, t: `derecha máx. ${f1(rodD.v)}° (t = ${ft(rodD.t)} s) · izquierda máx. ${f1(rodI.v)}° (t = ${ft(rodI.t)} s)` },
      { id: "roaas", n: `Cadera derecha dentro de su rango pasivo (extensión ≤ ${L.cadera_ext_max}°, abducción ≤ ${L.cadera_abd_max}°; Roaas y Andersson 1982)`, ok: extC.v <= L.cadera_ext_max && abdC.v <= L.cadera_abd_max, t: `extensión máx. ${f1(Math.max(0, extC.v))}° (t = ${ft(extC.t)} s) · abducción máx. ${f1(abdC.v)}° (t = ${ft(abdC.t)} s)` },
      { id: "torsion", n: `Rodilla derecha alineada con su pie (torsión ≤ ${T}°, ilustrativo)`, ok: Math.abs(tor.v) <= T + 0.5, t: `máx. ${f1(Math.abs(tor.v))}° (t = ${ft(tor.t)} s)` },
    ];
    { let vm = { v: 0, t: 0 }; for (let i = 1; i < s.length; i++) { const v = s[i].raqueta.distanceTo(s[i - 1].raqueta) * this.hz; if (v > vm.v) vm = { v, t: s[i].t }; }
      out.push({ id: "saltos", n: "Sin saltos de la raqueta (velocidad del centro de la cabeza ≤ 70 m/s en toda la animación; tope ilustrativo)", ok: vm.v <= 70, t: `máx. ${f1(vm.v)} m/s (t = ${ft(vm.t)} s)` }); }
    if (this.def.dos_manos) out.push({ id: "mano_izq", n: "Mano izquierda en el mango (dos manos, toda la animación)", ok: mano.v <= 0.005, t: mano.v <= 0.005 ? `el brazo izquierdo llega siempre (error máx. ${mm(mano.v)} mm)` : `no llega: faltan ${(mano.v * 100).toFixed(1)} cm (t = ${ft(mano.t)} s)` });
    return out;
  }

  /** Comprobaciones con la literatura (def.comprobaciones). estado: verde/ámbar/rojo por z (misma fuente y grupo), violeta = otro
   *  estudio o definición, sinde = valor sin DE (Δ), gris = sin dato. */
  comprobarBlandas() {
    const out = [], zEst = (z) => (Math.abs(z) <= 1 ? "verde" : Math.abs(z) <= 2 ? "ambar" : "rojo");
    for (const c of this.def.comprobaciones || []) {
      if (!this.cumple(c.si)) continue;
      const f = c.fila ? this.fila(c.fila) : null; let v = this.medir(c); if (v === null || v === undefined || Number.isNaN(v)) continue;
      const media = c.valor !== undefined ? c.valor : f && f.media !== null && f.media !== undefined ? (c.signo || 1) * Number(f.media) : null;
      const de = c.de !== undefined ? c.de : f && f.de !== null && f.de !== undefined ? Number(f.de) : null;
      const o = { id: c.id, nombre: c.nombre, v, u: c.u || "°", poblacion: f?.poblacion || "", texto: c.texto || "", filas: c.fila ? [c.fila] : [] };
      if (media === null) { out.push({ ...o, estado: "gris" }); continue; }
      if (de) { const z = (v - media) / de; out.push({ ...o, media, de, z, min: media - de, max: media + de, estado: c.comparacion ? "violeta" : zEst(z) }); }
      else out.push({ ...o, ref: media, delta: v - media, estado: c.comparacion ? "violeta" : "sinde" });
    }
    for (const [id, r] of Object.entries(this.rodillasKf || {})) { const k = this.kf.find((x) => x.id === id); if (r.origen?.tipo === ORIGEN.REF && !r.ok) out.push({ id: "rodilla_" + id, nombre: `Rodilla ${r.lado === "der" ? "derecha" : "izquierda"} (${k.nombre})`, v: r.logrado, u: "°", ref: r.objetivo, delta: r.logrado - r.objetivo, estado: "sinde", texto: "la pelvis no puede bajar o subir más para llegar al valor publicado", filas: [r.origen.fila] }); }
    for (const a of this.ajustesBrazo || []) if (a.fila_punto && a.error > 0.03) out.push({ id: "punto_" + a.kf, nombre: "Punto de impacto (objetivo publicado)", v: a.error * 100, u: "cm", estado: "sinde", ref: 0, delta: a.error * 100, texto: "distancia de la bola al punto publicado: el brazo no llega", filas: [a.fila_punto] });
    return out;
  }
  /** Medidas para las comprobaciones: {medida: geom|dof|vel_raqueta|vel_ang_media|vel_ang_max|t_pico_vel_ang|punto}. */
  medir(c) {
    const K = (t) => this.muestraEn(t).P, kf = (id) => this.kf.find((x) => x.id === id);
    const tk = c.kf ? kf(c.kf)?.t : 0; if (c.kf && tk === undefined) return null;
    switch (c.medida) {
      case "geom": return (c.signo_modelo || 1) * GEOM[c.geom](K(tk));
      case "dof": return this.dof(tk)[c.dof];
      case "vel_raqueta": { const a = this.muestraEn(tk - 1 / this.hz).raqueta, b = this.muestraEn(tk).raqueta; return a.distanceTo(b) * this.hz; }
      case "vel_ang_media": { const t0 = kf(c.desde).t, t1 = kf(c.hasta).t; return Math.abs(GEOM[c.geom](K(t1)) - GEOM[c.geom](K(t0))) / (t1 - t0); }
      case "vel_ang_max": case "t_pico_vel_ang": { let m = { v: -1, t: null }; const [a, b] = c.ventana; for (let t = a; t < b - 1e-9; t += 1 / this.hz) { const w = Math.abs(GEOM[c.geom](K(t + 1 / this.hz)) - GEOM[c.geom](K(t))) * this.hz; if (w > m.v) m = { v: w, t }; } return c.medida === "vel_ang_max" ? m.v : m.t * 1000; }
      case "punto": { const P = K(tk); const b = this.bola.pImp; const ref = c.desde === "suelo" ? new Vector3() : P[c.desde]; return (b[c.eje] - ref[c.eje]) * (c.signo_eje || 1); }
    }
    return null;
  }
}

/** Puntos del aro de la cabeza, del cuello y de la punta de la raqueta. */
export function puntosRaqueta(R, n = 16) {
  const out = [R.punta, R.cuello]; const e = R.eje, a = R.ancho, sl = DIM.raqueta.semiLargo, sa = DIM.raqueta.semiAncho;
  for (let i = 0; i < n; i++) { const th = (i / n) * 2 * Math.PI; out.push(R.centro.clone().addScaledVector(e, sl * Math.cos(th)).addScaledVector(a, sa * Math.sin(th))); }
  return out;
}
/** Profundidad máxima (m) a la que la raqueta (aro, cuello y punta) o los antebrazos y manos entran en el tronco (dos elipsoides,
 *  las del maniquí), la pelvis, la cabeza (esfera) o los muslos (cápsulas). soloRaqueta: para el coste del brazo. */
export function penetracion(K, soloRaqueta) {
  const P = K.P, M = K.M, Pc = P.centro_pelvis, cu = P.cuello; let mejor = { prof: 0, que: "" };
  const elip = (c, q, rx, ry, rz) => { const qi = q.clone().invert(); return (p) => { const l = p.clone().sub(c).applyQuaternion(qi); const r = Math.hypot(l.x / rx, l.y / ry, l.z / rz); return r < 1 ? (1 - r) * Math.min(rx, ry, rz) : 0; }; };
  const cap = (a, b, r) => (p) => { const ab = b.clone().sub(a); const u = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); const d = p.distanceTo(a.clone().addScaledVector(ab, u)); return d < r ? r - d : 0; };
  const cuerpos = [["tronco", elip(Pc.clone().lerp(cu, 0.68), M.qT, 0.15, 0.19, 0.095)], ["abdomen", elip(Pc.clone().lerp(cu, 0.32), M.qT.clone().slerp(M.qP, 0.5), 0.115, 0.14, 0.078)],
    ["pelvis", elip(Pc.clone().add(new Vector3(0, 0.02, 0)), M.qP, 0.15, 0.09, 0.09)], ["cabeza", (p) => { const d = p.distanceTo(P.centro_cabeza); return d < 0.1 ? 0.1 - d : 0; }],
    ["muslo der.", cap(P.cadera_der, P.rodilla_der, 0.065)], ["muslo izq.", cap(P.cadera_izq, P.rodilla_izq, 0.065)]];
  const pts = puntosRaqueta(K.raqueta).map((p) => ["raqueta", p]);
  if (!soloRaqueta) for (const s of ["der", "izq"]) for (const u of [0.35, 0.7, 1]) pts.push([`antebrazo ${s}.`, P["codo_" + s].clone().lerp(P["muneca_" + s], u)]);
  for (const [qn, p] of pts) for (const [cn, f] of cuerpos) { const pr = f(p); if (pr > mejor.prof) mejor = { prof: pr, que: `${qn} en ${cn}` }; }
  return mejor;
}
