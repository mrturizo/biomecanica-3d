// Ángulos articulares de marcha y carrera a partir de puntos 3D.
// Sin Three.js: se prueba en Node (tests/marcha.test.mjs).
//
// Sistema del laboratorio (Y arriba, sujeto camina hacia +Z, derecha del sujeto = −X):
//   Sagital:  + flexión / − extensión; tobillo + dorsiflexión / − plantiflexión;
//             pelvis + inclinación anterior; tronco + inclinación hacia delante.
//   Frontal:  cadera + aducción / − abducción; rodilla + valgo / − varo;
//             oblicuidad pélvica + = hemipelvis ipsilateral más alta;
//             tronco + = inclinación hacia el lado ipsilateral.
//   Transversal: pelvis/tronco + = rotación interna (lado ipsilateral adelantado);
//             cadera + = rotación interna; pie + = punta hacia fuera (toe-out).

export const R2D = 180 / Math.PI;
export const D2R = Math.PI / 180;

export const MP = {
  nariz: 0,
  hombro_izq: 11, hombro_der: 12,
  codo_izq: 13, codo_der: 14,
  muneca_izq: 15, muneca_der: 16,
  cadera_izq: 23, cadera_der: 24,
  rodilla_izq: 25, rodilla_der: 26,
  tobillo_izq: 27, tobillo_der: 28,
  talon_izq: 29, talon_der: 30,
  pie_izq: 31, pie_der: 32,
};

export const LADO = {
  der: {
    hombro: 12, codo: 14, muneca: 16, cadera: 24, rodilla: 26, tobillo: 28, talon: 30, pie: 32,
    hombroC: 11, caderaC: 23, signo: 1,
  },
  izq: {
    hombro: 11, codo: 13, muneca: 15, cadera: 23, rodilla: 25, tobillo: 27, talon: 29, pie: 31,
    hombroC: 12, caderaC: 24, signo: -1,
  },
};

export function xyz(p) {
  if (!p) return null;
  if (Array.isArray(p)) return { x: p[0], y: p[1], z: p[2] ?? 0, vis: p[3] ?? p[2] ?? 1 };
  return { x: p.x, y: p.y, z: p.z ?? 0, vis: p.vis ?? 1 };
}

export function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
export function add(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
export function mul(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }
export function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
export function cruz(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
export function norma(a) { return Math.hypot(a.x, a.y, a.z); }
export function normalizar(a) {
  const n = norma(a);
  return n < 1e-12 ? { x: 0, y: 0, z: 0 } : mul(a, 1 / n);
}
export function medio(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }; }
export function envolver(d) { return ((d + 540) % 360) - 180; }

export function angulo3(a, b, c) {
  const u = sub(a, b), v = sub(c, b);
  const nu = norma(u), nv = norma(v);
  if (nu < 1e-12 || nv < 1e-12) return NaN;
  const cos = Math.max(-1, Math.min(1, dot(u, v) / (nu * nv)));
  return Math.acos(cos) * R2D;
}

/** Ángulo con signo de `desde` hacia `hacia` alrededor de `eje` (regla de la mano derecha), en grados. */
export function anguloFirmado(desde, hacia, eje) {
  const a = normalizar(desde), b = normalizar(hacia), e = normalizar(eje);
  const c = cruz(a, b);
  return Math.atan2(dot(c, e), dot(a, b)) * R2D;
}

export function proyectarPlano(v, n) {
  const nn = normalizar(n);
  return sub(v, mul(nn, dot(v, nn)));
}

/** MediaPipe world (x derecha de imagen, y abajo, z hacia la cámara) → laboratorio Y arriba. */
export function mundoALab(p) {
  const q = xyz(p);
  if (!q) return null;
  return { x: q.x, y: -q.y, z: q.z, vis: q.vis };
}

/** Landmark 2D de imagen (x derecha, y abajo, 0–1) → plano con Y arriba. z = 0. */
export function imagenALab(p) {
  const q = xyz(p);
  if (!q) return null;
  return { x: q.x, y: -q.y, z: 0, vis: q.vis };
}

export function flexionRodilla(cadera, rodilla, tobillo) {
  const a = angulo3(cadera, rodilla, tobillo);
  return Number.isFinite(a) ? 180 - a : NaN;
}

/**
 * Dorsiflexión: 0° cuando el pie es perpendicular a la pierna.
 * + dorsiflexión (punta hacia la espinilla), − plantiflexión.
 */
export function dorsiflexTobillo(rodilla, tobillo, punta) {
  const a = angulo3(rodilla, tobillo, punta);
  return Number.isFinite(a) ? 90 - a : NaN;
}

function ejeML(caderaDer, caderaIzq) {
  // De derecha a izquierda del sujeto ≈ +X del laboratorio si el sujeto mira a +Z.
  return normalizar(sub(caderaIzq, caderaDer));
}

function adelanteDesdePelvis(caderaDer, caderaIzq, dirMarcha) {
  const ml = ejeML(caderaDer, caderaIzq);
  const arriba = { x: 0, y: 1, z: 0 };
  let ant = cruz(ml, arriba);
  if (norma(ant) < 1e-8) ant = { x: 0, y: 0, z: 1 };
  ant = normalizar(ant);
  if (dirMarcha && dot(ant, dirMarcha) < 0) ant = mul(ant, -1);
  return { ml, ant, arriba: normalizar(cruz(ant, ml)) };
}

export function inclinacionSagital(desde, hacia, ant) {
  const v = sub(hacia, desde);
  const sag = proyectarPlano(v, cruz(ant, { x: 0, y: 1, z: 0 }));
  return Math.atan2(dot(sag, ant), sag.y) * R2D;
}

/**
 * Flexión de cadera en el plano sagital de la pelvis: muslo vs. eje longitudinal
 * de la pelvis hacia abajo. + flexión (muslo adelantado), − extensión.
 */
export function flexionCadera(cadera, rodilla, pelvis) {
  const muslo = sub(rodilla, cadera);
  const abajo = mul(pelvis.arriba, -1);
  const sag = proyectarPlano(muslo, pelvis.ml);
  // ml va de derecha a izquierda (+X): el giro hacia +Z (flexión) sale negativo con la mano derecha → se invierte.
  return -anguloFirmado(abajo, sag, pelvis.ml);
}

export function aduccionCadera(cadera, rodilla, pelvis, lado) {
  const muslo = sub(rodilla, cadera);
  const abajo = mul(pelvis.arriba, -1);
  const front = proyectarPlano(muslo, pelvis.ant);
  // Aducción: muslo hacia la línea media. Derecha: hacia +ml (izquierda del sujeto).
  const haciaMedial = lado === "der" ? pelvis.ml : mul(pelvis.ml, -1);
  return Math.atan2(dot(front, haciaMedial), -front.y) * R2D;
}

export function rotacionCadera(cadera, rodilla, tobillo, pelvis, lado) {
  const muslo = normalizar(sub(rodilla, cadera));
  const pierna = sub(tobillo, rodilla);
  const frente0 = proyectarPlano(pelvis.ant, muslo);
  const frente1 = proyectarPlano(pierna, muslo);
  if (norma(frente0) < 1e-8 || norma(frente1) < 1e-8) return NaN;
  const s = lado === "der" ? 1 : -1;
  // Rotación interna: la pierna gira hacia medial alrededor del muslo.
  return s * anguloFirmado(frente0, frente1, muslo);
}

export function valgoRodilla(cadera, rodilla, tobillo, pelvis, lado) {
  const muslo = sub(rodilla, cadera);
  const pierna = sub(tobillo, rodilla);
  const n = pelvis.ant;
  const a = proyectarPlano(muslo, n), b = proyectarPlano(pierna, n);
  // + valgo: la pierna se desvía hacia medial respecto al muslo.
  const signo = lado === "der" ? 1 : -1;
  return signo * anguloFirmado(a, b, n);
}

export function oblicuidadPelvica(caderaIps, caderaContra) {
  const d = sub(caderaIps, caderaContra);
  return Math.atan2(d.y, Math.hypot(d.x, d.z)) * R2D;
}

export function rotacionPelvica(caderaDer, caderaIzq, dirMarcha) {
  const ml = sub(caderaIzq, caderaDer);
  const yaw = Math.atan2(ml.z, ml.x) * R2D; // 0 si la línea de caderas es +X
  const avance = dirMarcha ? Math.atan2(dirMarcha.x, dirMarcha.z) * R2D : 0;
  return envolver(yaw - avance);
}

export function inclinacionLateralTronco(caderaMed, hombroMed, pelvis, lado) {
  const v = sub(hombroMed, caderaMed);
  const haciaIps = lado === "der" ? mul(pelvis.ml, -1) : pelvis.ml;
  return Math.atan2(dot(v, haciaIps), v.y) * R2D;
}

export function rotacionTronco(hombroDer, hombroIzq, dirMarcha) {
  return rotacionPelvica(hombroDer, hombroIzq, dirMarcha);
}

export function progresionPie(talon, punta, dirMarcha, lado) {
  const pie = sub(punta, talon);
  const dir = dirMarcha && norma(dirMarcha) > 1e-8 ? dirMarcha : { x: 0, y: 0, z: 1 };
  const ang = Math.atan2(pie.x, pie.z) * R2D - Math.atan2(dir.x, dir.z) * R2D;
  // + toe-out: punta hacia fuera. Derecha: +X es izquierda, así que toe-out derecho es −X → invertimos.
  const s = lado === "der" ? -1 : 1;
  return envolver(s * ang);
}

export function marcoPelvis(pts, dirMarcha) {
  const cd = xyz(pts[MP.cadera_der] ?? pts.cadera_der);
  const ci = xyz(pts[MP.cadera_izq] ?? pts.cadera_izq);
  if (!cd || !ci) return null;
  return adelanteDesdePelvis(cd, ci, dirMarcha);
}

function punto(pts, i) {
  if (!pts) return null;
  if (Array.isArray(pts)) return xyz(pts[i]);
  const nombres = Object.keys(MP);
  for (const n of nombres) if (MP[n] === i && pts[n]) return xyz(pts[n]);
  return xyz(pts[i]);
}

/**
 * Ángulos de un lado a partir de 33 landmarks (array) o un mapa de nombres.
 * `dirMarcha` es un vector horizontal; si falta se infiere de talón→punta.
 */
export function angulosDePose(pts, { lado = "der", dirMarcha = null } = {}) {
  const L = LADO[lado] ?? LADO.der;
  const cadera = punto(pts, L.cadera), rodilla = punto(pts, L.rodilla), tobillo = punto(pts, L.tobillo);
  const talon = punto(pts, L.talon), punta = punto(pts, L.pie);
  const caderaC = punto(pts, L.caderaC);
  const hombro = punto(pts, L.hombro), hombroC = punto(pts, L.hombroC);
  const cDer = punto(pts, MP.cadera_der), cIzq = punto(pts, MP.cadera_izq);
  const hDer = punto(pts, MP.hombro_der), hIzq = punto(pts, MP.hombro_izq);
  if (!cadera || !rodilla || !tobillo || !cDer || !cIzq || !hDer || !hIzq) {
    return null;
  }
  let dir = dirMarcha;
  if (!dir && talon && punta) dir = { x: punta.x - talon.x, y: 0, z: punta.z - talon.z };
  if (!dir) dir = { x: 0, y: 0, z: 1 };
  const pelvis = adelanteDesdePelvis(cDer, cIzq, dir);
  const cMed = medio(cDer, cIzq), hMed = medio(hDer, hIzq);
  const pieRef = punta || tobillo;
  const out = {
    cadera_flex: flexionCadera(cadera, rodilla, pelvis),
    rodilla_flex: flexionRodilla(cadera, rodilla, tobillo),
    tobillo_df: dorsiflexTobillo(rodilla, tobillo, pieRef),
    pelvis_tilt: Math.atan2(dot(pelvis.arriba, pelvis.ant), pelvis.arriba.y) * R2D,
    tronco_sag: inclinacionSagital(cMed, hMed, pelvis.ant),
    pelvis_obl: caderaC ? oblicuidadPelvica(cadera, caderaC) : NaN,
    cadera_add: aduccionCadera(cadera, rodilla, pelvis, lado),
    rodilla_valgo: valgoRodilla(cadera, rodilla, tobillo, pelvis, lado),
    tronco_lat: inclinacionLateralTronco(cMed, hMed, pelvis, lado),
    pelvis_rot: rotacionPelvica(cDer, cIzq, dir),
    tronco_rot: rotacionTronco(hDer, hIzq, dir),
    cadera_rot: rotacionCadera(cadera, rodilla, tobillo, pelvis, lado),
    pie_prog: talon && punta ? progresionPie(talon, punta, dir, lado) : NaN,
  };
  return out;
}

export const ARTICULACIONES = {
  sagital: [
    { id: "cadera_flex", nombre: "Cadera", conv: "+ Flexión / − Extensión", unidad: "°" },
    { id: "rodilla_flex", nombre: "Rodilla", conv: "+ Flexión / − Extensión", unidad: "°" },
    { id: "tobillo_df", nombre: "Tobillo", conv: "+ Dorsiflexión / − Plantiflexión", unidad: "°" },
    { id: "pelvis_tilt", nombre: "Pelvis", conv: "+ Inclinación anterior / − Posterior", unidad: "°" },
    { id: "tronco_sag", nombre: "Tronco", conv: "+ Inclinación adelante / − Atrás", unidad: "°" },
  ],
  frontal: [
    { id: "pelvis_obl", nombre: "Oblicuidad pélvica", conv: "+ Hemipelvis ipsilateral alta / − Caída", unidad: "°" },
    { id: "cadera_add", nombre: "Cadera", conv: "+ Aducción / − Abducción", unidad: "°" },
    { id: "rodilla_valgo", nombre: "Rodilla", conv: "+ Valgo / − Varo", unidad: "°" },
    { id: "tronco_lat", nombre: "Tronco", conv: "+ Inclinación ipsilateral / − Contralateral", unidad: "°" },
  ],
  transversal: [
    { id: "pelvis_rot", nombre: "Rotación pélvica", conv: "+ Rotación interna / − Externa", unidad: "°" },
    { id: "tronco_rot", nombre: "Rotación de tronco", conv: "+ Cintura escapular interna / − Externa", unidad: "°" },
    { id: "cadera_rot", nombre: "Cadera", conv: "+ Rotación interna / − Externa", unidad: "°" },
    { id: "pie_prog", nombre: "Progresión del pie", conv: "+ Punta hacia fuera / − Hacia dentro", unidad: "°" },
  ],
};

export const IDS_ANGULO = [
  ...ARTICULACIONES.sagital, ...ARTICULACIONES.frontal, ...ARTICULACIONES.transversal,
].map((a) => a.id);

export function metricasCurva(valores) {
  const v = valores.filter((x) => Number.isFinite(x));
  if (!v.length) return { min: NaN, max: NaN, rom: NaN, media: NaN };
  let min = v[0], max = v[0], s = 0;
  for (const x of v) { if (x < min) min = x; if (x > max) max = x; s += x; }
  return { min, max, rom: max - min, media: s / v.length };
}

export function interpolarSerie(xs, ys, x) {
  if (!xs.length) return NaN;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let i = 1;
  while (i < xs.length && xs[i] < x) i++;
  const t = (x - xs[i - 1]) / Math.max(1e-12, xs[i] - xs[i - 1]);
  const a = ys[i - 1], b = ys[i];
  if (!Number.isFinite(a)) return b;
  if (!Number.isFinite(b)) return a;
  return a + (b - a) * t;
}
