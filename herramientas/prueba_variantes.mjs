// v0.8: prueba automática «¿cambia el movimiento al cambiar una variante?». Para cada estancia compara la combinación base con la
// que resulta de cambiar UN selector (efecto, dirección, estancia, empuñadura) y mide, en los 8 cuadros clave, el desplazamiento de
// las articulaciones del cuerpo (sin cara ni dedos), de la mano y del centro de la raqueta. Escribe docs/prueba_variantes_v08.txt.
// Uso: node herramientas/prueba_variantes.mjs
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { compararPoses, nombreArt } from "../src/diferencias.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const crear = (sel) => { const G = new Golpe(def, refs); Object.assign(G.sel, sel); return G.construir(); };
const cm = (x) => (x * 100).toFixed(1).padStart(5);
const L0 = 0; const L = [`# node herramientas/prueba_variantes.mjs · ${new Date().toISOString()}`, "Desplazamiento entre la combinación base y la que cambia UN selector (cm, máximo sobre los 8 cuadros clave).", "cuerpo = articulaciones sin cara ni dedos · raqueta = centro de la cabeza · pendiente = de la raqueta al impacto (objetivo)", ""];
const filas = [];
for (const est of def.variantes.estancia.map((v) => v.id)) {
  const base = { efecto: "topspin", estancia: est, direccion: "cruzado", empunadura: "pedro" }; const Gb = crear(base);
  L.push(`## base: topspin · ${est} · cruzado · pedro`);
  for (const [g, vs] of Object.entries(def.variantes)) for (const v of vs) {
    if (v.id === base[g] || (g === "estancia")) continue;
    const Gv = crear({ ...base, [g]: v.id }); const d = compararPoses(Gv, Gb);
    const pend = d.pendiente.map((x) => (x == null ? "—" : x.toFixed(1))).join("° → ") + "°";
    const linea = `  ${(g + " → " + v.id).padEnd(30)} cuerpo media ${cm(d.mediaCuerpo)} · máx ${cm(d.maxCuerpo.d)} (${nombreArt(d.maxCuerpo.j || "-")}, ${d.maxCuerpo.kf || "-"}) · todo máx ${cm(d.max.d)} (${nombreArt(d.max.j || "-")}) · raqueta máx ${cm(d.raquetaMax.d)} (${d.raquetaMax.kf}) · pendiente ${pend.split(" → ").reverse().join(" → ")}`;
    L.push(linea); filas.push({ est, g, v: v.id, d });
  }
  L.push("");
}
L.push("## estancias entre sí (topspin · cruzado · pedro)");
const ests = def.variantes.estancia.map((v) => v.id); const Ge = Object.fromEntries(ests.map((e) => [e, crear({ efecto: "topspin", estancia: e, direccion: "cruzado", empunadura: "pedro" })]));
for (let i = 0; i < ests.length; i++) for (let j = i + 1; j < ests.length; j++) { const d = compararPoses(Ge[ests[j]], Ge[ests[i]]); L.push(`  ${(ests[i] + " → " + ests[j]).padEnd(40)} cuerpo media ${cm(d.mediaCuerpo)} · máx ${cm(d.maxCuerpo.d)} (${nombreArt(d.maxCuerpo.j)}, ${d.maxCuerpo.kf}) · raqueta máx ${cm(d.raquetaMax.d)}`); filas.push({ est: ests[i], g: "estancia", v: ests[j], d }); }
// comprobaciones: lo que la literatura citada SÍ cambia tiene que verse; lo que no, se declara
const chk = []; const ok = (c, txt) => { chk.push(`${c ? "OK   " : "FALLA"} ${txt}`); return c; };
let todoOk = true;
for (const f of filas.filter((x) => x.g === "estancia")) todoOk &= ok(f.d.maxCuerpo.d > 0.05, `estancia ${f.est} → ${f.v}: el cuerpo cambia > 5 cm (${cm(f.d.maxCuerpo.d).trim()} cm)`);
{ const b = { efecto: "topspin", estancia: "neutra_ataque", direccion: "cruzado", empunadura: "pedro" }; const A = crear(b), B = crear({ ...b, direccion: "paralelo" });
  const t0 = def.keyframes[0].t, dz = B.estado(t0, false).kin.P.tobillo_izq.distanceTo(A.estado(t0, false).kin.P.tobillo_izq); const f = filas.find((x) => x.g === "direccion" && x.est === "neutra_ataque");
  todoOk &= ok(Math.abs(dz - 0.17) < 0.01, `paralelo en ANS: la marca del pie izquierdo se adelanta ${cm(dz).trim()} cm (objetivo 17 cm, Elliott 1989b); el cuerpo se mueve hasta ${cm(f.d.maxCuerpo.d).trim()} cm (${nombreArt(f.d.maxCuerpo.j)}, ${f.d.maxCuerpo.kf})`); }
for (const f of filas.filter((x) => x.g === "direccion" && x.est !== "neutra_ataque")) ok(f.d.maxCuerpo.d < 0.02, `paralelo en ${f.est}: cuerpo igual (${cm(f.d.maxCuerpo.d).trim()} cm) — esperado: Elliott 1989b solo midió ANS; cambia solo la bola (ilustrativo)`);
for (const f of filas.filter((x) => x.g === "efecto")) todoOk &= ok(f.d.raquetaMax.d > 0.03 && Math.abs(f.d.pendiente[0] - f.d.pendiente[1]) > 10, `efecto ${f.v} en ${f.est}: la raqueta cambia (${cm(f.d.raquetaMax.d).trim()} cm) y la pendiente ${f.d.pendiente[1].toFixed(1)}° → ${f.d.pendiente[0].toFixed(1)}°`);
L.push("", "## comprobaciones", ...chk, "", `RESULTADO: ${todoOk ? "OK" : "FALLA"}`);
fs.writeFileSync("docs/prueba_variantes_v08.txt", L.join("\n") + "\n"); console.log(L.join("\n"));
