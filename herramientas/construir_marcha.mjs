// Empaqueta solo el módulo de marcha y carrera. No toca app.bundle.js, video.bundle.js ni futbol.bundle.js.
import { build } from "esbuild";
import fs from "fs";

await build({
  entryPoints: ["src/marcha/app.js"],
  bundle: true,
  format: "iife",
  minify: true,
  sourcemap: false,
  outfile: "marcha.bundle.js",
  target: "es2020",
  legalComments: "eof",
});
console.log("ok: marcha.bundle.js", (fs.statSync("marcha.bundle.js").size / 1024).toFixed(0), "KB");
