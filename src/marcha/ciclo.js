// Detección de ciclos (contacto inicial) y normalización 0–100 %.
import { interpolarSerie } from "./angulos.js";

export function suavizar(ys, radio = 2) {
  const n = ys.length, out = new Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let k = -radio; k <= radio; k++) {
      const j = i + k;
      if (j < 0 || j >= n || !Number.isFinite(ys[j])) continue;
      const ww = radio + 1 - Math.abs(k);
      s += ys[j] * ww; w += ww;
    }
    out[i] = w ? s / w : ys[i];
  }
  return out;
}

/**
 * Contactos iniciales: mínimos locales de la altura del talón (Y arriba).
 * `tiempos` en segundos. Devuelve índices de cuadro.
 */
export function detectarContactos(alturas, tiempos, { minPeriodo = 0.7, prominencia = 0.012 } = {}) {
  const y = suavizar(alturas, 2);
  const n = y.length;
  const cand = [];
  for (let i = 2; i < n - 2; i++) {
    if (!(y[i] <= y[i - 1] && y[i] <= y[i + 1] && y[i] < y[i - 2] && y[i] < y[i + 2])) continue;
    const izq = Math.max(...y.slice(Math.max(0, i - 8), i));
    const der = Math.max(...y.slice(i + 1, Math.min(n, i + 9)));
    if (Math.min(izq, der) - y[i] < prominencia) continue;
    cand.push(i);
  }
  const out = [];
  for (const i of cand) {
    if (!out.length) { out.push(i); continue; }
    const dt = (tiempos[i] ?? i) - (tiempos[out[out.length - 1]] ?? out[out.length - 1]);
    if (dt >= minPeriodo) out.push(i);
    else if (y[i] < y[out[out.length - 1]]) out[out.length - 1] = i;
  }
  return out;
}

export function ciclosDesdeContactos(contactos) {
  const ciclos = [];
  for (let i = 0; i < contactos.length - 1; i++) {
    const a = contactos[i], b = contactos[i + 1];
    if (b > a) ciclos.push({ i0: a, i1: b });
  }
  return ciclos;
}

/** Recorte manual: índices de inicio y fin (contacto ipsilateral siguiente). */
export function cicloManual(i0, i1) {
  const a = Math.max(0, Math.min(i0, i1));
  const b = Math.max(i0, i1);
  if (b - a < 4) throw new Error("El recorte del ciclo es demasiado corto.");
  return { i0: a, i1: b };
}

/**
 * Remuestrea un canal a 101 puntos (0…100 %).
 * `xs` puede ser tiempo o índice; se usa el tramo [i0, i1] inclusive.
 */
export function remuestrearCiclo(xs, ys, i0, i1, n = 101) {
  const x0 = xs[i0], x1 = xs[i1];
  const out = new Array(n);
  for (let k = 0; k < n; k++) {
    const x = x0 + (x1 - x0) * (k / (n - 1));
    out[k] = interpolarSerie(xs.slice(i0, i1 + 1), ys.slice(i0, i1 + 1), x);
  }
  return out;
}

export function normalizarCanales(series, i0, i1, n = 101) {
  const xs = series.t;
  const out = { pct: Array.from({ length: n }, (_, i) => (i / (n - 1)) * 100) };
  for (const id of Object.keys(series)) {
    if (id === "t") continue;
    out[id] = remuestrearCiclo(xs, series[id], i0, i1, n);
  }
  return out;
}

export function promedioCiclos(ciclosNorm) {
  if (!ciclosNorm.length) return null;
  const ids = Object.keys(ciclosNorm[0]).filter((k) => k !== "pct");
  const n = ciclosNorm[0].pct.length;
  const out = { pct: ciclosNorm[0].pct.slice() };
  for (const id of ids) {
    const media = new Array(n).fill(0);
    const de = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const vs = ciclosNorm.map((c) => c[id][i]).filter(Number.isFinite);
      const m = vs.reduce((s, v) => s + v, 0) / Math.max(1, vs.length);
      media[i] = vs.length ? m : NaN;
      const varr = vs.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, vs.length);
      de[i] = Math.sqrt(varr);
    }
    out[id] = media;
    out[id + "_de"] = de;
  }
  return out;
}

export function periodoMinimo(mov) {
  return mov === "carrera" ? 0.42 : 0.7;
}

export function detectarYNormalizar(cuadros, { lado = "der", mov = "marcha", ciclo = null } = {}) {
  const t = cuadros.map((c) => c.t);
  const talon = lado === "izq" ? "talon_izq_y" : "talon_der_y";
  const alturas = cuadros.map((c) => c[talon] ?? c.talon_y);
  const contactos = detectarContactos(alturas, t, { minPeriodo: periodoMinimo(mov) });
  let ciclos = ciclosDesdeContactos(contactos);
  if (ciclo) ciclos = [cicloManual(ciclo.i0, ciclo.i1)];
  const ids = Object.keys(cuadros[0] || {}).filter((k) => k !== "t" && k !== "lm" && k !== "img");
  const series = { t };
  for (const id of ids) series[id] = cuadros.map((c) => c[id]);
  const norms = ciclos.map((c) => normalizarCanales(series, c.i0, c.i1));
  return { contactos, ciclos, normas: norms, promedio: promedioCiclos(norms) };
}
