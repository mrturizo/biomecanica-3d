// Empaqueta src/ en app.bundle.js (IIFE, funciona con doble clic: file://) y embebe los JSON en datos/datos_embebidos.js
import { build } from "esbuild";
import fs from "fs";
const golpes = {}, referencias = {};
for (const f of fs.readdirSync("datos/golpes").filter((x) => x.endsWith(".json"))) {
  const g = JSON.parse(fs.readFileSync("datos/golpes/" + f)); golpes[g.id] = g;
  if (g.tabla_referencia) referencias[g.id] = JSON.parse(fs.readFileSync(g.tabla_referencia));
}
const ejemplos = {};
if (fs.existsSync("datos/ejemplos/captura_sintetica.json")) ejemplos.captura_sintetica = JSON.parse(fs.readFileSync("datos/ejemplos/captura_sintetica.json"));
// v0.4: ya no hay caché de talón y pelvis (cache_talon_pelvis): el apoyo se resuelve en ~0,1–0,5 s al vuelo y no puede quedar desactualizado.
let anatomia = null;
if (fs.existsSync("datos/anatomia/manifiesto.json")) anatomia = JSON.parse(fs.readFileSync("datos/anatomia/manifiesto.json"));
fs.writeFileSync("datos/datos_embebidos.js", "// GENERADO por herramientas/construir.mjs — no editar a mano\nwindow.BIO3D_DATOS = " + JSON.stringify({ golpes, referencias, ejemplos, anatomia }) + ";\n");
await build({ entryPoints: ["src/main.js"], bundle: true, format: "iife", minify: true, sourcemap: false, outfile: "app.bundle.js", target: "es2020", legalComments: "eof" });
// v1.0: página «Desde video» (desde_video.html → video.bundle.js). MediaPipe se carga aparte (vendor/), no va en el bundle.
await build({ entryPoints: ["src/desde_video.js"], bundle: true, format: "iife", minify: true, sourcemap: false, outfile: "video.bundle.js", target: "es2020", legalComments: "eof" });
// prototipo multiángulo: multiangulo.html → multiangulo.bundle.js
await build({ entryPoints: ["src/multiangulo_app.js"], bundle: true, format: "iife", minify: true, sourcemap: false, outfile: "multiangulo.bundle.js", target: "es2020", legalComments: "eof" });
console.log("ok: multiangulo.bundle.js", (fs.statSync("multiangulo.bundle.js").size / 1024).toFixed(0), "KB");
// marcha y carrera: marcha.html → marcha.bundle.js (MediaPipe se carga aparte, vendor/)
await build({ entryPoints: ["src/marcha/app.js"], bundle: true, format: "iife", minify: true, sourcemap: false, outfile: "marcha.bundle.js", target: "es2020", legalComments: "eof" });
console.log("ok: marcha.bundle.js", (fs.statSync("marcha.bundle.js").size / 1024).toFixed(0), "KB");
console.log("ok: video.bundle.js", (fs.statSync("video.bundle.js").size / 1024).toFixed(0), "KB");
console.log("ok: app.bundle.js", (fs.statSync("app.bundle.js").size / 1024).toFixed(0), "KB · datos", (fs.statSync("datos/datos_embebidos.js").size / 1024).toFixed(0), "KB");
