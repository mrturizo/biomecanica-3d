// Prueba numérica v0.5 (4.ª revisión): físicas (únicas duras), optimizador Σz², y conteos SEPARADOS de rojos, ámbar,
// insignias violeta (otro estudio o población) e insignias sin DE, en las comprobaciones y en las filas de ángulos de los cuadros clave.
// Uso: node herramientas/prueba_v05.mjs [todo]
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { calcularAngulos } from "../src/angulos_vivo.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const G = new Golpe(def, refs); const n = (x, d = 2) => (x == null ? null : +x.toFixed(d));
const todos = ["topspin", "plano", "slice", "globo"].flatMap((ef) => ["neutra_ataque", "abierta_ataque", "abierta_defensiva"].flatMap((es) => ["cruzado", "paralelo"].flatMap((di) => ["pedro", "elliott89", "eastern", "western"].map((em) => [ef, es, di, em]))));
const modo = process.argv[2];
const combos = modo === "todo" ? todos : [["topspin", "neutra_ataque", "cruzado", "pedro"], ["topspin", "neutra_ataque", "paralelo", "pedro"], ["topspin", "abierta_ataque", "cruzado", "pedro"], ["slice", "abierta_defensiva", "cruzado", "pedro"], ["globo", "neutra_ataque", "cruzado", "elliott89"], ["topspin", "neutra_ataque", "cruzado", "western"]];
const EST = ["verde", "ambar", "rojo", "violeta", "sinde"];
const C = Object.fromEntries(EST.map((e) => [e, {}])), A = { "z-verde": {}, "z-ambar": {}, "z-rojo": {}, violeta: {}, sinde: {}, ilus: {} };
const suma = (o, k) => (o[k] = (o[k] || 0) + 1);
let fisFalla = 0, noLlega = 0, pendNo = 0, estrechadas = 0; const detalle = [], pendDet = [];
const t0 = Date.now();
for (const [ef, es, di, em] of combos) {
  Object.assign(G.sel, { efecto: ef, estancia: es, direccion: di, empunadura: em }); G.construir();
  const fisOk = G.fisicas.every((f) => f.ok); if (!fisOk) fisFalla++;
  const tp = G.talonPelvis; if (!tp.llega) noLlega++; if (tp.estrechar) estrechadas++;
  const rt = G.resultadoRestricciones[0]; if (rt && !rt.ok) { pendNo++; pendDet.push(`${[ef, es, di, em].join(" ")}: objetivo ${rt.grados}°, modelo ${n(rt.logrado, 1)}°${rt.codo ? ` (codo ${n(rt.codo.de, 1)}→${n(rt.codo.a, 1)}°, z ${n(rt.codo.z)})` : ""}`); }
  for (const b of G.blandas) suma(C[b.estado], b.id);
  for (const k of G.def.keyframes) { const fil = calcularAngulos(G, G.estado(k.t), null);
    for (const f of Object.values(fil)) if (f.juzgado && A[f.clase]) suma(A[f.clase], `${f.a.id}@${k.id}`); }
  const rojos = G.blandas.filter((b) => b.estado === "rojo").map((b) => `${b.id}=${n(b.v, 1)} (z ${n(b.z)})`);
  if (modo === "todo" && (rojos.length || !fisOk)) detalle.push(`${[ef, es, di, em].join(" ")}: ${fisOk ? "" : "FÍSICAS FALLAN " + G.fisicas.filter((f) => !f.ok).map((f) => f.n + " " + f.t).join("; ") + " "}${rojos.join(" ")}`);
  if (modo !== "todo") {
    console.log(`\n${[ef, es, di, em].join(" ")} · físicas ${fisOk ? "✔" : "✘"} · Σz² ${n(tp.sumaZ2)} · talón ${tp.talon}° · estrechar ${tp.estrechar} m · avance ${n(tp.avance)} m`);
    for (const i of tp.items) console.log(`   ${i.id.padEnd(9)} ${n(i.v, 1)}°${i.z !== null ? `  (media ${i.media} ± ${i.de} → z ${n(i.z)})` : "  (sin DE)"}`);
    console.log("   pendiente:", rt ? `${rt.grados}° → ${n(rt.logrado, 1)}° ${rt.ok ? "✔" : "✘"}${rt.codo ? ` codo ${n(rt.codo.de, 1)}→${n(rt.codo.a, 1)} z ${n(rt.codo.z)}` : ""}` : "—");
    console.log("   comprobaciones:", G.blandas.map((b) => `${b.id}=${n(b.v, b.u === "m" ? 2 : 1)}[${b.estado}]`).join(" "));
  }
}
const tot = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const out = [];
out.push(`combinaciones: ${combos.length} · ${((Date.now() - t0) / combos.length).toFixed(0)} ms por combinación`);
out.push(`físicas que fallan: ${fisFalla} · pierna que no llega: ${noLlega} · estancias estrechadas: ${estrechadas} · pendiente no alcanzada (objetivo sin DE): ${pendNo}`);
if (pendDet.length) out.push("  " + pendDet.join("\n  "));
out.push("COMPROBACIONES:");
out.push(`  ROJOS (|z| > 2, mismo estudio y grupo): ${tot(C.rojo)} ${JSON.stringify(C.rojo)}`);
out.push(`  ÁMBAR: ${tot(C.ambar)} ${JSON.stringify(C.ambar)}`);
out.push(`  INSIGNIAS VIOLETA (otro estudio/población): ${tot(C.violeta)} ${JSON.stringify(C.violeta)}`);
out.push(`  INSIGNIAS SIN DE (objetivos): ${tot(C.sinde)} ${JSON.stringify(C.sinde)}`);
out.push(`  verdes (|z| ≤ 1): ${tot(C.verde)} ${JSON.stringify(C.verde)}`);
out.push("FILAS DE ÁNGULOS en sus cuadros clave:");
out.push(`  ROJOS: ${tot(A["z-rojo"])} ${JSON.stringify(A["z-rojo"])}`);
out.push(`  ÁMBAR (1 < |z| ≤ 2): ${tot(A["z-ambar"])} ${JSON.stringify(A["z-ambar"])} · ámbar mín–máx (Martin 2021): ${tot(A.ilus)}`);
out.push(`  INSIGNIAS VIOLETA: ${tot(A.violeta)} · INSIGNIAS SIN DE: ${tot(A.sinde)} · verdes: ${tot(A["z-verde"])}`);
if (detalle.length) out.push("combinaciones con rojo o físicas que fallan:\n  " + detalle.join("\n  "));
console.log(out.join("\n"));
if (modo === "todo") fs.writeFileSync("docs/prueba_v05_resultado.txt", `# node herramientas/prueba_v05.mjs todo · ${new Date().toISOString()}\n` + out.join("\n") + "\n");
