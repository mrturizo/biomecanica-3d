// v0.9: huella numérica del drive (las 96 combinaciones): posiciones de todas las articulaciones y de la raqueta en los cuadros clave.
// Sirve para comprobar que los cambios del motor de la v0.9 no mueven el drive. Uso: node herramientas/huella_drive.mjs > archivo
import fs from "fs"; import crypto from "crypto";
import { Golpe } from "../src/golpe.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const V = def.variantes; const out = [];
for (const ef of V.efecto) for (const es of V.estancia) for (const di of V.direccion) for (const em of V.empunadura) {
  const G = new Golpe(def, refs); Object.assign(G.sel, { efecto: ef.id, estancia: es.id, direccion: di.id, empunadura: em.id }); G.construir();
  const s = def.keyframes.map((k) => { const st = G.estado(k.t, false); return [...Object.values(st.kin.P).map((p) => p.toArray().map((x) => x.toFixed(5))), st.kin.raqueta.centro.toArray().map((x) => x.toFixed(5)), st.kin.raqueta.normal.toArray().map((x) => x.toFixed(5))]; });
  const f = (G.fisicas || []).map((x) => x.ok).join(""); out.push(`${ef.id}|${es.id}|${di.id}|${em.id} ${crypto.createHash("md5").update(JSON.stringify(s)).digest("hex")} ${f}`);
}
console.log(out.join("\n")); console.log("TOTAL", crypto.createHash("md5").update(out.join("\n")).digest("hex"));
