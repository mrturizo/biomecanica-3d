// Geometría de las dos piernas para el fútbol, encima de la cinemática del tenis.
// No modifica esqueleto.js: el tronco, los brazos y la cabeza salen de cinematica();
// las piernas se vuelven a escribir aquí para que el pie de golpeo pueda dejar el suelo.
import { Quaternion, Vector3 } from "three";
import { DIM } from "../esqueleto.js";

const D2R = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

function eje(v, grados) {
  return new Quaternion().setFromAxisAngle(v, grados * D2R);
}
function rotar(v, axis, grados) {
  return v.clone().applyQuaternion(eje(axis, grados));
}

/** Cuaternión de la pelvis, la misma secuencia que esqueleto.js (yaw luego tilt). */
export function quatPelvis(yawDeg, tiltDeg) {
  return eje(Y, yawDeg).multiply(eje(X, tiltDeg));
}

/**
 * Pierna analítica. `lado` "der" usa el mismo signo de abducción que el esqueleto
 * del tenis (+ abre hacia la derecha del jugador, −X). "izq" abre hacia +X.
 * flex +: muslo hacia delante. rot +: rotación externa (punta del pie hacia afuera).
 * rodilla: flexión clínica, 0 = pierna recta.
 */
export function articular(cadera, qP, lado, ang) {
  const s = lado === "der" ? 1 : -1;
  const flex = ang.flex || 0;
  const abd = ang.abd || 0;
  const rotE = ang.rot || 0;
  const k = ang.rodilla || 0;
  const qMus = qP.clone().multiply(eje(X, -flex)).multiply(eje(Z, -s * abd));
  const mus = new Vector3(0, -1, 0).applyQuaternion(qMus);
  let frente = Z.clone().applyQuaternion(qMus);
  frente = rotar(frente, mus, s * rotE);
  const rodilla = cadera.clone().addScaledVector(mus, DIM.muslo);
  const kr = k * D2R;
  const pierna = mus.clone().multiplyScalar(Math.cos(kr)).addScaledVector(frente, -Math.sin(kr));
  const tobillo = rodilla.clone().addScaledVector(pierna, DIM.pierna);
  const pie = orientarPie(tobillo, lado, ang.pieYaw || 0, ang.plantar || 0);
  return { rodilla, tobillo, pierna, muslo: mus, ...pie };
}

/** Cadera que deja el tobillo en `tobillo` con esos ángulos. */
export function caderaParaTobillo(qP, lado, tobillo, ang) {
  const rel = articular(new Vector3(), qP, lado, ang);
  return tobillo.clone().sub(rel.tobillo);
}

export function pelvisDesdeCadera(qP, lado, cadera) {
  const signo = lado === "der" ? -1 : 1;
  const off = new Vector3(signo * DIM.caderaMedia, 0, 0).applyQuaternion(qP);
  return cadera.clone().sub(off);
}

function orientarPie(tobillo, lado, yawDeg, plantarDeg) {
  const yaw = yawDeg * D2R;
  const adel = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  if (adel.lengthSq() < 1e-8) adel.set(0, 0, 1);
  adel.normalize();
  // Eje lateral del pie (hacia la derecha del pie).
  const lateral = new Vector3(adel.z, 0, -adel.x).normalize();
  // Plantarflexión positiva: la punta baja.
  const dir = adel.clone().applyQuaternion(eje(lateral, -plantarDeg)).normalize();
  const talon = tobillo.clone().addScaledVector(dir, -0.065);
  const punta = tobillo.clone().addScaledVector(dir, 0.175);
  const suelo = 0.016;
  const bajo = Math.min(talon.y, punta.y);
  if (bajo < suelo && tobillo.y > suelo + 0.01) {
    const sube = suelo - bajo;
    talon.y += sube;
    punta.y += sube;
  }
  const arriba = new Vector3().crossVectors(lateral, dir);
  if (arriba.y < 0) arriba.negate();
  arriba.normalize();
  // Medial: derecha del jugador → +X cuando el pie mira a +Z; izquierda, al revés.
  const medial = lado === "der"
    ? new Vector3().crossVectors(arriba, dir).negate()
    : new Vector3().crossVectors(arriba, dir);
  if (medial.lengthSq() > 1e-8) medial.normalize();
  return { talon, punta, dir, medial, dorsal: arriba };
}

const PTS_CABEZA = ["nariz", "ojo_der", "ojo_izq", "ojo_der_int", "ojo_der_ext", "ojo_izq_int", "ojo_izq_ext", "oreja_der", "oreja_izq", "boca_der", "boca_izq", "centro_cabeza"];

/** Flexión de cuello: + baja la barbilla (giro alrededor del eje lateral del tronco). */
export function flexionarCabeza(P, qT, grados) {
  if (!grados || !P.cuello) return;
  const lat = new Vector3(1, 0, 0).applyQuaternion(qT);
  const q = eje(lat, grados);
  const c = P.cuello.clone();
  for (const n of PTS_CABEZA) {
    if (!P[n]) continue;
    P[n].sub(c).applyQuaternion(q).add(c);
  }
}

export function escribirPierna(P, qP, lado, ang) {
  const cadera = P[lado === "der" ? "cadera_der" : "cadera_izq"];
  const r = articular(cadera, qP, lado, ang);
  const s = lado === "der" ? "der" : "izq";
  P["rodilla_" + s] = r.rodilla;
  P["tobillo_" + s] = r.tobillo;
  P["talon_" + s] = r.talon;
  P["pie_" + s] = r.punta;
  return r;
}

export function puntoContacto(info, tipo) {
  if (!info) return new Vector3();
  const medio = info.talon.clone().lerp(info.punta, 0.58);
  if (tipo === "interior") return medio.addScaledVector(info.medial, 0.038);
  if (tipo === "empeine") return medio.addScaledVector(info.dorsal, 0.028).addScaledVector(info.dir, 0.02);
  return medio;
}

/** Distancia mínima entre dos segmentos. */
export function distanciaSegmentos(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1);
  const d2 = q2.clone().sub(p2);
  const r = p1.clone().sub(p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  const EPS = 1e-8;
  let s;
  let t;
  if (a <= EPS && e <= EPS) return r.length();
  if (a <= EPS) {
    s = 0;
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = d1.dot(r);
    if (e <= EPS) {
      t = 0;
      s = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      s = denom > EPS ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return c1.distanceTo(c2);
}
