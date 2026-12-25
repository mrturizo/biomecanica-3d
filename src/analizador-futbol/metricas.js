// Métricas por cuadro y resumen del clip. Velocidad en m/s es aproximada:
// se escala con la altura declarada y la talla en píxeles, sin calibrar la cancha.
import { ALTURA_DEFECTO_M, LADO, MP, VIS_MIN } from "./constantes.js";
import { aPixeles, angulosDeCuadro, visible, xyz } from "./angulos.js";

export function distPx(a, b, ancho, alto) {
  const A = aPixeles(a, ancho, alto), B = aPixeles(b, ancho, alto);
  if (!A || !B) return NaN;
  return Math.hypot(A.x - B.x, A.y - B.y);
}

/** Talla aproximada en píxeles: nariz→tobillos, o cadera→tobillo × 2 si falta la cabeza. */
export function tallaPixeles(landmarks, ancho, alto) {
  if (!landmarks) return NaN;
  const nariz = landmarks[MP.nariz];
  const tobI = landmarks[MP.tobillo_izq], tobD = landmarks[MP.tobillo_der];
  const cadI = landmarks[MP.cadera_izq], cadD = landmarks[MP.cadera_der];
  if (visible(nariz) && (visible(tobI) || visible(tobD))) {
    const tob = visible(tobI) && visible(tobD)
      ? { x: (xyz(tobI).x + xyz(tobD).x) / 2, y: (xyz(tobI).y + xyz(tobD).y) / 2, visibility: 1 }
      : (visible(tobI) ? tobI : tobD);
    const d = distPx(nariz, tob, ancho, alto);
    if (d > 8) return d / 0.87; // nariz no es el vértex
  }
  if ((visible(cadI) || visible(cadD)) && (visible(tobI) || visible(tobD))) {
    const cad = visible(cadI) ? cadI : cadD;
    const tob = visible(tobI) ? tobI : tobD;
    const d = distPx(cad, tob, ancho, alto);
    if (d > 6) return d / 0.48;
  }
  return NaN;
}

export function metrosPorPixel(tallaPx, alturaM = ALTURA_DEFECTO_M) {
  if (!(tallaPx > 1) || !(alturaM > 0.5)) return NaN;
  return alturaM / tallaPx;
}

export function velocidadPunto(p0, p1, dt, ancho, alto) {
  if (!(dt > 0) || !visible(p0) || !visible(p1)) return NaN;
  const d = distPx(p0, p1, ancho, alto);
  return Number.isFinite(d) ? d / dt : NaN;
}

function pico(serie, t, modo = "max") {
  let mejor = modo === "max" ? -Infinity : Infinity;
  let idx = -1;
  for (let i = 0; i < serie.length; i++) {
    const v = serie[i];
    if (!Number.isFinite(v)) continue;
    if ((modo === "max" && v > mejor) || (modo === "min" && v < mejor)) {
      mejor = v;
      idx = i;
    }
  }
  if (idx < 0) return { valor: NaN, t: NaN, i: -1 };
  return { valor: mejor, t: t[idx], i: idx };
}

function media(xs) {
  const v = xs.filter(Number.isFinite);
  if (!v.length) return NaN;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

function rms(xs) {
  const v = xs.filter(Number.isFinite);
  if (!v.length) return NaN;
  return Math.sqrt(v.reduce((a, b) => a + b * b, 0) / v.length);
}

/**
 * Elige pie de golpeo = el de mayor velocidad pico; el otro es el de apoyo.
 * Si el usuario fuerza un lado, se respeta.
 */
export function elegirPies(velIzq, velDer, forzado = null) {
  if (forzado === "izq" || forzado === "der") {
    return { golpeo: forzado, apoyo: forzado === "izq" ? "der" : "izq" };
  }
  const pI = pico(velIzq, velIzq.map((_, i) => i)).valor;
  const pD = pico(velDer, velDer.map((_, i) => i)).valor;
  const golpeo = (Number.isFinite(pD) ? pD : -1) >= (Number.isFinite(pI) ? pI : -1) ? "der" : "izq";
  return { golpeo, apoyo: golpeo === "der" ? "izq" : "der" };
}

export function estabilidadApoyo(serieVelApoyo, tallaPx) {
  const r = rms(serieVelApoyo);
  if (!Number.isFinite(r) || !(tallaPx > 1)) return NaN;
  // 100 = pie quieto; baja cuando el apoyo se desplaza respecto a la talla.
  const rel = r / tallaPx;
  return Math.max(0, Math.min(100, 100 * Math.exp(-8 * rel)));
}

export function coberturaPose(cuadros) {
  if (!cuadros.length) return 0;
  const n = cuadros.filter((c) => c.landmarks && c.landmarks.length >= 33).length;
  return (100 * n) / cuadros.length;
}

export function serieVelocidadPie(cuadros, lado, ancho, alto) {
  const idx = LADO[lado].pie;
  const out = new Array(cuadros.length).fill(NaN);
  for (let i = 1; i < cuadros.length; i++) {
    const a = cuadros[i - 1], b = cuadros[i];
    const dt = b.t - a.t;
    if (!a.landmarks || !b.landmarks) continue;
    out[i] = velocidadPunto(a.landmarks[idx], b.landmarks[idx], dt, ancho, alto);
  }
  if (cuadros.length > 1) out[0] = out[1];
  return out;
}

export function analizarClip(cuadros, {
  ancho = 640, alto = 480, alturaM = ALTURA_DEFECTO_M, pieGolpeo = null,
} = {}) {
  const n = cuadros.length;
  const t = cuadros.map((c) => c.t);
  const angulos = cuadros.map((c) => angulosDeCuadro(c.landmarks, { ancho, alto }));
  const tallas = cuadros.map((c) => tallaPixeles(c.landmarks, ancho, alto));
  const tallaPx = media(tallas);
  const mpp = metrosPorPixel(tallaPx, alturaM);
  const velIzq = serieVelocidadPie(cuadros, "izq", ancho, alto);
  const velDer = serieVelocidadPie(cuadros, "der", ancho, alto);
  const pies = elegirPies(velIzq, velDer, pieGolpeo);
  const velGolpeoPx = pies.golpeo === "der" ? velDer : velIzq;
  const velApoyoPx = pies.apoyo === "der" ? velDer : velIzq;
  const velGolpeoM = velGolpeoPx.map((v) => (Number.isFinite(v) && Number.isFinite(mpp) ? v * mpp : NaN));
  const estCuadro = velApoyoPx.map((v) => {
    if (!Number.isFinite(v) || !(tallaPx > 1)) return NaN;
    return Math.max(0, Math.min(100, 100 * Math.exp(-8 * (v / tallaPx))));
  });
  const estabilidad = estabilidadApoyo(velApoyoPx, tallaPx);

  const filas = cuadros.map((c, i) => ({
    i,
    t: c.t,
    pose: !!(c.landmarks && c.landmarks.length >= 33),
    ...angulos[i],
    vel_pie_izq_px_s: velIzq[i],
    vel_pie_der_px_s: velDer[i],
    vel_pie_golpeo_px_s: velGolpeoPx[i],
    vel_pie_golpeo_m_s: velGolpeoM[i],
    vel_pie_apoyo_px_s: velApoyoPx[i],
    estabilidad_apoyo: estCuadro[i],
    talla_px: tallas[i],
  }));

  const cobertura = coberturaPose(cuadros);
  const resumen = {
    cobertura_pct: cobertura,
    n_cuadros: n,
    n_con_pose: filas.filter((f) => f.pose).length,
    pie_golpeo: pies.golpeo,
    pie_apoyo: pies.apoyo,
    talla_px: tallaPx,
    metros_por_px: mpp,
    altura_m: alturaM,
    velocidad_aprox: true,
    pico_vel_golpeo_px_s: pico(velGolpeoPx, t, "max"),
    pico_vel_golpeo_m_s: pico(velGolpeoM, t, "max"),
    min_rodilla_golpeo: pico(filas.map((f) => f[pies.golpeo === "der" ? "rodilla_der" : "rodilla_izq"]), t, "min"),
    max_rodilla_golpeo: pico(filas.map((f) => f[pies.golpeo === "der" ? "rodilla_der" : "rodilla_izq"]), t, "max"),
    min_cadera_golpeo: pico(filas.map((f) => f[pies.golpeo === "der" ? "cadera_der" : "cadera_izq"]), t, "min"),
    pico_tronco_abs: pico(filas.map((f) => Math.abs(f.tronco)), t, "max"),
    min_rodilla_apoyo: pico(filas.map((f) => f[pies.apoyo === "der" ? "rodilla_der" : "rodilla_izq"]), t, "min"),
    estabilidad_apoyo: estabilidad,
    media_tobillo_golpeo: media(filas.map((f) => f[pies.golpeo === "der" ? "tobillo_der" : "tobillo_izq"])),
  };

  return {
    filas, resumen, t, angulos,
    series: {
      rodilla_izq: filas.map((f) => f.rodilla_izq),
      rodilla_der: filas.map((f) => f.rodilla_der),
      cadera_izq: filas.map((f) => f.cadera_izq),
      cadera_der: filas.map((f) => f.cadera_der),
      tobillo_izq: filas.map((f) => f.tobillo_izq),
      tobillo_der: filas.map((f) => f.tobillo_der),
      tronco: filas.map((f) => f.tronco),
      vel_pie_golpeo_px_s: velGolpeoPx,
      vel_pie_golpeo_m_s: velGolpeoM,
      vel_pie_apoyo_px_s: velApoyoPx,
      estabilidad_apoyo: estCuadro,
    },
  };
}

export { VIS_MIN };
