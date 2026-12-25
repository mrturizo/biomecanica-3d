// Plausibilidad física de los 10 gestos. No toca el drive de tenis.
import { MOVIMIENTOS, POR_ID, FUENTES } from "../src/futbol/biblioteca.js";
import { pose, muestra } from "../src/futbol/motor.js";
import { metricasDe, leer } from "../src/futbol/metricas.js";
import { distanciaSegmentos } from "../src/futbol/cuerpo.js";
import { DIM } from "../src/esqueleto.js";
import { GEOM } from "../src/angulos.js";
import { LIMITES } from "../src/golpe_generico.js";

const RADIO_SUELO = 0.1;

let fallos = 0;
const ok = (cond, msg) => {
  if (cond) return;
  fallos++;
  console.error("FALLO:", msg);
};

const IDS = ["pase_interior", "despeje", "centro_natural", "centro_cambiado", "saque_banda", "remate_al_arco", "tiro_libre", "tiro_penal", "cabezazo_defensivo", "cabezazo_ofensivo"];
ok(MOVIMIENTOS.length === 10 && IDS.every((id) => POR_ID[id]), "faltan movimientos");
ok(FUENTES.length >= 8, "fuentes");

const SEGMENTOS = [
  ["tronco", "centro_pelvis", "cuello", 0.08],
  ["cabeza", "cuello", "centro_cabeza", 0.07],
  ["brD", "hombro_der", "codo_der", 0.035],
  ["anD", "codo_der", "muneca_der", 0.03],
  ["brI", "hombro_izq", "codo_izq", 0.035],
  ["anI", "codo_izq", "muneca_izq", 0.03],
  ["muD", "cadera_der", "rodilla_der", 0.05],
  ["piD", "rodilla_der", "tobillo_der", 0.04],
  ["muI", "cadera_izq", "rodilla_izq", 0.05],
  ["piI", "rodilla_izq", "tobillo_izq", 0.04],
];

function comparte(a, b) {
  const pts = [a[1], a[2]];
  return pts.includes(b[1]) || pts.includes(b[2]);
}

for (const mov of MOVIMIENTOS) {
  ok(mov.fases.length >= 4 && mov.fases.every((f) => f.nombre && Number.isFinite(f.clave)), mov.id + " fases");
  ok(metricasDe(mov).length >= 4, mov.id + " métricas");
  let minY = 99;
  let maxRod = -99;
  let minRod = 99;
  let maxCodo = 0;
  let maxExt = 0;
  let maxAbd = 0;
  let peor = 99;
  let peorPar = "";
  const tPlanta = (mov.tApoyo ?? mov.t0) + 0.1;
  const ancla = pose(mov, Math.min(0, tPlanta));
  let drift = 0;
  const n = 180;
  for (let i = 0; i <= n; i++) {
    const t = mov.t0 + ((mov.t1 - mov.t0) * i) / n;
    const s = pose(mov, t);
    const P = s.P;
    for (const k of Object.keys(P)) {
      if (!P[k] || !Number.isFinite(P[k].x + P[k].y + P[k].z)) ok(false, mov.id + " NaN " + k + " t=" + t.toFixed(3));
    }
    for (const k of ["talon_der", "pie_der", "tobillo_der", "talon_izq", "pie_izq", "tobillo_izq"]) minY = Math.min(minY, P[k].y);
    const rod = [GEOM.flex_rodilla_der(P), GEOM.flex_rodilla_izq(P)];
    maxRod = Math.max(maxRod, ...rod);
    minRod = Math.min(minRod, ...rod);
    maxCodo = Math.max(maxCodo, GEOM.flex_codo_der(P), GEOM.flex_codo_izq(P));
    maxExt = Math.max(maxExt, -Math.min(0, s.ang.cadera_der), -Math.min(0, s.ang.cadera_izq));
    maxAbd = Math.max(maxAbd, Math.abs(s.ang.abd_der), Math.abs(s.ang.abd_izq));
    ok(Math.abs(P.cadera_der.distanceTo(P.rodilla_der) - DIM.muslo) < 0.003, mov.id + " muslo " + t.toFixed(2));
    ok(Math.abs(P.rodilla_der.distanceTo(P.tobillo_der) - DIM.pierna) < 0.003, mov.id + " pierna " + t.toFixed(2));
    if (mov.ancla === "cambia" && t >= tPlanta && t <= 0.02) {
      drift = Math.max(drift, Math.hypot(P.tobillo_izq.x - ancla.P.tobillo_izq.x, P.tobillo_izq.z - ancla.P.tobillo_izq.z));
    }
    for (let a = 0; a < SEGMENTOS.length; a++) {
      for (let b = a + 1; b < SEGMENTOS.length; b++) {
        const A = SEGMENTOS[a];
        const B = SEGMENTOS[b];
        if (comparte(A, B)) continue;
        // El muslo nace en la cadera, a 9 cm del centro de la pelvis: no es un cruce.
        if ((A[0] === "tronco" && (B[0] === "muD" || B[0] === "muI")) || (B[0] === "tronco" && (A[0] === "muD" || A[0] === "muI"))) continue;
        if (!P[A[1]] || !P[B[1]]) continue;
        const d = distanciaSegmentos(P[A[1]], P[A[2]], P[B[1]], P[B[2]]);
        const holgura = d - (A[3] + B[3] - 0.025);
        if (holgura < peor) { peor = holgura; peorPar = A[0] + "/" + B[0] + "@" + t.toFixed(2); }
      }
    }
    const mb = muestra(mov, t);
    ok(mb.balon.y >= RADIO_SUELO - 0.001, mov.id + " balón bajo " + mb.balon.y.toFixed(3));
  }
  ok(minY >= -0.01, `${mov.id} pie bajo el suelo ${minY.toFixed(3)}`);
  ok(maxRod <= LIMITES.rodilla_flex_max + 0.5 && minRod >= -LIMITES.rodilla_ext_max, `${mov.id} rodilla ${minRod.toFixed(1)}…${maxRod.toFixed(1)}`);
  ok(maxCodo <= LIMITES.codo_flex_max + 0.5, `${mov.id} codo ${maxCodo.toFixed(1)}`);
  ok(maxExt <= LIMITES.cadera_ext_max + 1, `${mov.id} extensión de cadera ${maxExt.toFixed(1)}`);
  ok(maxAbd <= LIMITES.cadera_abd_max + 1, `${mov.id} abducción ${maxAbd.toFixed(1)}`);
  ok(peor >= -0.01, `${mov.id} cruce ${peorPar} (${peor.toFixed(3)})`);
  if (mov.ancla === "cambia") ok(drift < 0.02, `${mov.id} el apoyo resbala ${drift.toFixed(3)} m`);
  const impacto = muestra(mov, 0);
  ok(Number.isFinite(impacto.velPie) && impacto.velPie < 40, mov.id + " velocidad de pie " + impacto.velPie);
  for (const met of metricasDe(mov)) ok(typeof met.medir === "function", mov.id + " " + met.id);
}

const remate = muestra(POR_ID.remate_al_arco, 0);
ok(remate.velPie > 12, "el remate no llega a 12 m/s en el pie: " + remate.velPie.toFixed(2));
ok(Math.abs(GEOM.flex_rodilla_der(remate.P) - 45) < 2, "rodilla del remate");
ok(Math.abs(remate.ang.cadera_der - 22) < 2, "cadera del remate");
ok(Math.abs(remate.velBalon - 28) < 0.2, "balón del remate");

const penal = muestra(POR_ID.tiro_penal, 0);
ok(Math.abs(GEOM.flex_rodilla_der(penal.P) - 24) < 2, "rodilla del penal");
ok(Math.abs(penal.velBalon - 25.15) < 0.2, "balón del penal");

const saque = muestra(POR_ID.saque_banda, 0);
const elev = Math.atan2(saque.velBalonVec.y, Math.hypot(saque.velBalonVec.x, saque.velBalonVec.z)) * 180 / Math.PI;
ok(saque.velBalon >= 12 && saque.velBalon <= 19, "saque " + saque.velBalon.toFixed(2) + " m/s");
ok(Math.abs(elev - 30) < 5, "ángulo de saque " + elev.toFixed(1));
ok(saque.P.pie_der.y < 0.12 && saque.P.pie_izq.y < 0.12, "los dos pies en el suelo en la suelta");

const def = muestra(POR_ID.cabezazo_defensivo, 0);
const ofe = muestra(POR_ID.cabezazo_ofensivo, 0);
ok(def.P.tobillo_izq.y > 0.2 && ofe.P.tobillo_izq.y > 0.2, "el cabeceo salta");
ok(Math.abs(def.velBalon - 4.92) < 0.05 && Math.abs(ofe.velBalon - 8.3) < 0.05, "velocidad de los cabeceos");
ok(Math.abs(ofe.velBalonVec.y) < 0.2, "el cabeceo ofensivo sale horizontal");

const pase = muestra(POR_ID.pase_interior, 0);
ok(Math.abs(pase.velBalon - 23.4) < 0.1, "pase interior");
ok(POR_ID.centro_cambiado.golpeo === "der" && POR_ID.centro_natural.golpeo === "der", "el perfil cambiado no espeja el cuerpo");

console.log(fallos ? fallos + " fallos" : "ok futbol");
process.exit(fallos ? 1 : 0);
