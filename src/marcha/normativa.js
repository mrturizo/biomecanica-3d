// Curvas cinemáticas de referencia (adulto, ciclo 0–100 %).
// Marcha: forma típica de Winter (Biomechanics and Motor Control of Human Movement)
// y fases de Perry (Gait Analysis). Carrera: forma típica de Novacheck
// (The biomechanics of running, Gait & Posture, 1998).
// Los valores son de referencia docente (±1 DE sombreada), no una norma de laboratorio.

function coseno(u) { return 0.5 - 0.5 * Math.cos(Math.PI * u); }

/** Interpola claves [porcentaje, valor] a n muestras (0…100 %). */
export function interpolarClaves(claves, n = 101) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i / (n - 1)) * 100;
    let k = 0;
    while (k < claves.length - 2 && claves[k + 1][0] < p) k++;
    const a = claves[k], b = claves[k + 1] ?? a;
    const span = Math.max(1e-9, b[0] - a[0]);
    const u = Math.max(0, Math.min(1, (p - a[0]) / span));
    out[i] = a[1] + (b[1] - a[1]) * coseno(u);
  }
  return out;
}

function banda(media, de) {
  return { media, de, bajo: media.map((v, i) => v - de[i]), alto: media.map((v, i) => v + de[i]) };
}

function deConst(n, s) { return new Array(n).fill(s); }

export const FASES_MARCHA = [
  { id: "contacto_inicial", nombre: "Contacto inicial", corto: "CI", ini: 0, fin: 2, grupo: "apoyo" },
  { id: "respuesta_carga", nombre: "Respuesta a la carga", corto: "RC", ini: 2, fin: 10, grupo: "apoyo" },
  { id: "apoyo_medio", nombre: "Apoyo medio", corto: "AM", ini: 10, fin: 30, grupo: "apoyo" },
  { id: "apoyo_terminal", nombre: "Apoyo terminal", corto: "AT", ini: 30, fin: 50, grupo: "apoyo" },
  { id: "pre_balanceo", nombre: "Pre-balanceo", corto: "PB", ini: 50, fin: 60, grupo: "apoyo" },
  { id: "balanceo_inicial", nombre: "Balanceo inicial", corto: "BI", ini: 60, fin: 73, grupo: "balanceo" },
  { id: "balanceo_medio", nombre: "Balanceo medio", corto: "BM", ini: 73, fin: 87, grupo: "balanceo" },
  { id: "balanceo_terminal", nombre: "Balanceo terminal", corto: "BT", ini: 87, fin: 100, grupo: "balanceo" },
];

export const FASES_CARRERA = [
  { id: "apoyo", nombre: "Apoyo", corto: "Apoyo", ini: 0, fin: 38, grupo: "apoyo" },
  { id: "vuelo_1", nombre: "Vuelo / suspensión", corto: "Vuelo", ini: 38, fin: 50, grupo: "vuelo" },
  { id: "balanceo", nombre: "Balanceo", corto: "Bal.", ini: 50, fin: 85, grupo: "balanceo" },
  { id: "vuelo_2", nombre: "Vuelo / suspensión", corto: "Vuelo", ini: 85, fin: 100, grupo: "vuelo" },
];

export const DESPEGUE = { marcha: 60, carrera: 38 };

const N = 101;

function curva(claves, de) {
  const media = interpolarClaves(claves, N);
  return banda(media, deConst(N, de));
}

const MARCHA = {
  cadera_flex: curva([[0, 32], [12, 22], [30, 8], [50, -8], [62, -12], [75, 16], [88, 32], [100, 32]], 5),
  rodilla_flex: curva([[0, 4], [8, 10], [15, 18], [30, 8], [42, 6], [50, 14], [60, 40], [72, 61], [85, 32], [95, 8], [100, 4]], 5.5),
  tobillo_df: curva([[0, 2], [8, -6], [20, 6], [40, 11], [48, 12], [58, -16], [70, -4], [85, 3], [100, 2]], 4),
  pelvis_tilt: curva([[0, 11], [25, 10], [50, 12.5], [70, 11], [100, 11]], 3),
  tronco_sag: curva([[0, 3], [30, 4], [60, 3.5], [100, 3]], 2.5),
  pelvis_obl: curva([[0, 0], [15, 4], [30, 2], [50, -3], [62, -5], [80, 2], [100, 0]], 2.5),
  cadera_add: curva([[0, 2], [15, 7], [40, 6], [60, 1], [75, -4], [100, 2]], 3),
  rodilla_valgo: curva([[0, 1], [20, 3], [50, 2], [70, 1], [100, 1]], 2.5),
  tronco_lat: curva([[0, 1], [20, 3], [50, -2], [70, -3], [100, 1]], 2),
  pelvis_rot: curva([[0, 5], [30, 0], [50, -5], [62, -4], [80, 3], [100, 5]], 3),
  tronco_rot: curva([[0, -4], [30, 0], [50, 5], [62, 4], [80, -3], [100, -4]], 3.5),
  cadera_rot: curva([[0, 4], [20, -2], [50, -6], [70, 6], [100, 4]], 4),
  pie_prog: curva([[0, 7], [50, 8], [70, 6], [100, 7]], 4),
};

const CARRERA = {
  cadera_flex: curva([[0, 38], [15, 28], [30, 8], [38, -6], [50, 10], [70, 52], [85, 42], [100, 38]], 6),
  rodilla_flex: curva([[0, 20], [12, 38], [22, 43], [32, 28], [38, 22], [52, 55], [70, 104], [85, 62], [100, 20]], 7),
  tobillo_df: curva([[0, 6], [10, 12], [22, 22], [32, 8], [38, -24], [50, -8], [70, 4], [88, 8], [100, 6]], 5),
  pelvis_tilt: curva([[0, 14], [20, 12], [38, 16], [70, 13], [100, 14]], 3.5),
  tronco_sag: curva([[0, 8], [20, 10], [38, 9], [70, 8], [100, 8]], 3),
  pelvis_obl: curva([[0, 1], [18, 5], [38, -2], [60, -4], [80, 2], [100, 1]], 3),
  cadera_add: curva([[0, 4], [20, 9], [38, 3], [70, -2], [100, 4]], 3.5),
  rodilla_valgo: curva([[0, 2], [22, 5], [38, 2], [70, 1], [100, 2]], 3),
  tronco_lat: curva([[0, 2], [20, 4], [50, -3], [100, 2]], 2.5),
  pelvis_rot: curva([[0, 6], [20, 0], [38, -6], [70, 4], [100, 6]], 3.5),
  tronco_rot: curva([[0, -6], [20, 0], [38, 7], [70, -4], [100, -6]], 4),
  cadera_rot: curva([[0, 5], [22, -3], [38, -6], [70, 8], [100, 5]], 4.5),
  pie_prog: curva([[0, 6], [38, 7], [70, 5], [100, 6]], 4.5),
};

export const NORMATIVA = { marcha: MARCHA, carrera: CARRERA };

export function fasesDe(mov) {
  return mov === "carrera" ? FASES_CARRERA : FASES_MARCHA;
}

export function despegueDe(mov) {
  return DESPEGUE[mov] ?? DESPEGUE.marcha;
}

export function faseEn(mov, pct) {
  const p = Math.max(0, Math.min(100, pct));
  const fases = fasesDe(mov);
  return fases.find((f) => p >= f.ini && (p < f.fin || f.fin === 100)) ?? fases[fases.length - 1];
}

export function curvaNormativa(mov, id) {
  const tabla = NORMATIVA[mov] ?? NORMATIVA.marcha;
  return tabla[id] ?? null;
}

export function muestraNormativa(mov, pct) {
  const i = Math.max(0, Math.min(100, pct));
  const i0 = Math.floor(i), i1 = Math.min(100, i0 + 1), t = i - i0;
  const tabla = NORMATIVA[mov] ?? NORMATIVA.marcha;
  const out = {};
  for (const id of Object.keys(tabla)) {
    const m = tabla[id].media;
    out[id] = m[i0] + (m[i1] - m[i0]) * t;
  }
  return out;
}

export function picoEnRango(media, ini, fin) {
  let max = -Infinity, im = ini;
  for (let i = ini; i <= fin; i++) if (media[i] > max) { max = media[i]; im = i; }
  return { valor: max, pct: im };
}

export function valleEnRango(media, ini, fin) {
  let min = Infinity, im = ini;
  for (let i = ini; i <= fin; i++) if (media[i] < min) { min = media[i]; im = i; }
  return { valor: min, pct: im };
}

export const FUENTES = {
  marcha: "Marcha normal de adulto: forma de las curvas según Winter; fases según Perry. Bandas = ±1 DE de referencia docente.",
  carrera: "Carrera: forma de las curvas según Novacheck 1998. Bandas = ±1 DE de referencia docente. Despegue ≈ 38 %.",
};
