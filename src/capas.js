// Capas que van encima del maniquí: músculos, estela/trayectorias, fuerzas, cadena cinética, ángulos 3D, captura.
import * as THREE from "three";
import { HUESOS } from "./esqueleto.js";

// Ubicación anatómica aproximada de cada grupo muscular (ILUSTRATIVA): lista de cápsulas [a, b, radio]
function geomMusculo(id, P, M) {
  const qT = M.qT, qP = M.qP, Pc = P.centro_pelvis, A = M.brazoDer, L = M.piernaDer, Li = M.piernaIzq;
  const t = (x, y, z) => Pc.clone().add(new THREE.Vector3(x, y, z).applyQuaternion(qT));
  const p = (x, y, z) => Pc.clone().add(new THREE.Vector3(x, y, z).applyQuaternion(qP));
  const sR = P.hombro_der, e = P.codo_der, w = P.muneca_der;
  const ad = (o, ...pares) => { const v = o.clone(); for (let i = 0; i < pares.length; i += 2) v.addScaledVector(pares[i], pares[i + 1]); return v; };
  const piernas = (fn) => [fn(P.cadera_der, P.rodilla_der, P.tobillo_der, L), fn(P.cadera_izq, P.rodilla_izq, P.tobillo_izq, Li)];
  switch (id) {
    case "pectoral_mayor": return [[t(-0.02, 0.4, 0.1), ad(sR, A.humero, 0.07, A.flexion, 0.03), 0.05]];
    case "subescapular": return [[t(-0.1, 0.38, -0.06), ad(sR, A.humero, 0.03), 0.032]];
    case "serrato_anterior": return [[t(-0.15, 0.26, 0.04), t(-0.14, 0.4, 0.0), 0.035]];
    case "dorsal_ancho": return [[t(-0.07, 0.14, -0.09), ad(sR, A.humero, 0.09, A.flexion, -0.03), 0.045]];
    case "supraespinoso": return [[t(-0.08, 0.45, -0.05), ad(sR, A.humero, 0.02), 0.025]]; // v0.9 (saque, revés a una mano)
    case "infraespinoso": return [[t(-0.09, 0.32, -0.09), ad(sR, A.humero, 0.03, A.flexion, -0.02), 0.032]];
    case "deltoides_medio": return [[ad(sR, A.humero, -0.01, new THREE.Vector3(-1, 0, 0).applyQuaternion(qT), 0.02), ad(sR, A.humero, 0.14), 0.05]];
    case "biceps": return [[ad(sR, A.humero, 0.07, A.flexion, 0.035), ad(sR, A.humero, 0.27, A.flexion, 0.03), 0.036]];
    case "braquial": return [[ad(sR, A.humero, 0.2, A.flexion, 0.02, A.palma, -0.02), ad(e, A.antebrazo, 0.04), 0.03]];
    case "triceps": return [[ad(sR, A.humero, 0.06, A.flexion, -0.04), ad(e, A.flexion, -0.035), 0.038]];
    case "extensores_muneca": return [[ad(e, A.antebrazo, 0.03, A.palma, -0.022), ad(e, A.antebrazo, 0.2, A.palma, -0.018), 0.026]];
    case "flexor_radial_carpo": return [[ad(e, A.antebrazo, 0.03, A.palma, 0.022), ad(e, A.antebrazo, 0.2, A.palma, 0.018), 0.024]];
    case "erector_espinal": return [[t(-0.04, 0.04, -0.09), t(-0.04, 0.42, -0.09), 0.03], [t(0.04, 0.04, -0.09), t(0.04, 0.42, -0.09), 0.03]];
    case "oblicuo_externo": return [[p(-0.12, 0.04, 0.04), t(-0.12, 0.3, 0.07), 0.04], [p(0.12, 0.04, 0.04), t(0.12, 0.3, 0.07), 0.04]];
    case "recto_abdominal": return [[p(0, 0.03, 0.09), t(0, 0.33, 0.1), 0.05]];
    case "gluteo_isquios": return piernas((h, k, a, F) => [ad(h, F.frente, -0.07, F.muslo, -0.02), ad(k, F.frente, -0.045, F.muslo, -0.05), 0.06]);
    case "cuadriceps": return piernas((h, k, a, F) => [ad(h, F.muslo, 0.06, F.frente, 0.05), ad(k, F.frente, 0.035, F.muslo, -0.03), 0.06]);
    case "triceps_sural": return piernas((h, k, a, F) => { const fp = F.frente.clone().addScaledVector(F.pierna, -F.frente.dot(F.pierna)).normalize(); return [ad(k, F.pierna, 0.05, fp, -0.045), ad(k, F.pierna, 0.28, fp, -0.03), 0.045]; });
  }
  return [];
}

export const NIVEL_COLOR = (n) => n === null || n === undefined ? new THREE.Color("#78909c") : n < 0 ? new THREE.Color("#9575cd") : new THREE.Color().setHSL(0.13 - 0.13 * (n - 1) / 2, 0.95, 0.55);

export class Capas {
  constructor(escena, golpe) { this.E = escena; this.G = golpe; this.crearMusculos(); this.crearEstela(); this.crearAngulos(); this.crearCaptura(); }

  crearMusculos() {
    const g = this.E.grupos.musculos; g.clear(); this.musc = [];
    for (const m of this.G.def.musculos?.lista || []) {
      const mat = new THREE.MeshStandardMaterial({ color: "#ff7043", transparent: true, opacity: 0.6, roughness: 0.5, emissive: "#ff7043", emissiveIntensity: 0.25, depthWrite: false });
      const n = geomMusculo(m.id, ...this.dummy()).length || 1; const mallas = [];
      for (let i = 0; i < n; i++) { const me = new THREE.Mesh(new THREE.CapsuleGeometry(1, 1, 6, 14), mat); me.renderOrder = 5; g.add(me); mallas.push(me); }
      const etq = this.E.etiqueta(g, m.nombre, "etq-musculo"); this.musc.push({ def: m, mallas, mat, etq });
    }
  }
  dummy() { const e = this.G.estado(this.G.def.t_inicio, false); return [e.kin.P, e.kin.M]; }

  actualizarMusculos(kin, fase, mostrarNombres) {
    const col = fase.col_musculos;
    for (const m of this.musc) {
      const nivel = m.def.niveles[col];
      const geo = geomMusculo(m.def.id, kin.P, kin.M);
      m.mat.color.copy(NIVEL_COLOR(nivel)); m.mat.emissive.copy(NIVEL_COLOR(nivel));
      m.mat.opacity = nivel === null ? 0.12 : nivel < 0 ? 0.35 : 0.3 + 0.17 * nivel;
      m.mat.emissiveIntensity = nivel > 0 ? 0.15 + 0.2 * nivel : 0.05;
      geo.forEach(([a, b, r], i) => { const me = m.mallas[i]; if (!me) return; const d = b.clone().sub(a); const Lt = d.length(); me.position.copy(a).addScaledVector(d, 0.5); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); me.scale.set(r, Math.max(Lt, 2 * r) / 3, r); });
      const g0 = geo[0]; if (g0) m.etq.position.copy(g0[0].clone().lerp(g0[1], 0.5));
      m.etq.visible = mostrarNombres && nivel !== null; m.etq.element.textContent = `${m.def.nombre}${nivel === null ? "" : nivel < 0 ? " · inferido" : ""}`;
      m.etq.element.style.borderColor = "#" + NIVEL_COLOR(nivel).getHexString();
    }
  }

  crearEstela() {
    const G = this.G, gE = this.E.grupos.estela, gT = this.E.grupos.trayectorias; gE.clear(); gT.clear();
    // Estela del swing: cinta blanca brillante entre la cabeza y el cuello de la raqueta
    const N = G.muestras.length; const pos = new Float32Array(N * 2 * 3), alfa = new Float32Array(N * 2);
    this.estelaGeo = new THREE.BufferGeometry(); this.estelaGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); this.estelaGeo.setAttribute("alfa", new THREE.BufferAttribute(alfa, 1));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.estelaGeo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float alfa; varying float vA; void main(){ vA=alfa; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: "varying float vA; void main(){ gl_FragColor=vec4(1.0,1.0,1.0,vA); }" });
    this.estela = new THREE.Mesh(this.estelaGeo, mat); this.estela.frustumCulled = false; gE.add(this.estela);
    // precalcular bordes de la cinta (punta y cuello de la raqueta)
    this.bordes = G.muestras.map((m) => { const k = G.estado(m.t, false).kin.raqueta; return [k.punta.clone(), k.cuello.clone()]; });
    // trayectorias completas (línea fina): raqueta y bola, coloreadas por fase
    const pts = [], cols = [];
    for (const m of G.muestras) { pts.push(m.raqueta.x, m.raqueta.y, m.raqueta.z); const c = new THREE.Color(G.fase(m.t).color); cols.push(c.r, c.g, c.b); }
    const gr = new THREE.BufferGeometry(); gr.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); gr.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    gT.add(new THREE.Line(gr, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true })));
    const bp = []; for (let t = G.def.t_inicio; t <= G.def.t_fin; t += 1 / 120) { const b = G.bolaEn(t); bp.push(b.x, b.y, b.z); }
    const gb = new THREE.BufferGeometry(); gb.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3));
    gT.add(new THREE.Line(gb, new THREE.LineDashedMaterial({ color: "#e4f53b", dashSize: 0.08, gapSize: 0.05 })).computeLineDistances());
    // pendiente de referencia en el impacto vs. la del modelo
    const r = G.resultadoRestricciones?.[0];
    if (r) {
      const c = G.impacto.centro; const m0 = G.muestraEn(-0.03).raqueta; const h = c.clone().sub(m0).setY(0).normalize();
      const dirRef = h.clone().multiplyScalar(Math.cos(r.grados * Math.PI / 180)).add(new THREE.Vector3(0, Math.sin(r.grados * Math.PI / 180), 0));
      const lin = new THREE.BufferGeometry().setFromPoints([c.clone().addScaledVector(dirRef, -0.45), c.clone().addScaledVector(dirRef, 0.2)]);
      gT.add(new THREE.Line(lin, new THREE.LineDashedMaterial({ color: "#ff8a65", dashSize: 0.03, gapSize: 0.02, depthTest: false })).computeLineDistances());
      this.etqPend = this.E.etiqueta(gT, `Pendiente de referencia ${r.grados}° · modelo ${r.logrado.toFixed(1)}°`, "etq-pendiente"); this.etqPend.position.copy(c.clone().addScaledVector(dirRef, -0.5));
    }
  }
  actualizarEstela(t, largo = 0.35) {
    const G = this.G, pos = this.estelaGeo.attributes.position, al = this.estelaGeo.attributes.alfa;
    this.bordes.forEach(([a, b], i) => {
      const ti = G.muestras[i].t; const dt = t - ti; const v = dt >= 0 && dt <= largo ? Math.pow(1 - dt / largo, 1.6) * 0.85 : 0;
      pos.setXYZ(2 * i, a.x, a.y, a.z); pos.setXYZ(2 * i + 1, b.x, b.y, b.z); al.setX(2 * i, v); al.setX(2 * i + 1, v * 0.15);
    });
    pos.needsUpdate = true; al.needsUpdate = true;
  }

  crearAngulos() {
    const g = this.E.grupos.angulos; g.clear(); this.etqAng = {};
    for (const a of this.G.def.angulos) if (a.en_3d) this.etqAng[a.id] = this.E.etiqueta(g, "", "etq-angulo");
  }
  actualizarAngulos(kin, filas) {
    const P = kin.P; const usado = {};
    for (const a of this.G.def.angulos) {
      const e = this.etqAng[a.id]; const f = filas[a.id]; if (!f || !e) continue;
      const base = a.articulacion === "raqueta" ? kin.raqueta.centro : P[a.articulacion]; if (!base) { e.visible = false; continue; }
      if (f.v === null || f.v === undefined) { e.visible = false; continue; }
      const k = (usado[a.articulacion] = (usado[a.articulacion] || 0) + 1);
      e.position.copy(base).add(new THREE.Vector3(0, 0.04 + 0.07 * (k - 1), 0));
      e.visible = true; e.element.innerHTML = f.html3d; e.element.className = "etq3d etq-angulo " + f.clase;
    }
  }

  crearCaptura() {
    const g = this.E.grupos.captura; g.clear(); this.capHuesos = [];
    for (const [a, b] of HUESOS) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), new THREE.MeshBasicMaterial({ color: "#ff9800", transparent: true, opacity: 0.85, depthTest: false })); m.renderOrder = 13; g.add(m); this.capHuesos.push({ m, a, b }); }
    this.capEtq = this.E.etiqueta(g, "Tu captura", "etq-captura");
  }
  actualizarCaptura(P) {
    const g = this.E.grupos.captura; if (!P) { g.visible = false; return; }
    for (const h of this.capHuesos) { const ok = P[h.a] && P[h.b]; h.m.visible = !!ok; if (ok) this.E.poner(h.m, P[h.a], P[h.b]); }
    if (P.nariz) this.capEtq.position.copy(P.nariz).add(new THREE.Vector3(0, 0.25, 0));
  }

  // Fuerza de reacción del suelo (picos de Martin 2020; curva temporal ILUSTRATIVA) y cadena cinética (tiempos de Landlinger 2010a)
  actualizarFuerzas(t, kin, kinPrev, dt) {
    const E = this.E, est = this.G.variante("estancia"), frs = est?.frs;
    const env = Math.exp(-0.5 * Math.pow((t + 0.2) / 0.09, 2)); // ILUSTRATIVA
    const base = kin.P.tobillo_der.clone().setY(0.02); const k = 0.28; // m por × peso corporal
    if (frs) {
      const v = frs.vertical / 9.81, l = frs.lateral / 9.81, a = frs.anterior / 9.81;
      const comp = { vertical: new THREE.Vector3(0, v, 0), lateral: new THREE.Vector3(l, 0, 0), anterior: new THREE.Vector3(0, 0, a) };
      const tot = comp.vertical.clone().add(comp.lateral).add(comp.anterior);
      const fija = (fl, vec) => { const L = vec.length() * k * env; fl.visible = L > 0.02; if (!fl.visible) return; fl.position.copy(base); fl.setDirection(vec.clone().normalize()); fl.setLength(L, Math.min(0.1, L * 0.3), Math.min(0.06, L * 0.2)); };
      fija(E.frs.total, tot); for (const n of ["vertical", "lateral", "anterior"]) fija(E.frs[n], comp[n]);
      E.etqFrs.position.copy(base).addScaledVector(tot, k * Math.max(env, 0.25)).add(new THREE.Vector3(0, 0.1, 0));
      E.etqFrs.visible = env > 0.08;
      E.etqFrs.element.innerHTML = `<b>Fuerza del suelo · pie derecho</b><br>pico vertical ${(v).toFixed(2)}×PC · lateral ${(l).toFixed(2)}×PC · anterior ${(a).toFixed(2)}×PC<br><small>Martin 2020 · curva en el tiempo ilustrativa</small>`;
    }
    // velocidades de la cadena: dirección del modelo, longitud = pico de referencia × campana alrededor de su tiempo
    const cad = this.G.def.cadena_cinetica;
    for (const p of cad?.picos_velocidad_lineal || []) {
      const fl = E.velFlechas[p.articulacion]; if (!fl) continue;
      const a = p.articulacion === "raqueta" ? kin.raqueta.centro : kin.P[p.articulacion], b = p.articulacion === "raqueta" ? kinPrev.raqueta.centro : kinPrev.P[p.articulacion];
      const vel = a.clone().sub(b); const en = Math.exp(-0.5 * Math.pow((t * 1000 - p.t_ms) / 45, 2));
      const L = (0.08 + 0.022 * p.valor) * en; fl.visible = L > 0.03 && vel.length() > 1e-6; if (!fl.visible) continue;
      fl.position.copy(a); fl.setDirection(vel.normalize()); fl.setLength(L, Math.min(0.08, L * 0.3), Math.min(0.05, L * 0.2));
    }
    const orden = this.G.def.cadena_cinetica?.brillos || [["rodilla_der", -69], ["centro_pelvis", -75], ["cuello", -57], ["hombro_der", -45], ["codo_der", -39], ["muneca_der", -37], ["raqueta", -2]]; // v0.9: cada golpe declara sus tiempos (con fuente)
    for (const m of Object.values(E.brillos)) m.material.opacity = 0;
    for (const [n, tm] of orden) { const m = E.brillos[n]; if (!m) continue; const en = Math.exp(-0.5 * Math.pow((t * 1000 - tm) / 30, 2)); m.material.opacity = 0.55 * en; m.position.copy(n === "raqueta" ? kin.raqueta.centro : kin.P[n]); m.scale.setScalar(0.6 + 0.8 * en); }
  }
}
