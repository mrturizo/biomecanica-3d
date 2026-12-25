// Pruebas del módulo de marcha y carrera (Node ≥ 18): node --test tests/marcha.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  angulosDePose, dorsiflexTobillo, flexionRodilla, metricasCurva, MP,
} from "../src/marcha/angulos.js";
import {
  DESPEGUE, FASES_CARRERA, FASES_MARCHA, NORMATIVA, picoEnRango, valleEnRango,
} from "../src/marcha/normativa.js";
import {
  cicloManual, detectarContactos, detectarYNormalizar, remuestrearCiclo,
} from "../src/marcha/ciclo.js";
import { tablaCsv } from "../src/marcha/csv.js";
import { landmarksDesdePose, poseDemo } from "../src/marcha/cinematica.js";

function poseBase({
  flexCadera = 0, flexRodilla = 0, df = 0, lado = "der",
} = {}) {
  const D2R = Math.PI / 180;
  const hipY = 0.92, muslo = 0.43, pierna = 0.43;
  const pts = Array.from({ length: 33 }, () => [0, 0, 0, 1]);
  const ponerPierna = (sig, caderaIdx, rodIdx, tobIdx, talIdx, pieIdx, flexC, flexR, dorsi) => {
    const cadera = [sig * 0.09, hipY, 0];
    const angMuslo = flexC * D2R;
    const rodilla = [
      cadera[0],
      cadera[1] - muslo * Math.cos(angMuslo),
      cadera[2] + muslo * Math.sin(angMuslo),
    ];
    const angPierna = angMuslo - flexR * D2R;
    const tobillo = [
      rodilla[0],
      rodilla[1] - pierna * Math.cos(angPierna),
      rodilla[2] + pierna * Math.sin(angPierna),
    ];
    const angPie = angPierna + (90 - dorsi) * D2R; // 0 DF → pie horizontal hacia +Z si pierna vertical
    const pie = [
      tobillo[0],
      tobillo[1] - 0.08 * Math.cos(dorsi * D2R),
      tobillo[2] + 0.18,
    ];
    pts[caderaIdx] = [...cadera, 1];
    pts[rodIdx] = [...rodilla, 1];
    pts[tobIdx] = [...tobillo, 1];
    pts[talIdx] = [tobillo[0], tobillo[1] - 0.06, tobillo[2] - 0.04, 1];
    pts[pieIdx] = [...pie, 1];
    void angPie;
  };
  pts[MP.hombro_der] = [-0.18, 1.42, 0.02, 1];
  pts[MP.hombro_izq] = [0.18, 1.42, 0.02, 1];
  pts[11] = pts[MP.hombro_izq];
  pts[12] = pts[MP.hombro_der];
  if (lado === "der") ponerPierna(-1, 24, 26, 28, 30, 32, flexCadera, flexRodilla, df);
  else ponerPierna(-1, 24, 26, 28, 30, 32, 0, 0, 0);
  ponerPierna(1, 23, 25, 27, 29, 31, lado === "izq" ? flexCadera : 0, lado === "izq" ? flexRodilla : 0, lado === "izq" ? df : 0);
  if (lado === "der") ponerPierna(-1, 24, 26, 28, 30, 32, flexCadera, flexRodilla, df);
  return pts;
}

test("flexión de rodilla: 0° en extensión y ~90° en ángulo recto", () => {
  const cadera = { x: 0, y: 1, z: 0 }, rodilla = { x: 0, y: 0.5, z: 0 }, tobilloExt = { x: 0, y: 0, z: 0 };
  const tobillo90 = { x: 0, y: 0.5, z: 0.5 };
  assert.ok(Math.abs(flexionRodilla(cadera, rodilla, tobilloExt)) < 1e-6);
  assert.ok(Math.abs(flexionRodilla(cadera, rodilla, tobillo90) - 90) < 1e-6);
});

test("tobillo: + dorsiflexión / − plantiflexión", () => {
  const rodilla = { x: 0, y: 0.5, z: 0 }, tobillo = { x: 0, y: 0.1, z: 0 };
  const puntaNeutra = { x: 0, y: 0.1, z: 0.2 };
  const puntaDF = { x: 0, y: 0.22, z: 0.16 };
  const puntaPF = { x: 0, y: 0.0, z: 0.16 };
  assert.ok(Math.abs(dorsiflexTobillo(rodilla, tobillo, puntaNeutra)) < 8);
  assert.ok(dorsiflexTobillo(rodilla, tobillo, puntaDF) > 15);
  assert.ok(dorsiflexTobillo(rodilla, tobillo, puntaPF) < -10);
});

test("convención sagital: cadera flexionada es positiva", () => {
  const pts = poseBase({ flexCadera: 30, flexRodilla: 10, df: 5 });
  const a = angulosDePose(pts, { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  assert.ok(a, "debe devolver ángulos");
  assert.ok(a.cadera_flex > 20, `cadera_flex=${a.cadera_flex}`);
  assert.ok(a.rodilla_flex > 5, `rodilla_flex=${a.rodilla_flex}`);
});

test("convención: extensión de cadera es negativa respecto a la flexión", () => {
  const flex = angulosDePose(poseBase({ flexCadera: 25 }), { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  const ext = angulosDePose(poseBase({ flexCadera: -10 }), { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  assert.ok(flex.cadera_flex > ext.cadera_flex);
  assert.ok(ext.cadera_flex < 0, `extensión debería ser negativa, fue ${ext.cadera_flex}`);
});

test("plano frontal: aducción de cadera cambia de signo al cruzar la línea media", () => {
  const ptsAbd = poseBase();
  ptsAbd[26] = [-0.22, 0.5, 0, 1];
  ptsAbd[28] = [-0.24, 0.08, 0, 1];
  const ptsAdd = poseBase();
  ptsAdd[26] = [-0.02, 0.5, 0, 1];
  ptsAdd[28] = [0.02, 0.08, 0, 1];
  const abd = angulosDePose(ptsAbd, { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  const add = angulosDePose(ptsAdd, { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  assert.ok(add.cadera_add > abd.cadera_add, `add=${add.cadera_add} abd=${abd.cadera_add}`);
});

test("plano transversal: progresión del pie + hacia fuera en el lado derecho", () => {
  const pts = poseBase();
  pts[30] = [-0.09, 0.04, 0.00, 1];
  pts[32] = [-0.16, 0.03, 0.18, 1]; // punta hacia fuera (−X)
  const a = angulosDePose(pts, { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  assert.ok(a.pie_prog > 5, `pie_prog=${a.pie_prog}`);
});

test("marcha: pico de rodilla en balanceo ~55–65°, onda de carga ~15–20°, despegue ~60 %", () => {
  const rod = NORMATIVA.marcha.rodilla_flex.media;
  const carga = picoEnRango(rod, 8, 25);
  const swing = picoEnRango(rod, 60, 85);
  assert.ok(carga.valor >= 15 && carga.valor <= 20, `onda de carga ${carga.valor}`);
  assert.ok(swing.valor >= 55 && swing.valor <= 65, `pico de balanceo ${swing.valor}`);
  assert.equal(DESPEGUE.marcha, 60);
  assert.equal(FASES_MARCHA[0].ini, 0);
  assert.equal(FASES_MARCHA.find((f) => f.id === "pre_balanceo").fin, 60);
  assert.equal(FASES_MARCHA.at(-1).fin, 100);
  const tob = NORMATIVA.marcha.tobillo_df.media;
  const pfIni = valleEnRango(tob, 4, 12);
  const dfMed = picoEnRango(tob, 30, 50);
  const pfDesp = valleEnRango(tob, 52, 68);
  assert.ok(pfIni.valor < 0, "plantiflexión inicial");
  assert.ok(dfMed.valor > 8, "dorsiflexión de apoyo medio");
  assert.ok(pfDesp.valor < -10, "plantiflexión de despegue");
});

test("carrera: despegue ~35–40 % y pico de rodilla en balanceo ~90–110°", () => {
  assert.ok(DESPEGUE.carrera >= 35 && DESPEGUE.carrera <= 40);
  assert.equal(FASES_CARRERA[0].nombre, "Apoyo");
  const rod = NORMATIVA.carrera.rodilla_flex.media;
  const swing = picoEnRango(rod, 55, 85);
  assert.ok(swing.valor >= 90 && swing.valor <= 110, `pico carrera ${swing.valor}`);
  const apoyo = picoEnRango(rod, 10, 30);
  assert.ok(apoyo.valor >= 35 && apoyo.valor <= 50, `rodilla en apoyo ${apoyo.valor}`);
});

test("detección de ciclos: mínimos del talón y recorte manual", () => {
  const fps = 50, n = 160;
  const t = Array.from({ length: n }, (_, i) => i / fps);
  const y = t.map((ti) => 0.08 + 0.05 * Math.cos(2 * Math.PI * ti / 1.1));
  const contactos = detectarContactos(y, t, { minPeriodo: 0.7, prominencia: 0.01 });
  assert.ok(contactos.length >= 2, `contactos=${contactos.length}`);
  const dt = t[contactos[1]] - t[contactos[0]];
  assert.ok(Math.abs(dt - 1.1) < 0.12, `periodo ${dt}`);
  const man = cicloManual(contactos[0], contactos[1]);
  assert.equal(man.i0, contactos[0]);
});

test("remuestreo 0–100 %: conserva extremos e interpola el centro", () => {
  const xs = [0, 1, 2, 3, 4];
  const ys = [0, 10, 20, 30, 40];
  const r = remuestrearCiclo(xs, ys, 0, 4, 101);
  assert.equal(r.length, 101);
  assert.ok(Math.abs(r[0] - 0) < 1e-9);
  assert.ok(Math.abs(r[100] - 40) < 1e-9);
  assert.ok(Math.abs(r[50] - 20) < 1e-6);
});

test("normalización de un ciclo sintético de marcha", () => {
  const fps = 40, ciclo = 1.1, n = Math.round(fps * ciclo * 2) + 1;
  const cuadros = [];
  for (let i = 0; i < n; i++) {
    const t = i / fps;
    const fase = ((t % ciclo) / ciclo) * 100;
    const { pose } = poseDemo("marcha", fase);
    const tal = pose.talon_der;
    cuadros.push({
      t,
      talon_der_y: tal.y,
      talon_izq_y: pose.talon_izq.y,
      rodilla_flex: 10 + 20 * Math.sin((fase / 100) * Math.PI * 2),
    });
  }
  const r = detectarYNormalizar(cuadros, { lado: "der", mov: "marcha" });
  assert.ok(r.ciclos.length >= 1, "debería hallar al menos un ciclo");
  assert.equal(r.normas[0].rodilla_flex.length, 101);
  assert.ok(r.promedio.rodilla_flex.length === 101);
});

test("CSV: cabecera, 101 filas y metadatos", () => {
  const pct = Array.from({ length: 101 }, (_, i) => i);
  const curvas = { cadera_flex: pct.map((p) => p / 10), rodilla_flex: pct.map(() => 18) };
  const csv = tablaCsv({ pct, curvas, ids: ["cadera_flex", "rodilla_flex"], extras: { movimiento: "marcha" } });
  const lineas = csv.trim().split("\n");
  assert.equal(lineas[0], "# movimiento: marcha");
  assert.equal(lineas[1], "porcentaje,cadera_flex,rodilla_flex");
  assert.equal(lineas.length, 103);
  assert.match(lineas[2], /^0,/);
  assert.match(lineas.at(-1), /^100,/);
});

test("métricas: ROM = máx − mín", () => {
  const m = metricasCurva([2, 18, -4, 10]);
  assert.equal(m.min, -4);
  assert.equal(m.max, 18);
  assert.equal(m.rom, 22);
});

test("la pose de demostración produce landmarks con cadera flexionada al 0 % de marcha", () => {
  const { pose } = poseDemo("marcha", 0);
  const lm = landmarksDesdePose(pose);
  const a = angulosDePose(lm, { lado: "der", dirMarcha: { x: 0, y: 0, z: 1 } });
  assert.ok(a.cadera_flex > 15, `cadera al contacto ${a.cadera_flex}`);
  assert.ok(pose.tobillo_der.y < pose.cadera_der.y);
});
