// v0.8: prepara la capa «Jugador vestido» a partir de dos personajes CC0 de Quaternius (Ultimate Modular Men Pack, vía Poly Pizza):
//   «Casual Character» (https://poly.pizza/m/kZ3DmIoGip): cabeza, camiseta (con brazos) y zapatillas
//   «Beach Character»  (https://poly.pizza/m/DojKLcO34E): pantalón corto
// Los dos comparten el mismo esqueleto (62 huesos). Se quitan las animaciones (no se usan: el jugador sigue el esqueleto del
// simulador, no otra biomecánica) y las piezas que no van, y se embeben en base64 en datos/jugador/jugador_datos.js para que
// funcione con file:// sin internet. Uso: node herramientas/preparar_jugador.mjs
import fs from "fs";
import { NodeIO } from "@gltf-transform/core";
import { prune } from "@gltf-transform/functions";
const io = new NodeIO();
async function pieza(src, quitar) {
  const doc = await io.read(src);
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  for (const n of doc.getRoot().listNodes()) if (n.getMesh() && quitar(n.getName())) { n.getMesh().dispose(); n.dispose(); }
  await doc.transform(prune());
  return Buffer.from(await io.writeBinary(doc)).toString("base64");
}
const casual = await pieza("datos/jugador/original/quaternius_casual_character.glb", (n) => n === "Casual2_Legs");
const corto = await pieza("datos/jugador/original/quaternius_beach_character.glb", (n) => n !== "Beach_Legs");
const meta = { autor: "Quaternius", licencia: "CC0 1.0 (dominio público)", fuentes: ["https://poly.pizza/m/kZ3DmIoGip", "https://poly.pizza/m/DojKLcO34E"], paquete: "Ultimate Modular Men Pack" };
fs.writeFileSync("datos/jugador/jugador_datos.js", `// generado por herramientas/preparar_jugador.mjs — modelos CC0 de Quaternius (ver LICENCIAS.md)\nwindow.BIO3D_JUGADOR = ${JSON.stringify({ meta, casual, corto })};\n`);
console.log("ok: datos/jugador/jugador_datos.js", (fs.statSync("datos/jugador/jugador_datos.js").size / 1024).toFixed(0), "KB");
