// Pruebas del prototipo multiángulo (Node ≥ 18):  node --test tests/
// Los datos son SINTÉTICOS: la derecha del propio simulador (datos/golpes/tenis_drive.json) vista por cámaras virtuales,
// con un modelo de ruido elegido aquí (no medido en videos reales). Sirven para probar que el método funciona, no para dar
// la exactitud con videos de verdad.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Golpe } from "../src/golpe.js";
import { aLandmarks } from "../src/esqueleto.js";
import { kabsch, aplicarR, rotacionEje, anguloRotacion, tiempoImpacto, fusionarVistas, aCaptura, triangularDLT, camaraMirando, proyectar, poseEnT } from "../src/multiangulo.js";

const G = new Golpe(JSON.parse(fs.readFileSync("datos/golpes/tenis_drive.json")), {}); G.construir();
let semilla = 11; const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5);
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += azar(); return s / Math.sqrt(0.5); }; // ~N(0,1)

/** Verdad: landmarks del modelo en ejes MediaPipe de una cámara DETRÁS del jugador, centrados en las caderas. */
function verdad(t) {
  const lm = aLandmarks(G.kin(G.dof(t)).P), c = [0, 1, 2].map((k) => (lm[23][k] + lm[24][k]) / 2);
  return lm.map((p) => (p ? [-(p[0] - c[0]), -(p[1] - c[1]), p[2] - c[2]] : null));
}
/** Una vista: cámara girada `yaw` grados sobre el eje vertical, con fps, desfase de reloj y ruido lateral/profundidad (m). */
function vista(yaw, { fps = 30, desfase = 0, sl = 0.015, sp = 0.06, nombre } = {}) {
  const R = rotacionEje([0, 1, 0], yaw), Rt = R[0].map((_, j) => R.map((f) => f[j]));
  const cuadros = [];
  for (let tv = 0; tv <= 1.6; tv += 1 / fps) { // tiempo del video; el golpe va de −0,8 a 0,4 s → impacto en t = 0,8 + desfase... del video
    const t = tv - 0.8 - desfase; if (t < G.def.t_inicio || t > G.def.t_fin) continue;
    const lm = verdad(t).map((p) => { const q = aplicarR(Rt, p); return [q[0] + sl * gauss(), q[1] + sl * gauss(), q[2] + sp * gauss(), 0.9]; });
    cuadros.push({ t: +tv.toFixed(5), lm });
  }
  return { nombre: nombre ?? `yaw ${yaw}°`, camara: "atras", cuadros, R };
}
const mpjpe = (cuadros, alinear = true) => { // error medio 3D (m) frente a la verdad, puntos 11–28, tras una rotación global
  const a = [], b = [], pares = [];
  for (const c of cuadros) { const g = verdad(c.t - 0.8); for (let j = 11; j <= 28; j++) if (c.lm[j] && g[j]) { a.push(g[j]); b.push(c.lm[j]); } }
  const R = alinear ? kabsch(a, b) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return a.reduce((s, p, i) => s + Math.hypot(...aplicarR(R, b[i]).map((x, k) => x - p[k])), 0) / a.length;
};

test("kabsch recupera una rotación conocida", () => {
  const R = rotacionEje([0.2, 1, 0.1], 63), a = verdad(-0.1).filter(Boolean), b = a.map((p) => aplicarR(R[0].map((_, j) => R.map((f) => f[j])), p));
  const Rk = kabsch(a, b); assert.ok(Math.abs(anguloRotacion(Rk) - 63) < 1e-6);
});

test("tiempoImpacto: el pico de la muñeca cae poco antes del impacto del modelo (t = 0)", () => {
  // En la derecha del simulador la muñeca llega a su máxima rapidez ~60 ms ANTES del impacto (medido aquí). Para sincronizar no importa:
  // el sesgo es el mismo en todas las vistas. Para marcar el impacto exacto, mejor ponerlo a mano.
  const v = vista(0, { fps: 60, sl: 0, sp: 0 });
  const r = tiempoImpacto(v.cuadros); console.log(`  sintético · pico de la muñeca ${((r.t - 0.8) * 1000).toFixed(0)} ms respecto al impacto del modelo`);
  assert.ok(r.t > 0.8 - 0.1 && r.t <= 0.8 + 0.02, `pico en ${r.t}`);
});

test("fusionarVistas: sincroniza por el impacto, alinea y mejora a una sola vista (datos sintéticos)", () => {
  const A = vista(0, { fps: 30, nombre: "detrás" }), B = vista(90, { fps: 60, desfase: 0.137, nombre: "lado" });
  const res = fusionarVistas([A, B], { k: 4 });
  assert.ok(Math.abs(res.desfases[1].d - 0.137) < 1 / 30, `desfase ${res.desfases[1].d}`); // ≤ 1 cuadro del video de 30 fps
  assert.ok(Math.abs(res.angulosRotacion[1] - 90) < 3, `giro ${res.angulosRotacion[1]}`);
  const eA = mpjpe(A.cuadros), eF = mpjpe(res.cuadros);
  console.log(`  sintético · error medio 3D: solo vista A ${(eA * 100).toFixed(1)} cm · fusión A+B ${(eF * 100).toFixed(1)} cm · desfase ${res.desfases[1].d.toFixed(4)} s (real 0,137) · giro ${res.angulosRotacion[1].toFixed(1)}° (real 90°)`);
  assert.ok(eF < eA * 0.75, `la fusión (${eF}) debería bajar el error de una vista (${eA})`);
  const cap = aCaptura(res, [A, B]);
  assert.equal(cap.formato, "bio3d-captura/1"); assert.equal(cap.sistema, "mediapipe_world"); assert.equal(cap.cuadros[0].lm.length, 33);
});

test("fusionarVistas: sincronía por el pico de la muñeca (opción «impacto»)", () => {
  const A = vista(0), B = vista(45, { fps: 60, desfase: -0.21 });
  const res = fusionarVistas([A, B], { sincronia: "impacto" });
  assert.ok(Math.abs(res.desfases[1].d + 0.21) < 1 / 60, `desfase ${res.desfases[1].d}`);
});

test("fusionarVistas: con impactos manuales usa esos tiempos sin afinar", () => {
  const A = vista(0), B = vista(-60, { desfase: 0.2 });
  const res = fusionarVistas([A, B], { impactos: [0.8, 1.0] });
  assert.ok(Math.abs(res.desfases[1].d - 0.2) < 1e-9);
});

test("fusionarVistas: error claro con una sola vista", () => {
  assert.throws(() => fusionarVistas([vista(0)]), /al menos 2 vistas/);
});

test("poseEnT interpola entre cuadros", () => {
  const c = [{ t: 0, lm: [[0, 0, 0, 1]] }, { t: 1, lm: [[2, 4, 6, 0.5]] }];
  assert.deepEqual(poseEnT(c, 0.5)[0], [1, 2, 3, 0.75]); assert.equal(poseEnT(c, 1.5), null);
});

test("triangularDLT con 2 cámaras calibradas (ruido de 1 px)", () => {
  const c1 = camaraMirando([0, 1, -5]), c2 = camaraMirando([5, 1.2, 0.5]);
  const X = verdad(0).filter(Boolean).map((p) => [p[0], -p[1] + 1, p[2]]);
  let err = 0;
  for (const p of X) { const uv = [c1, c2].map((c) => proyectar(c.P, p).map((u) => u + gauss())); const Y = triangularDLT([c1.P, c2.P], uv); err += Math.hypot(Y[0] - p[0], Y[1] - p[1], Y[2] - p[2]); }
  err /= X.length; console.log(`  sintético · DLT 2 cámaras a ~5 m, ruido 1 px: error medio ${(err * 1000).toFixed(1)} mm`);
  assert.ok(err < 0.02);
});
