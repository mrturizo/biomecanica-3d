// Exportación CSV (una fila por cuadro) y JSON (metadatos + resumen + series).
import { gestoPorId } from "./constantes.js";

function celda(x, d = 4) {
  if (x == null || x === "") return "";
  if (typeof x === "boolean") return x ? "1" : "0";
  if (typeof x === "string") return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  if (!Number.isFinite(x)) return "";
  const f = 10 ** d;
  return String(Math.round(x * f) / f);
}

const COLS = [
  "cuadro", "t_s", "pose",
  "rodilla_izq", "rodilla_der", "cadera_izq", "cadera_der",
  "tobillo_izq", "tobillo_der", "tronco",
  "vel_pie_izq_px_s", "vel_pie_der_px_s",
  "vel_pie_golpeo_px_s", "vel_pie_golpeo_m_s",
  "vel_pie_apoyo_px_s", "estabilidad_apoyo", "talla_px",
];

export function tablaCsv(analisis, extras = {}) {
  const meta = Object.entries(extras).map(([k, v]) => `# ${k}: ${v}`);
  const lineas = [];
  if (meta.length) lineas.push(...meta);
  lineas.push(COLS.join(","));
  for (const f of analisis.filas) {
    lineas.push([
      celda(f.i, 0), celda(f.t, 4), celda(f.pose),
      celda(f.rodilla_izq, 2), celda(f.rodilla_der, 2),
      celda(f.cadera_izq, 2), celda(f.cadera_der, 2),
      celda(f.tobillo_izq, 2), celda(f.tobillo_der, 2),
      celda(f.tronco, 2),
      celda(f.vel_pie_izq_px_s, 2), celda(f.vel_pie_der_px_s, 2),
      celda(f.vel_pie_golpeo_px_s, 2), celda(f.vel_pie_golpeo_m_s, 3),
      celda(f.vel_pie_apoyo_px_s, 2), celda(f.estabilidad_apoyo, 1),
      celda(f.talla_px, 1),
    ].join(","));
  }
  return lineas.join("\n") + "\n";
}

function picoJson(p) {
  if (!p) return null;
  return {
    valor: Number.isFinite(p.valor) ? Math.round(p.valor * 1000) / 1000 : null,
    t: Number.isFinite(p.t) ? Math.round(p.t * 1000) / 1000 : null,
    cuadro: p.i,
  };
}

export function paqueteJson({ analisis, metadatos = {}, landmarks = null }) {
  const gesto = gestoPorId(metadatos.gesto);
  const r = analisis.resumen;
  return {
    formato: "bio3d-analizador-futbol/1",
    aviso: "Pose monocular aproximada. La velocidad en m/s no está calibrada con la cancha: usa la altura declarada y la talla en píxeles.",
    metadatos: {
      gesto: gesto.id,
      gesto_nombre: gesto.nombre,
      fps: metadatos.fps ?? null,
      altura_m: metadatos.altura_m ?? r.altura_m,
      modelo: metadatos.modelo ?? null,
      fuente: metadatos.fuente ?? null,
      ancho: metadatos.ancho ?? null,
      alto: metadatos.alto ?? null,
      inicio_s: metadatos.inicio_s ?? null,
      fin_s: metadatos.fin_s ?? null,
      generado: metadatos.generado ?? new Date().toISOString(),
    },
    resumen: {
      cobertura_pct: r.cobertura_pct,
      n_cuadros: r.n_cuadros,
      n_con_pose: r.n_con_pose,
      pie_golpeo: r.pie_golpeo,
      pie_apoyo: r.pie_apoyo,
      talla_px: r.talla_px,
      metros_por_px: r.metros_por_px,
      velocidad_aprox: true,
      pico_vel_golpeo_px_s: picoJson(r.pico_vel_golpeo_px_s),
      pico_vel_golpeo_m_s: picoJson(r.pico_vel_golpeo_m_s),
      min_rodilla_golpeo: picoJson(r.min_rodilla_golpeo),
      max_rodilla_golpeo: picoJson(r.max_rodilla_golpeo),
      min_cadera_golpeo: picoJson(r.min_cadera_golpeo),
      pico_tronco_abs: picoJson(r.pico_tronco_abs),
      min_rodilla_apoyo: picoJson(r.min_rodilla_apoyo),
      estabilidad_apoyo: r.estabilidad_apoyo,
      media_tobillo_golpeo: r.media_tobillo_golpeo,
    },
    series: analisis.series,
    filas: analisis.filas,
    landmarks: landmarks || undefined,
  };
}

export function textoJson(paquete) {
  return JSON.stringify(paquete, null, 2);
}
