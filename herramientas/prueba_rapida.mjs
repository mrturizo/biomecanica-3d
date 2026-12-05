import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { GEOM } from "../src/angulos.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const G = new Golpe(def, refs);
const f = (v) => `(${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)})`;
for (const ef of ["topspin", "plano", "slice", "globo"]) for (const es of ["neutra_ataque", "abierta_defensiva"]) {
  G.sel.efecto = ef; G.sel.estancia = es; G.construir();
  console.log(ef, es, JSON.stringify(G.resultadoRestricciones.map((r) => [r.grados, +r.logrado.toFixed(1), r.ok])));
}
G.sel.efecto = "topspin"; G.sel.estancia = "neutra_ataque"; G.construir();
for (const k of G.kf) {
  const e = G.estado(k.t); const P = e.kin.P, r = e.kin.raqueta;
  const geo = Object.fromEntries(Object.entries(GEOM).map(([n, fn]) => [n, +fn(P).toFixed(1)]));
  console.log(k.id, "pelvis", f(P.centro_pelvis), "munecaD", f(P.muneca_der), "raq", f(r.centro), "normal", f(r.normal), "\n   ", JSON.stringify(geo));
}
console.log("impacto bola", f(G.bola.pImp), "pie izq", G.pies.izq);
