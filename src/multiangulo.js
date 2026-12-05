// Prototipo multiángulo: 2 o más videos del MISMO golpe grabados desde ángulos distintos → una sola pose 3D.
// No depende de three.js (se prueba con Node: tests/multiangulo.test.mjs).
//
// Entrada por vista: { nombre, camara, cuadros: [{ t, lm: [[x,y,z,vis] × 33], img?: [[u,v,vis] × 33] }] }
//   lm  = worldLandmarks de MediaPipe Pose de ESA vista (metros, origen entre las caderas, ejes de ESA cámara).
//   img = landmarks 2D normalizados (0–1) de la imagen; solo hacen falta para la triangulación con cámaras calibradas.
//
// Camino A, sin calibrar (sirve con cualquier video):
//   1. Sincronizar por el impacto: pico de velocidad de la muñeca de la raqueta en cada vista, afinado con la correlación de las curvas
//      de velocidad (la rapidez no depende de la orientación de la cámara, así que se puede comparar entre vistas).
//   2. Remuestrear cada vista a la línea de tiempo de la vista de referencia.
//   3. Alinear: rotación (Kabsch/Horn) que lleva los puntos de cada vista a los ejes de la vista de referencia.
//   4. Fusionar: media ponderada por visibilidad y, además, ANISÓTROPA: cada cámara ve mal la profundidad (su eje z), así que en esa
//      dirección su peso se divide por k² (k = razón de error profundidad/lateral; parámetro, no una medida).
// Camino B, con cámaras calibradas (matrices P 3×4 conocidas): triangulación DLT de los puntos 2D (`triangularDLT`).
// Salida: cuadros en el formato de siempre ({t, lm}) → `retargetear()` y el formato `bio3d-captura/1` (pestaña Comparar).

export const MUNECA = { derecho: 16, izquierdo: 15 };
const N = 33;

// ---------- álgebra pequeña ----------
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normaV = (a) => Math.hypot(a[0], a[1], a[2]);
export function aplicarR(R, p) { return [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]]; }
const transp = (A) => A[0].map((_, j) => A.map((f) => f[j]));
const mul = (A, B) => A.map((f) => B[0].map((_, j) => f.reduce((s, x, k) => s + x * B[k][j], 0)));
export function anguloRotacion(R) { return (Math.acos(Math.max(-1, Math.min(1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2))) * 180) / Math.PI; }
export function rotacionEje(eje, grados) {
  const [x, y, z] = eje.map((v) => v / normaV(eje)), a = (grados * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), C = 1 - c;
  return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]];
}
function inv3(M) {
  const [[a, b, c], [d, e, f], [g, h, i]] = M, A = e * i - f * h, B = -(d * i - f * g), Cc = d * h - e * g, det = a * A + b * B + c * Cc;
  if (Math.abs(det) < 1e-12) return null;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [Cc / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
/** Autovalores/autovectores de una matriz simétrica (Jacobi). Devuelve {val, vec} con vec[:,k] (columnas). */
export function eigSim(S) {
  const n = S.length, A = S.map((f) => [...f]), V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let it = 0; it < 100; it++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-15) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  return { val: A.map((f, i) => f[i]), vec: V };
}

/** Rotación R (3×3) que minimiza Σ w·|R·b − a|² (método de Horn con cuaterniones). a, b: listas de puntos [x,y,z]. */
export function kabsch(a, b, w = null) {
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0;
  for (let i = 0; i < a.length; i++) {
    const k = w ? w[i] : 1, p = b[i], q = a[i];
    Sxx += k * p[0] * q[0]; Sxy += k * p[0] * q[1]; Sxz += k * p[0] * q[2]; Syx += k * p[1] * q[0]; Syy += k * p[1] * q[1]; Syz += k * p[1] * q[2];
    Szx += k * p[2] * q[0]; Szy += k * p[2] * q[1]; Szz += k * p[2] * q[2];
  }
  const Nm = [[Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx], [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz], [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy], [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz]];
  const { val, vec } = eigSim(Nm); const k = val.indexOf(Math.max(...val));
  const [q0, qx, qy, qz] = [0, 1, 2, 3].map((i) => vec[i][k]);
  return [[q0 * q0 + qx * qx - qy * qy - qz * qz, 2 * (qx * qy - q0 * qz), 2 * (qx * qz + q0 * qy)], [2 * (qy * qx + q0 * qz), q0 * q0 - qx * qx + qy * qy - qz * qz, 2 * (qy * qz - q0 * qx)], [2 * (qz * qx - q0 * qy), 2 * (qz * qy + q0 * qx), q0 * q0 - qx * qx - qy * qy + qz * qz]];
}

// ---------- sincronización por el impacto ----------
/** Rapidez (m/s) del punto j en cada cuadro, relativa al centro de las caderas, con un suavizado de 3 cuadros. */
export function serieVelocidad(cuadros, j = MUNECA.derecho) {
  const pos = cuadros.map((c) => { const p = c.lm[j], h1 = c.lm[23], h2 = c.lm[24]; return p && h1 && h2 ? [p[0] - (h1[0] + h2[0]) / 2, p[1] - (h1[1] + h2[1]) / 2, p[2] - (h1[2] + h2[2]) / 2] : null; });
  const v = cuadros.map((c, i) => {
    const a = pos[Math.max(0, i - 1)], b = pos[Math.min(cuadros.length - 1, i + 1)], dt = cuadros[Math.min(cuadros.length - 1, i + 1)].t - cuadros[Math.max(0, i - 1)].t;
    return a && b && dt > 0 ? normaV(resta(b, a)) / dt : 0;
  });
  return cuadros.map((c, i) => ({ t: c.t, v: (v[Math.max(0, i - 1)] + v[i] + v[Math.min(v.length - 1, i + 1)]) / 3 }));
}
function valorEn(serie, t) {
  if (!serie.length || t < serie[0].t || t > serie[serie.length - 1].t) return null;
  let lo = 0, hi = serie.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (serie[m].t <= t) lo = m; else hi = m; }
  const a = serie[lo], b = serie[hi], u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0; return a.v + u * (b.v - a.v);
}
/** Instante del impacto estimado = pico de rapidez de la muñeca (con interpolación parabólica entre cuadros). */
export function tiempoImpacto(cuadros, { lado = "derecho", ini = -Infinity, fin = Infinity } = {}) {
  const s = serieVelocidad(cuadros, MUNECA[lado] ?? 16); let k = -1;
  for (let i = 0; i < s.length; i++) if (s[i].t >= ini && s[i].t <= fin && (k < 0 || s[i].v > s[k].v)) k = i;
  if (k < 0) return null;
  if (k > 0 && k < s.length - 1) {
    const [y0, y1, y2] = [s[k - 1].v, s[k].v, s[k + 1].v], den = y0 - 2 * y1 + y2;
    if (Math.abs(den) > 1e-9) { const d = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / den)); return { t: s[k].t + d * (s[k + 1].t - s[k - 1].t) / 2, v: y1 }; }
  }
  return { t: s[k].t, v: s[k].v };
}
/** Desfase d (s) tal que t_b = t_a + d, buscando la máxima correlación de las curvas de rapidez alrededor del impacto. */
export function afinarDesfase(cuadrosA, cuadrosB, tImpA, d0, { lado = "derecho", antes = 0.6, despues = 0.4, busqueda = 0.12, paso = 1 / 480 } = {}) {
  const sa = serieVelocidad(cuadrosA, MUNECA[lado] ?? 16), sb = serieVelocidad(cuadrosB, MUNECA[lado] ?? 16);
  let mejor = { d: d0, r: -Infinity };
  for (let d = d0 - busqueda; d <= d0 + busqueda + 1e-9; d += paso) {
    const xa = [], xb = [];
    for (let t = tImpA - antes; t <= tImpA + despues; t += 1 / 120) { const a = valorEn(sa, t), b = valorEn(sb, t + d); if (a != null && b != null) { xa.push(a); xb.push(b); } }
    if (xa.length < 10) continue;
    const ma = xa.reduce((s, x) => s + x, 0) / xa.length, mb = xb.reduce((s, x) => s + x, 0) / xb.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < xa.length; i++) { sab += (xa[i] - ma) * (xb[i] - mb); saa += (xa[i] - ma) ** 2; sbb += (xb[i] - mb) ** 2; }
    const r = sab / Math.sqrt(saa * sbb || 1); if (r > mejor.r) mejor = { d, r };
  }
  return mejor;
}

/** Suavizado gaussiano en el tiempo de las posiciones (sigma en cuadros): antes de derivar, para que el ruido no domine la rapidez. */
export function suavizarCuadros(cuadros, sigma = 2) {
  if (!(sigma > 0)) return cuadros;
  const r = Math.ceil(3 * sigma), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  return cuadros.map((c, i) => ({ t: c.t, lm: c.lm.map((p, j) => {
    if (!p) return p; let sx = 0, sy = 0, sz = 0, sw = 0;
    for (let k = -r; k <= r; k++) { const q = cuadros[i + k]?.lm[j]; if (!q) continue; const ww = w[k + r]; sx += ww * q[0]; sy += ww * q[1]; sz += ww * q[2]; sw += ww; }
    return [sx / sw, sy / sw, sz / sw, p[3]];
  }) }));
}
/** «Energía» de movimiento por cuadro: suma de la rapidez de codos, muñecas, rodillas y tobillos (pesada por visibilidad).
 *  Usa varios puntos a la vez: si una muñeca se tapa en una vista, la señal no se cae. */
export function serieEnergia(cuadros, puntos = [13, 14, 15, 16, 25, 26, 27, 28], sigma = 2) {
  const series = puntos.map((j) => serieVelocidad(suavizarCuadros(cuadros, sigma), j));
  return cuadros.map((c, i) => ({ t: c.t, v: series.reduce((s, se, k) => s + se[i].v * Math.min(1, c.lm[puntos[k]]?.[3] ?? 1), 0) }));
}
/** Desfase d (t_b = t_a + d) con la máxima correlación de las señales de energía en todo el tramo común (búsqueda en ±maxDesfase s). */
export function desfasePorCorrelacion(cuadrosA, cuadrosB, { maxDesfase = 1.5, paso = 1 / 240, fraccionSolape = 0.6 } = {}) {
  const sa = serieEnergia(cuadrosA), sb = serieEnergia(cuadrosB);
  const a0 = sa[0].t, a1 = sa[sa.length - 1].t, b0 = sb[0].t, b1 = sb[sb.length - 1].t;
  const minSolape = fraccionSolape * Math.min(a1 - a0, b1 - b0); // tramos que casi no se tocan dan correlaciones altas por azar
  let mejor = { d: 0, r: -Infinity }; const curva = [];
  for (let d = -maxDesfase; d <= maxDesfase + 1e-9; d += paso) {
    const ini = Math.max(a0, b0 - d), fin = Math.min(a1, b1 - d); if (fin - ini < minSolape) continue;
    const xa = [], xb = [];
    for (let t = ini; t <= fin; t += 1 / 120) { const x = valorEn(sa, t), y = valorEn(sb, t + d); if (x != null && y != null) { xa.push(x); xb.push(y); } }
    if (xa.length < 10) continue;
    const ma = xa.reduce((q, x) => q + x, 0) / xa.length, mb = xb.reduce((q, x) => q + x, 0) / xb.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < xa.length; i++) { sab += (xa[i] - ma) * (xb[i] - mb); saa += (xa[i] - ma) ** 2; sbb += (xb[i] - mb) ** 2; }
    const r = sab / Math.sqrt(saa * sbb || 1); curva.push([d, r]); if (r > mejor.r) mejor = { d, r };
  }
  return { ...mejor, curva };
}

// ---------- remuestreo, alineación y fusión ----------
/** Pose de la vista en el instante t (interpolación lineal de cada punto). null fuera del tramo. */
export function poseEnT(cuadros, t) {
  if (!cuadros.length || t < cuadros[0].t - 1e-9 || t > cuadros[cuadros.length - 1].t + 1e-9) return null;
  let lo = 0, hi = cuadros.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cuadros[m].t <= t) lo = m; else hi = m; }
  const a = cuadros[lo], b = cuadros[hi], u = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  return a.lm.map((p, j) => { const q = b.lm[j]; if (!p || !q) return p || q || null; return [0, 1, 2, 3].map((k) => (p[k] ?? 1) + u * ((q[k] ?? 1) - (p[k] ?? 1))); });
}

/**
 * Fusiona varias vistas. op: { ref = 0, lado, impactos: [t por vista] (opcional), k = 3 (razón de error profundidad/lateral de cada
 * cámara), umbralVis = 0.3, sincronia = "energia" | "impacto" }.
 *   "energia" (por defecto): correlación de la energía de movimiento de todo el tramo (más robusta cuando una muñeca se tapa).
 *   "impacto": pico de la muñeca en cada vista, afinado con la correlación de su rapidez alrededor del impacto.
 *   Con impactos a mano se usan tal cual: d = impacto_vista − impacto_referencia.
 */
export function fusionarVistas(vistas, op = {}) {
  const { ref = 0, lado = "derecho", k = 3, umbralVis = 0.3, sincronia = "energia" } = op;
  if (vistas.length < 2) throw new Error("Hacen falta al menos 2 vistas del mismo golpe.");
  const manual = vistas.every((_, i) => Number.isFinite(op.impactos?.[i]));
  const imp = vistas.map((v, i) => { const t = op.impactos?.[i]; if (Number.isFinite(t)) return { t, manual: true }; const r = tiempoImpacto(v.cuadros, { lado }); if (!r) throw new Error(`Vista ${i + 1}: no hay pose para estimar el impacto.`); return r; });
  const R0 = vistas[ref];
  const desfases = vistas.map((v, i) => {
    if (i === ref) return { d: 0, r: 1, metodo: "referencia" };
    if (manual) return { d: imp[i].t - imp[ref].t, r: null, metodo: "manual" };
    if (sincronia === "impacto") return { ...afinarDesfase(R0.cuadros, v.cuadros, imp[ref].t, imp[i].t - imp[ref].t, { lado }), metodo: "impacto" };
    const { d, r } = desfasePorCorrelacion(R0.cuadros, v.cuadros); return { d, r, metodo: "energia" };
  });
  // el impacto de cada vista, en la línea de tiempo de la referencia (para el archivo de salida)
  if (!manual) imp.forEach((x, i) => { if (i !== ref) x.enReferencia = x.t - desfases[i].d; });
  // línea de tiempo: cuadros de la vista de referencia donde todas las vistas tienen pose
  const tiempos = R0.cuadros.map((c) => c.t).filter((t) => vistas.every((v, i) => poseEnT(v.cuadros, t + desfases[i].d)));
  if (tiempos.length < 5) throw new Error("Las vistas casi no se solapan en el tiempo después de sincronizar: revisa los tramos o el impacto de cada video.");
  const poses = vistas.map((v, i) => tiempos.map((t) => poseEnT(v.cuadros, t + desfases[i].d)));
  // rotación de cada vista a los ejes de la referencia (todos los puntos del cuerpo 11–32 de todos los cuadros, con peso por visibilidad)
  const rot = vistas.map((v, i) => {
    if (i === ref) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const a = [], b = [], w = [];
    poses[i].forEach((P, f) => { for (let j = 11; j < N; j++) { const p = poses[ref][f][j], q = P[j]; if (!p || !q) continue; const ww = Math.min(p[3] ?? 1, q[3] ?? 1); if (ww < umbralVis) continue; a.push(p); b.push(q); w.push(ww); } });
    if (a.length < 12) throw new Error(`Vista ${i + 1}: pocos puntos visibles en común con la referencia para alinear.`);
    return kabsch(a, b, w);
  });
  // información (inversa de la covarianza) de cada vista en ejes de la referencia: en el eje de su cámara pesa 1/k²
  const info = rot.map((R) => { const D = [[1, 0, 0], [0, 1, 0], [0, 0, 1 / (k * k)]]; return mul(mul(R, D), transp(R)); });
  const cuadros = tiempos.map((t, f) => ({ t, lm: Array.from({ length: N }, (_, j) => {
    let M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], s = [0, 0, 0], visMax = 0, n = 0;
    vistas.forEach((_, i) => {
      const q = poses[i][f][j]; if (!q) return; const vis = q[3] ?? 1; visMax = Math.max(visMax, vis);
      const w = Math.max(vis, 1e-3) * (vis >= umbralVis ? 1 : 0.05); const x = aplicarR(rot[i], q), I = info[i];
      for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) M[r][c] += w * I[r][c]; s[r] += w * (I[r][0] * x[0] + I[r][1] * x[1] + I[r][2] * x[2]); } n++;
    });
    const Mi = n ? inv3(M) : null; if (!Mi) return null;
    const x = aplicarR(Mi, s); return [x[0], x[1], x[2], visMax];
  }) }));
  // consistencia entre vistas (después de alinear): distancia de cada vista a la fusión, por punto. NO es exactitud frente a la realidad.
  const PUNTOS = { hombro_izq: 11, hombro_der: 12, codo_izq: 13, codo_der: 14, muneca_izq: 15, muneca_der: 16, cadera_izq: 23, cadera_der: 24, rodilla_izq: 25, rodilla_der: 26, tobillo_izq: 27, tobillo_der: 28 };
  const consistencia = {};
  for (const [nom, j] of Object.entries(PUNTOS)) {
    const d = []; cuadros.forEach((c, f) => vistas.forEach((_, i) => { const q = poses[i][f][j], x = c.lm[j]; if (q && x && (q[3] ?? 1) >= umbralVis) d.push(normaV(resta(aplicarR(rot[i], q), x))); }));
    d.sort((x, y) => x - y); consistencia[nom] = d.length ? d[Math.floor(d.length / 2)] : null;
  }
  return { cuadros, tiempos, desfases, impactos: imp, rotaciones: rot, angulosRotacion: rot.map(anguloRotacion), consistencia, ref, k };
}

/** Archivo `bio3d-captura/1` (se carga en la pestaña Comparar del simulador) a partir del resultado de fusionarVistas. */
export function aCaptura(res, vistas, { lado = "derecho", descripcion = "" } = {}) {
  const R = vistas[res.ref];
  const fps = res.tiempos.length > 1 ? Math.round((res.tiempos.length - 1) / (res.tiempos[res.tiempos.length - 1] - res.tiempos[0])) : 30;
  return { formato: "bio3d-captura/1", descripcion: descripcion || `Fusión de ${vistas.length} vistas (${vistas.map((v) => v.nombre || v.camara).join(" + ")})`,
    origen: "biomecanica_3d · multiangulo (prototipo)", sistema: "mediapipe_world", camara: R.camara || "atras", fps, lado,
    t_impacto: +res.impactos[res.ref].t.toFixed(4), t_impacto_estimado: !res.impactos[res.ref].manual,
    vistas: vistas.map((v, i) => ({ nombre: v.nombre, camara: v.camara, desfase_s: +res.desfases[i].d.toFixed(4), correlacion: res.desfases[i].r == null ? null : +res.desfases[i].r.toFixed(3), giro_grados: +res.angulosRotacion[i].toFixed(1) })),
    consistencia_m: Object.fromEntries(Object.entries(res.consistencia).map(([k, v]) => [k, v == null ? null : +v.toFixed(4)])),
    cuadros: res.cuadros.map((c) => ({ t: +c.t.toFixed(4), lm: c.lm.map((p) => (p ? p.map((x) => +x.toFixed(4)) : [0, 0, 0, 0])) })) };
}

// ---------- camino B: cámaras calibradas ----------
/** Proyección de un punto 3D con una matriz P (3×4). Devuelve [u, v]. */
export function proyectar(P, X) { const h = [0, 1, 2].map((r) => P[r][0] * X[0] + P[r][1] * X[1] + P[r][2] * X[2] + P[r][3]); return [h[0] / h[2], h[1] / h[2]]; }
/** Triangulación lineal (DLT) de un punto visto por varias cámaras: Ps = [P 3×4], uv = [[u,v]], w = pesos (visibilidad). */
export function triangularDLT(Ps, uv, w = null) {
  const A = [];
  Ps.forEach((P, i) => { if (!uv[i]) return; const k = w ? w[i] : 1; const [u, v] = uv[i]; A.push(P[2].map((x, c) => k * (u * x - P[0][c]))); A.push(P[2].map((x, c) => k * (v * x - P[1][c]))); });
  if (A.length < 4) return null;
  const AtA = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => A.reduce((s, f) => s + f[r] * f[c], 0)));
  const { val, vec } = eigSim(AtA); const m = val.indexOf(Math.min(...val)); const X = [0, 1, 2, 3].map((i) => vec[i][m]);
  return [X[0] / X[3], X[1] / X[3], X[2] / X[3]];
}
/** Cámara de prueba: mira al origen desde `pos`, con focal f (px) y centro (cx, cy). Eje y de la imagen hacia abajo. */
export function camaraMirando(pos, { f = 1000, cx = 640, cy = 360, arriba = [0, 1, 0] } = {}) {
  const zc = resta([0, 0, 0], pos).map((x, _, a) => x / normaV(a)); // eje óptico
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let xc = cruz(zc, arriba); xc = xc.map((x) => x / normaV(xc)); const yc = cruz(zc, xc);
  const Rw = [xc, yc, zc], t = aplicarR(Rw, pos).map((x) => -x);
  const K = [[f, 0, cx], [0, f, cy], [0, 0, 1]];
  return { P: mul(K, Rw.map((fila, r) => [...fila, t[r]])), R: Rw, pos };
}
