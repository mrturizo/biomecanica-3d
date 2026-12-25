// Exportación CSV de la tabla de ángulos (ciclo 0–100 %).
import { IDS_ANGULO } from "./angulos.js";

function celda(x) {
  if (!Number.isFinite(x)) return "";
  return String(Math.round(x * 1000) / 1000);
}

export function tablaCsv({ pct, curvas, ids = IDS_ANGULO, extras = {} }) {
  const cols = ["porcentaje", ...ids];
  const lineas = [cols.join(",")];
  const n = pct.length;
  for (let i = 0; i < n; i++) {
    const fila = [celda(pct[i]), ...ids.map((id) => celda(curvas[id]?.[i]))];
    lineas.push(fila.join(","));
  }
  const meta = Object.entries(extras).map(([k, v]) => `# ${k}: ${v}`);
  return (meta.length ? meta.join("\n") + "\n" : "") + lineas.join("\n") + "\n";
}

export function csvNormativa(mov, normativa, pct) {
  const curvas = {};
  for (const id of IDS_ANGULO) curvas[id] = normativa[id]?.media ?? [];
  return tablaCsv({
    pct,
    curvas,
    extras: { movimiento: mov, fuente: "referencia normativa docente" },
  });
}
