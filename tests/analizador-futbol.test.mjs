// Pruebas del analizador de fútbol (Node ≥ 18): node --test tests/analizador-futbol.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { angulo2D, angulosDeCuadro, inclinacionTronco } from "../src/analizador-futbol/angulos.js";
import { OneEuroFilter, FiltroPose } from "../src/analizador-futbol/oneeuro.js";
import {
  analizarClip, elegirPies, metrosPorPixel, tallaPixeles, velocidadPunto,
} from "../src/analizador-futbol/metricas.js";
import { paqueteJson, tablaCsv, textoJson } from "../src/analizador-futbol/exportar.js";
import { GESTOS } from "../src/analizador-futbol/constantes.js";

function lm(x, y, vis = 1) {
  return { x, y, z: 0, visibility: vis };
}

function poseRecta() {
  const p = Array.from({ length: 33 }, () => lm(0.5, 0.5, 0));
  p[0] = lm(0.50, 0.12);
  p[11] = lm(0.42, 0.28); p[12] = lm(0.58, 0.28);
  p[13] = lm(0.38, 0.40); p[14] = lm(0.62, 0.40);
  p[15] = lm(0.36, 0.52); p[16] = lm(0.64, 0.52);
  p[23] = lm(0.45, 0.52); p[24] = lm(0.55, 0.52);
  p[25] = lm(0.45, 0.70); p[26] = lm(0.55, 0.70);
  p[27] = lm(0.45, 0.88); p[28] = lm(0.55, 0.88);
  p[29] = lm(0.44, 0.90); p[30] = lm(0.56, 0.90);
  p[31] = lm(0.47, 0.92); p[32] = lm(0.57, 0.92);
  return p;
}

test("ángulo 2D: 90° en esquina y 180° en línea", () => {
  assert.ok(Math.abs(angulo2D({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }) - 90) < 1e-9);
  assert.ok(Math.abs(angulo2D({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 0, y: -1 }) - 180) < 1e-9);
  assert.ok(Math.abs(angulo2D({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })) < 1e-9);
});

test("rodilla extendida ≈ 180° y tronco erguido ≈ 0°", () => {
  const a = angulosDeCuadro(poseRecta(), { ancho: 640, alto: 480 });
  assert.ok(Math.abs(a.rodilla_izq - 180) < 1);
  assert.ok(Math.abs(a.rodilla_der - 180) < 1);
  assert.ok(Math.abs(a.tronco) < 2);
});

test("inclinación de tronco: hombros a la derecha de las caderas es positiva", () => {
  const t = inclinacionTronco(lm(0.55, 0.2), lm(0.70, 0.2), lm(0.45, 0.5), lm(0.60, 0.5));
  assert.ok(t > 10);
});

test("One Euro: la primera muestra pasa igual y el ruido se atenúa", () => {
  const f = new OneEuroFilter({ freq: 22, minCutoff: 1.0, beta: 0.0, dCutoff: 1.0 });
  assert.equal(f.filter(10, 0), 10);
  const crudo = [];
  const suave = [];
  for (let i = 1; i <= 40; i++) {
    const x = 10 + (i % 2 === 0 ? 1.2 : -1.2);
    crudo.push(x);
    suave.push(f.filter(x, i / 22));
  }
  const varc = crudo.reduce((a, b) => a + (b - 10) ** 2, 0) / crudo.length;
  const vars = suave.reduce((a, b) => a + (b - 10) ** 2, 0) / suave.length;
  assert.ok(vars < varc * 0.55, `varianza suave ${vars} vs cruda ${varc}`);
});

test("FiltroPose suaviza x/y y conserva visibility", () => {
  const filtro = new FiltroPose(33, { freq: 20, minCutoff: 1, beta: 0 });
  const a = poseRecta();
  const b = poseRecta();
  b[26] = lm(0.70, 0.70);
  filtro.aplicar(a, 0);
  const out = filtro.aplicar(b, 0.05);
  assert.equal(out.length, 33);
  assert.ok(out[26].x < 0.70);
  assert.ok(out[26].x > 0.55);
  assert.equal(out[26].visibility, 1);
});

test("velocidad del pie: 100 px en 0,5 s = 200 px/s", () => {
  const v = velocidadPunto(lm(0, 0), lm(0.5, 0), 0.5, 200, 100);
  assert.ok(Math.abs(v - 200) < 1e-6);
});

test("talla y escala m/px con altura 1,75 m", () => {
  const talla = tallaPixeles(poseRecta(), 640, 480);
  assert.ok(talla > 200);
  const mpp = metrosPorPixel(talla, 1.75);
  assert.ok(Math.abs(mpp * talla - 1.75) < 1e-9);
});

test("elige pie de golpeo por pico de velocidad", () => {
  const pies = elegirPies([10, 12, 11], [10, 80, 20]);
  assert.equal(pies.golpeo, "der");
  assert.equal(pies.apoyo, "izq");
});

test("resumen: cobertura, picos y CSV/JSON", () => {
  const p0 = poseRecta();
  const p1 = poseRecta();
  p1[32] = lm(0.72, 0.90);
  const p2 = poseRecta();
  p2[32] = lm(0.80, 0.88);
  const cuadros = [
    { t: 0.00, landmarks: p0 },
    { t: 0.05, landmarks: p1 },
    { t: 0.10, landmarks: p2 },
    { t: 0.15, landmarks: null },
  ];
  const an = analizarClip(cuadros, { ancho: 640, alto: 480, alturaM: 1.75 });
  assert.equal(an.resumen.n_cuadros, 4);
  assert.equal(an.resumen.n_con_pose, 3);
  assert.ok(Math.abs(an.resumen.cobertura_pct - 75) < 1e-9);
  assert.equal(an.resumen.pie_golpeo, "der");
  assert.ok(an.resumen.pico_vel_golpeo_px_s.valor > 100);
  assert.ok(Number.isFinite(an.resumen.pico_vel_golpeo_m_s.valor));
  assert.ok(an.resumen.estabilidad_apoyo > 50);
  assert.equal(GESTOS.length, 10);

  const csv = tablaCsv(an, { gesto: "Remate con empeine" });
  assert.match(csv, /^# gesto: Remate con empeine/m);
  assert.match(csv, /cuadro,t_s,pose,rodilla_izq/);
  const filas = csv.trim().split("\n").filter((l) => !l.startsWith("#"));
  assert.equal(filas.length, 5);

  const pack = paqueteJson({
    analisis: an,
    metadatos: { gesto: "remate_empeine", fps: 22, altura_m: 1.75, fuente: "prueba" },
  });
  assert.equal(pack.formato, "bio3d-analizador-futbol/1");
  assert.equal(pack.metadatos.gesto_nombre, "Remate con empeine");
  assert.equal(pack.resumen.cobertura_pct, 75);
  const txt = textoJson(pack);
  const back = JSON.parse(txt);
  assert.equal(back.series.rodilla_der.length, 4);
  assert.equal(back.resumen.velocidad_aprox, true);
});
