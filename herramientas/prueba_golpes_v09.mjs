// v0.9: prueba automática de los golpes nuevos (motor genérico). Para cada golpe construye TODAS las combinaciones de variantes,
// cuenta los fallos físicos (penetración, límites articulares, pies, base, suelo, mano izquierda, saltos de la raqueta), lista las
// comprobaciones con la literatura y mide cuánto cambia el movimiento al cambiar UN selector («Qué cambió»).
// Escribe docs/prueba_golpes_v09.txt. Uso: node herramientas/prueba_golpes_v09.mjs
import fs from "fs";
import { GolpeGenerico } from "../src/golpe_generico.js";
import { compararPoses, nombreArt } from "../src/diferencias.js";
const GOLPES = ["tenis_reves_dos_manos", "tenis_reves_una_mano", "tenis_saque"];
const cm = (x) => (x * 100).toFixed(1);
const L = [`# node herramientas/prueba_golpes_v09.mjs · ${new Date().toISOString()}`, ""]; let fallosTot = 0, combTot = 0; const t0 = Date.now();
for (const id of GOLPES) {
  const def = JSON.parse(fs.readFileSync(`datos/golpes/${id}.json`)), refs = JSON.parse(fs.readFileSync(def.tabla_referencia));
  const grupos = Object.entries(def.variantes || {}).map(([g, vs]) => [g, vs.map((v) => v.id)]);
  let combos = [{}]; for (const [g, ids] of grupos) combos = combos.flatMap((c) => ids.map((i) => ({ ...c, [g]: i })));
  const crear = (sel) => { const G = new GolpeGenerico(def, refs); Object.assign(G.sel, sel); return G.construir(); };
  L.push(`## ${def.nombre} (${id}) · ${combos.length} combinaciones`);
  const Gs = {};
  for (const c of combos) {
    const G = crear(c); Gs[JSON.stringify(c)] = G; combTot++;
    const mal = G.fisicas.filter((f) => !f.ok); fallosTot += mal.length;
    L.push(`### ${Object.values(c).join(" · ") || "única"} — física: ${mal.length ? "FALLA " + mal.length : "OK"} (${G.fisicas.length} comprobaciones)${G.auxiliares ? ` · cuadros auxiliares: ${G.auxiliares}` : ""}`);
    for (const f of mal) L.push(`  FALLA ${f.n}: ${f.t}`);
    for (const f of G.fisicas.filter((x) => x.ok)) L.push(`  ok    ${f.n}: ${f.t}`);
    for (const b of G.blandas) { const ref = b.media ?? b.ref; L.push(`  [${b.estado.padEnd(7)}] ${b.nombre}: modelo ${typeof b.v === "number" ? b.v.toFixed(2) : b.v} ${b.u} · ref ${ref ?? "—"}${b.de ? " ± " + b.de : ""} ${b.filas?.length ? "(" + b.filas.join(", ") + ")" : ""}`); }
    for (const a of G.ajustesBrazo || []) if (a.error > 0.03) L.push(`  aviso objetivo de raqueta «${a.kf}» a ${cm(a.error)} cm${a.fila_punto ? " (punto publicado)" : " (ilustrativo)"}`);
    for (const a of G.avisos || []) L.push(`  aviso ${a}`);
  }
  L.push("", `#### Qué cambió (un selector cada vez, desde la combinación por defecto)`);
  const base = Object.fromEntries(grupos.map(([g, ids]) => [g, (def.variantes[g].find((v) => v.por_defecto) || def.variantes[g][0]).id]));
  for (const [g, ids] of grupos) for (const v of ids) { if (v === base[g]) continue;
    for (const extra of g === "direccion" && base.efecto ? def.variantes.efecto.map((x) => x.id) : [base.efecto]) {
      const b0 = { ...base, ...(extra ? { efecto: extra } : {}) }; const Ga = Gs[JSON.stringify({ ...b0, [g]: v })], Gb = Gs[JSON.stringify(b0)]; if (!Ga || !Gb) continue;
      const d = compararPoses(Ga, Gb);
      L.push(`  ${(Object.values(b0).join(" · ") + ": " + g + " → " + v).padEnd(52)} cuerpo máx ${cm(d.maxCuerpo.d).padStart(5)} cm (${nombreArt(d.maxCuerpo.j || "-")}, ${d.maxCuerpo.kf || "-"}) · raqueta máx ${cm(d.raquetaMax.d).padStart(5)} cm${d.maxCuerpo.d < 0.01 ? "  ← el cuerpo NO cambia (la fuente no lo midió; solo cambia la bola)" : ""}`);
    } }
  L.push("");
}
L.push(`RESUMEN: ${combTot} combinaciones · fallos físicos: ${fallosTot} · ${((Date.now() - t0) / 1000).toFixed(1)} s`, `RESULTADO: ${fallosTot === 0 ? "OK" : "FALLA"}`);
fs.writeFileSync("docs/prueba_golpes_v09.txt", L.join("\n") + "\n"); console.log(L.filter((x) => /FALLA|RESUMEN|RESULTADO|Qué|cuerpo máx|^##/.test(x)).join("\n"));
