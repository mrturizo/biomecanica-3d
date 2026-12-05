// v1.0: prueba de ida y vuelta del retargeting. Se toman poses del PROPIO modelo (drive, revés a dos manos, saque), se convierten a
// worldLandmarks de MediaPipe (como si las viera una cámara), se retargetean y se mide cuánto se separa el modelo reconstruido de los
// puntos originales. No usa video: comprueba la matemática (ejes, orden de Euler, brazos, piernas, escala, cámara, zurdo).
// Uso: node herramientas/prueba_retarget_v10.mjs → docs/prueba_retarget_v10.txt
import fs from "fs";
import { Vector3, Quaternion } from "three";
import { Golpe } from "../src/golpe.js";
import { GolpeGenerico } from "../src/golpe_generico.js";
import { aLandmarks, MP } from "../src/esqueleto.js";
import { retargetear, GIRO_CAMARA, PUNTOS_ERROR } from "../src/retarget.js";
const L = [`# node herramientas/prueba_retarget_v10.mjs · ${new Date().toISOString()}`, ""]; let mal = 0;
const casos = [["tenis_drive", Golpe], ["tenis_reves_dos_manos", GolpeGenerico], ["tenis_saque", GolpeGenerico]];
for (const [arch, Clase] of casos) {
  const def = JSON.parse(fs.readFileSync(`datos/golpes/${arch}.json`)), refs = JSON.parse(fs.readFileSync(def.tabla_referencia));
  const G = new Clase(def, refs); G.construir();
  for (const camara of ["atras", "lateral_derecha", "frente"]) for (const zurdo of [false, true]) {
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -(GIRO_CAMARA[camara]) * Math.PI / 180);
    const cuadros = [];
    for (let t = def.t_inicio; t <= def.t_fin + 1e-9; t += 1 / 30) {
      const P = G.muestraEn(t).P; const pc = P.cadera_der.clone().add(P.cadera_izq).multiplyScalar(0.5);
      let lm = aLandmarks(P).map((p) => new Vector3(...p).sub(pc).applyQuaternion(q));
      if (zurdo) { const m = [...Array(33).keys()]; for (let i = 1; i < 33; i++) { const n = Object.keys(MP).find((k) => MP[k] === i); const o = n.endsWith("_der") ? n.replace("_der", "_izq") : n.endsWith("_izq") ? n.replace("_izq", "_der") : n.replace(/_der_/, "_izq_"); if (MP[o] !== undefined) m[i] = MP[o]; } lm = m.map((j) => new Vector3(-lm[j].x, lm[j].y, lm[j].z)); }
      cuadros.push({ t, lm: lm.map((v) => [-v.x, -v.y, v.z, 0.99]) });
    }
    const A = retargetear(cuadros, { camara, zurdo, sigma: 0 });
    const peor = Math.max(...A.cuadros.map((f) => f.error));
    const porPunto = PUNTOS_ERROR.map((n) => { const e = A.cuadros.map((f) => f.kin.P[n].distanceTo(f.puntos[MP[n]].clone().add(f.desplaz))); return `${n} ${(Math.max(...e) * 100).toFixed(1)}`; }).join(" · ");
    const ok = A.errorMediana < 0.03 && peor < 0.08; if (!ok) mal++;
    L.push(`${ok ? "OK  " : "MAL "} ${arch} · cámara ${camara}${zurdo ? " · zurdo (espejo)" : ""}: ${A.cuadros.length} cuadros · escala ${A.escala.toFixed(3)} · error mediana ${(A.errorMediana * 100).toFixed(2)} cm · p90 ${(A.errorP90 * 100).toFixed(2)} cm · máx ${(peor * 100).toFixed(2)} cm`);
    L.push(`      máx por punto (cm): ${porPunto}`);
  }
}
L.push("", `RESULTADO: ${mal ? "FALLA " + mal : "OK"} (criterio: mediana < 3 cm y máximo < 8 cm en poses del propio modelo; con video real el error es mayor)`);
fs.writeFileSync("docs/prueba_retarget_v10.txt", L.join("\n") + "\n"); console.log(L.join("\n"));
