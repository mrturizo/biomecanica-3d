// Genera datos/ejemplos/captura_sintetica.json: un golpe SINTÉTICO (no es una captura real) en formato bio3d-captura/1,
// con coordenadas tipo MediaPipe worldLandmarks (cámara detrás del jugador), para probar la comparación.
import fs from "fs";
import { Golpe } from "../src/golpe.js";
import { aLandmarks } from "../src/esqueleto.js";
const def = JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json"));
const G = new Golpe(def, {}); G.construir();
let semilla = 7; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5);
const cuadros = [];
for (let t = -0.8; t <= 0.4; t += 1 / 30) {
  const d = G.dof(t);
  // "jugador" ficticio: gira menos los hombros, flexiona menos la rodilla y lleva el codo más flexionado
  d.tronco_yaw *= 0.8; d.rodilla_der_flex -= 15; d.codo_der_flex += 12;
  const k = G.kin(d); const lm = aLandmarks(k.P);
  const c = [(lm[23][0] + lm[24][0]) / 2, (lm[23][1] + lm[24][1]) / 2, (lm[23][2] + lm[24][2]) / 2];
  cuadros.push({ t: +(t + 1.5).toFixed(4), lm: lm.map((p) => [+(-(p[0] - c[0]) + 0.01 * azar()).toFixed(4), +(-(p[1] - c[1]) + 0.01 * azar()).toFixed(4), +((p[2] - c[2]) + 0.015 * azar()).toFixed(4), 0.95]) });
}
const out = { formato: "bio3d-captura/1", descripcion: "SINTÉTICA: generada desde el propio modelo con cambios a propósito (−20 % giro de hombros, −15° rodilla, +12° codo) y ruido de 1–1,5 cm. No es una captura real.",
  origen: "herramientas/generar_captura_ejemplo.mjs", sistema: "mediapipe_world", camara: "atras", fps: 30, lado: "derecho", t_impacto: 1.5, cuadros };
fs.writeFileSync("datos/ejemplos/captura_sintetica.json", JSON.stringify(out));
console.log("ok", cuadros.length, "cuadros");
