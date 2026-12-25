// Muestras de un gesto de fútbol: curvas PCHIP (las mismas del tenis) + cinemática del tronco
// y piernas analíticas. t = 0 es el contacto (pie, frente o suelta del saque de banda).
import { Vector3 } from "three";
import { pchip } from "../golpe.js";
import { cinematica } from "../esqueleto.js";
import {
  quatPelvis, caderaParaTobillo, pelvisDesdeCadera, escribirPierna, flexionarCabeza, puntoContacto,
} from "./cuerpo.js";

const G = 9.81;

function suave(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
function anclaEn(mov, t) {
  if (mov.ancla === "cambia") return t < (mov.tApoyo ?? -0.45) ? (mov.golpeo || "der") : "izq";
  return mov.ancla || "izq";
}
const RADIO = 0.11; // balón n.º 5, circunferencia 68–70 cm (reglas de juego)

function curvaDe(puntos) {
  if (!puntos || !puntos.length) return () => 0;
  const ord = [...puntos].sort((a, b) => a.t - b.t);
  if (ord.length === 1) return () => ord[0].v;
  return pchip(ord.map((p) => p.t), ord.map((p) => p.v));
}

export function preparar(mov) {
  if (mov._c) return mov._c;
  const c = {};
  for (const [k, pts] of Object.entries(mov.curvas || {})) c[k] = curvaDe(pts);
  mov._c = c;
  return c;
}

function val(c, k, d = 0) {
  return c[k] ? c[k] : () => d;
}

function anguloLado(c, t, lado) {
  const g = (k, d = 0) => val(c, k)(t) || d;
  const p = lado === "der" ? "der" : "izq";
  return {
    flex: g("cadera_" + p),
    abd: g("abd_" + p),
    rot: g("rot_" + p),
    rodilla: g("rodilla_" + p),
    pieYaw: g("yaw_" + p),
    plantar: g("plantar_" + p),
  };
}

/** Pose del cuerpo en el instante t, sin balón. */
export function pose(mov, t) {
  const c = preparar(mov);
  const g = (k, d = 0) => (c[k] ? c[k](t) : d);
  const yaw = g("pelvis_yaw");
  const tilt = g("pelvis_tilt");
  const qP = quatPelvis(yaw, tilt);
  const dof = {
    pelvis_yaw: yaw,
    pelvis_tilt: tilt,
    tronco_yaw: g("tronco_yaw"),
    tronco_flex: g("tronco_flex"),
    tronco_incl: g("tronco_incl"),
    hombro_der_flex: g("hombro_der_flex", 15),
    hombro_der_abd: g("hombro_der_abd", 12),
    hombro_der_rot: g("hombro_der_rot", 0),
    codo_der_flex: g("codo_der_flex", 20),
    hombro_izq_flex: g("hombro_izq_flex", 15),
    hombro_izq_abd: g("hombro_izq_abd", 12),
    hombro_izq_rot: g("hombro_izq_rot", 0),
    codo_izq_flex: g("codo_izq_flex", 20),
  };
  const anclaNom = anclaEn(mov, t);
  const tobDe = (lado) => new Vector3(g("tob_" + lado + "_x"), g("tob_" + lado + "_y", 0.075), g("tob_" + lado + "_z"));
  const raizDe = (lado) => pelvisDesdeCadera(qP, lado, caderaParaTobillo(qP, lado, tobDe(lado), anguloLado(c, t, lado)));
  let raiz = raizDe(anclaNom);
  if (mov.ancla === "cambia") {
    const tA = mov.tApoyo ?? -0.45;
    const u = suave((t - (tA - 0.05)) / 0.07);
    if (u < 1) raiz = raizDe(mov.golpeo || "der").lerp(raizDe("izq"), u);
  }
  raiz = raiz.add(new Vector3(g("raiz_x"), g("raiz_y"), g("raiz_z")));

  const K = cinematica(dof, {
    raiz,
    pies: { der: [raiz.x - 0.12, 0, raiz.z], izq: [raiz.x + 0.12, 0, raiz.z] },
    torsionMax: 40,
  });
  const P = K.P;
  const angD = anguloLado(c, t, "der");
  const angI = anguloLado(c, t, "izq");
  // Durante el cambio de apoyo el pie que todavía no ancla la pelvis puede cruzar el suelo.
  // Se flexiona la rodilla lo justo para dejar el tobillo a 4,5 cm. No se toca el contacto.
  const despejar = (lado, ang) => {
    if (Math.abs(t) < 0.025 && lado === (mov.golpeo || "der")) return { info: escribirPierna(P, qP, lado, ang), ang };
    let a = ang;
    let info = escribirPierna(P, qP, lado, a);
    for (let i = 0; i < 10 && info.tobillo.y < 0.045; i++) {
      a = { ...a, rodilla: Math.min(130, a.rodilla + 8) };
      info = escribirPierna(P, qP, lado, a);
    }
    return { info, ang: a };
  };
  const outD = despejar("der", angD);
  const outI = despejar("izq", angI);
  const infD = outD.info;
  const infI = outI.info;
  flexionarCabeza(P, K.M.qT, g("cabeza"));
  P.centro_pelvis = P.cadera_der.clone().add(P.cadera_izq).multiplyScalar(0.5);
  P.pecho = P.cuello.clone().lerp(P.centro_pelvis, 0.42);
  P.cintura = P.centro_pelvis.clone().lerp(P.cuello, 0.22);
  const ladoGol = mov.golpeo || "der";
  const infoGol = ladoGol === "der" ? infD : infI;
  let contacto;
  if (mov.contacto === "frente") {
    contacto = P.nariz.clone().lerp(P.centro_cabeza, 0.25);
  } else if (mov.contacto === "manos") {
    contacto = P.muneca_der.clone().lerp(P.muneca_izq, 0.5).add(new Vector3(0, 0.11, 0.02));
  } else {
    contacto = puntoContacto(infoGol, mov.contacto || "empeine");
  }
  return {
    t, P, qP, dof, contacto, infoDer: infD, infoIzq: infI,
    ang: {
      cadera_der: g("cadera_der"), abd_der: g("abd_der"), rot_der: g("rot_der"), rodilla_der: outD.ang.rodilla,
      cadera_izq: g("cadera_izq"), abd_izq: g("abd_izq"), rot_izq: g("rot_izq"), rodilla_izq: outI.ang.rodilla,
      tronco_flex: g("tronco_flex"), tronco_incl: g("tronco_incl"),
      pelvis_yaw: yaw, tronco_yaw: g("tronco_yaw"), cabeza: g("cabeza"),
      yaw_der: g("yaw_der"), yaw_izq: g("yaw_izq"),
    },
  };
}

function dirSalida(mov) {
  const e = (mov.salida?.elevacion ?? 0) * Math.PI / 180;
  const y = (mov.salida?.rumbo ?? 0) * Math.PI / 180;
  return new Vector3(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e));
}

/** Centro del balón y velocidad prescrita (m/s). El saque de banda usa la velocidad de las manos. */
export function balon(mov, t) {
  if (!mov._balon) {
    const a = pose(mov, 0);
    const b = pose(mov, 0.008);
    let centro;
    let velocidad;
    if (mov.contacto === "manos") {
      centro = a.contacto.clone();
      const cruda = b.contacto.clone().sub(a.contacto).multiplyScalar(1 / 0.008);
      const rapidez = cruda.length();
      const dir = rapidez > 0.2 ? cruda.clone().normalize() : dirSalida(mov);
      velocidad = dir.multiplyScalar(Math.max(rapidez, 0.01));
      mov._manoRapidez = rapidez;
    } else if (mov.contacto === "frente") {
      const dir = dirSalida(mov);
      centro = a.contacto.clone().addScaledVector(dir, RADIO);
      if (centro.y < RADIO + 0.02) centro.y = RADIO + 0.02;
      velocidad = dir.multiplyScalar(mov.salida?.velocidad ?? 6);
    } else {
      const dirH = dirSalida(mov);
      dirH.y = 0;
      if (dirH.lengthSq() < 1e-6) dirH.set(0, 0, 1);
      dirH.normalize();
      const dy = a.contacto.y - RADIO;
      const hueco = Math.sqrt(Math.max(0.001, RADIO * RADIO - Math.min(RADIO * 0.98, Math.max(0, dy)) ** 2));
      centro = new Vector3(a.contacto.x, RADIO, a.contacto.z).addScaledVector(dirH, Math.max(0.045, hueco));
      velocidad = dirSalida(mov).multiplyScalar(mov.salida?.velocidad ?? 18);
    }
    mov._balon = { centro, velocidad };
  }
  const { centro, velocidad } = mov._balon;
  if (t < 0 && mov.contacto === "manos") return { centro: pose(mov, t).contacto.clone(), velocidad: new Vector3(), volando: false };
  if (t <= 0 && mov.contacto === "manos") return { centro: centro.clone(), velocidad: velocidad.clone(), volando: false };
  if (t < 0) return { centro: centro.clone(), velocidad: new Vector3(), volando: false };
  if (t === 0) return { centro: centro.clone(), velocidad: velocidad.clone(), volando: true };
  const p = centro.clone().addScaledVector(velocidad, t).add(new Vector3(0, -0.5 * G * t * t, 0));
  const enSuelo = p.y < RADIO;
  if (enSuelo) p.y = RADIO;
  return { centro: p, velocidad: velocidad.clone().add(new Vector3(0, enSuelo ? 0 : -G * t, 0)), volando: !enSuelo };
}

/** Muestra con velocidades por diferencia central. */
export function muestra(mov, t) {
  const s = pose(mov, t);
  const dt = 0.003;
  // En el contacto se mide la velocidad de llegada: el seguimiento ya frena el pie.
  const t0 = t - dt;
  const t1 = t <= 0.01 ? t : t + dt;
  s.velPie = pose(mov, t1).contacto.distanceTo(pose(mov, t0).contacto) / (t1 - t0);
  const B = balon(mov, t);
  s.balon = B.centro;
  s.velBalonVec = B.velocidad;
  s.velBalon = B.velocidad.length();
  s.volando = B.volando;
  return s;
}

export function muestrear(mov, hz = 120) {
  const n = Math.round((mov.t1 - mov.t0) * hz) + 1;
  const out = [];
  for (let i = 0; i < n; i++) out.push(muestra(mov, mov.t0 + i / hz));
  mov._muestras = out;
  mov._hz = hz;
  return out;
}

export function faseEn(mov, t) {
  let f = mov.fases[0];
  for (const x of mov.fases) if (t >= x.t0 - 1e-6) f = x;
  return f;
}

export const RADIO_BALON = RADIO;
