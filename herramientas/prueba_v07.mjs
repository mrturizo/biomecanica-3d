// Prueba numérica v0.7 (6.ª revisión de Biomecánica). Físicas cuadro a cuadro (240 Hz, únicas duras: piernas que llegan, pelvis dentro
// de la base, tobillo derecho ≤ 3 cm del inicio al impacto, cadera dentro de Roaas y Andersson 1982…) y recuentos SEPARADOS: físicos,
// rojos, ámbar con z, ámbar con signo dudoso, ámbar fuera de rango publicado, ajustes, violeta, sin DE, grises (no cuentan) y verdes;
// en las comprobaciones y en las filas de ángulos de los cuadros clave. Sondas: abducción y extensión máximas de cadera en toda la
// animación, desplazamiento del tobillo derecho, ancho tobillo–tobillo, inclinación sagital y lateral de la pista, pelvis en la base.
// Uso: node herramientas/prueba_v07.mjs [todo]
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { calcularAngulos } from "../src/angulos_vivo.js";
import { GEOM } from "../src/angulos.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const G = new Golpe(def, refs); const n = (x, d = 2) => (x == null ? null : +x.toFixed(d));
const V = (g) => def.variantes[g].map((v) => v.id);
const todos = V("efecto").flatMap((ef) => V("estancia").flatMap((es) => V("direccion").flatMap((di) => V("empunadura").map((em) => [ef, es, di, em]))));
const modo = process.argv[2];
const combos = modo === "todo" ? todos : [["topspin", "neutra_ataque", "cruzado", "pedro"], ["topspin", "abierta_ataque", "cruzado", "pedro"], ["topspin", "abierta_defensiva", "cruzado", "pedro"], ["globo", "neutra_ataque", "cruzado", "elliott89"], ["slice", "neutra_ataque", "cruzado", "pedro"]];
const CAT = ["rojo", "ambar_z", "ambar_dudoso", "ambar_rango", "ajuste", "violeta", "sinde", "gris", "verde_z", "verde_rango"];
const C = Object.fromEntries(CAT.map((e) => [e, {}])), A = Object.fromEntries(["z-rojo", "z-ambar", "ambar-dudoso", "rango-fuera", "violeta", "sinde", "gris", "z-verde", "rango-dentro"].map((e) => [e, {}]));
const suma = (o, k) => (o[k] = (o[k] || 0) + 1);
const cat = (b) => b.estado === "ambar" ? (b.signoDudoso ? "ambar_dudoso" : b.fueraRango ? "ambar_rango" : "ambar_z") : b.estado === "verde" ? (b.fueraRango === false ? "verde_rango" : "verde_z") : b.estado;
const fisF = {}; let pendNo = 0; const detalle = [], pendDet = [], sondas = [];
let vMax = { v: 0 }, vMin = { v: 1e9 }, baseMin = { d: 1e9 }, reflexMax = { d: 0 }, retro = 0, etapas = {}, fisTot = 0;
const glob = { abd: { v: -1e9 }, ext: { v: -1e9 }, tob: { v: -1e9 }, wMin: { v: 1e9 }, wMax: { v: -1e9 }, sagB: { v: 1e9, v2: -1e9 }, lat: { v: 0 }, dW: { v: -1e9 } };
const mejor = (k, v, nom, mayor = true) => { if (mayor ? v > glob[k].v : v < glob[k].v) glob[k] = { v, nom }; };
const t0 = Date.now();
for (const [ef, es, di, em] of combos) {
  const nom = [ef, es, di, em].join(" ");
  Object.assign(G.sel, { efecto: ef, estancia: es, direccion: di, empunadura: em }); G.construir();
  for (const f of G.fisicas) if (!f.ok) { suma(fisF, f.id); fisTot++; }
  const tp = G.talonPelvis; suma(etapas, `${es}: ${tp.etapa}${tp.estrechar ? ` (${n(tp.estrechar * 100, 0)} cm)` : ""}${tp.antepie ? " + antepié" : ""}`);
  const rt = G.resultadoRestricciones[0]; if (rt && !rt.ok) { pendNo++; pendDet.push(`${nom}: objetivo ${rt.grados}°, modelo ${n(rt.logrado, 1)}°`); }
  for (const b of G.blandas) suma(C[cat(b)], b.id);
  for (const k of G.def.keyframes) { const fil = calcularAngulos(G, G.estado(k.t), null);
    for (const f of Object.values(fil)) { if (!f.juzgado && f.clase !== "gris") continue; if (!f.juzgado) continue;
      const c = f.cerca?.signo_dudoso ? "ambar-dudoso" : f.clase === "z-verde" && f.z === null ? "rango-dentro" : f.clase === "z-ambar" && f.z === null ? "rango-fuera" : f.clase; if (A[c]) suma(A[c], `${f.a.id}@${k.id}`); } }
  // sondas propias: pelvis vs base cuadro a cuadro, velocidad de la cadera derecha, rodilla monótona, máximos de toda la animación
  const kB = G.kf.find((k) => k.id === "fin_backswing"); let mb = { d: 1e9 }, re = 0, mr = Infinity;
  for (const m of G.muestras) { if (m.base < mb.d) mb = { d: m.base, t: m.t }; if (m.t >= kB.t - 1e-9 && m.t <= 1e-9) { if (mr < Infinity) re = Math.max(re, m.ef.rodilla_der_flex - mr); mr = Math.min(mr, m.ef.rodilla_der_flex); } }
  if (mb.d < baseMin.d) baseMin = { ...mb, nom }; if (re > reflexMax.d) reflexMax = { d: re, nom };
  const vc = G.velCadera; if (vc.horiz > vMax.v) vMax = { v: vc.horiz, nom }; if (vc.horiz < vMin.v) vMin = { v: vc.horiz, nom }; if (vc.dzPelvis < -0.005) retro++;
  const mx = (c) => G.maximoAnimacion({ tipo: "efectivo", clave: c });
  // v0.7: sondas de la 6.ª revisión
  const ro = G.roaasMed, tob = G.tobilloDer, aw = G.anchoVentana || { min: NaN, max: NaN };
  const sagB = GEOM.incl_sagital_pista(G.muestraEn(kB.t).P), sagI = GEOM.incl_sagital_pista(G.muestraEn(0).P), lat = G.latMax || { v: 0 };
  mejor("abd", ro.abd.v, nom); mejor("ext", ro.ext.v, nom); mejor("tob", tob.d * 100, nom); mejor("wMin", aw.min, nom, false); mejor("wMax", aw.max, nom); mejor("lat", Math.abs(lat.v), nom); mejor("dW", aw.max - aw.min, nom);
  if (sagB < glob.sagB.v) glob.sagB.v = sagB; if (sagB > glob.sagB.v2) glob.sagB.v2 = sagB;
  const fila = `${nom.padEnd(46)} base mín ${n(mb.d * 100, 1)} cm · abd. cadera máx. (toda) ${n(ro.abd.v, 1)}° · ext. cadera máx. (toda) ${n(Math.max(0, ro.ext.v), 1)}° · tobillo der. ${n(tob.d * 100, 1)} cm · ancho ventana ${n(aw.min, 1)}–${n(aw.max, 1)} cm · sagital pista bs ${n(sagB, 1)}° / imp ${n(sagI, 1)}° · lateral máx |${n(Math.abs(lat.v), 1)}|° · v cadera der. ${n(vc.horiz)} m/s · Δz pelvis ${n(vc.dzPelvis * 100, 1)} cm · re-flexión rodilla ${n(re, 2)}° · máx ventana: rodilla ${n(mx("rodilla_der_flex").v, 1)}°, flex. cadera ${n(mx("cadera_der_flex").v, 1)}°, abd. ${n(mx("cadera_der_abd").v, 1)}°${G.estrechamientoAbd?.w ? ` · estrechada ${n(G.estrechamientoAbd.w * 100, 0)} cm por abducción` : ""}`;
  sondas.push(fila);
  const rojos = G.blandas.filter((b) => b.estado === "rojo").map((b) => `${b.id}=${n(b.v, 1)} (z ${n(b.z)})`);
  const fallan = G.fisicas.filter((f) => !f.ok);
  if (modo === "todo" && (rojos.length || fallan.length)) detalle.push(`${nom}: ${fallan.length ? "FÍSICAS FALLAN " + fallan.map((f) => f.n + " " + f.t).join("; ") + " " : ""}${rojos.join(" ")}`);
  if (modo !== "todo") {
    console.log(`\n${nom} · físicas ${fallan.length ? "✘" : "✔"} · Σz² ${n(tp.sumaZ2)} · talón ${tp.talon}° · etapa ${tp.etapa}`);
    for (const f of G.fisicas) console.log(`   ${f.ok ? "✔" : "✘"} ${f.n}: ${f.t}`);
    for (const b of G.blandas) console.log(`   [${cat(b)}] ${b.nombre}: ${n(b.v, 2)} ${b.u}${b.z != null ? ` z ${n(b.z)}` : ""}${b.cumple === false ? " NO CUMPLE" : ""}`);
    console.log("   " + fila);
  }
}
const tot = (o) => Object.values(o).reduce((a, b) => a + b, 0); const J = (o) => JSON.stringify(o);
const out = [];
out.push(`combinaciones: ${combos.length} · ${((Date.now() - t0) / combos.length).toFixed(0)} ms por combinación`);
out.push(`FÍSICOS (duras, cuadro a cuadro a 240 Hz): ${fisTot} comprobaciones que fallan ${tot(fisF) ? J(fisF) : ""}`);
out.push(`  abducción de cadera máx. (toda la animación): ${n(glob.abd.v, 1)}° (${glob.abd.nom}) · límite Roaas y Andersson 1982: 55°`);
out.push(`  extensión de cadera máx. (toda la animación): ${n(Math.max(0, glob.ext.v), 1)}° (${glob.ext.nom}) · límite Roaas y Andersson 1982: 35°`);
out.push(`  tobillo derecho, desplazamiento horizontal máx. del inicio al impacto: ${n(glob.tob.v, 2)} cm (${glob.tob.nom}) · límite ilustrativo 3 cm`);
out.push(`  ancho tobillo–tobillo en la ventana de apoyo: ${n(glob.wMin.v, 1)} cm (mín., ${glob.wMin.nom}) – ${n(glob.wMax.v, 1)} cm (máx., ${glob.wMax.nom}) · variación máx. dentro de una combinación ${n(glob.dW.v, 1)} cm (${glob.dW.nom})`);
out.push(`  inclinación sagital de pista en el fin del backswing: ${n(glob.sagB.v, 1)} a ${n(glob.sagB.v2, 1)}° (Elliott 1989b Gm −9,7 ± 5,7) · lateral máx. en toda la animación |${n(glob.lat.v, 1)}|° (${glob.lat.nom}) · límite ilustrativo ±15°`);
out.push(`  pelvis dentro de la base (margen 2 cm): distancia mínima al borde en todas las combinaciones ${n(baseMin.d * 100, 2)} cm (${baseMin.nom}, t = ${n(baseMin.t, 3)} s)`);
out.push(`  rodilla derecha backswing→impacto: re-flexión máxima ${n(reflexMax.d, 3)}°${reflexMax.nom ? ` (${reflexMax.nom})` : ""}`);
out.push(`  velocidad pico horizontal de la cadera derecha (backswing→impacto): ${n(vMin.v)}–${n(vMax.v)} m/s (máx. en ${vMax.nom}) · Landlinger 2010a 1,4–1,5 · Pedro 2026 ≈0,5`);
out.push(`  pelvis que retrocede respecto a la red (> 0,5 cm): ${retro} combinaciones`);
out.push(`  etapas del apoyo: ${J(etapas)}`);
out.push(`pendiente no alcanzada (objetivo sin DE): ${pendNo}${pendDet.length ? "\n  " + pendDet.join("\n  ") : ""}`);
out.push("COMPROBACIONES (recuento separado):");
out.push(`  FÍSICOS que fallan: ${fisTot}`);
out.push(`  ROJOS (|z| > 2, conjunto activo): ${tot(C.rojo)} ${J(C.rojo)}`);
out.push(`  ÁMBAR CON z (1 < |z| ≤ 2): ${tot(C.ambar_z)} ${J(C.ambar_z)}`);
out.push(`  ÁMBAR CON SIGNO DUDOSO (tronco al impacto, nunca rojo): ${tot(C.ambar_dudoso)} ${J(C.ambar_dudoso)}`);
out.push(`  ÁMBAR FUERA DE RANGO PUBLICADO: ${tot(C.ambar_rango)} ${J(C.ambar_rango)}`);
out.push(`  AJUSTES (estrechar por abducción o por alcance / antepié, aparte): ${tot(C.ajuste)} ${J(C.ajuste)}`);
out.push(`  VIOLETA (otro estudio o población): ${tot(C.violeta)} ${J(C.violeta)}`);
out.push(`  SIN DE (objetivos): ${tot(C.sinde)} ${J(C.sinde)}`);
out.push(`  GRISES (ilustrativo, derivado o sin dato; no cuentan): ${tot(C.gris)} ${J(C.gris)}`);
out.push(`  VERDES: ${tot(C.verde_z) + tot(C.verde_rango)} (|z| ≤ 1: ${tot(C.verde_z)} ${J(C.verde_z)} · dentro de rango publicado: ${tot(C.verde_rango)} ${J(C.verde_rango)})`);
out.push("FILAS DE ÁNGULOS en sus cuadros clave:");
out.push(`  ROJOS: ${tot(A["z-rojo"])} ${J(A["z-rojo"])}`);
out.push(`  ÁMBAR CON z: ${tot(A["z-ambar"])} ${J(A["z-ambar"])} · ÁMBAR CON SIGNO DUDOSO: ${tot(A["ambar-dudoso"])} ${J(A["ambar-dudoso"])} · ÁMBAR fuera de rango publicado: ${tot(A["rango-fuera"])} ${J(A["rango-fuera"])}`);
out.push(`  VIOLETA: ${tot(A.violeta)} · SIN DE: ${tot(A.sinde)} · GRISES: ${tot(A.gris)} · VERDES: ${tot(A["z-verde"]) + tot(A["rango-dentro"])} (|z| ≤ 1: ${tot(A["z-verde"])}, dentro de rango: ${tot(A["rango-dentro"])})`);
if (detalle.length) out.push("combinaciones con rojo o físicas que fallan:\n  " + detalle.join("\n  "));
out.push("SONDAS por combinación:\n  " + sondas.join("\n  "));
console.log(out.join("\n"));
if (modo === "todo") fs.writeFileSync("docs/prueba_v07_resultado.txt", `# node herramientas/prueba_v07.mjs todo · ${new Date().toISOString()}\n` + out.join("\n") + "\n");
