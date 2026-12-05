// Sonda cuadro a cuadro (240 Hz) de la v0.7 (6.ª revisión): cadera derecha (flexión/extensión, abducción, rotación efectivas de la IK),
// desplazamiento del tobillo derecho respecto al fin del backswing, ancho tobillo–tobillo, inclinación del tronco en los planos sagital
// y frontal de la pista, flexión propia del tronco y distancia de la pelvis al borde de la base.
// Uso: node herramientas/sonda_v07.mjs [estancia] [efecto] [empuñadura] [dirección]  → CSV por la salida estándar
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { GEOM } from "../src/angulos.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), refs = JSON.parse(fs.readFileSync("datos/referencias/tenis_drive_refs.json"));
const [estancia = "neutra_ataque", efecto = "topspin", empunadura = "pedro", direccion = "cruzado"] = process.argv.slice(2);
const G = new Golpe(def, refs); Object.assign(G.sel, { estancia, efecto, empunadura, direccion }); G.construir();
const f = (x, d = 3) => x.toFixed(d), kB = G.kf.find((k) => k.id === "fin_backswing"), aB = G.muestraEn(kB.t).P.tobillo_der;
console.log(`# ${estancia} ${efecto} ${empunadura} ${direccion} · margen de la base ${G.talonPelvis.margen} m · dirección del pie derecho ${G.aperturaPie}° (ilustrativa) · columnas: t (s); cadera derecha efectiva: flexión (− = extensión), abducción, rotación externa (°); tobillo derecho: desplazamiento horizontal respecto al fin del backswing (cm); ancho tobillo–tobillo (cm); tronco: inclinación sagital de pista (+ hacia la red), lateral de pista (+ hacia la izquierda), flexión propia (DOF) (°); centro de la pelvis x/y/z (m); distancia al borde de la base (m, + dentro); torsión rodilla–pie (°); ventana (1 = inicio → impacto)`);
console.log("t,cadera_flex,cadera_abd,cadera_rot_ext,tobillo_der_cm,ancho_cm,tronco_sagital_pista,tronco_lateral_pista,tronco_flex_dof,pelvis_x,pelvis_y,pelvis_z,base_m,torsion_rodilla_pie,ventana");
for (const m of G.muestras) { const c = m.P.centro_pelvis, P = m.P;
  console.log([f(m.t, 4), f(m.ef.cadera_der_flex, 1), f(m.ef.cadera_der_abd, 1), f(m.ef.cadera_der_rot, 1), f(Math.hypot(P.tobillo_der.x - aB.x, P.tobillo_der.z - aB.z) * 100, 2),
    f(Math.hypot(P.tobillo_izq.x - P.tobillo_der.x, P.tobillo_izq.z - P.tobillo_der.z) * 100, 1), f(GEOM.incl_sagital_pista(P), 1), f(GEOM.incl_lateral_pista(P), 1), f(G.dof(m.t).tronco_flex, 1),
    f(c.x), f(c.y), f(c.z), f(m.base, 4), m.torsion !== undefined ? f(m.torsion, 1) : "", m.t <= 1e-9 ? 1 : 0].join(",")); }
