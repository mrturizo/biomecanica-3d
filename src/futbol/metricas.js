// Métricas compartidas por el gesto simulado y, más adelante, por uno detectado en video.
// Cada función lee puntos con nombre de MediaPipe (P) o la velocidad ya medida en la muestra.
// La referencia bibliográfica no se mezcla con el valor del modelo.
import { GEOM } from "../angulos.js";

const R2D = 180 / Math.PI;

function faseClave(mov, id) {
  return mov.fases.find((f) => f.id === id) || mov.fases[mov.fases.length - 2] || mov.fases[0];
}

function anguloSalida(s) {
  const v = s.velBalonVec;
  if (!v || v.length() < 0.05) return null;
  return Math.atan2(v.y, Math.hypot(v.x, v.z)) * R2D;
}

function pieRespectoBalon(s) {
  const P = s.P;
  const pie = P.talon_izq.clone().lerp(P.pie_izq, 0.7);
  const d = s.balon.clone().sub(pie);
  d.y = 0;
  const lateral = d.x * 100;
  const posterior = -d.z * 100;
  const ang = Math.atan2(d.x, d.z) * R2D;
  return { lateral, posterior, ang, pie };
}

const CERVICAL_BECKER = {
  cabezazo_defensivo: { valor: 160.0, texto: "160,0±7,2° en el cabeceo en salto (Becker et al. 2021). Otra definición: marcadores, no este esqueleto." },
  cabezazo_ofensivo: { valor: 159.44, texto: "159,4±6,6° en el cabeceo en carrera (Becker et al. 2021). Otra definición." },
};

export const METRICAS = [
  {
    id: "rodilla_golpeo",
    titulo: "Rodilla de golpeo",
    unidad: "°",
    vista: "lateral",
    articulacion: "rodilla_der",
    segmento: ["cadera_der", "rodilla_der", "tobillo_der"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => GEOM.flex_rodilla_der(s.P),
    ref: (mov) => {
      if (mov.id === "tiro_penal") return { valor: 23.8, texto: "23,8° clínicos, convertidos de 156,2±10,1° incluido (Scurr y Hall 2009).", origen: "publicado" };
      if (mov.grupo === "cabeza" || mov.grupo === "saque") return null;
      return { valor: 45, texto: "Punto medio del rango de élite al impacto, 35,3±10,0 a 55,0±7,5°. No es una media muestral.", origen: "aproximado" };
    },
  },
  {
    id: "cadera_golpeo",
    titulo: "Cadera de golpeo",
    unidad: "°",
    vista: "lateral",
    articulacion: "cadera_der",
    segmento: ["cadera_der", "rodilla_der"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => s.ang.cadera_der,
    alt: (s) => GEOM.flex_cadera_der(s.P),
    ref: (mov) => {
      if (mov.id === "tiro_penal") return { valor: 32.4, texto: "32° si 180° incluido (147,6±5°, Scurr y Hall 2009) es el muslo alineado con el tronco. Conversión interpretada.", origen: "aproximado" };
      if (mov.grupo === "cabeza" || mov.grupo === "saque") return null;
      return { valor: 22, texto: "22±9° de flexión al impacto (Levanon y Dapena 1998, vía tesis de Basumatary). El modelo puede subir dentro de esa banda para no clavar el pie.", origen: "publicado" };
    },
  },
  {
    id: "abduccion",
    titulo: "Abducción del muslo",
    unidad: "°",
    vista: "frontal",
    articulacion: "cadera_der",
    segmento: ["cadera_der", "rodilla_der"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => s.ang.abd_der,
    ref: (mov) => mov.id === "tiro_penal"
      ? { valor: 20, texto: "20±9° con la aproximación elegida (Scurr y Hall 2009).", origen: "publicado" }
      : null,
  },
  {
    id: "rodilla_apoyo",
    titulo: "Rodilla de apoyo",
    unidad: "°",
    vista: "lateral",
    articulacion: "rodilla_izq",
    segmento: ["cadera_izq", "rodilla_izq", "tobillo_izq"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => GEOM.flex_rodilla_izq(s.P),
    ref: (mov) => {
      if (mov.id === "tiro_penal") return { valor: 44.7, texto: "44,7° clínicos, de 135,3±7,8° incluido (Scurr y Hall 2009).", origen: "publicado" };
      if (mov.grupo === "tiro" || mov.grupo === "pase" || mov.grupo === "centro") return { valor: 42, texto: "42° al contacto con el balón (Lees et al. 2009, vía Lees et al. 2010).", origen: "publicado" };
      return null;
    },
  },
  {
    id: "tronco",
    titulo: "Inclinación del tronco",
    unidad: "°",
    vista: "lateral",
    articulacion: "pecho",
    segmento: ["centro_pelvis", "cuello"],
    fase: "impacto",
    desde: "ambos",
    medir: (s) => GEOM.incl_sagital_pista(s.P),
    ref: (mov) => {
      if (mov.id === "despeje") return { valor: -17, texto: "17° atrás en el tiro de trayectoria alta (Prassas, Terauds y Nathan 1990, vía Lees et al. 2010).", origen: "publicado" };
      if (mov.grupo === "tiro" || mov.grupo === "pase" || mov.grupo === "centro") return { valor: -13, texto: "13° atrás en el tiro bajo (Prassas et al. 1990, vía Lees et al. 2010). El signo negativo es hacia atrás.", origen: "publicado" };
      return null;
    },
  },
  {
    id: "separacion",
    titulo: "Pelvis − tronco",
    unidad: "°",
    vista: "cenital",
    articulacion: "centro_pelvis",
    segmento: ["cadera_der", "cadera_izq"],
    fase: "armado",
    desde: "ambos",
    medir: (s) => GEOM.separacion(s.P),
    ref: () => ({ valor: null, texto: "Recorrido de 38° y 42° entre dos profesionales en el empeine máximo (Lees y Nolan 2002, vía Lees et al. 2010). No es un ángulo en un instante.", origen: "publicado" }),
  },
  {
    id: "pie_apoyo",
    titulo: "Pie de apoyo y balón",
    unidad: "cm",
    vista: "cenital",
    articulacion: "pie_izq",
    segmento: ["pie_izq", "balon"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => Math.abs(pieRespectoBalon(s).lateral),
    extra: (s) => {
      const p = pieRespectoBalon(s);
      return `lateral ${p.lateral.toFixed(1)} cm · posterior ${p.posterior.toFixed(1)} cm`;
    },
    ref: (mov) => mov.id === "tiro_penal"
      ? { valor: 32.7, texto: "32,7±7 cm lateral y 9,7±8,1 cm posterior, del 5.º metatarsiano al centro del balón (Scurr y Hall 2009).", origen: "publicado" }
      : { valor: null, texto: "Hay 1993 sugirió 5–28 cm al lado y 5–10 cm detrás. Kellis y Katis 2007 dicen que no está confirmado.", origen: "publicado" },
  },
  {
    id: "velocidad_pie",
    titulo: "Velocidad del pie",
    unidad: "m/s",
    vista: "oblicua",
    articulacion: "pie_der",
    segmento: ["tobillo_der", "pie_der"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => s.velPie,
    ref: (mov) => {
      if (mov.grupo === "cabeza" || mov.grupo === "saque") return null;
      return { valor: 18.6, texto: "18,6 m/s (rango 16,1–20,3) en la pierna preferida, carrera recta de 3 m (Dörge et al. 2002). Otro protocolo: no es la media de este gesto.", origen: "otro_protocolo" };
    },
  },
  {
    id: "velocidad_balon",
    titulo: "Velocidad del balón",
    unidad: "m/s",
    vista: "oblicua",
    articulacion: "balon",
    segmento: ["balon"],
    fase: "impacto",
    desde: "simulado",
    medir: (s) => s.velBalon,
    ref: (mov) => {
      const v = mov.salida?.velocidad;
      if (mov.id === "saque_banda") return { valor: null, texto: "En laboratorio, hombres entre 12 y 19 m/s (Linthorne y Everett 2006, citando cuatro estudios). El número de arriba es la velocidad de las manos del modelo.", origen: "publicado" };
      if (mov.id === "pase_interior" || mov.id === "centro_natural") return { valor: 23.4, texto: "23,4±1,7 m/s en el side-foot (Nunome et al. 2002).", origen: "publicado" };
      if (mov.id === "tiro_penal") return { valor: 25.15, texto: "25,15±2,07 m/s con la aproximación elegida (Scurr y Hall 2009).", origen: "publicado" };
      if (mov.id === "cabezazo_defensivo") return { valor: 4.92, texto: "17,72±2,99 km/h (4,92 m/s) en el cabeceo en salto (Becker et al. 2021).", origen: "publicado" };
      if (mov.id === "cabezazo_ofensivo") return { valor: 8.3, texto: "29,87±4,01 km/h (8,30 m/s) en el cabeceo en carrera (Becker et al. 2021).", origen: "publicado" };
      if (v) return { valor: v, texto: "28,0±2,1 m/s en el instep (Nunome et al. 2002). El rango de empeine máximo es 18–35 m/s (Kellis y Katis 2007).", origen: "publicado" };
      return null;
    },
  },
  {
    id: "angulo_salida",
    titulo: "Ángulo de salida",
    unidad: "°",
    vista: "lateral",
    articulacion: "balon",
    segmento: ["balon"],
    fase: "suelta",
    desde: "simulado",
    medir: (s) => anguloSalida(s),
    ref: (mov) => mov.id === "saque_banda"
      ? { valor: 30, texto: "Óptimo cerca de 30°; el cálculo del sujeto, 29,7±1,5° (Linthorne y Everett 2006).", origen: "publicado" }
      : null,
  },
  {
    id: "cabeza",
    titulo: "Cabeza sobre el tronco",
    unidad: "°",
    vista: "lateral",
    articulacion: "nariz",
    segmento: ["cuello", "centro_cabeza"],
    fase: "contacto",
    desde: "simulado",
    medir: (s) => s.ang.cabeza,
    ref: () => ({ valor: null, texto: "Shewchenko et al. 2005: la mayoría mantiene la cabeza con el tronco; el despeje la lleva más horizontal. No hay grados.", origen: "publicado" }),
  },
  {
    id: "cervical",
    titulo: "Ángulo cervical",
    unidad: "°",
    vista: "lateral",
    articulacion: "cuello",
    segmento: ["centro_pelvis", "cuello", "centro_cabeza"],
    fase: "contacto",
    desde: "ambos",
    medir: (s) => {
      const tronco = s.P.cuello.clone().sub(s.P.centro_pelvis);
      const cabeza = s.P.centro_cabeza.clone().sub(s.P.cuello);
      return 180 - tronco.angleTo(cabeza) * R2D;
    },
    ref: (mov) => CERVICAL_BECKER[mov.id] ? { ...CERVICAL_BECKER[mov.id], origen: "otra_definicion" } : null,
  },
  {
    id: "codo",
    titulo: "Codo en la suelta",
    unidad: "°",
    vista: "lateral",
    articulacion: "codo_der",
    segmento: ["hombro_der", "codo_der", "muneca_der"],
    fase: "suelta",
    desde: "simulado",
    medir: (s) => GEOM.flex_codo_der(s.P),
    ref: () => ({ valor: null, texto: "El ángulo de codo del saque de banda no está en Linthorne y Everett 2006. El tope usado es 144,6° (Soucie et al. 2011).", origen: "aproximado" }),
  },
];

export const POR_METRICA = Object.fromEntries(METRICAS.map((m) => [m.id, m]));

export function metricasDe(mov) {
  const ids = mov.metricas || [];
  return ids.map((id) => POR_METRICA[id]).filter(Boolean);
}

export function instanteDe(mov, met) {
  const id = met.fase === "impacto" && mov.contacto === "frente" ? "contacto" : met.fase;
  const f = faseClave(mov, id) || faseClave(mov, "impacto") || faseClave(mov, "contacto") || faseClave(mov, "suelta");
  return f ? f.clave : 0;
}

export function leer(met, s) {
  if (!s) return null;
  const v = met.medir(s);
  return Number.isFinite(v) ? v : null;
}

export { pieRespectoBalon, anguloSalida };
