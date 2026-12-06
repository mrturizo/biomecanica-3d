// Marcos para la anatomía de BodyParts3D a partir de la muestra de fútbol.
// Misma convención que marcos() en anatomia.js: no cambia la cinemática.
import { Quaternion, Vector3 } from "three";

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

function brazo(qT, lado, flex, abd, rotInt) {
  const s = lado === "der" ? -1 : 1;
  const qA = qT.clone().multiply(eje(X, -flex)).multiply(eje(Z, s * abd));
  const h = new Vector3(0, -1, 0).applyQuaternion(qA);
  let flexion = Z.clone().applyQuaternion(qA);
  flexion = rotar(flexion, h, s * rotInt);
  const palma = flexion.clone().cross(h).multiplyScalar(-s);
  if (palma.lengthSq() > 1e-8) palma.normalize();
  return { flexion, palma };
}

function frentePierna(qP, lado, flex, abd, rot) {
  const s = lado === "der" ? 1 : -1;
  const qMus = qP.clone().multiply(eje(X, -flex)).multiply(eje(Z, -s * abd));
  const mus = new Vector3(0, -1, 0).applyQuaternion(qMus);
  let frente = Z.clone().applyQuaternion(qMus);
  return rotar(frente, mus, s * rot);
}

function mundo(nombres, hueso) {
  const h = nombres[hueso];
  return h ? h.getWorldPosition(new Vector3()) : null;
}

/** Junta la anatomía a los huesos ya posados, para que el esqueleto quede dentro de la malla.
 *  La muestra analítica no se modifica: solo se clonan los puntos que lee Anatomia. */
function reubicarEnMalla(P, nombres) {
  const Q = {};
  for (const k of Object.keys(P)) Q[k] = P[k].clone();
  const poner = (clave, hueso) => {
    const p = mundo(nombres, hueso);
    if (p) Q[clave] = p;
  };
  const cL = mundo(nombres, "upperleg01L");
  const cR = mundo(nombres, "upperleg01R");
  if (cL && cR) Q.centro_pelvis = cL.clone().add(cR).multiplyScalar(0.5);
  poner("cuello", "neck01");
  poner("centro_cabeza", "head");
  poner("hombro_der", "upperarm01R");
  poner("codo_der", "lowerarm01R");
  poner("muneca_der", "wristR");
  poner("indice_der", "finger2-3R");
  poner("hombro_izq", "upperarm01L");
  poner("codo_izq", "lowerarm01L");
  poner("muneca_izq", "wristL");
  poner("indice_izq", "finger2-3L");
  poner("cadera_der", "upperleg01R");
  poner("rodilla_der", "lowerleg01R");
  poner("cadera_izq", "upperleg01L");
  poner("rodilla_izq", "lowerleg01L");
  for (const [lado, sigla] of [["der", "R"], ["izq", "L"]]) {
    const tob = mundo(nombres, "foot" + sigla);
    const dedo = mundo(nombres, "toe1-1" + sigla);
    if (!tob || !dedo) continue;
    Q["tobillo_" + lado] = tob;
    Q["pie_" + lado] = dedo;
    const dir = dedo.clone().sub(tob);
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    else dir.normalize();
    Q["talon_" + lado] = tob.clone().addScaledVector(dir, -0.07);
  }
  return Q;
}

/** kin {P, M} que Anatomia.actualizar espera, con las piernas y la cabeza del fútbol.
 *  Si se pasan los huesos de la malla, los orígenes de segmento salen de ahí. */
export function kinDeFutbol(s, nombres) {
  const d = s.dof || {};
  const a = s.ang || {};
  const qT = eje(Y, d.tronco_yaw || 0).multiply(eje(X, d.tronco_flex || 0)).multiply(eje(Z, d.tronco_incl || 0));
  const der = brazo(qT, "der", d.hombro_der_flex || 0, d.hombro_der_abd || 0, d.hombro_der_rot || 0);
  const izq = brazo(qT, "izq", d.hombro_izq_flex || 0, d.hombro_izq_abd || 0, d.hombro_izq_rot || 0);
  let mirada = s.P.nariz && s.P.centro_cabeza
    ? s.P.nariz.clone().sub(s.P.centro_cabeza)
    : new Vector3(0, 0, 1).applyQuaternion(qT);
  if (mirada.lengthSq() < 1e-8) mirada = new Vector3(0, 0, 1);
  else mirada.normalize();
  return {
    P: nombres ? reubicarEnMalla(s.P, nombres) : s.P,
    M: {
      qP: s.qP,
      qT,
      mirada,
      brazoDer: { flexion: der.flexion, palma: der.palma, palmaMano: der.palma },
      brazoIzq: { flexion: izq.flexion, palma: izq.palma },
      piernaDer: { frente: frentePierna(s.qP, "der", a.cadera_der || 0, a.abd_der || 0, a.rot_der || 0) },
      piernaIzq: { frente: frentePierna(s.qP, "izq", a.cadera_izq || 0, a.abd_izq || 0, a.rot_izq || 0) },
    },
  };
}
