// Cinemática directa ilustrativa: pose 3D a partir de los ángulos del ciclo.
// Sirve al visor de demostración; no es un modelo musculoesquelético.
import { D2R } from "./angulos.js";
import { muestraNormativa } from "./normativa.js";

const DIM = {
  pelvisY: 0.92, cadera: 0.09, muslo: 0.43, pierna: 0.43, tobillo: 0.08, pie: 0.18,
  tronco: 0.50, hombro: 0.18, brazo: 0.30, antebrazo: 0.26, cabeza: 0.12,
};

function rotX(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
}
function rotY(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}
function rotZ(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
}
function add(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
function mul(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }

function pierna(cadera, lado, ang) {
  const s = lado === "der" ? -1 : 1;
  const flex = (ang.cadera_flex ?? 0) * D2R;
  const addc = (ang.cadera_add ?? 0) * D2R;
  const rot = (ang.cadera_rot ?? 0) * D2R;
  const kf = (ang.rodilla_flex ?? 0) * D2R;
  const df = (ang.tobillo_df ?? 0) * D2R;
  const prog = (ang.pie_prog ?? 7) * D2R;
  let muslo = { x: 0, y: -1, z: 0 };
  muslo = rotX(muslo, -flex);
  muslo = rotZ(muslo, s * addc);
  muslo = rotY(muslo, s * rot);
  const rodilla = add(cadera, mul(muslo, DIM.muslo));
  let piernaV = rotX(muslo, kf);
  const tobillo = add(rodilla, mul(piernaV, DIM.pierna));
  let pieDir = { x: 0, y: 0, z: 1 };
  pieDir = rotY(pieDir, s * prog);
  pieDir = rotX(pieDir, df);
  const talon = add(tobillo, { x: 0, y: -DIM.tobillo, z: -0.04 });
  const punta = add(tobillo, add(mul(pieDir, DIM.pie), { x: 0, y: -DIM.tobillo * 0.4, z: 0 }));
  return { cadera, rodilla, tobillo, talon, punta };
}

function brazo(hombro, lado, swing) {
  const s = lado === "der" ? -1 : 1;
  let v = { x: 0, y: -1, z: 0 };
  v = rotX(v, swing);
  v = rotZ(v, s * 0.12);
  const codo = add(hombro, mul(v, DIM.brazo));
  const ante = rotX(v, 0.35);
  const muneca = add(codo, mul(ante, DIM.antebrazo));
  return { hombro, codo, muneca };
}

/** Pose de laboratorio a partir de ángulos (un ciclo ipsilateral derecho; el izquierdo va desfasado 50 %). */
export function poseDesdeAngulos(angDer, angIzq, { avance = 0 } = {}) {
  const tilt = ((angDer.pelvis_tilt ?? 10) * D2R);
  const obl = ((angDer.pelvis_obl ?? 0) * D2R);
  const yaw = ((angDer.pelvis_rot ?? 0) * D2R);
  const tSag = ((angDer.tronco_sag ?? 3) * D2R);
  const tLat = ((angDer.tronco_lat ?? 0) * D2R);
  const tYaw = ((angDer.tronco_rot ?? 0) * D2R);
  const bob = 0.018 * Math.sin((angDer._pct ?? 0) / 100 * Math.PI * 4);
  const pelvis = { x: 0, y: DIM.pelvisY + bob, z: avance };
  let offDer = { x: -DIM.cadera, y: 0, z: 0 };
  let offIzq = { x: DIM.cadera, y: 0, z: 0 };
  offDer = rotZ(rotY(rotX(offDer, tilt), yaw), obl);
  offIzq = rotZ(rotY(rotX(offIzq, tilt), yaw), obl);
  const cadera_der = add(pelvis, offDer);
  const cadera_izq = add(pelvis, offIzq);
  const der = pierna(cadera_der, "der", angDer);
  const izq = pierna(cadera_izq, "izq", angIzq);
  let troncoV = { x: 0, y: 1, z: 0 };
  troncoV = rotX(troncoV, tSag);
  troncoV = rotZ(troncoV, -tLat);
  troncoV = rotY(troncoV, tYaw);
  const hMed = add(pelvis, mul(troncoV, DIM.tronco));
  let offHDer = { x: -DIM.hombro, y: 0, z: 0 };
  let offHIzq = { x: DIM.hombro, y: 0, z: 0 };
  offHDer = rotY(rotX(offHDer, tSag), tYaw);
  offHIzq = rotY(rotX(offHIzq, tSag), tYaw);
  const hombro_der = add(hMed, offHDer);
  const hombro_izq = add(hMed, offHIzq);
  const swingDer = -0.45 * Math.sin(((angDer._pct ?? 0) / 100) * Math.PI * 2);
  const swingIzq = -swingDer;
  const bDer = brazo(hombro_der, "der", swingDer);
  const bIzq = brazo(hombro_izq, "izq", swingIzq);
  const cabeza = add(hMed, mul(troncoV, DIM.cabeza + 0.08));
  return {
    pelvis, cadera_der, cadera_izq, hombro_der, hombro_izq, cabeza,
    rodilla_der: der.rodilla, tobillo_der: der.tobillo, talon_der: der.talon, pie_der: der.punta,
    rodilla_izq: izq.rodilla, tobillo_izq: izq.tobillo, talon_izq: izq.talon, pie_izq: izq.punta,
    codo_der: bDer.codo, muneca_der: bDer.muneca, codo_izq: bIzq.codo, muneca_izq: bIzq.muneca,
  };
}

export function poseDemo(mov, pct) {
  const der = muestraNormativa(mov, pct);
  der._pct = pct;
  const izq = muestraNormativa(mov, (pct + 50) % 100);
  izq._pct = (pct + 50) % 100;
  izq.pelvis_obl = -(der.pelvis_obl ?? 0);
  izq.tronco_lat = -(der.tronco_lat ?? 0);
  const ciclo = mov === "carrera" ? 0.72 : 1.10;
  const avance = (pct / 100) * (mov === "carrera" ? 1.6 : 0.75);
  return { pose: poseDesdeAngulos(der, izq, { avance }), angDer: der, angIzq: izq, ciclo };
}

export function landmarksDesdePose(pose) {
  const z = (p) => [p.x, p.y, p.z];
  const lm = new Array(33).fill(null);
  lm[0] = z(pose.cabeza);
  lm[11] = z(pose.hombro_izq); lm[12] = z(pose.hombro_der);
  lm[13] = z(pose.codo_izq); lm[14] = z(pose.codo_der);
  lm[15] = z(pose.muneca_izq); lm[16] = z(pose.muneca_der);
  lm[23] = z(pose.cadera_izq); lm[24] = z(pose.cadera_der);
  lm[25] = z(pose.rodilla_izq); lm[26] = z(pose.rodilla_der);
  lm[27] = z(pose.tobillo_izq); lm[28] = z(pose.tobillo_der);
  lm[29] = z(pose.talon_izq); lm[30] = z(pose.talon_der);
  lm[31] = z(pose.pie_izq); lm[32] = z(pose.pie_der);
  return lm;
}

export const HUESOS_VISOR = [
  ["hombro_izq", "hombro_der"], ["cadera_izq", "cadera_der"],
  ["hombro_der", "cadera_der"], ["hombro_izq", "cadera_izq"],
  ["hombro_der", "codo_der"], ["codo_der", "muneca_der"],
  ["hombro_izq", "codo_izq"], ["codo_izq", "muneca_izq"],
  ["cadera_der", "rodilla_der"], ["rodilla_der", "tobillo_der"], ["tobillo_der", "talon_der"], ["talon_der", "pie_der"], ["tobillo_der", "pie_der"],
  ["cadera_izq", "rodilla_izq"], ["rodilla_izq", "tobillo_izq"], ["tobillo_izq", "talon_izq"], ["talon_izq", "pie_izq"], ["tobillo_izq", "pie_izq"],
  ["hombro_der", "cabeza"], ["hombro_izq", "cabeza"],
];
