import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { GEOM } from "../src/angulos.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const G = new Golpe(def, refs); const n = (x, d = 2) => (x == null ? null : +x.toFixed(d));
for (const ef of ["topspin", "plano", "slice", "globo"]) for (const es of ["neutra_ataque", "abierta_ataque", "abierta_defensiva"]) for (const di of ["cruzado", "paralelo"]) {
  Object.assign(G.sel, { efecto: ef, estancia: es, direccion: di }); G.construir();
  const P = G.impacto.P;
  console.log(ef, es, di, "tray", JSON.stringify(G.resultadoRestricciones.map((r) => [r.grados, n(r.logrado, 1), r.ok])),
    "geom", JSON.stringify(G.ajustesGeom.map((r) => [r.kf, r.grados, n(r.logrado, 1), r.ok])),
    "pie", JSON.stringify(G.puntoImpacto && { obj: G.puntoImpacto.objetivo, med: n(G.puntoImpacto.medido), mov: G.puntoImpacto.movido.map((v) => n(v)), ok: G.puntoImpacto.ok, sd: G.puntoImpacto.sinDato, na: G.puntoImpacto.noAplica, rod: [n(G.puntoImpacto.rodillaIzq.bs, 1), n(G.puntoImpacto.rodillaIzq.imp, 1)] }),
    "lat", n(G.medirLateral() * 100, 0), "alt", n((G.impacto.centro.y - P.cadera_der.y) * 100, 0));
}
Object.assign(G.sel, { efecto: "topspin", estancia: "neutra_ataque", direccion: "cruzado" }); G.construir();
for (const k of G.kf) { const P = G.estado(k.t).kin.P; console.log(k.id, Object.fromEntries(["flex_cadera_der", "flex_rodilla_der", "flex_rodilla_izq", "elev_humero_der", "dorsiflex_tobillo_der", "flex_codo_der"].map((g) => [g, n(GEOM[g](P), 1)])), "tobI", [n(P.tobillo_izq.x), n(P.tobillo_izq.y), n(P.tobillo_izq.z)]); }
console.log("pies", G.pies);
