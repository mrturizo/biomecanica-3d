// v0.7: elige la dirección ILUSTRATIVA del pie derecho de cada estancia (apertura respecto a la dirección de la FK en el fin del
// backswing; + = punta hacia la red, menos rotación externa de cadera). Criterio: mínimo Σz² de las 9 filas de la tabla 2 de
// Martin 2020 de esa estancia (máximos, mínimos y rangos de la cadera derecha en la ventana de apoyo, inicio → impacto), con las
// físicas cumplidas, en la variante por defecto (topspin, cruzado, Pedro 2022). El resultado se copia a mano a generar_datos.py.
// Uso: node herramientas/elegir_apertura_pie.mjs [estancia] [desde] [hasta] [paso]
import fs from "fs";
import { Golpe } from "../src/golpe.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const [solo, a0 = "-30", a1 = "60", pa = "5"] = process.argv.slice(2);
for (const es of def.variantes.estancia.filter((e) => !solo || e.id === solo)) {
  let mejor = null;
  for (let A = +a0; A <= +a1 + 1e-9; A += +pa) {
    const G = new Golpe(def, refs); G.aperturaForzada = A; G.sinEstrechar = true; Object.assign(G.sel, { estancia: es.id }); G.construir();
    const filas = es.martin_apoyo.map((r) => { const v = G.extremoVentana(r.clave, r.tipo).v; return { id: r.id, v, z: (v - r.media) / r.de }; });
    const sz = filas.reduce((a, f) => a + f.z * f.z, 0), fis = G.fisicas.every((f) => f.ok);
    console.log(`${es.id} apertura ${String(A).padStart(4)}° · Σz² ${sz.toFixed(2).padStart(7)} · físicas ${fis ? "✔" : "✘ " + G.fisicas.filter((f) => !f.ok).map((f) => f.id)} · ` + filas.map((f) => `${f.id.replace("m20_", "")} ${f.v.toFixed(0)} (${f.z >= 0 ? "+" : ""}${f.z.toFixed(1)})`).join(" "));
    if (fis && (!mejor || sz < mejor.sz)) mejor = { A, sz };
  }
  console.log(`>> ${es.id}: apertura elegida ${mejor?.A}° (Σz² ${mejor?.sz.toFixed(2)})\n`);
}
