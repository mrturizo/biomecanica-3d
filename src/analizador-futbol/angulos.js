// Ángulos 2D en el plano de la imagen. Convención: ángulo incluido en la articulación
// (180° ≈ extensión de rodilla o cadera). El tronco es la inclinación respecto a la vertical
// de la imagen: 0° = erguido, positivo = hacia la derecha del cuadro.
import { LADO, MP, VIS_MIN } from "./constantes.js";

export const R2D = 180 / Math.PI;

export function xyz(p) {
  if (!p) return null;
  if (Array.isArray(p)) {
    return { x: p[0], y: p[1], z: p[2] ?? 0, vis: p[3] ?? 1 };
  }
  return {
    x: p.x, y: p.y, z: p.z ?? 0,
    vis: p.visibility ?? p.vis ?? 1,
  };
}

export function visible(p, min = VIS_MIN) {
  const q = xyz(p);
  return !!(q && Number.isFinite(q.x) && Number.isFinite(q.y) && q.vis >= min);
}

/** Pasa landmarks normalizados (0–1) a píxeles, para no deformar el ángulo. */
export function aPixeles(p, ancho, alto) {
  const q = xyz(p);
  if (!q) return null;
  return { x: q.x * ancho, y: q.y * alto, z: q.z, vis: q.vis };
}

export function angulo2D(a, b, c) {
  const A = xyz(a), B = xyz(b), C = xyz(c);
  if (!A || !B || !C) return NaN;
  const v1x = A.x - B.x, v1y = A.y - B.y;
  const v2x = C.x - B.x, v2y = C.y - B.y;
  const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
  if (n1 < 1e-12 || n2 < 1e-12) return NaN;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (n1 * n2)));
  return Math.acos(cos) * R2D;
}

export function inclinacionTronco(hombroIzq, hombroDer, caderaIzq, caderaDer) {
  if (![hombroIzq, hombroDer, caderaIzq, caderaDer].every((p) => visible(p))) return NaN;
  const hi = xyz(hombroIzq), hd = xyz(hombroDer), ci = xyz(caderaIzq), cd = xyz(caderaDer);
  const sx = (hi.x + hd.x) / 2, sy = (hi.y + hd.y) / 2;
  const cx = (ci.x + cd.x) / 2, cy = (ci.y + cd.y) / 2;
  const dx = sx - cx, dy = sy - cy;
  if (Math.hypot(dx, dy) < 1e-12) return NaN;
  // Vertical hacia arriba en imagen (Y crece hacia abajo): (0, −1).
  return Math.atan2(dx, -dy) * R2D;
}

function anguloLado(pts, lado, tipo, ancho, alto) {
  const L = LADO[lado];
  const pix = (i) => (visible(pts[i]) ? aPixeles(pts[i], ancho, alto) : null);
  switch (tipo) {
    case "rodilla": {
      const a = pix(L.cadera), b = pix(L.rodilla), c = pix(L.tobillo);
      return a && b && c ? angulo2D(a, b, c) : NaN;
    }
    case "cadera": {
      const a = pix(L.hombro), b = pix(L.cadera), c = pix(L.rodilla);
      return a && b && c ? angulo2D(a, b, c) : NaN;
    }
    case "tobillo": {
      const a = pix(L.rodilla), b = pix(L.tobillo), c = pix(L.pie);
      return a && b && c ? angulo2D(a, b, c) : NaN;
    }
    default: {
      const _nunca = tipo;
      throw new Error("ángulo desconocido: " + _nunca);
    }
  }
}

export function angulosDeCuadro(landmarks, { ancho = 1, alto = 1 } = {}) {
  if (!landmarks || landmarks.length < 33) {
    return {
      rodilla_izq: NaN, rodilla_der: NaN,
      cadera_izq: NaN, cadera_der: NaN,
      tobillo_izq: NaN, tobillo_der: NaN,
      tronco: NaN,
    };
  }
  const pts = landmarks;
  return {
    rodilla_izq: anguloLado(pts, "izq", "rodilla", ancho, alto),
    rodilla_der: anguloLado(pts, "der", "rodilla", ancho, alto),
    cadera_izq: anguloLado(pts, "izq", "cadera", ancho, alto),
    cadera_der: anguloLado(pts, "der", "cadera", ancho, alto),
    tobillo_izq: anguloLado(pts, "izq", "tobillo", ancho, alto),
    tobillo_der: anguloLado(pts, "der", "tobillo", ancho, alto),
    tronco: inclinacionTronco(
      aPixeles(pts[MP.hombro_izq], ancho, alto),
      aPixeles(pts[MP.hombro_der], ancho, alto),
      aPixeles(pts[MP.cadera_izq], ancho, alto),
      aPixeles(pts[MP.cadera_der], ancho, alto),
    ),
  };
}

export function puntoMedio(a, b) {
  const A = xyz(a), B = xyz(b);
  if (!A || !B) return null;
  return { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, vis: Math.min(A.vis, B.vis) };
}
