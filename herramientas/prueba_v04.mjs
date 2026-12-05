// Prueba numérica v0.4: duras, comprobaciones (verde/rojo/comparación/ámbar) y filas de ángulos, por combinación.
// Uso: node herramientas/prueba_v04.mjs [todo]
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { calcularAngulos } from "../src/angulos_vivo.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const G = new Golpe(def, refs); const n = (x, d = 2) => (x == null ? null : +x.toFixed(d));
const todos = ["topspin", "plano", "slice", "globo"].flatMap((ef) => ["neutra_ataque", "abierta_ataque", "abierta_defensiva"].flatMap((es) => ["cruzado", "paralelo"].flatMap((di) => ["pedro", "elliott89", "eastern", "western"].map((em) => [ef, es, di, em]))));
const combos = process.argv[2] === "todo" ? todos : [["topspin", "neutra_ataque", "cruzado", "pedro"], ["topspin", "neutra_ataque", "paralelo", "pedro"], ["topspin", "abierta_ataque", "cruzado", "pedro"], ["slice", "abierta_defensiva", "cruzado", "pedro"], ["topspin", "neutra_ataque", "cruzado", "elliott89"], ["topspin", "neutra_ataque", "cruzado", "eastern"]];
const cuenta = { rojo: {}, comp: {}, ambar: {}, verde: {}, angulo_rojo: {}, angulo_comp: {}, duras_falla: 0, no_llega: 0 };
const suma = (o, k) => (o[k] = (o[k] || 0) + 1);
let t0 = Date.now(); const detalle = [];
for (const [ef, es, di, em] of combos) {
  Object.assign(G.sel, { efecto: ef, estancia: es, direccion: di, empunadura: em }); G.construir();
  const duras = [...G.resultadoRestricciones, ...G.ajustesGeom].every((r) => r.ok); if (!duras) cuenta.duras_falla++;
  if (!G.talonPelvis.llega) cuenta.no_llega++;
  for (const b of G.blandas) suma(cuenta[b.estado], b.id);
  for (const k of G.def.keyframes) { const st = G.estado(k.t); const fil = calcularAngulos(G, st, null);
    for (const f of Object.values(fil)) { if (f.clase === "rojo") suma(cuenta.angulo_rojo, `${f.a.id}@${k.id}`); if (f.clase === "comp") suma(cuenta.angulo_comp, `${f.a.id}@${k.id}`); } }
  const rojosAqui = G.blandas.filter((b) => b.estado === "rojo").map((b) => `${b.id}=${n(b.v, b.u === "m" ? 2 : 0)}`);
  if (process.argv[2] === "todo" && (rojosAqui.length || !duras)) detalle.push(`${[ef, es, di, em].join(" ")}: ${duras ? "" : "DURAS FALLAN " + JSON.stringify(G.resultadoRestricciones.map((r) => [r.grados, n(r.logrado, 1)])) + " "}${rojosAqui.join(" ")}`);
  if (process.argv[2] !== "todo") {
    const tp = G.talonPelvis;
    console.log([ef, es, di, em].join(" "), "| duras", duras, JSON.stringify([G.resultadoRestricciones.map((r) => [r.grados, n(r.logrado, 1)]), G.ajustesGeom.map((r) => [r.kf, n(r.logrado, 1)])]),
      "| talón", tp.talon, "bajar", tp.bajarPelvis, "estrechar", tp.estrechar, "llega", tp.llega, "avance", n(tp.avance), "rodI", n(tp.rodilla.bs, 0), n(tp.rodilla.imp, 0),
      "|", G.blandas.map((b) => `${b.id}=${n(b.v, b.u === "m" ? 2 : 0)}${b.estado === "comp" ? "C" : b.estado[0]}`).join(" "), "| pie izq", G.pies.izq.map((v) => n(v)));
  }
}
if (detalle.length) console.log("combinaciones con rojo o duras que fallan:\n  " + detalle.join("\n  "));
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
console.log(`combinaciones: ${combos.length} · ${((Date.now() - t0) / combos.length).toFixed(0)} ms por combinación`);
console.log("duras que fallan:", cuenta.duras_falla, "· pierna que no llega:", cuenta.no_llega);
console.log("ROJOS (comprobaciones):", total(cuenta.rojo), JSON.stringify(cuenta.rojo));
console.log("COMPARACIONES (insignias):", total(cuenta.comp), JSON.stringify(cuenta.comp));
console.log("ROJOS (filas de ángulos en cuadros clave):", total(cuenta.angulo_rojo), JSON.stringify(cuenta.angulo_rojo));
console.log("COMPARACIONES (filas de ángulos):", total(cuenta.angulo_comp), JSON.stringify(cuenta.angulo_comp));
console.log("verdes:", total(cuenta.verde), JSON.stringify(cuenta.verde), "· ámbar:", total(cuenta.ambar));
