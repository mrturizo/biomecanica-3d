// Sonda cuadro a cuadro (240 Hz) de la v0.6: pelvis frente a la base de apoyo, velocidad de la cadera derecha, rodilla derecha y máximos.
// Uso: node herramientas/sonda_v06.mjs [estancia] [efecto] [empuñadura] [dirección]  → CSV por la salida estándar
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { GEOM } from "../src/angulos.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const [estancia = "neutra_ataque", efecto = "topspin", empunadura = "pedro", direccion = "cruzado"] = process.argv.slice(2);
const G = new Golpe(def, refs); Object.assign(G.sel, { estancia, efecto, empunadura, direccion }); G.construir();
const f = (x, d = 3) => x.toFixed(d);
console.log(`# ${estancia} ${efecto} ${empunadura} ${direccion} · margen de la base ${G.talonPelvis.margen} m · columnas: t (s), centro de la pelvis x/y/z (m), distancia al borde de la base (m, + dentro), velocidad 3D y horizontal de la cadera derecha (m/s), rodilla derecha, flexión y abducción de cadera derecha (efectivas de la IK), rodilla izquierda (°), exceso de alcance der./izq. (m, ≤ 0 = llega)`);
console.log("t,pelvis_x,pelvis_y,pelvis_z,base_m,v_cadera_der_3d,v_cadera_der_h,rodilla_der,cadera_der_flex,cadera_der_abd,rodilla_izq,exceso_der,exceso_izq");
let prev = null;
for (const m of G.muestras) { const c = m.P.centro_pelvis, h = m.P.cadera_der; const dv = prev ? h.clone().sub(prev).multiplyScalar(G.hz) : null; prev = h.clone();
  console.log([f(m.t, 4), f(c.x), f(c.y), f(c.z), f(m.base, 4), dv ? f(dv.length(), 2) : "", dv ? f(Math.hypot(dv.x, dv.z), 2) : "", f(m.ef.rodilla_der_flex, 1), f(m.ef.cadera_der_flex, 1), f(m.ef.cadera_der_abd, 1), f(GEOM.flex_rodilla_izq(m.P), 1), f(m.exD, 4), f(m.exI, 4)].join(",")); }
