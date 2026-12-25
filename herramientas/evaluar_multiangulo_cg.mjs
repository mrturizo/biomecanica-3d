// Evalúa, sin volver a renderizar, la fusión de las vistas detectadas en _prueba_cg/resultado.json frente a la verdad (verdad.json),
// con cada método de sincronía. Uso: node herramientas/evaluar_multiangulo_cg.mjs _prueba_cg [retraso_cuadros_vista2=5]
import fs from "fs";
import { fusionarVistas, kabsch, aplicarR, tiempoImpacto } from "../src/multiangulo.js";
const dir = process.argv[2] || "_prueba_cg", RET = Number(process.argv[3] ?? 5);
const V = JSON.parse(fs.readFileSync(`${dir}/verdad.json`)), R = JSON.parse(fs.readFileSync(`${dir}/resultado.json`));
const fps = V.fps, real = RET / fps;
const gt = (t) => { const k = Math.round(t * fps); if (k < 0 || k >= V.cuadros.length) return null; const lm = V.cuadros[k].lm, c = [0, 1, 2].map((i) => (lm[23][i] + lm[24][i]) / 2); return lm.map((p) => [-(p[0] - c[0]), -(p[1] - c[1]), p[2] - c[2]]); };
function error(cuadros, desf = 0) {
  const a = [], b = [];
  for (const c of cuadros) { const g = gt(c.t + desf); if (!g) continue; for (let j = 11; j <= 28; j++) { a.push(g[j]); b.push(c.lm[j]); } }
  const Rm = kabsch(a, b); const e = a.map((p, i) => Math.hypot(...aplicarR(Rm, b[i]).map((x, k) => x - p[k]))).sort((x, y) => x - y);
  return { media_cm: +(100 * e.reduce((s, x) => s + x, 0) / e.length).toFixed(1), mediana_cm: +(100 * e[e.length >> 1]).toFixed(1), puntos: e.length };
}
const vistas = R.vistas.map((v, i) => ({ nombre: v.nombre, camara: i ? "frente" : "lateral_derecha", cuadros: v.cuadros }));
const out = { desfase_real_s: +real.toFixed(4), solo: vistas.map((v, i) => error(v.cuadros, i ? -real : 0)) };
for (const [nombre, op] of [["energia", {}], ["impacto", { sincronia: "impacto" }], ["manual_verdad", { impactos: [0.5, 0.5 + real] }]]) {
  for (const k of [1, 3]) {
    try { const r = fusionarVistas(vistas, { ...op, k }); out[`${nombre}_k${k}`] = { desfase_s: +r.desfases[1].d.toFixed(4), giro: +r.angulosRotacion[1].toFixed(1), ...error(r.cuadros) }; }
    catch (e) { out[`${nombre}_k${k}`] = { error: e.message }; }
  }
}
out.picos_muneca = vistas.map((v) => +tiempoImpacto(v.cuadros).t.toFixed(3));
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(`${dir}/evaluacion.json`, JSON.stringify(out, null, 1));
