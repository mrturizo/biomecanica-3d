// Ángulos geométricos a partir de puntos (sirven igual para el modelo y para capturas de MediaPipe).
import { Vector3 } from "three";
const R2D = 180 / Math.PI;
export function angulo3(a, b, c) { const u = a.clone().sub(b), v = c.clone().sub(b); return u.angleTo(v) * R2D; }
export function yawLinea(der, izq) { const d = izq.clone().sub(der); return Math.atan2(-d.z, d.x) * R2D; }
export function envolver(d) { return ((d + 540) % 360) - 180; }
function marcoTronco(P) {
  const hm = P.hombro_der.clone().add(P.hombro_izq).multiplyScalar(0.5), cm = P.cadera_der.clone().add(P.cadera_izq).multiplyScalar(0.5);
  const U = hm.clone().sub(cm).normalize();
  let Rt = P.hombro_der.clone().sub(P.hombro_izq); Rt.addScaledVector(U, -Rt.dot(U)).normalize();
  const F = U.clone().cross(Rt).normalize();
  return { U, R: Rt, F };
}
export const GEOM = {
  yaw_hombros: (P) => yawLinea(P.hombro_der, P.hombro_izq),
  separacion: (P) => envolver(yawLinea(P.cadera_der, P.cadera_izq) - yawLinea(P.hombro_der, P.hombro_izq)),
  flex_codo_der: (P) => 180 - angulo3(P.hombro_der, P.codo_der, P.muneca_der),
  flex_rodilla_der: (P) => 180 - angulo3(P.cadera_der, P.rodilla_der, P.tobillo_der),
  flex_cadera_der: (P) => { const { U } = marcoTronco(P); const th = P.rodilla_der.clone().sub(P.cadera_der).normalize(); return th.angleTo(U.clone().negate()) * R2D; },
  flex_hombro_der: (P) => { const { U, F } = marcoTronco(P); const h = P.codo_der.clone().sub(P.hombro_der).normalize(); return Math.atan2(h.dot(F), -h.dot(U)) * R2D; },
  abd_hombro_der: (P) => { const { U, R } = marcoTronco(P); const h = P.codo_der.clone().sub(P.hombro_der).normalize(); return Math.atan2(h.dot(R), -h.dot(U)) * R2D; },
  flex_rodilla_izq: (P) => 180 - angulo3(P.cadera_izq, P.rodilla_izq, P.tobillo_izq),
  elev_humero_der: (P) => { const { U } = marcoTronco(P); const h = P.codo_der.clone().sub(P.hombro_der).normalize(); return h.angleTo(U.clone().negate()) * R2D; },
  dorsiflex_tobillo_der: (P) => 90 - angulo3(P.rodilla_der, P.tobillo_der, P.pie_der),
  ext_muneca_der: (P) => 180 - angulo3(P.codo_der, P.muneca_der, P.indice_der),
  // v0.7 (6.ª revisión): inclinación del tronco en planos de la PISTA (no del tronco). Vector punto medio de caderas → punto medio de
  // hombros, proyectado en el plano vertical que contiene la dirección del golpe (+Z, hacia la red) y medido desde la vertical:
  // + hacia la red / − hacia atrás (Elliott 1989b). Lateral: en el plano frontal de la pista (X–Y): + hacia la izquierda del jugador (+X).
  incl_sagital_pista: (P) => { const v = troncoV(P); return Math.atan2(v.z, v.y) * R2D; },
  incl_lateral_pista: (P) => { const v = troncoV(P); return Math.atan2(v.x, v.y) * R2D; },
  // v0.9 (otros golpes)
  yaw_caderas: (P) => yawLinea(P.cadera_der, P.cadera_izq),
  incl_hombros: (P) => { const d = P.hombro_der.clone().sub(P.hombro_izq); return Math.atan2(d.y, Math.hypot(d.x, d.z)) * R2D; },
  flex_codo_izq: (P) => 180 - angulo3(P.hombro_izq, P.codo_izq, P.muneca_izq),
  tronco_sobre_horizontal: (P) => { const v = troncoV(P); return Math.atan2(v.y, Math.hypot(v.x, v.z)) * R2D; },
};
function troncoV(P) { const hm = P.hombro_der.clone().add(P.hombro_izq).multiplyScalar(0.5), cm = P.cadera_der.clone().add(P.cadera_izq).multiplyScalar(0.5); return hm.sub(cm); }
export const GEOM_TEXTO = {
  yaw_hombros: "línea hombro der. (12) → hombro izq. (11) en el plano del suelo",
  separacion: "yaw de caderas (24→23) − yaw de hombros (12→11)",
  flex_codo_der: "180° − ángulo 12-14-16",
  flex_rodilla_der: "180° − ángulo 24-26-28",
  flex_cadera_der: "muslo (24→26) vs. línea del tronco (incluye la inclinación del tronco)",
  flex_hombro_der: "húmero (12→14) proyectado en el plano sagital del tronco",
  abd_hombro_der: "húmero (12→14) proyectado en el plano frontal del tronco",
  flex_rodilla_izq: "180° − ángulo 23-25-27",
  elev_humero_der: "húmero (12→14) vs. línea del tronco hacia abajo (sin proyectar)",
  dorsiflex_tobillo_der: "90° − ángulo 26-28-32",
  ext_muneca_der: "180° − ángulo 14-16-20 (sin signo; baja fiabilidad)",
  incl_sagital_pista: "punto medio 23-24 → punto medio 11-12, proyectado en el plano vertical de la dirección del golpe, desde la vertical (+ hacia la red)",
  incl_lateral_pista: "punto medio 23-24 → punto medio 11-12, proyectado en el plano frontal de la pista, desde la vertical (+ hacia la izquierda del jugador)",
  yaw_caderas: "línea cadera der. (24) → cadera izq. (23) en el plano del suelo",
  incl_hombros: "línea hombro izq. (11) → hombro der. (12) respecto a la horizontal (+ = hombro derecho más alto)",
  flex_codo_izq: "180° − ángulo 11-13-15",
  tronco_sobre_horizontal: "punto medio 23-24 → punto medio 11-12 respecto a la horizontal (90° = tronco vertical)",
};
