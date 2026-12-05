// v1.0 «Desde video»: convierte los worldLandmarks 3D de MediaPipe Pose (una persona, cámara monocular) en grados de
// libertad del modelo del simulador y los pasa por la MISMA cinemática directa (esqueleto.js) que usan el maniquí, la anatomía y
// el jugador vestido. Todo lo que sale de aquí es una ESTIMACIÓN APROXIMADA (pose monocular): no es una medida de laboratorio.
//   - Profundidad: MediaPipe estima z desde una sola cámara; los giros hacia/desde la cámara son los menos fiables.
//   - Oclusiones: los puntos con visibilidad < umbral se rellenan interpolando en el tiempo.
//   - No hay desplazamiento por la pista (los worldLandmarks van centrados en las caderas) y los pies se apoyan en el suelo en cada
//     cuadro (un salto no se ve como salto).
//   - La raqueta NO se detecta: sigue a la mano (agarre ilustrativo del simulador). La muñeca y la pronación salen de 3 puntos de la
//     mano (muñeca, índice, meñique) y son lo más ruidoso.
import { Vector3, Quaternion, Matrix4, Euler } from "three";
import { cinematica, DIM, MP } from "./esqueleto.js";

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const Xv = new Vector3(1, 0, 0), Yv = new Vector3(0, 1, 0), Zv = new Vector3(0, 0, 1);
// Dónde estaba la cámara respecto al jugador (mismo criterio que captura.js / docs/FORMATO_CAPTURA.md)
export const GIRO_CAMARA = { atras: 0, frente: 180, lateral_derecha: -90, lateral_izquierda: 90 };
const PAR = [[11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [1, 4], [2, 5], [3, 6], [7, 8], [9, 10]];
const ESPEJO = (() => { const m = [...Array(33).keys()]; for (const [a, b] of PAR) { m[a] = b; m[b] = a; } return m; })();
// Articulaciones con las que se mide el error del retargeting (distancia modelo ↔ puntos detectados, tras escalar)
export const PUNTOS_ERROR = ["hombro_der", "hombro_izq", "codo_der", "codo_izq", "muneca_der", "muneca_izq", "cadera_der", "cadera_izq", "rodilla_der", "rodilla_izq", "tobillo_der", "tobillo_izq"];
export const ANGULOS_DESENVOLVER = ["pelvis_yaw", "tronco_yaw", "tronco_flex", "tronco_incl", "hombro_der_flex", "hombro_der_abd", "hombro_der_rot", "hombro_izq_flex", "hombro_izq_abd", "hombro_izq_rot", "antebrazo_pron", "cadera_der_flex", "cadera_der_abd"];

/** Paso 1: ejes de MediaPipe (x derecha de la imagen, y abajo, z hacia fuera de la cámara) → ejes del simulador (Y arriba, +Z a la red,
 *  derecha del jugador = −X). Con la cámara DETRÁS del jugador: X = −x, Y = −y, Z = z; otras cámaras giran sobre el eje vertical. */
export function aEjesSimulador(lm, { camara = "atras", giro = 0, zurdo = false } = {}) {
  const q = new Quaternion().setFromAxisAngle(Yv, ((GIRO_CAMARA[camara] ?? 0) + giro) * D2R);
  let pts = lm.map((p) => (p ? { v: new Vector3(-p[0], -p[1], p[2]).applyQuaternion(q), vis: p[3] ?? 1 } : null));
  // zurdo: se refleja (X → −X) y se intercambian izquierda/derecha, para que el modelo diestro haga el golpe con la mano de la raqueta
  if (zurdo) pts = ESPEJO.map((j) => (pts[j] ? { v: new Vector3(-pts[j].v.x, pts[j].v.y, pts[j].v.z), vis: pts[j].vis } : null));
  return pts;
}

/** Paso 2: relleno de puntos poco visibles (interpolación lineal en el tiempo) y suavizado gaussiano centrado (sigma en cuadros). */
export function limpiarYSuavizar(cuadros, { umbralVis = 0.3, sigma = 1.5 } = {}) {
  const n = cuadros.length, out = cuadros.map((c) => ({ t: c.t, p: new Array(33).fill(null) })), relleno = new Array(33).fill(0), inventados = [];
  for (let j = 0; j < 33; j++) {
    let ok = cuadros.map((c) => c.p[j] && c.p[j].vis >= umbralVis);
    // v1.0: si un punto NUNCA se ve con claridad (piernas fuera del cuadro en un primer plano), se usa igual lo que adivina
    // MediaPipe y se avisa: así el resto del cuerpo se puede replicar en vez de fallar todo el tramo.
    if (!ok.some(Boolean) && cuadros.some((c) => c.p[j])) { ok = cuadros.map((c) => !!c.p[j]); inventados.push(j); }
    const idx = ok.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) continue;
    const crudo = new Array(n);
    for (let i = 0; i < n; i++) {
      if (ok[i]) { crudo[i] = cuadros[i].p[j].v.clone(); continue; }
      relleno[j]++;
      let a = -1, b = -1; for (const k of idx) { if (k < i) a = k; else { b = k; break; } }
      if (a < 0) crudo[i] = cuadros[b].p[j].v.clone(); else if (b < 0) crudo[i] = cuadros[a].p[j].v.clone();
      else { const u = (cuadros[i].t - cuadros[a].t) / Math.max(1e-6, cuadros[b].t - cuadros[a].t); crudo[i] = cuadros[a].p[j].v.clone().lerp(cuadros[b].p[j].v, u); }
    }
    if (sigma <= 0.01) { for (let i = 0; i < n; i++) out[i].p[j] = crudo[i]; continue; }
    const R = Math.ceil(3 * sigma), w = []; for (let k = -R; k <= R; k++) w.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
    for (let i = 0; i < n; i++) { const s = new Vector3(); let ws = 0; for (let k = -R; k <= R; k++) { const ii = i + k; if (ii < 0 || ii >= n) continue; s.addScaledVector(crudo[ii], w[k + R]); ws += w[k + R]; } out[i].p[j] = s.divideScalar(ws); }
  }
  return { cuadros: out, relleno, inventados };
}

/** Paso 3: escala de los puntos a las medidas del modelo (mediana de modelo/detectado en muslos, piernas, brazos y antebrazos). */
export function escalaModelo(cuadros) {
  const seg = [[23, 25, DIM.muslo], [24, 26, DIM.muslo], [25, 27, DIM.pierna], [26, 28, DIM.pierna], [11, 13, DIM.brazo], [12, 14, DIM.brazo], [13, 15, DIM.antebrazo], [14, 16, DIM.antebrazo]];
  const r = [];
  for (const c of cuadros) for (const [a, b, L] of seg) if (c.p[a] && c.p[b]) { const d = c.p[a].distanceTo(c.p[b]); if (d > 0.03) r.push(L / d); }
  if (!r.length) return 1; r.sort((x, y) => x - y); return r[Math.floor(r.length / 2)];
}

const norm = (v) => v.clone().normalize();
const perp = (v, n) => v.clone().addScaledVector(n, -v.dot(n));
const angFirmado = (a, b, eje) => Math.atan2(a.clone().cross(b).dot(eje), a.dot(b)) * R2D;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Ángulos de un brazo en el marco del tronco (inversa exacta de brazo() en esqueleto.js). s = −1 derecho, +1 izquierdo. */
function brazoInverso(qT, hombro, codo, muneca, s, rotPrev) {
  const h = norm(codo.clone().sub(hombro)), fa = norm(muneca.clone().sub(codo));
  const hl = h.clone().applyQuaternion(qT.clone().invert());
  const beta = Math.asin(clamp(hl.x, -1, 1)); const abd = (beta * R2D) / s; const flex = Math.atan2(hl.z, -hl.y) * R2D;
  const codoFlex = h.angleTo(fa) * R2D;
  const qA = qT.clone().multiply(new Quaternion().setFromAxisAngle(Xv, -flex * D2R)).multiply(new Quaternion().setFromAxisAngle(Zv, s * abd * D2R));
  const f0 = Zv.clone().applyQuaternion(qA), hm = new Vector3(0, -1, 0).applyQuaternion(qA);
  let rot = rotPrev ?? 0;
  const fd = perp(fa, hm); if (codoFlex > 12 && fd.length() > 1e-3) rot = angFirmado(f0, fd.normalize(), hm) / s; // codo casi recto: la rotación no se ve → se mantiene
  return { flex, abd, rot, codo: codoFlex, h: hm, fa, qA };
}

/** Paso 4: grados de libertad + opciones de la cinemática para UN cuadro (puntos ya escalados, centrados en las caderas). */
export function dofsDeCuadro(p, prev = {}) {
  const P = (n) => p[MP[n]];
  const dof = {}, opts = { torsionMax: 45 };
  const cadD = P("cadera_der"), cadI = P("cadera_izq"), pc = cadD.clone().add(cadI).multiplyScalar(0.5);
  const homD = P("hombro_der"), homI = P("hombro_izq"), mh = homD.clone().add(homI).multiplyScalar(0.5);
  // pelvis: solo giro (la basculación no se ve bien desde una cámara)
  const H = cadI.clone().sub(cadD); dof.pelvis_yaw = Math.atan2(-H.z, H.x) * R2D; dof.pelvis_tilt = 0;
  const qP = new Quaternion().setFromAxisAngle(Yv, dof.pelvis_yaw * D2R);
  // tronco: marco (línea de hombros, eje pelvis→hombros) → Euler YXZ = yaw · flex · inclinación (mismo orden que la FK)
  const U = norm(mh.clone().sub(pc)), S = norm(perp(homI.clone().sub(homD), U)), Zt = S.clone().cross(U);
  const e = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(S, U, Zt), "YXZ");
  dof.tronco_yaw = e.y * R2D; dof.tronco_flex = e.x * R2D; dof.tronco_incl = e.z * R2D;
  const qT = new Quaternion().setFromAxisAngle(Yv, e.y).multiply(new Quaternion().setFromAxisAngle(Xv, e.x)).multiply(new Quaternion().setFromAxisAngle(Zv, e.z));
  // brazos
  const bD = brazoInverso(qT, homD, P("codo_der"), P("muneca_der"), -1, prev.hombro_der_rot);
  Object.assign(dof, { hombro_der_flex: bD.flex, hombro_der_abd: bD.abd, hombro_der_rot: bD.rot, codo_der_flex: bD.codo });
  const bI = brazoInverso(qT, homI, P("codo_izq"), P("muneca_izq"), 1, prev.hombro_izq_rot);
  Object.assign(dof, { hombro_izq_flex: bI.flex, hombro_izq_abd: bI.abd, hombro_izq_rot: bI.rot, codo_izq_flex: bI.codo });
  // mano derecha (aproximada): eje lateral índice–meñique → palma; dirección muñeca → nudillos → extensión
  const fa = bD.fa, wD = P("muneca_der"), ind = P("indice_der"), men = P("menique_der");
  const f0 = Zv.clone().applyQuaternion(bD.qA); const f = (() => { const r = f0.clone().applyAxisAngle(bD.h, -bD.rot * D2R); return r; })();
  const palma0 = norm(f.clone().cross(bD.h)); // s = −1 → −s = +1
  dof.antebrazo_pron = prev.antebrazo_pron ?? 0; dof.muneca_der_ext = prev.muneca_der_ext ?? 0; dof.muneca_der_desv = 0;
  if (ind && men) {
    const L = perp(ind.clone().sub(men), fa); const mano = norm(ind.clone().add(men).multiplyScalar(0.5).sub(wD));
    if (L.length() > 0.008) {
      const palmaD = norm(L.normalize().cross(fa));
      dof.antebrazo_pron = clamp(-angFirmado(perp(palma0, fa).normalize(), palmaD, fa), -90, 90);
      const palma = palma0.clone().applyAxisAngle(fa, -dof.antebrazo_pron * D2R);
      dof.muneca_der_ext = clamp(Math.atan2(-mano.dot(palma), mano.dot(fa)) * R2D, -60, 60);
    }
  }
  // piernas: cadera derecha desde el muslo en el marco de la pelvis (misma fórmula que M.efectivo); IK hacia los pies detectados
  const mus = norm(P("rodilla_der").clone().sub(cadD)).applyQuaternion(qP.clone().invert());
  dof.cadera_der_flex = Math.atan2(mus.z, -mus.y) * R2D; dof.cadera_der_abd = Math.asin(clamp(-mus.x, -1, 1)) * R2D; dof.cadera_der_rot = 0;
  const pies = ["tobillo_der", "tobillo_izq", "talon_der", "talon_izq", "pie_der", "pie_izq"].map(P).filter(Boolean);
  const suelo = Math.min(...pies.map((v) => v.y));
  const tD = P("tobillo_der"), tI = P("tobillo_izq");
  opts.raiz = new Vector3(pc.x, pc.y - suelo, pc.z);
  opts.pies = { der: [tD.x, 0, tD.z], izq: [tI.x, 0, tI.z] };
  const dirD = P("pie_der").clone().sub(P("talon_der")).setY(0); if (dirD.length() > 0.02) opts.dirPieDer = dirD.normalize();
  const altTalonD = P("talon_der").y - P("pie_der").y, largoD = Math.hypot(P("pie_der").x - P("talon_der").x, P("pie_der").z - P("talon_der").z);
  dof.talon_der = clamp(Math.atan2(Math.max(0, altTalonD), Math.max(0.05, largoD)) * R2D, 0, 60);
  // polos de las rodillas: hacia donde está la rodilla detectada respecto a la recta cadera–tobillo
  for (const [lado, cad, rod, tob] of [["Der", cadD, P("rodilla_der"), tD], ["Izq", cadI, P("rodilla_izq"), tI]]) {
    const eje = norm(tob.clone().sub(cad)); const w = perp(rod.clone().sub(cad), eje); if (w.length() > 0.01) opts["polo" + lado] = w.normalize();
  }
  // pivote de los metatarsianos colocado para que, con el talón levantado, el tobillo del modelo caiga sobre el tobillo detectado
  { const dir = opts.dirPieDer || new Vector3(0, 0, 1), piv = 0.18, ta = DIM.tobilloAltura, r = Math.hypot(piv, ta), a = Math.atan2(ta, -piv) - dof.talon_der * D2R;
    opts.pies.pivDer = [tD.x - dir.x * r * Math.cos(a), 0, tD.z - dir.z * r * Math.cos(a)]; }
  opts.antepieIzq = clamp(tI.y - suelo - DIM.tobilloAltura, 0, 0.25);
  // cabeza: mirada desde el centro de las orejas hacia la nariz
  const oD = P("oreja_der"), oI = P("oreja_izq"), nz = P("nariz");
  if (oD && oI && nz) { const mo = oD.clone().add(oI).multiplyScalar(0.5); const d = nz.clone().sub(mo); if (d.length() > 0.02) opts.mirar = nz.clone().addScaledVector(d.normalize(), 3).sub(new Vector3(0, suelo, 0)); }
  dof.raqueta_cara = 0;
  return { dof, opts, desplaz: new Vector3(0, -suelo, 0) };
}

/** Desenvuelve ángulos (evita saltos de ±360° entre cuadros) para poder interpolar. */
export function desenvolver(lista, claves = ANGULOS_DESENVOLVER) {
  for (const k of claves) for (let i = 1; i < lista.length; i++) { let a = lista[i].dof[k], b = lista[i - 1].dof[k]; if (!Number.isFinite(a) || !Number.isFinite(b)) continue; while (a - b > 180) a -= 360; while (a - b < -180) a += 360; lista[i].dof[k] = a; }
}

/** Todo el proceso. cuadros = [{t, lm: [[x,y,z,vis] × 33]}] (worldLandmarks de MediaPipe). Devuelve una «animación» lista para dibujar. */
export function retargetear(cuadrosMP, o = {}) {
  const conv = cuadrosMP.map((c) => ({ t: c.t, p: aEjesSimulador(c.lm, o) }));
  const { cuadros, relleno, inventados } = limpiarYSuavizar(conv, o);
  const faltan = ["hombro_der", "hombro_izq", "codo_der", "muneca_der", "cadera_der", "cadera_izq", "rodilla_der", "tobillo_der", "tobillo_izq"].filter((n) => !cuadros.length || !cuadros[0].p[MP[n]]);
  if (faltan.length) throw new Error("No se detectaron estos puntos en ningún cuadro: " + faltan.join(", "));
  const s = escalaModelo(cuadros);
  for (const c of cuadros) c.p = c.p.map((v) => (v ? v.clone().multiplyScalar(s) : null));
  const out = []; let prev = {};
  for (const c of cuadros) { const r = dofsDeCuadro(c.p, prev); prev = r.dof; out.push({ t: c.t, ...r, puntos: c.p }); }
  desenvolver(out);
  for (const f of out) { f.kin = cinematica(f.dof, f.opts); f.error = errorCuadro(f); f.errAng = errorAngularCuadro(f); }
  const errs = out.map((f) => f.error).sort((a, b) => a - b), med = (l) => { const v = [...l].sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const porSeg = {}; for (const [a, b] of SEGMENTOS_ERROR) porSeg[a + "→" + b] = med(out.map((f) => f.errAng[a + "→" + b]).filter(Number.isFinite));
  const angTodos = out.flatMap((f) => Object.values(f.errAng));
  return { cuadros: out, escala: s, relleno, inventados, errorMediana: errs[Math.floor(errs.length / 2)] ?? null, errorP90: errs[Math.floor(errs.length * 0.9)] ?? null,
    errorAngMediana: med(angTodos), errorAngP90: [...angTodos].sort((a, b) => a - b)[Math.floor(angTodos.length * 0.9)] ?? null, errorAngPorSegmento: porSeg, opciones: o };
}

/** Puntos detectados en el sistema del modelo (escalados y apoyados en el suelo) — para dibujarlos encima. */
export function puntosEnModelo(f) { return f.puntos.map((v) => (v ? v.clone().add(f.desplaz) : null)); }
export function errorCuadro(f) {
  const pts = puntosEnModelo(f); let s = 0, n = 0;
  for (const nom of PUNTOS_ERROR) { const a = f.kin.P[nom], b = pts[MP[nom]]; if (a && b) { s += a.distanceTo(b); n++; } }
  return n ? s / n : null;
}

/** Error angular (°) entre las direcciones de los segmentos del modelo y las de los puntos detectados. No depende de las
 *  proporciones (MediaPipe da hombros y caderas más anchos que el modelo), por eso es la mejor medida del retargeting. */
export const SEGMENTOS_ERROR = [["hombro_der", "codo_der"], ["codo_der", "muneca_der"], ["hombro_izq", "codo_izq"], ["codo_izq", "muneca_izq"], ["cadera_der", "rodilla_der"], ["rodilla_der", "tobillo_der"], ["cadera_izq", "rodilla_izq"], ["rodilla_izq", "tobillo_izq"], ["hombro_der", "hombro_izq"], ["cadera_der", "cadera_izq"]];
export function errorAngularCuadro(f) {
  const pts = puntosEnModelo(f), P = f.kin.P, out = {};
  for (const [a, b] of SEGMENTOS_ERROR) { const pa = pts[MP[a]], pb = pts[MP[b]]; if (!pa || !pb) continue; out[a + "→" + b] = P[b].clone().sub(P[a]).angleTo(pb.clone().sub(pa)) * R2D; }
  return out;
}
/** Pose interpolada en t (lineal en grados de libertad y en las opciones) → cinemática completa. */
export function poseEn(anim, t) {
  const C = anim.cuadros; if (!C.length) return null;
  if (t <= C[0].t) return C[0]; if (t >= C[C.length - 1].t) return C[C.length - 1];
  let lo = 0, hi = C.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C[m].t <= t) lo = m; else hi = m; }
  const a = C[lo], b = C[hi], u = (t - a.t) / Math.max(1e-6, b.t - a.t);
  if (u < 0.02) return a; if (u > 0.98) return b;
  const dof = {}; for (const k of Object.keys(a.dof)) dof[k] = a.dof[k] + ((b.dof[k] ?? a.dof[k]) - a.dof[k]) * u;
  const L = (x, y) => x + (y - x) * u, LV = (x, y) => x.clone().lerp(y, u);
  const LA = (x, y) => x.map((v, i) => L(v, y[i]));
  const opts = { ...a.opts, raiz: LV(a.opts.raiz, b.opts.raiz), pies: { der: LA(a.opts.pies.der, b.opts.pies.der), izq: LA(a.opts.pies.izq, b.opts.pies.izq), pivDer: LA(a.opts.pies.pivDer, b.opts.pies.pivDer) }, antepieIzq: L(a.opts.antepieIzq, b.opts.antepieIzq) };
  for (const k of ["poloDer", "poloIzq"]) if (a.opts[k] && b.opts[k]) opts[k] = LV(a.opts[k], b.opts[k]).normalize();
  if (a.opts.dirPieDer && b.opts.dirPieDer) opts.dirPieDer = LV(a.opts.dirPieDer, b.opts.dirPieDer).normalize();
  if (a.opts.mirar && b.opts.mirar) opts.mirar = LV(a.opts.mirar, b.opts.mirar);
  const c = u < 0.5 ? a : b;
  return { t, dof, opts, kin: cinematica(dof, opts), puntos: c.puntos, desplaz: c.desplaz, error: c.error, errAng: c.errAng };
}

/** Candidatos a golpe: picos de la velocidad de la muñeca derecha RESPECTO A LAS CADERAS (m/s, ya en la escala del modelo).
 *  Solo sirve para saltar a los tramos con movimiento rápido; no clasifica el golpe. */
export function candidatosGolpe(anim, { minSep = 0.8, minVel = 0.5, fraccion = 0.4 } = {}) {
  const C = anim.cuadros, v = [];
  for (let i = 1; i < C.length; i++) { const dt = C[i].t - C[i - 1].t; const a = C[i].puntos[MP.muneca_der], b = C[i - 1].puntos[MP.muneca_der]; v.push({ t: C[i].t, v: a && b && dt > 0 ? a.distanceTo(b) / dt : 0 }); }
  const umbral = Math.max(minVel, fraccion * Math.max(0, ...v.map((x) => x.v))); // relativo: sirve también en cámara lenta
  const picos = v.filter((x, i) => i > 0 && i < v.length - 1 && x.v >= v[i - 1].v && x.v >= v[i + 1].v && x.v >= umbral).sort((a, b) => b.v - a.v);
  const sel = []; for (const p of picos) if (sel.every((q) => Math.abs(q.t - p.t) >= minSep)) sel.push(p);
  return sel.slice(0, 12).sort((a, b) => a.t - b.t);
}
