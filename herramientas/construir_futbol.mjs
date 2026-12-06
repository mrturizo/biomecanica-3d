// Empaqueta solo el simulador de fútbol. No toca app.bundle.js ni video.bundle.js.
import { build } from "esbuild";
import fs from "fs";

await build({
  entryPoints: ["src/futbol/main.js"],
  bundle: true,
  format: "iife",
  minify: true,
  sourcemap: false,
  outfile: "futbol.bundle.js",
  target: "es2020",
  legalComments: "eof",
  loader: { ".glb": "binary", ".hdr": "binary" },
});
console.log("ok: futbol.bundle.js", (fs.statSync("futbol.bundle.js").size / 1024).toFixed(0), "KB");
