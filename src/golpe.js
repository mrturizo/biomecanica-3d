// Carga un golpe (formato bio3d-golpe/1), aplica variantes, interpola keyframes y resuelve restricciones.
import { Vector3, Quaternion } from "three";
import { cinematica } from "./esqueleto.js";
import { GEOM } from "./angulos.js";

export const ORIGEN = { REF: "ref", ILUS: "ilustrativo", DER: "derivado", AJUSTE: "ajustado", INTERP: "interpolado" };
const g = 9.81, RADIO_BOLA = 0.033;
const fmtZ = (z) => (z >= 0 ? "+" : "−") + Math.abs(z).toFixed(2).replace(".", ",");

// ---- base de apoyo (v0.6): envolvente convexa de los puntos de contacto de los dos pies, en el plano del suelo (x, z) ----
const ANCHO_PIE = 0.045; // semiancho del pie (m), ilustrativo
export function envolvente(pts) {
  const p = pts.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1)); // antihorario
}
/** distancia con signo (m) del punto (x, z) al borde del polígono convexo: + dentro, − fuera */
export function distBase(poly, x, z) {
  let dentro = true, dmin = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]; const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez) || 1e-9;
    const cr = (ex * (z - a[1]) - ez * (x - a[0])) / L; if (cr < 0) dentro = false;
    const u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (L * L)));
    dmin = Math.min(dmin, Math.hypot(x - a[0] - u * ex, z - a[1] - u * ez));
  }
  return dentro ? dmin : -dmin;
}
/** puntos de contacto: talón (o la bola del pie si el talón se alza), punta de cada pie, ± semiancho */
export function baseApoyo(K) {
  const P = K.P, pts = [];
  const pie = (talon, punta, alzado) => {
    const dx = punta.x - talon.x, dz = punta.z - talon.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    // talón alzado: el contacto trasero pasa de forma CONTINUA del talón a la bola del pie (≈ 60 % del largo) entre 0 y 1 cm de alzada
    const desde = 0.6 * L * Math.max(0, Math.min(1, alzado / 0.01));
    for (const s of [desde, L]) for (const w of [-ANCHO_PIE, ANCHO_PIE]) pts.push([talon.x + ux * s + nx * w, talon.z + uz * s + nz * w]);
  };
  pie(P.talon_der, P.pie_der, P.talon_der.y - 0.015);
  // pie izquierdo desde su MARCA (objetivo de la IK), no desde el tobillo resuelto: la base no depende de si la pierna llega
  const o = K.M.objetivoPieIzq; const dT = P.talon_izq.clone().sub(P.tobillo_izq), dP = P.pie_izq.clone().sub(P.tobillo_izq);
  pie(o.clone().add(dT), o.clone().add(dP), P.talon_izq.y - 0.015);
  const h = envolvente(pts); h.c = [pts.reduce((a, q) => a + q[0], 0) / pts.length, pts.reduce((a, q) => a + q[1], 0) / pts.length]; // centro continuo en el tiempo
  return h;
}
function centroide(poly) { if (poly.c) return poly.c; let x = 0, z = 0; for (const q of poly) { x += q[0]; z += q[1]; } return [x / poly.length, z / poly.length]; }
/** lleva (x, z) hacia el centroide hasta quedar a ≥ margen del borde (bisección): continuo en el tiempo */
export function proyectarBase(poly, x, z, margen) {
  if (distBase(poly, x, z) >= margen) return [x, z];
  const [cx, cz] = centroide(poly); if (distBase(poly, cx, cz) < margen) return [cx, cz];
  let a = 0, b = 1; // a: punto original (fuera), b: centroide (dentro)
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (distBase(poly, x + (cx - x) * m, z + (cz - z) * m) >= margen) b = m; else a = m; }
  return [x + (cx - x) * b, z + (cz - z) * b];
}

function valor(x) { // [v, origen, nota?] | número
  if (Array.isArray(x)) {
    const o = x[1]; const tipo = o === "ilustrativo" ? ORIGEN.ILUS : o === "derivado" ? ORIGEN.DER : ORIGEN.REF;
    return { v: x[0], tipo, fila: tipo === ORIGEN.REF ? o : null, nota: x[2] || null };
  }
  return { v: x, tipo: ORIGEN.ILUS, fila: null, nota: null };
}

// v0.7: yaw (°) del frente de la rodilla derecha de la FK (pelvis + cadera), igual que en esqueleto.js, sin calcular todo el cuerpo
const DOF_YAW = ["pelvis_yaw", "pelvis_tilt", "cadera_der_flex", "cadera_der_abd", "cadera_der_rot"];
const _Y = new Vector3(0, 1, 0), _X = new Vector3(1, 0, 0), _Z = new Vector3(0, 0, 1);
function yawFrenteFK(d) {
  const r = Math.PI / 180, q = (ax, g) => new Quaternion().setFromAxisAngle(ax, g * r), g = (k) => (Number.isFinite(d[k]) ? d[k] : 0);
  const qM = q(_Y, g("pelvis_yaw")).multiply(q(_X, g("pelvis_tilt"))).multiply(q(_X, -g("cadera_der_flex"))).multiply(q(_Z, -g("cadera_der_abd")));
  const mus = new Vector3(0, -1, 0).applyQuaternion(qM); const f = _Z.clone().applyQuaternion(qM).applyQuaternion(q(mus, g("cadera_der_rot")));
  return Math.atan2(f.x, f.z) * 180 / Math.PI;
}

export class Golpe {
  constructor(def, refs) {
    if (def.formato !== "bio3d-golpe/1") throw new Error("Formato de golpe no reconocido: " + def.formato);
    this.def = def; this.refs = refs || { filas: {}, fuentes: {} };
    this.sel = {};
    for (const [grupo, lista] of Object.entries(def.variantes || {})) this.sel[grupo] = (lista.find((v) => v.por_defecto) || lista[0]).id;
  }
  variante(grupo) { return (this.def.variantes[grupo] || []).find((v) => v.id === this.sel[grupo]); }
  fila(id) { return this.refs.filas?.[id] || null; }

  /** v0.7: construye la variante; en las abiertas, si la abducción máxima de cadera (ventana de apoyo) pasa de Martin 2020 + 2 DE,
   *  se estrecha la estancia por la línea entre los pies en pasos de 2 cm, como mucho hasta Choi − 1 DE (63 cm), y se queda la
   *  primera que baja de Martin + 2 DE (o la de menor abducción si ninguna lo logra). */
  construir() {
    this.estrecharFijo = 0; this.construir1();
    const es = this.variante("estancia"), o = es?.conjunto_activo?.objetivos?.find((x) => x.clave === "cadera_der_abd" && x.max_animacion);
    if (!o || this.sel.estancia === "neutra_ataque" || this.sinEstrechar) return this;
    const umbral = o.media + 2 * o.de, abd = () => this.extremoVentana("cadera_der_abd", "max").v; let a0 = abd();
    this.estrechamientoAbd = { umbral, inicial: a0, w: 0, final: a0 };
    if (a0 <= umbral) return this;
    const W = this.def.apoyo?.limite_estrechar_m ?? 0.112; let mejor = { w: 0, a: a0 };
    for (let w = 0.02; w <= W + 1e-9; w = +(w + 0.02).toFixed(3)) { this.estrecharFijo = Math.min(w, W); this.construir1(); const a = abd();
      if (a < mejor.a) mejor = { w: this.estrecharFijo, a }; if (a <= umbral) break; }
    if (this.estrecharFijo !== mejor.w) { this.estrecharFijo = mejor.w; this.construir1(); }
    this.estrechamientoAbd = { umbral, inicial: a0, w: mejor.w, final: abd() };
    return this;
  }
  construir1() {
    const def = this.def;
    this.kf = def.keyframes.map((k) => ({ id: k.id, nombre: k.nombre, t: k.t, nota: k.nota, nota_tiempo: k.nota_tiempo, pose: Object.fromEntries(Object.entries(k.pose).map(([d, x]) => [d, valor(x)])) }));
    this.avisos = [];
    for (const grupo of Object.keys(def.variantes || {})) {
      const v = this.variante(grupo); if (!v) continue;
      // v0.7: Elliott 1989b solo midió drives con topspin → en globo y slice sus valores no fijan la pose (el brazo queda libre)
      const posesLibres = v.poses_solo_efecto && !v.poses_solo_efecto.includes(this.sel.efecto);
      if (posesLibres) this.avisos.push(v.aviso_poses_solo_efecto || "Esta variante solo se midió en otros efectos: sus valores no fijan la pose.");
      for (const [kid, mods] of posesLibres ? [] : Object.entries(v.poses || {})) {
        const k = this.kf.find((x) => x.id === kid); if (!k) continue;
        for (const [d, x] of Object.entries(mods)) k.pose[d] = valor(x);
      }
      if (v.aviso) this.avisos.push(v.aviso);
    }
    this.dofs = [...new Set(this.kf.flatMap((k) => Object.keys(k.pose)))];
    const est = this.variante("estancia");
    this.pies = est?.pies ? { der: [...valor(est.pies.der).v], izq: [...valor(est.pies.izq).v] } : undefined;
    // v0.7: dirección del pie derecho respecto a la del fin del backswing (ilustrativa, por estancia) y torsión rodilla–pie máxima (ilustrativa)
    this.aperturaPie = this.aperturaForzada ?? (est?.apertura_pie !== undefined ? valor(est.apertura_pie).v : 0); this.torsionMax = def.apoyo?.torsion_rodilla_pie_max ?? 30;
    this.prepararCurvas(); this.tablaRaiz = null; this.raicesKf = {}; this.antepie = 0;
    this.resultadoRestricciones = [];
    // Orden (v0.5, 4.ª revisión de Biomecánica): 1) pies = condiciones de contorno por estancia → 2) optimizador Σz² sobre las
    // filas del conjunto activo (±1 DE) con las restricciones físicas (únicas duras) → 3) objetivos sin DE (pendiente de la
    // raqueta, altura ilustrativa del defensivo) → 4) comprobaciones con z, insignias violeta (otro estudio) y «sin DE».
    this.ajustesGeom = (def.restricciones || []).filter((r) => r.tipo === "angulo_geom" && (!r.solo_estancia || r.solo_estancia.includes(this.sel.estancia)) && (!r.solo_empunadura || r.solo_empunadura.includes(this.sel.empunadura)) && (!r.solo_efecto || r.solo_efecto.includes(this.sel.efecto))).map((r) => this.resolverAnguloGeom(r));
    this.colocarPies();
    this.limitarLateralTronco(); // v0.7: inclinación lateral de la pista ≤ ±15° (ilustrativo) fuera del fin del backswing
    this.talonPelvis = this.resolverApoyo();
    if (this.limitarLateralTronco()) this.talonPelvis = this.resolverApoyo(); // si el tronco del backswing obligó a retocar otro cuadro
    this.construirRaiz(); // v0.6: la pelvis se interpola (posición) y las piernas se resuelven por IK hacia los pies
    this.ajusteAltura = this.resolverAlturaIlustrativa();
    const ef = this.variante("efecto");
    for (const r of ef?.restricciones || []) if (r.tipo === "trayectoria_raqueta") this.resultadoRestricciones.push(this.resolverTrayectoria(r));
    // la pendiente de la raqueta es un OBJETIVO (sin DE): si el ajuste ilustrativo de altura del defensivo la impide, se retrocede
    const rt = this.resultadoRestricciones[0], aa = this.ajusteAltura;
    if (rt && !rt.ok && aa) {
      const kI = this.kf.find((x) => x.id === "impacto"), kP = this.kf.find((x) => x.id === "pre_impacto"); const abdPre = kP.pose.hombro_der_abd;
      const paso = Math.sign(aa.de - aa.a) * 2;
      for (let v = aa.a + paso; Math.sign(aa.de - v) === Math.sign(paso) || v === aa.de; v += paso) {
        kI.pose[aa.dof] = { ...kI.pose[aa.dof], v }; kP.pose.hombro_der_abd = { ...abdPre }; this.prepararCurvas();
        const rr = this.resolverTrayectoria(ef.restricciones.find((x) => x.tipo === "trayectoria_raqueta"));
        this.resultadoRestricciones[0] = rr;
        if (rr.ok) { kI.pose[aa.dof].nota = `ilustrativo: ${v.toFixed(0)}°, lo más cerca de la cadera que permite la pendiente de la raqueta (objetivo)`; aa.a = v; aa.limitadoPorPendiente = true; break; }
      }
    }
    this.muestrear();
    return this;
  }

  prepararCurvas() {
    const ts = this.kf.map((k) => k.t);
    this.curvas = {};
    for (const d of this.dofs) {
      // valores faltantes: se arrastra el anterior
      let ult = 0; const ys = this.kf.map((k) => (k.pose[d] ? (ult = k.pose[d].v) : ult));
      this.curvas[d] = pchip(ts, ys);
    }
    // la tabla del yaw de la FK solo depende de pelvis y cadera derecha: se invalida solo si cambian sus cuadros clave
    const firma = JSON.stringify(this.kf.map((k) => DOF_YAW.map((d) => k.pose[d]?.v ?? null)));
    if (firma !== this._firmaYaw) { this._yawTab = null; this._firmaYaw = firma; }
  }

  /** Cinemática con la calibración ilustrativa del maniquí (no cambia los valores mostrados). v0.6: si el objeto dof viene de
   *  dof(t) y ya existe la tabla de la raíz, la pelvis se coloca en raizEn(t) y la pierna derecha se resuelve por IK. */
  kin(dof, mirar = null, raiz, antepie) {
    const c = this.def.calibracion_modelo || {}; const d = { ...dof };
    if (c.hombro_der_rot_offset) d.hombro_der_rot = (d.hombro_der_rot || 0) + c.hombro_der_rot_offset;
    const t = dof?.__t;
    if (raiz === undefined) raiz = t !== undefined && this.tablaRaiz ? this.raizEn(t) : null;
    if (antepie === undefined) antepie = t !== undefined ? this.antepieEn(t) : 0;
    return cinematica(d, { pies: this.pies, mirar, anguloMango: c.angulo_mango, raiz, antepieIzq: antepie, dirPieDer: this.dirPieB ? this.dirPieEn(t ?? -1, d.talon_der || 0) : undefined, torsionMax: this.torsionMax });
  }
  /** v0.7 (6.ª revisión): dirección del pie derecho (yaw, °). Del inicio al impacto sigue a la de la FK (la rodilla, que gira con la
   *  pelvis) solo lo que permite que el tobillo derecho se mueva ≤ 3 cm en horizontal respecto al fin del backswing (el pie gira sobre
   *  la bola del pie levantando el talón, no barre el suelo). Después del impacto gira sobre la bola del pie con la pelvis (ilustrativo). */
  yawFK(t) {
    if (!this._yawTab) { const d = this.def, hz = 240, n = Math.round((d.t_inicio - d.t_inicio + d.t_fin - d.t_inicio) * hz) + 1, ys = [];
      for (let i = 0; i < n; i++) { let y = yawFrenteFK(this.dof(d.t_inicio + i / hz)); if (ys.length) { const p = ys[ys.length - 1]; while (y - p > 180) y -= 360; while (y - p < -180) y += 360; } ys.push(y); }
      this._yawTab = { t0: d.t_inicio, hz, ys }; }
    const T = this._yawTab, x = (t - T.t0) * T.hz, i = Math.max(0, Math.min(T.ys.length - 2, Math.floor(x))), u = Math.max(0, Math.min(1, x - i));
    return T.ys[i] + (T.ys[i + 1] - T.ys[i]) * u;
  }
  giroPieMax(th) { // giro máximo (°) del pie alrededor de la bola sin que el tobillo se mueva más de lim en horizontal
    const lim = this.def.apoyo?.tobillo_der_max_m ?? 0.03, r = Math.hypot(0.18, 0.075), a0 = Math.atan2(0.075, 0.18);
    const r0 = r * Math.cos(a0), r1 = r * Math.cos(a0 + th * Math.PI / 180); const c = (r0 * r0 + r1 * r1 - lim * lim) / (2 * r0 * r1);
    return c >= 1 ? 0 : Math.acos(Math.max(-1, c)) * 180 / Math.PI;
  }
  yawPie(t, th) {
    const yB = this.yawB, lim = (x) => { const m = this.giroPieMax(x); return (v) => Math.max(-m, Math.min(m, v)); };
    const a = this.aperturaPie || 0;
    if (t <= 0) return yB + a + lim(th)(this.yawFK(t) - yB);
    const y0 = yB + a + lim(th)(this.yawFK(0) - yB); return y0 + (this.yawFK(t) - this.yawFK(0));
  }
  dirPieEn(t, th = 0) { const y = this.yawPie(t, th) * Math.PI / 180; return new Vector3(Math.sin(y), 0, Math.cos(y)); }
  dof(t) { const o = {}; for (const d of this.dofs) o[d] = this.curvas[d](t); Object.defineProperty(o, "__t", { value: t, enumerable: false }); return o; }
  /** antepié izquierdo (m, ilustrativo): 0 hasta el fin del backswing, sube suave hasta el impacto y se mantiene */
  antepieEn(t) {
    if (!this.antepie) return 0; const tB = this.kf.find((k) => k.id === "fin_backswing")?.t ?? -0.24;
    const u = Math.max(0, Math.min(1, (t - tB) / (0 - tB))); return this.antepie * u * u * (3 - 2 * u);
  }
  raizEn(t) {
    const T = this.tablaRaiz; const x = (t - T.t0) * T.hz; const i = Math.max(0, Math.min(T.p.length - 2, Math.floor(x))); const u = Math.max(0, Math.min(1, x - i));
    return T.p[i].clone().lerp(T.p[i + 1], u);
  }

  /** Estado completo en el tiempo t (s, respecto al impacto). Los DOF de la pierna derecha son los efectivos de la IK. */
  estado(t, conMirada = true) {
    const dof = this.dof(t);
    const bola = this.bola ? this.bolaEn(t) : null;
    const kin = this.kin(dof, conMirada && bola ? bola : null);
    return { t, dof: { ...dof, ...(kin.M.efectivo || {}) }, kin, bola };
  }

  /** Pendiente (°) de la cabeza de la raqueta respecto a la horizontal justo antes del impacto. */
  pendienteRaqueta(dt = 0.008) {
    const a = this.kin(this.dof(-dt)).raqueta.centro, b = this.kin(this.dof(0)).raqueta.centro;
    const v = b.clone().sub(a);
    return Math.atan2(v.y, Math.hypot(v.x, v.z)) * 180 / Math.PI;
  }

  /** Pendiente de la raqueta = OBJETIVO sin DE (v0.6, 5.ª revisión): NO gasta el margen de ninguna fila con DE. Solo se mueven
   *  DOF sin dato: 1) pronación del antebrazo y desviación radial de la muñeca en el pre-impacto (cuadro sin dato); 2) si no basta, también la abducción del hombro del pre-impacto (ilustrativa,
   *  como en la v0.5). El codo queda en la media de su fila (z ≈ 0). Si no se llega, queda la insignia «no se alcanza». */
  ajustarPendiente(r) {
    const kP = this.kf.find((x) => x.id === "pre_impacto"), kI = this.kf.find((x) => x.id === "impacto"), kB = this.kf.find((x) => x.id === "fin_backswing");
    if (!kP || !kI) return { ...r, logrado: this.pendienteRaqueta(), ok: false };
    const g0 = (k, d) => k.pose[d]?.v ?? 0;
    const base = { abd: g0(kP, "hombro_der_abd"), pron: g0(kP, "antebrazo_pron"), dP: g0(kP, "muneca_der_desv"), dI: g0(kI, "muneca_der_desv") };
    const pB = g0(kB, "antebrazo_pron"), pI = g0(kI, "antebrazo_pron"); const pLo = Math.min(pB, pI) - 15, pHi = Math.max(pB, pI) + 15;
    const DV = 20; // tope ilustrativo de la desviación de muñeca (±20°), sin dato
    const poner = (x) => {
      kP.pose.hombro_der_abd = { ...(kP.pose.hombro_der_abd || {}), v: x.abd }; kP.pose.antebrazo_pron = { ...(kP.pose.antebrazo_pron || {}), v: x.pron };
      kP.pose.muneca_der_desv = { ...(kP.pose.muneca_der_desv || { tipo: ORIGEN.ILUS }), v: x.dP }; kI.pose.muneca_der_desv = { ...(kI.pose.muneca_der_desv || { tipo: ORIGEN.ILUS }), v: x.dI };
      if (!this.dofs.includes("muneca_der_desv")) this.dofs.push("muneca_der_desv");
      this.prepararCurvas(); return Math.abs(this.pendienteRaqueta() - r.grados);
    };
    let mejor = { e: poner(base), x: { ...base }, etapa: 0 };
    const probar = (x, etapa) => { const e = poner(x); if (e < mejor.e - 1e-9) mejor = { e, x: { ...x }, etapa }; };
    // etapa 1: pronación + desviación radial (sin dato)
    // (la desviación AL IMPACTO no se mueve: cambia el ángulo geométrico de muñeca, que con la empuñadura Elliott es fila con DE)
    for (let pr = pLo; pr <= pHi + 1e-9; pr += 5) for (let dP = -DV; dP <= DV; dP += 2.5) probar({ ...base, pron: pr, dP }, 1);
    { const c = mejor.x; for (let pr = c.pron - 4; pr <= c.pron + 4; pr += 1) for (let dP = c.dP - 4; dP <= c.dP + 4; dP += 1) if (pr >= pLo && pr <= pHi && Math.abs(dP) <= DV) probar({ ...c, pron: pr, dP }, mejor.etapa); }
    // etapa 2 (solo si no basta): abducción del hombro del pre-impacto, ilustrativa
    if (mejor.e >= 2) {
      const c1 = { ...mejor.x };
      for (let a = base.abd - 80; a <= base.abd + 80; a += 4) for (let pr = pLo; pr <= pHi + 1e-9; pr += 10) for (let dP = -DV; dP <= DV; dP += 10) probar({ ...c1, abd: a, pron: pr, dP }, 2);
      const c = mejor.x; for (let a = c.abd - 4; a <= c.abd + 4; a += 0.5) probar({ ...c, abd: a }, mejor.etapa);
    }
    const x = mejor.x; poner(x);
    const nt = (txt) => `ilustrativo (sin dato), ajustado ${txt} para acercar la pendiente de la raqueta al objetivo ${r.grados}° (${r.ref}, sin DE)`;
    if (x.pron !== base.pron) kP.pose.antebrazo_pron = { ...kP.pose.antebrazo_pron, tipo: ORIGEN.AJUSTE, fila: null, nota: nt(`de ${base.pron.toFixed(0)}° a ${x.pron.toFixed(0)}°`) };
    if (x.dP !== base.dP) kP.pose.muneca_der_desv = { ...kP.pose.muneca_der_desv, tipo: ORIGEN.AJUSTE, fila: null, nota: nt(`a ${x.dP.toFixed(0)}° (radial +)`) };
    if (x.dI !== base.dI) kI.pose.muneca_der_desv = { ...kI.pose.muneca_der_desv, tipo: ORIGEN.AJUSTE, fila: null, nota: nt(`a ${x.dI.toFixed(0)}° (radial +)`) };
    if (x.abd !== base.abd) kP.pose.hombro_der_abd = { ...kP.pose.hombro_der_abd, tipo: ORIGEN.AJUSTE, fila: null, nota: nt(`(${x.abd - base.abd >= 0 ? "+" : ""}${(x.abd - base.abd).toFixed(1)}°)`) };
    this.prepararCurvas();
    const logrado = this.pendienteRaqueta();
    return { ...r, logrado, ok: Math.abs(logrado - r.grados) < 2, etapa: mejor.etapa, movidos: { pron: [base.pron, x.pron], desvPre: [base.dP, x.dP], desvImp: [base.dI, x.dI], abdPre: [base.abd, x.abd] } };
  }
  resolverTrayectoria(r) {
    const kP = this.kf.find((x) => x.id === "pre_impacto"), kI = this.kf.find((x) => x.id === "impacto");
    if (!this.pendOrig) this.pendOrig = { P: { ...kP.pose }, I: kI.pose.muneca_der_desv ? { ...kI.pose.muneca_der_desv } : null };
    for (const d of ["hombro_der_abd", "antebrazo_pron", "muneca_der_desv"]) if (this.pendOrig.P[d]) kP.pose[d] = { ...this.pendOrig.P[d] };
    if (this.pendOrig.I) kI.pose.muneca_der_desv = { ...this.pendOrig.I };
    this.prepararCurvas();
    return this.ajustarPendiente(r);
  }

  /** Ajusta un DOF en un keyframe para que un ángulo geométrico (GEOM) valga lo publicado. */
  resolverAnguloGeom(r) {
    const k = this.kf.find((x) => x.id === r.kf); if (!k || !GEOM[r.geom]) return { ...r, ok: false };
    const base = k.pose[r.dof]?.v ?? 0; const med = () => GEOM[r.geom](this.kin(this.dof(k.t)).P);
    const probar = (v) => { k.pose[r.dof] = { v, tipo: ORIGEN.AJUSTE, fila: r.ref, nota: "" }; this.prepararCurvas(); return Math.abs(med() - r.grados); };
    let mejor = { e: 1e9, v: base };
    for (let v = base - 60; v <= base + 60; v += 1) { const e = probar(v); if (e < mejor.e) mejor = { e, v }; }
    const c = mejor.v; for (let v = c - 1; v <= c + 1; v += 0.05) { const e = probar(v); if (e < mejor.e) mejor = { e, v }; }
    probar(mejor.v);
    const logrado = med();
    k.pose[r.dof].nota = `ajustado a ${mejor.v.toFixed(1)}° para que ${r.geom === "flex_cadera_der" ? "el ángulo tronco–muslo" : r.geom === "elev_humero_der" ? "la elevación del húmero (tronco–brazo)" : r.geom === "ext_muneca_der" ? "el ángulo de muñeca (180 − incluido posterior)" : r.geom} sea ${r.grados}° (${r.ref})`;
    const ok = Math.abs(logrado - r.grados) < 1.5;
    if (!ok && r.dof2) return { ...this.resolverAnguloGeom({ ...r, dof: r.dof2, dof2: null }), primero: r.dof }; // v0.6: segundo DOF si el primero no basta
    return { ...r, logrado, ok };
  }

  /** Paso 2: pies = condiciones de contorno por estancia (marcas del JSON). El paralelo adelanta el pie izquierdo solo en ANS. */
  colocarPies() {
    if (!this.pies) return;
    const di = this.variante("direccion");
    if (di?.pie_izq_dz && (!di.solo_estancia || di.solo_estancia.includes(this.sel.estancia))) this.pies.izq[2] += di.pie_izq_dz;
    this.marcaIzq = [...this.pies.izq];
    // v0.5: metatarsianos del pie derecho FIJOS en el suelo (se calculan una vez con la pose del fin del backswing); el pie gira
    // sobre la bola del pie (sin trasladarse) en vez de girar sobre la marca del tobillo, que arrastraba la punta hasta ~20 cm.
    delete this.pies.pivDer; const kB = this.kf.find((k) => k.id === "fin_backswing"); this.dirPieB = null;
    if (kB) { const K = this.kin(this.dof(kB.t)); this.pies.pivDer = K.M.pivoteDer.toArray();
      // v0.7: dirección del pie derecho = la de la FK en el fin del backswing (luego fija hasta el impacto)
      const f = K.M.piernaDer.frente.clone().setY(0); this.dirPieB = f.length() > 1e-3 ? f.normalize() : new Vector3(0, 0, 1); this.yawB = Math.atan2(this.dirPieB.x, this.dirPieB.z) * 180 / Math.PI; }
  }
  rodillaIzqAplica() {
    const o = this.def.objetivos_ik?.rodilla_izq; if (!o) return false; const na = o.no_aplica || {};
    return !(na.efecto || []).includes(this.sel.efecto) && !(na.estancia || []).includes(this.sel.estancia) && !this.variante("estancia")?.sin_objetivo_rodilla_izq;
  }
  /** Paso 3 (v0.6, 5.ª revisión): optimizador Σz² sobre la POSICIÓN DE LA PELVIS. En el fin del backswing y en el impacto las
   *  variables son el centro de la pelvis (x, y, z) —en una rejilla limitada a la base de apoyo de los dos pies menos un margen— y,
   *  al impacto, el talón; las dos piernas se resuelven por IK hacia sus pies. Las filas del conjunto activo con media ± DE pueden
   *  moverse hasta ±1 DE (más allá, penalización); las físicas (las dos piernas llegan, pelvis dentro de la base) son duras.
   *  Si no hay solución: abiertas → estrechar hasta 2 DE de Choi y Kim 2005 (≈22 cm) → antepié izquierdo ilustrativo al impacto
   *  → estrechar más (se marca). */
  resolverApoyo() {
    const tp = this.def.talon_pelvis; if (!tp || !this.pies) return null;
    const ap = { alcance_pierna_m: 0.855, paso_estrechar_m: 0.01, margen_base_m: 0.02, limite_estrechar_m: 0.224, antepie_m: 0.03, ...(this.def.apoyo || {}) };
    const es = this.variante("estancia"), ca = es?.conjunto_activo || { objetivos: [] };
    const objs = ca.objetivos || [], abierta = this.sel.estancia !== "neutra_ataque", margen = ap.margen_base_m;
    const kB = this.kf.find((k) => k.id === "fin_backswing"), kI = this.kf.find((k) => k.id === "impacto"), tBs = kB.t;
    const [t0, t1] = tp.talon_grados;
    const izq0 = [...this.pies.izq], der = this.pies.der; const vx = izq0[0] - der[0], vz = izq0[2] - der[2], vL = Math.hypot(vx, vz) || 1;
    const ponerIzq = (w) => { this.pies.izq[0] = izq0[0] - vx / vL * w; this.pies.izq[2] = izq0[2] - vz / vL * w; };
    const ponerTalon = (th) => { for (const k of this.kf) { const f = tp.reparto[k.id]; if (f !== undefined) k.pose.talon_der = { v: th * f, tipo: ORIGEN.DER, fila: null, nota: "talón derecho: dirección con fuente (Seeley 2011; Choi y Kim 2005), grados ilustrativos (los elige el optimizador)" }; } };
    const comparacion = (ca.comparacion_efecto || []).includes(this.sel.efecto);
    const medir = (o, K) => (o.tipo === "efectivo" ? K.M.efectivo[o.clave] : GEOM[o.geom](K.P));
    const topes = objs.filter((o) => o.max_animacion && o.tope !== undefined && o.tope !== null);
    const lim = (o) => (o.de ? [o.media - o.de, o.tope ?? o.media + o.de] : o.limite || null);
    // v0.7 (6.ª revisión): en el fin del backswing la flexión propia del tronco (tronco_flex) es un grado de libertad ILUSTRATIVO del
    // optimizador, con la inclinación lateral del tronco en el plano frontal de la pista limitada a ±15° (ilustrativo, sin fuente)
    const latMax = ap.tronco_lateral_max ?? 15, [tfLo, tfHi] = ap.tronco_flex_rango || [-20, 30];
    const evaluar = (k, os, r, th, ante, ref, blando, tope, tf) => {
      const d = { ...this.dof(k.t), talon_der: th * (tp.reparto[k.id] ?? 0) }; if (tf !== undefined) d.tronco_flex = tf; Object.defineProperty(d, "__t", { value: k.t, enumerable: false }); const K = this.kin(d, null, r, ante);
      const exc = Math.max(K.M.excesoDer, K.M.excesoIzq); const db = distBase(baseApoyo(K), r.x, r.z);
      if (exc > 0 || db < margen) return { c: 1e6 + Math.max(0, exc) * 1e4 + Math.max(0, margen - db) * 1e4, fis: false, viol: 1e9 };
      let c = 0, viol = 0; const zs = {};
      for (const o of os) { const v = medir(o, K); const L = lim(o);
        if (o.de) { const z = (v - o.media) / o.de; zs[o.id] = { v, z }; c += z * z; }
        else zs[o.id] = { v, z: null };
        if (L) { const fuera = v < L[0] ? L[0] - v : v > L[1] ? v - L[1] : 0; viol += o.de ? fuera / o.de : fuera / 5; } }
      // topes de Martin (máx. del apoyo + 1 DE) también en este cuadro: rodilla y flexión de cadera duros; abducción, blando (z² por encima del tope)
      for (const o of topes) if (!os.includes(o)) { const v = medir(o, K); if (v > o.tope) { if (o.tope_blando) c += ((v - o.tope) / o.de) ** 2 * 4; else viol += (v - o.tope) / o.de; } }
      if (ref) viol += Math.max(0, ref.z - r.z - 0.005) / 0.05;
      if (tope) viol += Math.max(0, r.z - tope.z - 0.005) / 0.05; // fin del backswing: la pelvis no por delante de la del impacto // la pelvis no debería retroceder respecto a la red (cualitativo, Landlinger 2010a)
      if (tf !== undefined) { const lat = Math.abs(GEOM.incl_lateral_pista(K.P)); if (lat > latMax) viol += (lat - latMax) / 5; c += 1e-4 * tf * tf; }
      c += (blando ? 1 : 1e3) * viol + (ref ? 1.0 * ref.distanceTo(r) : 0) + (th - t0) * 1e-3;
      return { c, fis: true, viol, zs, K };
    };
    // si con los límites de ±1 DE no hay solución, se repite con los límites blandos: Σz² mínimo (compromiso por mínimos cuadrados)
    const optimizarKf = (k, ante, ref, tope) => { const a = optimizarKf1(k, ante, ref, false, tope); if (a.ok || !a.fis) return a; const b = optimizarKf1(k, ante, ref, true, tope); return { ...b, ok: false, blando: true }; };
    const optimizarKf1 = (k, ante, ref, blando, tope) => {
      const os = objs.filter((o) => o.kf === k.id); const f = tp.reparto[k.id] ?? 0;
      const ths = f ? [t0, (t0 + t1) / 2, t1] : [t0];
      const K0 = this.kin(this.dof(k.t), null, null, ante); const poly = baseApoyo(K0);
      const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      let m = null; const V = (x, y, z) => new Vector3(x, y, z); const conTronco = k === kB;
      const probar = (r, th, tf) => { const e = evaluar(k, os, r, th, ante, ref, blando, tope, tf); if (!m || e.c < m.c) m = { ...e, r: r.clone(), th, tf }; };
      const tfs = conTronco ? [-20, -10, 0, 10, 20, 30].filter((x) => x >= tfLo - 1e-9 && x <= tfHi + 1e-9) : [undefined];
      for (let x = x0; x <= x1 + 1e-9; x += 0.03) for (let z = z0; z <= z1 + 1e-9; z += 0.03) { if (distBase(poly, x, z) < margen) continue;
        for (let y = 0.5; y <= 1.04; y += 0.03) for (const th of ths) for (const tf of tfs) probar(V(x, y, z), th, tf); }
      if (!m) { const [cx, cz] = proyectarBase(poly, (x0 + x1) / 2, (z0 + z1) / 2, margen); probar(V(cx, 0.8, cz), t0, conTronco ? 0 : undefined); }
      for (const [paso, n, ptf] of [[0.01, 3, 4], [0.003, 3, 1]]) { const c = m.r.clone(), th0 = m.th, tf0 = m.tf;
        const thsF = f ? [th0 - 0.5, th0, th0 + 0.5].filter((x) => x >= t0 - 1e-9 && x <= t1 + 1e-9) : [th0];
        const tfsF = conTronco ? [tf0 - 2 * ptf, tf0 - ptf, tf0, tf0 + ptf, tf0 + 2 * ptf].filter((x) => x >= tfLo - 1e-9 && x <= tfHi + 1e-9) : [undefined];
        for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let l = -n; l <= n; l++) for (const th of thsF) for (const tf of tfsF) probar(V(c.x + i * paso, c.y + j * paso, c.z + l * paso), th, tf); }
      const ok = m.fis && m.viol < 1e-6;
      return { ...m, os, ok };
    };
    const intentar = (w, ante) => {
      ponerIzq(w); this.antepie = ante; ponerTalon(t0); this.prepararCurvas();
      let rB = optimizarKf(kB, 0, null), rI = optimizarKf(kI, ante, rB.r);
      // si la pelvis del impacto queda detrás de la del backswing (hacia la red), se re-optimizan los dos por turnos (2 vueltas)
      for (let v = 0; v < 2 && rI.r.z < rB.r.z - 0.005; v++) { rB = optimizarKf(kB, 0, null, rI.r); rI = optimizarKf(kI, ante, rB.r); }
      return { w, ante, rB, rI, ok: rB.ok && rI.ok };
    };
    // Solo se estrecha (o se usa el antepié) si eso da una solución que cumple la física y los límites de ±1 DE. Si nada lo logra,
    // se queda la estancia original (o la primera físicamente posible) y las filas muestran su z real (puede salir rojo).
    // v0.7 (6.ª revisión): estrechar ya no compensa filas fuera de ±1 DE. Solo: (a) estrechamiento fijo pedido por construir() cuando la
    // abducción máxima pasa de Martin + 2 DE (abiertas, como mucho Choi − 1 DE); (b) si falla la física (las piernas no llegan).
    const w0 = this.estrecharFijo || 0;
    const res0 = intentar(w0, 0); let res = res0, etapa = w0 ? "estrechar_abd" : "ninguno"; const fis = (r) => r.rB.fis && r.rI.fis; let primeraFis = fis(res0) ? res0 : null;
    if (!fis(res0) && !this.sinEstrechar) {
      const W = abierta ? ap.limite_estrechar_m : 0.6; // (solo si las piernas no llegan)
      const pasos = (w0, w1) => { const out = []; for (let w = w0; w < w1 - 1e-9; w = +(w + 0.05).toFixed(3)) out.push(w); out.push(+w1.toFixed(3)); return out; };
      const buscar = (ante, ws) => { for (const w of ws) { const r = intentar(w, ante); if (!primeraFis && fis(r)) primeraFis = r; if (r.ok) return r; } return null; };
      const fino = (r, ante, wMin) => { for (let w2 = +(r.w - ap.paso_estrechar_m).toFixed(3); w2 > Math.max(wMin, r.w - 0.05) + 1e-9; w2 = +(w2 - ap.paso_estrechar_m).toFixed(3)) { const r2 = intentar(w2, ante); if (r2.ok) r = r2; else break; } return r; };
      let r = buscar(0, pasos(0.05, W));
      if (r) { res = fino(r, 0, 0); etapa = "estrechar"; }
      else if (abierta) {
        r = buscar(ap.antepie_m, [0, ...pasos(0.05, W)]);
        if (r) { res = r.w > 0 ? fino(r, ap.antepie_m, 0) : r; etapa = "antepie"; }
        else { r = buscar(ap.antepie_m, pasos(W + 0.05, 0.6)); if (r) { res = fino(r, ap.antepie_m, W); etapa = "mas_alla"; } }
      }
      if (etapa === "ninguno" || etapa === "estrechar_abd") { res = fis(res0) ? res0 : primeraFis || res0; etapa = "sin_solucion"; }
      res = intentar(res.w, res.ante); // deja aplicada la elegida
    } else if (!res0.ok) etapa = w0 ? "estrechar_abd" : "sin_solucion"; // res0 ya es lo último aplicado
    // escribe los resultados en los cuadros clave (valores efectivos de la IK, para que el FK de referencia coincida)
    ponerTalon(res.rI.th);
    if (res.rB.tf !== undefined) kB.pose.tronco_flex = { v: res.rB.tf, tipo: ORIGEN.ILUS, fila: null, nota: `ilustrativo: ${res.rB.tf.toFixed(1)}°, lo elige el optimizador (6.ª revisión): el «≈10° atrás» de Elliott 1989b es la inclinación en el plano sagital de la PISTA (se compara con el ángulo geométrico), no la flexión propia del tronco; inclinación lateral de la pista ≤ ±${latMax}° (ilustrativo)` };
    for (const [k, r] of [[kB, res.rB], [kI, res.rI]]) {
      this.raicesKf[k.id] = r.r.clone(); const ef = r.K.M.efectivo;
      for (const d of ["rodilla_der_flex", "cadera_der_flex", "cadera_der_abd"]) {
        const o = r.os.find((x) => (x.dof === d || x.clave === d)); const zt = o && r.zs[o.id]?.z !== null && r.zs[o.id] ? ` (z ${fmtZ(r.zs[o.id].z)})` : "";
        const conFila = o && !o.sin_de && o.fila;
        // el valor del cuadro clave se queda (es solo la pista del plano de la rodilla y de la dirección del pie); el que se muestra es el efectivo de la IK
        this.efectivoKf = this.efectivoKf || {}; (this.efectivoKf[k.id] = this.efectivoKf[k.id] || {})[d] = ef[d];
        k.pose[d] = { v: k.pose[d]?.v ?? ef[d], tipo: conFila ? ORIGEN.AJUSTE : ORIGEN.ILUS, fila: conFila ? o.fila : null,
          nota: `resultado de la IK con la pelvis optimizada: ${ef[d].toFixed(1)}°${zt}${o ? "" : " · sin objetivo propio"}` };
      }
    }
    this.prepararCurvas();
    const items = [];
    for (const [k, r] of [[kB, res.rB], [kI, res.rI]]) {
      const K = this.kin(this.dof(k.t), null, this.raicesKf[k.id], k === kI ? res.ante : 0);
      for (const o of objs.filter((x) => x.kf === k.id)) { const v = medir(o, K); const z = o.de ? (v - o.media) / o.de : null; items.push({ ...o, v, z, comparacion }); }
    }
    const sumaZ2 = items.filter((i) => i.z !== null).reduce((s, i) => s + i.z * i.z, 0);
    return { talon: res.rI.th, troncoFlex: res.rB.tf, estrechar: res.w, antepie: res.ante, etapa, llega: res.rB.fis && res.rI.fis, cumpleLimites: res.ok, aplica: this.rodillaIzqAplica(), abierta,
      items, sumaZ2, conjunto: ca.nombre, aviso: ca.aviso, comparacion, textoComparacion: comparacion ? ca.texto_comparacion : null, margen,
      capRodilla: objs.find((o) => o.max_animacion && o.geom === "flex_rodilla_der")?.tope ?? null, capCadera: objs.find((o) => o.max_animacion && o.clave === "cadera_der_flex")?.tope ?? null, capAbd: objs.find((o) => o.max_animacion && o.clave === "cadera_der_abd")?.tope ?? null };
  }
  /** v0.7 (6.ª revisión): la inclinación lateral del tronco en el plano frontal de la pista no pasa de ±15° (ilustrativo, sin fuente)
   *  en ningún instante. Solo depende de la orientación de la pelvis y del tronco (no de la posición de la raíz), así que se mide con
   *  la FK a 240 Hz. Si pasa, se reduce en pasos de 0,5° la inclinación lateral propia del tronco (tronco_incl, ilustrativa) de los
   *  cuadros clave que rodean el pico, salvo el fin del backswing (allí manda el optimizador). Devuelve true si cambió algo. */
  limitarLateralTronco() {
    const LM = this.def.apoyo?.tronco_lateral_max ?? 15, t0 = this.kf[0].t, t1 = this.kf[this.kf.length - 1].t; let cambio = false;
    const lat = (t) => GEOM.incl_lateral_pista(this.kin(this.dof(t)).P);
    for (let it = 0; it < 80; it++) {
      let m = { a: 0, t: 0 }; for (let t = t0; t <= t1 + 1e-9; t += 1 / 240) { const a = lat(t); if (Math.abs(a) > Math.abs(m.a)) m = { a, t }; }
      if (Math.abs(m.a) <= LM - 0.05) break;
      const cand = this.kf.filter((k) => k.id !== "fin_backswing" && k.pose.tronco_incl);
      const iz = [...cand].reverse().find((k) => k.t <= m.t + 1e-9), de = cand.find((k) => k.t >= m.t - 1e-9); let algo = false;
      for (const k of new Set([iz, de].filter(Boolean))) { const v0 = k.pose.tronco_incl.v, a0 = Math.abs(lat(m.t));
        for (const dv of [-0.5, 0.5]) { k.pose.tronco_incl = { ...k.pose.tronco_incl, v: v0 + dv }; this.prepararCurvas(); if (Math.abs(lat(m.t)) < a0 - 1e-6) { algo = true; break; } k.pose.tronco_incl = { ...k.pose.tronco_incl, v: v0 }; this.prepararCurvas(); }
        if (algo) { const p = k.pose.tronco_incl; k.pose.tronco_incl = { ...p, tipo: ORIGEN.ILUS, nota: `ilustrativo: ${(this.def.keyframes.find((x) => x.id === k.id)?.pose?.tronco_incl?.[0] ?? v0)}° → ${p.v.toFixed(1)}° para que la inclinación lateral del tronco en la pista no pase de ±${LM}° (ilustrativo)` }; cambio = true; } }
      if (!algo) break;
    }
    return cambio;
  }
  /** v0.6: tabla de la raíz (centro de la pelvis) a 240 Hz. Cuadros clave de raíz: fin del backswing e impacto (optimizados) y los de
   *  preparación y terminación (raíz del FK por ángulos llevada dentro de la base); los intermedios ilustrativos (swing medio,
   *  pre-impacto) NO fijan la raíz. PCHIP por coordenada → proyección dentro de la base (margen) → la pelvis baja lo justo para que
   *  las dos piernas lleguen → entre el backswing y el impacto, la rodilla derecha no vuelve a flexionarse (la pelvis sube o baja lo
   *  justo) → en las abiertas, rodilla y cadera nunca por encima del máximo de Martin + 1 DE. */
  construirRaiz() {
    const tp = this.talonPelvis; if (!tp || !this.pies) { this.tablaRaiz = null; return; }
    const d = this.def, hz = 240, margen = tp.margen; const kB = this.kf.find((k) => k.id === "fin_backswing"), tBs = kB.t;
    // abducción: tope BLANDO (solo en el optimizador de los cuadros clave). Probé nudos extra para bajarla a mitad del swing: la
    // pelvis se aceleraba a ≈3 m/s y la abducción seguía por encima del tope; se deja la curva suave y se informa su z.
    const capR = tp.capRodilla, capC = tp.capCadera, capA = null; const EPS = 1e-3;
    const med = (t, r) => { const dd = this.dof(t); const a = this.antepieEn(t); const K = this.kin(dd, null, r, a); const c = K.P.centro_pelvis;
      return { K, rod: K.M.efectivo.rodilla_der_flex, cad: K.M.efectivo.cadera_der_flex, abd: K.M.efectivo.cadera_der_abd, exc: Math.max(K.M.excesoDer, K.M.excesoIzq), base: distBase(baseApoyo(K), c.x, c.z) }; };
    const rodImp = med(0, this.raicesKf.impacto).rod, rodBs = med(tBs, this.raicesKf.fin_backswing).rod;
    const enVentana = (t) => t > tBs + 1e-9 && t < -1e-9;
    // condición física + topes (+ monotonía de la rodilla dentro de la ventana, con la cota de la rodilla anterior)
    const viola = (t, e, rodPrev) => {
      let v = 0; if (e.exc > 0) v += e.exc * 100; if (e.base < margen - 1e-4) v += (margen - e.base) * 100;
      if (capR !== null && e.rod > capR + EPS) v += (e.rod - capR) / 5; if (capC !== null && e.cad > capC + EPS) v += (e.cad - capC) / 5; if (capA !== null && e.abd > capA + EPS) v += (e.abd - capA) / 5;
      if (enVentana(t)) { if (rodPrev !== undefined && e.rod > rodPrev + 0.02) v += (e.rod - rodPrev) / 5; if (e.rod < rodImp - 0.02) v += (rodImp - e.rod) / 5; }
      return v; };
    // raíz válida más cercana a r0 (rejilla gruesa → fina); si ninguna es válida, la de menor violación
    const cercana = (t, r0, rodPrev) => {
      let m = null; const probar = (r) => { const e = med(t, r); const v = viola(t, e, rodPrev); const c = v > 0 ? 1e3 + v : r.distanceTo(r0); if (!m || c < m.c) m = { c, r: r.clone(), v }; };
      probar(r0); if (m.v === 0) return m;
      for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) for (let l = -12; l <= 12; l++) probar(new Vector3(r0.x + i * 0.02, r0.y + j * 0.02, r0.z + l * 0.02));
      for (const paso of [0.005, 0.0015]) { const c = m.r.clone(); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) for (let l = -4; l <= 4; l++) probar(new Vector3(c.x + i * paso, c.y + j * paso, c.z + l * paso)); }
      return m; };
    // nudos: cuadros clave de raíz (fin del backswing e impacto, optimizados; el resto, la raíz válida más cercana a la del FK por ángulos)
    const nudos = this.kf.filter((k) => !["swing_medio", "pre_impacto"].includes(k.id)).map((k) => {
      if (this.raicesKf[k.id]) return { t: k.t, r: this.raicesKf[k.id].clone(), fijo: true };
      // preparación: raíz del FK por ángulos; terminación: se parte de la raíz del impacto (el peso sigue sobre los pies, sin hundirse)
      const r0 = k.t > 0 && this.raicesKf.impacto ? this.raicesKf.impacto.clone() : this.kin(this.dof(k.t), null, null).P.centro_pelvis.clone(); return { t: k.t, r: cercana(k.t, r0).r, fijo: false }; });
    let cx, cy, cz; const armar = () => { nudos.sort((a, b) => a.t - b.t); const ts = nudos.map((q) => q.t);
      cx = pchip(ts, nudos.map((q) => q.r.x)); cy = pchip(ts, nudos.map((q) => q.r.y)); cz = pchip(ts, nudos.map((q) => q.r.z)); };
    // nudos extra (máx. 3, separados ≥ 0,06 s) donde la curva suave pasa los topes de Martin que solo se arreglan moviendo la pelvis
    // en horizontal (abducción de cadera); el resto (alcance, monotonía, topes de rodilla y flexión de cadera) se corrige con la altura
    armar();
    if (capA !== null) for (let it = 0; it < 3; it++) { let peor = null;
      for (let t = d.t_inicio; t <= d.t_fin + 1e-9; t += 1 / hz) { const e = med(t, new Vector3(cx(t), cy(t), cz(t))); const v = e.abd - capA;
        if (v > EPS && (!peor || v > peor.v) && nudos.every((q) => Math.abs(q.t - t) >= 0.06)) peor = { t, v }; }
      if (!peor) break;
      const prev = nudos.filter((q) => q.t < peor.t && q.t >= tBs - 1e-9).sort((a, b) => b.t - a.t)[0];
      const rp = enVentana(peor.t) ? (prev ? med(prev.t, prev.r).rod : rodBs) : undefined;
      const c = cercana(peor.t, new Vector3(cx(peor.t), cy(peor.t), cz(peor.t)), rp); if (c.v > 0) break;
      nudos.push({ t: peor.t, r: c.r, fijo: false }); armar(); }
    // muestreo: PCHIP por coordenada → proyección dentro de la base → la pelvis baja lo justo para que las dos piernas lleguen →
    // dentro de la ventana backswing→impacto la rodilla derecha no vuelve a flexionarse (la pelvis sube o baja lo justo) → topes de Martin
    const n = Math.round((d.t_fin - d.t_inicio) * hz) + 1; const p = []; let minRod = rodBs; this.ajustesRaiz = { nudos: nudos.filter((q) => !q.fijo).length, bajar: 0, monotonia: 0, tope: 0, proyeccion: 0 };
    const conY = (r, y) => new Vector3(r.x, y, r.z);
    for (let i = 0; i < n; i++) {
      const t = d.t_inicio + i / hz; const r = new Vector3(cx(t), cy(t), cz(t)); let e = med(t, r);
      if (e.base < margen) { const [x, z] = proyectarBase(baseApoyo(e.K), r.x, r.z, margen + 0.0005); r.x = x; r.z = z; e = med(t, r); this.ajustesRaiz.proyeccion++; }
      if (e.exc > 0) { let lo = 0.3, hi = r.y; for (let j = 0; j < 25; j++) { const m = (lo + hi) / 2; if (med(t, conY(r, m)).exc > 0) hi = m; else lo = m; } r.y = lo; e = med(t, r); this.ajustesRaiz.bajar++; }
      const yMax = (() => { let lo = r.y, hi = r.y + 0.4; if (med(t, conY(r, hi)).exc <= 0) return hi; for (let j = 0; j < 25; j++) { const m = (lo + hi) / 2; if (med(t, conY(r, m)).exc > 0) hi = m; else lo = m; } return lo; })();
      const subirHasta = (cond) => { if (cond(e)) return false; if (!cond(med(t, conY(r, yMax)))) { r.y = yMax; e = med(t, r); return true; }
        let lo = r.y, hi = yMax; for (let j = 0; j < 25; j++) { const m = (lo + hi) / 2; if (cond(med(t, conY(r, m)))) hi = m; else lo = m; } r.y = hi; e = med(t, r); return true; };
      if (enVentana(t)) {
        if (e.rod > minRod + 1e-3 && subirHasta((q) => q.rod <= minRod + 1e-3)) this.ajustesRaiz.monotonia++;
        if (e.rod < rodImp - 1e-3) { let lo = 0.3, hi = r.y; for (let j = 0; j < 25; j++) { const m = (lo + hi) / 2; if (med(t, conY(r, m)).rod >= rodImp - 1e-3) lo = m; else hi = m; } r.y = lo; e = med(t, r); this.ajustesRaiz.monotonia++; }
        minRod = Math.min(minRod, e.rod);
      }
      if (((capR !== null && e.rod > capR + EPS) || (capC !== null && e.cad > capC + EPS)) && subirHasta((q) => (capR === null || q.rod <= capR + EPS) && (capC === null || q.cad <= capC + EPS))) this.ajustesRaiz.tope++;
      p.push(r);
    }
    this.tablaRaiz = { t0: d.t_inicio, hz, p };
  }
  /** En variantes con ventana de altura ilustrativa y DOF ilustrativo (defensivo): acerca la altura del impacto al centro de la ventana. */
  resolverAlturaIlustrativa() {
    const al = this.alturaVentana(); const aj = al?.ajustar; if (!aj) return null;
    const k = this.kf.find((x) => x.id === aj.kf); const base = k.pose[aj.dof]?.v ?? 0; const obj = (al.min + al.max) / 2;
    const alt = () => { const kk = this.kin(this.dof(k.t)); return (kk.raqueta.centro.y - kk.P.cadera_der.y) * 100; };
    let mejor = { e: 1e9, v: base };
    for (let v = base - 60; v <= base + 40; v += 1) { k.pose[aj.dof] = { v, tipo: ORIGEN.ILUS, fila: null, nota: "" }; this.prepararCurvas(); const e = Math.abs(alt() - obj); if (e < mejor.e) mejor = { e, v }; }
    k.pose[aj.dof] = { v: mejor.v, tipo: ORIGEN.ILUS, fila: null, nota: `ilustrativo: ajustado a ${mejor.v.toFixed(0)}° para que el impacto quede cerca de la cadera (ventana ${al.min} a +${al.max} cm)` };
    this.prepararCurvas();
    return { dof: aj.dof, de: base, a: mejor.v, alturaCm: alt() };
  }
  alturaVentana() {
    const es = this.variante("estancia"), em = this.variante("empunadura");
    if (es?.altura?.ajustar) return es.altura;     // defensivo manda
    return em?.altura || es?.altura || null;
  }
  /** Paso 4 (v0.6, 5.ª revisión): comprobaciones (no mueven nada). estado:
   *  verde |z| ≤ 1 (o dentro de un rango publicado) · ambar 1 < |z| ≤ 2 o fuera de un rango publicado · rojo |z| > 2, solo filas con DE
   *  del conjunto activo · violeta = otro estudio o población (nunca rojo) · sinde = objetivo sin DE · gris = ilustrativo, derivado o
   *  sin dato (se lista una vez por pose y no cuenta) · ajuste = ajuste por alcance (se cuenta aparte). */
  poblacion(id) { return this.def.poblaciones?.[id] || id || "—"; }
  /** v0.7: máximo en la VENTANA DE APOYO (de inicio a impacto, 6.ª revisión); con todo = true, en toda la animación */
  maximoAnimacion(o, todo = false) {
    let m = { v: -Infinity, t: null };
    for (const s of this.muestras) { if (!todo && s.t > 1e-9) continue; const v = o.tipo === "efectivo" ? s.ef[o.clave] : GEOM[o.geom](s.P); if (v > m.v) m = { v, t: s.t }; }
    return m;
  }
  /** v0.7: máximo, mínimo o rango de un ángulo efectivo de la cadera derecha en la ventana de apoyo (inicio → impacto) o después del impacto */
  extremoVentana(clave, tipo, despues = false) {
    let mx = { v: -Infinity, t: null }, mn = { v: Infinity, t: null };
    for (const s of this.muestras) { if (despues ? s.t <= 1e-9 : s.t > 1e-9) continue; const v = s.ef[clave]; if (v > mx.v) mx = { v, t: s.t }; if (v < mn.v) mn = { v, t: s.t }; }
    return tipo === "max" ? mx : tipo === "min" ? mn : { v: mx.v - mn.v, t: null, max: mx, min: mn };
  }
  comprobarBlandas() {
    const out = []; const ef = this.variante("efecto"), es = this.variante("estancia"), di = this.variante("direccion");
    const kI = this.kin(this.dof(0)), P = kI.P; const ANS = this.sel.estancia === "neutra_ataque";
    const zEst = (z) => (Math.abs(z) <= 1 ? "verde" : Math.abs(z) <= 2 ? "ambar" : "rojo");
    const delta = (v, lo, hi) => (v < lo ? v - lo : v > hi ? v - hi : 0);
    const f1 = (x) => x.toFixed(1).replace(".", ",");
    const tp = this.talonPelvis; const t = this.def.talon_pelvis;
    // 1) conjunto activo (z) — v0.7: los máximos de Martin se comparan con el máximo de la VENTANA DE APOYO (inicio → impacto)
    for (const it0 of tp?.items || []) {
      let it = it0, extra = "";
      if (it.max_animacion) { const m = this.maximoAnimacion(it); it = { ...it, v: m.v, z: it.de ? (m.v - it.media) / it.de : null }; extra = `máximo de la ventana de apoyo, inicio → impacto (t = ${m.t.toFixed(3).replace(".", ",")} s) · `; }
      if (it.z !== null && Math.abs(it.z) > 1 && tp.etapa === "sin_solucion") extra += "sin solución física con todas las filas dentro de ±1 DE: compromiso Σz² (mínimos cuadrados) · ";
      if (it.z !== null) out.push({ id: it.id, nombre: it.nombre, v: it.v, u: "°", media: it.media, de: it.de, z: it.z, min: it.media - it.de, max: it.media + it.de, estado: it.comparacion ? "violeta" : zEst(it.z), poblacion: this.poblacion(it.poblacion), texto: extra + (it.nota ? it.nota + " · " : "") + (it.comparacion ? tp.textoComparacion : `fila del conjunto activo (${tp.conjunto}); el optimizador la mueve hasta ±1 DE`), filas: [it.fila] });
      else if (it.rango) { const dentro = it.v >= it.rango[0] && it.v <= it.rango[1];
        out.push({ id: it.id, nombre: it.nombre, v: it.v, u: "°", min: it.rango[0], max: it.rango[1], estado: dentro ? "verde" : "ambar", fueraRango: !dentro, poblacion: this.poblacion(it.poblacion), texto: `${it.nota}: ${dentro ? "dentro del rango publicado" : "fuera del rango publicado"}`, filas: [it.fila, "rodilla_flexion_max"] }); }
      else out.push({ id: it.id, nombre: it.nombre, v: it.v, u: "°", estado: "gris", texto: it.nota, filas: [] });
    }
    // 1b) v0.7: tabla 2 de Martin 2020 (máximos, mínimos y rangos de la cadera derecha) en la VENTANA DE APOYO (inicio → impacto).
    //     En AOS/DOS se aplican (z con color); las dos que ya son filas del conjunto activo (flexión y abducción máx.) no se repiten.
    //     En ANS se muestran en violeta (otro protocolo: carrera previa). Después del impacto, gris.
    const ma = es?.martin_apoyo || [], filasCA = new Set((tp?.items || []).map((i) => i.fila)), ft = (x) => x.toFixed(3).replace(".", ",");
    for (const r of ma) { if (!ANS && filasCA.has(r.fila)) continue;
      const e = this.extremoVentana(r.clave, r.tipo), z = (e.v - r.media) / r.de;
      const cuando = r.tipo === "rango" ? `máx. ${f1(e.max.v)}° (t = ${ft(e.max.t)} s) − mín. ${f1(e.min.v)}° (t = ${ft(e.min.t)} s)` : `t = ${ft(e.t)} s`;
      const rotN = r.clave === "cadera_der_rot" ? " · la rotación depende de la torsión rodilla–pie (≤ 30°, ilustrativa) y de la dirección del pie (ilustrativa)" : "";
      out.push({ id: r.id, nombre: r.nombre, v: e.v, u: "°", media: r.media, de: r.de, z, min: r.media - r.de, max: r.media + r.de, estado: ANS ? "violeta" : zEst(z), poblacion: this.poblacion(r.poblacion),
        texto: `Martin 2020, tabla 2: ${r.media} ± ${r.de}° · ventana de apoyo, ${cuando}${rotN}` + (ANS ? " · ANS: Martin 2020 usa carrera previa y bola de espuma fija (otro protocolo que Elliott 1989b): solo comparación" : ""), filas: [r.fila] }); }
    if (ma.length && this.muestras?.some((m) => m.t > 1e-9)) { const d = (c) => this.extremoVentana(c, "rango", true);
      const fl = d("cadera_der_flex"), ab = d("cadera_der_abd"), ro = d("cadera_der_rot"), g = (x) => `${f1(x.min.v)} a ${f1(x.max.v)}°`;
      out.push({ id: "post_impacto", nombre: "Cadera derecha después del impacto (terminación)", v: ab.max.v, u: "°", estado: "gris", texto: `fuera de la ventana de apoyo de Martin 2020: sin comparación · flexión ${g(fl)} · abducción ${g(ab)} · rotación externa ${g(ro)}`, filas: [] }); }
    if (tp && !tp.aplica) out.push({ id: "rodI", nombre: "Rodilla izquierda (IK)", v: GEOM.flex_rodilla_izq(P), u: "°", estado: "gris", texto: "sin dato verificado en las estancias abiertas (Elliott 1989b es drive parado; Martin 2021 solo mide la pierna derecha)", filas: [] });
    // 2) pendiente de la raqueta: objetivo sin DE (solo DOF sin dato)
    const rt = this.resultadoRestricciones?.[0];
    if (rt) { const mv = rt.movidos; const pz = [];
      if (mv) { if (mv.pron[1] !== mv.pron[0]) pz.push(`pronación pre-impacto ${mv.pron[0].toFixed(0)}→${mv.pron[1].toFixed(0)}°`); if (mv.desvPre[1] !== mv.desvPre[0]) pz.push(`desviación radial pre-impacto ${mv.desvPre[1].toFixed(0)}°`);
        if (mv.desvImp[1] !== mv.desvImp[0]) pz.push(`desviación radial al impacto ${mv.desvImp[1].toFixed(0)}°`); if (mv.abdPre[1] !== mv.abdPre[0]) pz.push(`abducción del hombro pre-impacto ${mv.abdPre[0].toFixed(0)}→${mv.abdPre[1].toFixed(0)}° (etapa 2)`); }
      out.push({ id: "pendiente", nombre: "Pendiente de la raqueta al impacto (objetivo)", v: rt.logrado, u: "°", ref: rt.grados, delta: rt.logrado - rt.grados, estado: "sinde", cumple: rt.ok,
        texto: `${rt.insignia || "sin DE"} · ${rt.ok ? "objetivo alcanzado (±2°)" : "NO SE ALCANZA"} · solo DOF sin dato${pz.length ? ": " + pz.join(", ") : ""}; el codo queda en la media de su fila`, filas: [rt.ref] }); }
    // 3) punto de impacto, dirección, lateral, altura, ancho
    const pi = ef?.punto_impacto;
    if (pi) {
      const v = kI.raqueta.centro.z - P.pie_izq.z;
      if (!ANS) out.push({ id: "delante", nombre: "Punto de impacto delante del pie izquierdo", v, u: "m", estado: "gris", texto: "en las estancias abiertas no hay un «pie adelantado» definido: sin dato verificado (la ventana es de la neutra)", filas: [pi.ref] });
      else out.push({ id: "delante", nombre: "Punto de impacto delante del pie izquierdo (punta)", v, u: "m", min: pi.min, max: pi.max, estado: "violeta", delta: delta(v, pi.min, pi.max), poblacion: "aficionados parados (Caprioli 2024) a approach de alto rendimiento (Elliott y Marsh 1989)", texto: pi.texto + " · cruza estudios y poblaciones: insignia", filas: [pi.ref], fuentes: pi.ref2 ? [pi.ref2.fuente] : [] });
    }
    if (di?.id === "paralelo") {
      const vale = !di.solo_estancia || di.solo_estancia.includes(this.sel.estancia);
      out.push({ id: "dir", nombre: "Paralelo vs. cruzado (pie delantero)", v: vale ? -(di.pie_izq_dz || 0) : 0, u: "m", ref: vale ? -0.17 : undefined, delta: vale ? -(di.pie_izq_dz || 0) + 0.17 : undefined, estado: vale ? "sinde" : "gris", texto: vale ? "−17 cm respecto al cruzado (Elliott 1989b, sin DE): objetivo, logrado adelantando la marca del pie izquierdo; los +14 cm respecto al hombro no se modelan" : "solo en ANS (protocolo de Elliott 1989b); en las abiertas el paralelo solo cambia la dirección de la bola", filas: [di.ref_extra] });
    }
    const lat = es?.lateral; if (lat && this.bola) {
      const v = Math.abs(this.bola.pImp.x - P.pie_izq.x) * 100, k = lat.escala || 1;
      const lo = lat.cm !== undefined ? lat.cm - lat.de : lat.min * k, hi = lat.cm !== undefined ? lat.cm + lat.de : lat.max * k;
      const obs = lat.observado ? ` · rango observado ${lat.observado[0]}–${lat.observado[1]} cm: ${v >= lat.observado[0] && v <= lat.observado[1] ? "dentro" : "fuera"}` : "";
      out.push({ id: "lateral", nombre: "Distancia lateral bola–punta del pie izquierdo", v, u: "cm", min: lo, max: hi, estado: "violeta", delta: delta(v, lo, hi), poblacion: this.poblacion(lat.poblacion), texto: lat.texto + obs + " · modelo de élite: solo comparación", filas: [lat.ref] });
    }
    const al = this.alturaVentana(); { const v = (this.impacto.centro.y - this.impacto.P.cadera_der.y) * 100; const N = "Altura del impacto sobre la cadera";
      if (!al) out.push({ id: "altura", nombre: N, v, u: "cm", estado: "gris", texto: "sin ventana", filas: [] });
      else if (al.ilustrativo) out.push({ id: "altura", nombre: N, v, u: "cm", min: al.min, max: al.max, estado: "gris", texto: al.texto + ` · ventana ilustrativa: ${v >= al.min && v <= al.max ? "dentro" : "fuera"}`, filas: al.refs || [] });
      else if (al.objetivo_aprox !== undefined) out.push({ id: "altura", nombre: N + " (objetivo)", v, u: "cm", ref: al.objetivo_aprox, delta: v - al.objetivo_aprox, estado: "sinde", poblacion: this.poblacion(al.poblacion), texto: al.texto, filas: al.refs || [] });
      else {
        out.push({ id: "altura", nombre: N + " (objetivo ≥ +6 cm)", v, u: "cm", min: al.objetivo_min, max: null, estado: "sinde", cumple: v >= al.objetivo_min, delta: Math.min(0, v - al.objetivo_min), poblacion: this.poblacion(al.poblacion), texto: `${al.texto}: ${v >= al.objetivo_min ? "cumple" : "no cumple"}`, filas: al.refs || [] });
        if (al.comparacion_max !== undefined) out.push({ id: "altura51", nombre: "Altura del impacto vs. ≈ +51 cm (hombro)", v, u: "cm", ref: al.comparacion_max, delta: v - al.comparacion_max, estado: "violeta", poblacion: this.poblacion(al.poblacion_max), texto: al.texto_max, filas: ["alturas_antropometricas_winter", "impacto_altura_protocolo_martin2020"] });
      } }
    const A = es?.ancho; let zChoi = null; if (A) { const v = Math.hypot(P.tobillo_izq.x - P.tobillo_der.x, P.tobillo_izq.z - P.tobillo_der.z) * 100;
      let wMin = Infinity, wMax = -Infinity; for (const m of this.muestras || []) if (m.t <= 1e-9) { const w = Math.hypot(m.P.tobillo_izq.x - m.P.tobillo_der.x, m.P.tobillo_izq.z - m.P.tobillo_der.z) * 100; wMin = Math.min(wMin, w); wMax = Math.max(wMax, w); }
      this.anchoVentana = { min: wMin, max: wMax };
      const med = ` Medido de tobillo a tobillo (Choi y Kim 2005 no indica el punto de medida). Ventana de apoyo (inicio → impacto): ${f1(wMin)}–${f1(wMax)} cm.`;
      if (A.sin_dato) out.push({ id: "ancho", nombre: "Ancho de estancia (tobillo–tobillo, al impacto)", v, u: "cm", estado: "gris", texto: A.texto + "." + med, filas: [] });
      else { zChoi = (v - A.cm) / A.de; out.push({ id: "ancho", nombre: "Ancho de estancia (tobillo–tobillo, al impacto)", v, u: "cm", media: A.cm, de: A.de, z: zChoi, min: A.cm - A.de, max: A.cm + A.de, estado: "violeta", delta: delta(v, A.cm - A.de, A.cm + A.de), poblacion: this.poblacion(A.poblacion), texto: A.texto + `. Insignia de Choi y Kim 2005: z ${fmtZ(zChoi)}.` + med, filas: [A.ref] }); }
    }
    if (tp?.estrechar && tp.etapa === "estrechar_abd") out.push({ id: "alcance", nombre: "Estancia estrechada por la abducción de cadera", v: tp.estrechar * 100, u: "cm", estado: "ajuste", z: zChoi,
      texto: `estancia estrechada ${(tp.estrechar * 100).toFixed(0)} cm por la línea entre los pies: la abducción máxima en la ventana de apoyo pasaba de Martin 2020 + 2 DE (${f1(this.estrechamientoAbd?.inicial ?? 0)}° > ${f1(this.estrechamientoAbd?.umbral ?? 0)}°); como mucho Choi − 1 DE (63 cm)${zChoi !== null ? ` · ancho z ${fmtZ(zChoi)} frente a Choi y Kim 2005` : ""}`, filas: ["ancho_estancia_abierta"] });
    else if (tp?.estrechar) out.push({ id: "alcance", nombre: "Ajuste por alcance (estancia estrechada)", v: tp.estrechar * 100, u: "cm", estado: "ajuste", z: zChoi,
      texto: `estancia estrechada ${(tp.estrechar * 100).toFixed(0)} cm por la línea entre los pies: con la pelvis dentro de la base y las filas del conjunto activo dentro de ±1 DE las piernas no llegaban${zChoi !== null ? ` · ancho z ${fmtZ(zChoi)} frente a Choi y Kim 2005 (aceptable hasta 2 DE ≈ 22 cm de estrechamiento)` : ""}${tp.etapa === "mas_alla" ? " · MÁS ALLÁ de 2 DE de Choi: se marca" : ""}`, filas: zChoi !== null ? ["ancho_estancia_abierta"] : [] });
    if (tp?.antepie) out.push({ id: "antepie", nombre: "Pie izquierdo sobre el antepié al impacto (ilustrativo)", v: tp.antepie * 100, u: "cm", estado: "ajuste", texto: `opción ilustrativa (5.ª revisión): el tobillo izquierdo sube ${(tp.antepie * 100).toFixed(0)} cm entre el backswing y el impacto (talón despegado, apoyo en el antepié); sin dato`, filas: [] });
    // 4) pelvis: velocidad de la cadera derecha (violeta) y desplazamiento hacia la red (cualitativo)
    if (this.velCadera) { const vc = this.velCadera;
      out.push({ id: "vel_cadera", nombre: "Velocidad pico de la cadera derecha (backswing → impacto)", v: vc.horiz, u: "m/s", min: 1.4, max: 1.5, estado: "violeta", delta: delta(vc.horiz, 1.4, 1.5), poblacion: "élite (Landlinger 2010a) · alto rendimiento (Pedro 2026)",
        texto: `centro articular de la cadera derecha: pico horizontal ${f1(vc.horiz)} m/s (3D ${f1(vc.d3)} m/s) a t = ${vc.t.toFixed(3).replace(".", ",")} s · Landlinger 2010a: 1,4–1,5 m/s (pico horizontal, élite) · Pedro 2026: ≈0,5 m/s casi constante (lectura de figura) · otros estudios y poblaciones: insignia`, filas: ["cadera_vel_lineal_pico_landlinger", "cadera_vel_lineal_pedro2026"] });
      out.push({ id: "pelvis_red", nombre: "Desplazamiento de la pelvis hacia la red (backswing → impacto)", v: vc.dzPelvis * 100, u: "cm", ref: 0, estado: "sinde", cumple: vc.dzPelvis >= -0.005,
        texto: `comprobación cualitativa: no debe ser negativo («la pierna trasera inicia el avance de la cadera», Landlinger 2010a) · ${vc.dzPelvis >= -0.005 ? "cumple" : "NO cumple"} · sin rango numérico (el 0,05–0,16 m de la v0.5 se retiró: salía de la velocidad del centro articular, que incluye el giro)`, filas: ["cadera_vel_lineal_pico_landlinger"] }); }
    // 5) objetivos sin DE y elementos ilustrativos
    const kB = this.kf.find((k) => k.id === "fin_backswing");
    // v0.7 (6.ª revisión): el «≈10° atrás» de Elliott 1989b es 2D en el plano sagital de la PISTA → se compara con ese ángulo geométrico
    const PB = this.kin(this.dof(kB.t), null, this.raicesKf?.fin_backswing).P, sagB = GEOM.incl_sagital_pista(PB), sagI = GEOM.incl_sagital_pista(P);
    const TE = this.def.tronco_e89_bs || { media: -9.7, de: 5.7 };
    if (!ANS) { const z = (sagB - TE.media) / TE.de;
      out.push({ id: "trs_bs", nombre: "Inclinación del tronco en el plano sagital de la pista · fin del backswing", v: sagB, u: "°", media: TE.media, de: TE.de, z, min: TE.media - TE.de, max: TE.media + TE.de, estado: "violeta", poblacion: this.poblacion("elliott1989b_gm"),
        texto: `Elliott 1989b Gm ${TE.media} ± ${TE.de}° (2D, plano sagital de la pista; drive parado): en las abiertas, otro protocolo → insignia · z ${fmtZ(z)}`, filas: ["tronco_inclinacion_e89"] }); }
    { const lo = 1.3, hi = 11.3, ref = 6.3, z = (sagI - ref) / ((hi - lo) / 2);
      out.push({ id: "trs_imp", nombre: "Inclinación del tronco en el plano sagital de la pista · impacto", v: sagI, u: "°", min: lo, max: hi, z, zIlustrativa: true, estado: "ambar", signoDudoso: true, poblacion: this.poblacion("elliott1989b_gm"),
        texto: `«4–6° adelante» (Elliott 1989b, sin DE; signo poco claro) → ventana ilustrativa ${f1(lo)}–${f1(hi)}° (centro ${f1(ref)}°): siempre ámbar por el signo dudoso, nunca rojo · ${sagI >= lo && sagI <= hi ? "dentro" : "fuera"} de la ventana · z ilustrativa ${fmtZ(z)}`, filas: ["tronco_inclinacion_e89"] }); }
    { let lat = { v: 0, t: 0 }; for (const m of this.muestras || []) { const a = GEOM.incl_lateral_pista(m.P); if (Math.abs(a) > Math.abs(lat.v)) lat = { v: a, t: m.t }; } this.latMax = lat;
      const LM = this.def.apoyo?.tronco_lateral_max ?? 15;
      out.push({ id: "incl_lat", nombre: "Inclinación lateral del tronco, plano frontal de la pista", v: GEOM.incl_lateral_pista(PB), v2: GEOM.incl_lateral_pista(P), u: "°", min: -LM, max: LM, estado: "gris",
        texto: `sin dato verificado: límite ilustrativo ±${LM}° (6.ª revisión) · fin del backswing ${f1(GEOM.incl_lateral_pista(PB))}°, impacto ${f1(GEOM.incl_lateral_pista(P))}°, máx. |${f1(lat.v)}|° en toda la animación (t = ${lat.t.toFixed(3).replace(".", ",")} s)${Math.abs(lat.v) > LM + 0.05 ? " · PASA del límite fuera de los cuadros clave" : ""}`, filas: [] }); }
    out.push({ id: "tronco_flex", nombre: "Flexión propia del tronco (DOF del modelo)", v: this.dof(kB.t).tronco_flex, v2: this.dof(0).tronco_flex, u: "°", estado: "gris", texto: "ilustrativa: en el fin del backswing la elige el optimizador (para la cadera tronco–muslo y la inclinación sagital de la pista, con la lateral ≤ ±15°); al impacto solo se mueve si la lateral pasa del límite · sin fuente propia (no es el ángulo de Elliott)", filas: [] });
    if (tp) { const tb = this.tobilloDer, gm = this.giroPieMax ? this.giroPieMax(tp.talon) : null;
      out.push({ id: "talon", nombre: "Talón derecho elevado y giro del pie (calculado)", v: tp.talon, u: "°", min: t.talon_grados[0], max: t.talon_grados[1], estado: "gris",
        texto: `${t.texto_talon} · dirección del pie: ${f1(this.aperturaPie || 0)}° respecto a la FK del fin del backswing (ilustrativa; + = punta hacia la red, menos rotación externa de cadera)${gm !== null ? ` · giro del pie del inicio al impacto ≤ ±${f1(gm)}°` : ""}${tb ? ` · tobillo derecho: desplazamiento horizontal máx. ${f1(tb.d * 100)} cm (≤ ${f1((this.def.apoyo?.tobillo_der_max_m ?? 0.03) * 100)} cm, ilustrativo)` : ""} · barrido del talón: sin fuente → ilustrativo`, filas: [] }); }
    return out;
  }
  /** Restricciones físicas (las únicas duras): se comprueban cuadro a cuadro sobre toda la animación (240 Hz). */
  comprobarFisicas() {
    const s = this.muestras; const kB = this.kf.find((k) => k.id === "fin_backswing"); const tp = this.talonPelvis; const mg = tp?.margen ?? 0.02;
    const p0 = s[0].P.pie_der, v0 = s[0].piv; let arrastre = 0, punta = 0, suelo = 1e9, izq = 0, exD = -1, exI = -1, base = { d: 1e9, t: 0 }, reflex = { d: 0, t: null }, minR = Infinity;
    for (const m of s) { arrastre = Math.max(arrastre, m.piv.distanceTo(v0)); punta = Math.max(punta, m.P.pie_der.distanceTo(p0)); suelo = Math.min(suelo, m.P.pie_der.y, m.P.talon_der.y, m.P.tobillo_der.y, m.P.pie_izq.y, m.P.talon_izq.y, m.P.tobillo_izq.y);
      izq = Math.max(izq, m.P.tobillo_izq.distanceTo(m.objIzq)); exD = Math.max(exD, m.exD); exI = Math.max(exI, m.exI);
      if (m.base < base.d) base = { d: m.base, t: m.t };
      if (m.t >= kB.t - 1e-9 && m.t <= 1e-9) { const r = m.ef.rodilla_der_flex; if (minR < Infinity && r - minR > reflex.d) reflex = { d: r - minR, t: m.t }; minR = Math.min(minR, r); } }
    const mm = (x) => (x * 1000).toFixed(1).replace(".", ",");
    // v0.7: tobillo derecho casi quieto del inicio al impacto (≤ 3 cm en horizontal, ilustrativo) y límites pasivos de Roaas y Andersson 1982
    const ap = this.def.apoyo || {}, lim = ap.tobillo_der_max_m ?? 0.03, ro = ap.roaas || { ext_max: 35, abd_max: 55 };
    const aB = this.muestraEn(kB.t).P.tobillo_der; let tob = { d: 0, t: null }, ext = { v: -Infinity, t: null }, abd = { v: -Infinity, t: null };
    for (const m of s) { if (m.t <= 1e-9) { const d = Math.hypot(m.P.tobillo_der.x - aB.x, m.P.tobillo_der.z - aB.z); if (d > tob.d) tob = { d, t: m.t }; }
      if (-m.ef.cadera_der_flex > ext.v) ext = { v: -m.ef.cadera_der_flex, t: m.t }; if (m.ef.cadera_der_abd > abd.v) abd = { v: m.ef.cadera_der_abd, t: m.t }; }
    this.tobilloDer = tob; this.roaasMed = { ext, abd };
    const f1 = (x) => x.toFixed(1).replace(".", ","), ft = (t) => t.toFixed(3).replace(".", ",");
    return [
      { id: "tobillo_der", n: `Tobillo derecho casi quieto del inicio al impacto (≤ ${(lim * 100).toFixed(0)} cm en horizontal, ilustrativo)`, ok: tob.d <= lim + 0.0005, t: `desplazamiento horizontal máx. ${f1(tob.d * 100)} cm respecto al fin del backswing (t = ${ft(tob.t ?? 0)} s); el pie gira levantando el talón, sin barrer el suelo` },
      { id: "roaas", n: `Cadera dentro de su rango pasivo (extensión ≤ ${ro.ext_max}°, abducción ≤ ${ro.abd_max}°; Roaas y Andersson 1982), toda la animación`, ok: ext.v <= ro.ext_max + 1e-6 && abd.v <= ro.abd_max + 1e-6, t: `extensión máx. ${f1(Math.max(0, ext.v))}° (t = ${ft(ext.t)} s) · abducción máx. ${f1(abd.v)}° (t = ${ft(abd.t)} s)` },
      { id: "pivote", n: "Pie derecho plantado (metatarsianos fijos, sin arrastre)", ok: arrastre < 0.001, t: `pivote ${mm(arrastre)} mm; gira sobre la bola del pie (punta ±${(punta * 1000).toFixed(0)} mm)` },
      { id: "pie_izq", n: "Pie izquierdo en su marca, sin flotar (toda la animación)", ok: izq < 0.002 && exI <= 1e-6, t: exI <= 1e-6 ? `la pierna llega en todos los cuadros (desplazamiento máx. ${mm(izq)} mm${tp?.antepie ? `; antepié ilustrativo ${(tp.antepie * 100).toFixed(0)} cm al impacto` : ""})` : `no llega: faltan ${(exI * 100).toFixed(1)} cm` },
      { id: "pierna_der", n: "Pierna derecha llega a su pie (IK, toda la animación)", ok: exD <= 1e-6, t: exD <= 1e-6 ? "llega en todos los cuadros" : `no llega: faltan ${(exD * 100).toFixed(1)} cm` },
      { id: "pelvis_base", n: `Centro de la pelvis dentro de la base de apoyo (margen ${(mg * 100).toFixed(0)} cm, todos los cuadros)`, ok: base.d >= mg - 0.001, t: `distancia mínima al borde ${(base.d * 100).toFixed(1).replace(".", ",")} cm (t = ${base.t.toFixed(3).replace(".", ",")} s)${base.d < 0 ? " · FUERA" : ""}` },
      { id: "rodilla_monotona", n: "Rodilla derecha sin volver a flexionarse (fin del backswing → impacto)", ok: reflex.d <= 0.05, t: reflex.d <= 0.05 ? "extensión monótona" : `se vuelve a flexionar ${reflex.d.toFixed(1)}° (t = ${reflex.t.toFixed(3)} s)` },
      { id: "suelo", n: "Sin atravesar el suelo", ok: suelo > -0.002, t: `punto más bajo de los pies ${(suelo * 100).toFixed(1)} cm` },
      { id: "raqueta", n: "Raqueta y brazo con su cinemática", ok: true, t: "cadena rígida hombro–codo–muñeca–raqueta" }];
  }
  /** distancia anteroposterior (m) del centro de la raqueta al impacto respecto al tobillo izquierdo (pie adelantado). */
  medirDelante() { const k = this.kin(this.dof(0)); return k.raqueta.centro.z - k.P.pie_izq.z; }
  /** distancia lateral (m) de la bola al eje anteroposterior que pasa por la punta del pie izquierdo. */
  medirLateral() { const k = this.kin(this.dof(0)); return Math.abs(this.bola.pImp.x - k.P.pie_izq.x); }

  muestrear(hz = 240) {
    const d = this.def; this.hz = hz;
    // trayectoria de la raqueta e impacto (sin mirada, para no depender de la bola); v0.6: cada muestra guarda la IK y la base de apoyo
    this.muestras = []; const n = Math.round((d.t_fin - d.t_inicio) * hz) + 1;
    for (let i = 0; i < n; i++) { const t = d.t_inicio + i / hz;
      const k = this.kin(this.dof(t)); const c = k.P.centro_pelvis;
      this.muestras.push({ t, raqueta: k.raqueta.centro.clone(), P: k.P, piv: k.M.pivoteDer, ef: { ...k.M.efectivo }, torsion: k.M.torsionPie, exD: k.M.excesoDer, exI: k.M.excesoIzq, objIzq: k.M.objetivoPieIzq, base: distBase(baseApoyo(k), c.x, c.z) });
    }
    const imp = this.kin(this.dof(0));
    this.impacto = { centro: imp.raqueta.centro.clone(), normal: imp.raqueta.normal.clone(), P: imp.P };
    // velocidad del centro articular de la cadera derecha entre el fin del backswing y el impacto
    const kB = this.kf.find((k) => k.id === "fin_backswing");
    if (kB) { let vc = { horiz: 0, d3: 0, t: null };
      for (let i = 1; i < this.muestras.length; i++) { const a = this.muestras[i - 1], b = this.muestras[i]; if (b.t < kB.t - 1e-9 || b.t > 1e-9) continue;
        const dv = b.P.cadera_der.clone().sub(a.P.cadera_der).multiplyScalar(hz); const h = Math.hypot(dv.x, dv.z); if (h > vc.horiz) vc = { horiz: h, d3: dv.length(), t: b.t }; }
      vc.dzPelvis = this.muestraEn(0).P.centro_pelvis.z - this.muestraEn(kB.t).P.centro_pelvis.z; this.velCadera = vc; }
    this.prepararBola();
    this.fisicas = this.comprobarFisicas(); // primero: deja medidos el tobillo derecho y los límites de Roaas para las blandas
    this.blandas = this.comprobarBlandas();
  }

  muestraEn(t) { const i = Math.round((t - this.def.t_inicio) * this.hz); return this.muestras[Math.max(0, Math.min(this.muestras.length - 1, i))]; }

  prepararBola() {
    const ef = this.variante("efecto"); const n = this.impacto.normal.clone();
    if (n.z < 0) n.negate();
    const pImp = this.impacto.centro.clone().addScaledVector(n, RADIO_BOLA + 0.012);
    // llegada ILUSTRATIVA: bote 6 m delante, 0,40 s antes del impacto
    const tb = -0.40, B = new Vector3(pImp.x + 0.5, RADIO_BOLA, pImp.z + 6.0);
    const T = -tb; const v1 = pImp.clone().sub(B).divideScalar(T); v1.y += 0.5 * g * T; // tras el bote
    const v0 = v1.clone(); v0.y = -v1.y / 0.75; // antes del bote (restitución ilustrativa)
    const sal = (valor(ef?.bola?.salida_grados ?? 8).v) * Math.PI / 180, vel = 24; // salida ILUSTRATIVA
    const ang = valor(this.variante("direccion")?.bola_dir_grados ?? 10).v * Math.PI / 180;
    const dir = new Vector3(Math.sin(ang), 0, Math.cos(ang));
    const vOut = dir.multiplyScalar(vel * Math.cos(sal)); vOut.y = vel * Math.sin(sal);
    this.bola = { pImp, B, tb, v0, v1, vOut, efecto: ef?.bola?.efecto, rpm: valor(ef?.bola?.rpm ?? 0).v };
  }
  bolaEn(t) {
    const b = this.bola; if (!b) return null;
    if (t < b.tb) { const s = t - b.tb; return b.B.clone().addScaledVector(b.v0, s).add(new Vector3(0, -0.5 * g * s * s, 0)); }
    if (t <= 0) { const s = t - b.tb; return b.B.clone().addScaledVector(b.v1, s).add(new Vector3(0, -0.5 * g * s * s, 0)); }
    return b.pImp.clone().addScaledVector(b.vOut, t).add(new Vector3(0, -0.5 * g * t * t, 0));
  }

  fase(t) { const f = this.def.fases; return f.find((x) => t >= x.t0 && t < x.t1) || (t < f[0].t0 ? f[0] : f[f.length - 1]); }

  /** Origen del valor de un DOF en t: ref/ilustrativo/derivado/ajustado en un keyframe, o interpolado. */
  origen(d, t, tol = 0.006) {
    const k = this.kf.find((x) => Math.abs(x.t - t) <= tol);
    if (k && k.pose[d]) return { ...k.pose[d], kf: k };
    let a = null, b = null;
    for (const x of this.kf) { if (x.t <= t) a = x; if (x.t > t && !b) b = x; }
    return { tipo: ORIGEN.INTERP, entre: [a?.nombre, b?.nombre], kfA: a, kfB: b };
  }
  keyframeCercano(t) { return this.kf.reduce((m, k) => (Math.abs(k.t - t) < Math.abs(m.t - t) ? k : m), this.kf[0]); }

  /** Devuelve la referencia para un ángulo y evento ({valor, de, min, max, fila, texto}) resolviendo los "@grupo:clave". */
  referencia(r) {
    let filaId = r.fila, valorFijo = r.valor, nota = r.nota || null, deFijo = r.de;
    const sel = { estancia: this.sel.estancia, efecto: this.sel.efecto, empunadura: this.sel.empunadura, direccion: this.sel.direccion };
    if (r.si && Object.entries(r.si).some(([g, l]) => !l.includes(sel[g]))) return { omitir: true };
    if (r.no_si && Object.entries(r.no_si).some(([g, l]) => l.includes(sel[g]))) return { omitir: true };
    if (r.fila_por_estancia) filaId = r.fila_por_estancia[this.sel.estancia];
    if (r.excluir && ((r.excluir.efecto || []).includes(this.sel.efecto) || (r.excluir.estancia || []).includes(this.sel.estancia))) return { sinDato: true, texto: "sin dato verificado para esta variante" };
    if (filaId?.startsWith("@")) {
      const [grupo, clave] = filaId.slice(1).split(":");
      if (grupo === "efecto" && clave === "trayectoria") { const rr = this.variante("efecto")?.restricciones?.[0]; filaId = rr?.ref; }
      else if (grupo === "efecto" && clave === "cara") { const x = this.variante("efecto")?.poses?.impacto?.raqueta_cara; const vv = x && valor(x); if (!vv || vv.tipo !== ORIGEN.REF) return { sinDato: true, texto: vv?.nota || "sin dato verificado" }; filaId = vv.fila; valorFijo = vv.v; nota = vv.nota; }
      else {
        const v = this.variante(grupo); const ev = r.evento; const x = v?.poses?.[ev]?.[clave];
        const base = this.def.keyframes.find((k) => k.id === ev)?.pose?.[clave];
        const vv = valor(x || base); if (vv.tipo !== ORIGEN.REF) return { sinDato: true };
        filaId = vv.fila; if (Math.abs(vv.v - Number(this.fila(filaId)?.media)) > 0.01) { valorFijo = vv.v; nota = vv.nota; }
        if (v?.de_refs?.[clave] !== undefined) deFijo = v.de_refs[clave];
      }
    }
    const f = this.fila(filaId); if (!f) return { sinDato: true };
    const comp = !!((r.solo_estancia && !r.solo_estancia.includes(this.sel.estancia)) || (r.solo_efecto && !r.solo_efecto.includes(this.sel.efecto))
      || (r.comp_si && Object.entries(r.comp_si).some(([g, l]) => l.includes(sel[g]))));
    const extra = { comparacion: comp, ilustrativa: !!r.ilustrativa };
    if (f.media === null || f.media === "None" || f.media === undefined) { if (valorFijo === undefined) return { sinDato: true, fila: f }; }
    const s = r.signo || 1; const media = valorFijo !== undefined ? valorFijo : s * Number(f.media);
    const de = deFijo !== undefined && deFijo !== null ? Number(deFijo) : f.de !== null && f.de !== "None" && f.de !== undefined ? Number(f.de) : null;
    if (r.rango) return { valor: media, de: null, min: r.rango[0], max: r.rango[1], rango: true, fila: f, signoConvertido: s === -1, nota, ...extra };
    return { valor: media, de, min: de !== null ? media - de : null, max: de !== null ? media + de : null, fila: f, signoConvertido: s === -1, nota, grupo: r.grupo, ...extra };
  }
}

// Interpolación cúbica monótona (PCHIP, Fritsch-Carlson): sin sobrepasos entre keyframes.
export function pchip(xs, ys) {
  const n = xs.length; const h = [], dl = [];
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; dl[i] = (ys[i + 1] - ys[i]) / h[i]; }
  const m = new Array(n).fill(0);
  m[0] = dl[0]; m[n - 1] = dl[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (dl[i - 1] * dl[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
