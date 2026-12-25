// Gráficas SVG de ángulos articulares, sincronizadas con el cursor del ciclo.
import { ARTICULACIONES, metricasCurva } from "./angulos.js";
import { curvaNormativa, despegueDe, fasesDe } from "./normativa.js";

const NS = "http://www.w3.org/2000/svg";

function el(nombre, attrs = {}, hijos = []) {
  const n = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const h of hijos) n.appendChild(h);
  return n;
}

function escalaY(vals, pad = 6) {
  const v = vals.filter(Number.isFinite);
  let min = v.length ? Math.min(...v) : -10;
  let max = v.length ? Math.max(...v) : 10;
  if (max - min < 8) { const m = (max + min) / 2; min = m - 6; max = m + 6; }
  return { min: min - pad, max: max + pad };
}

function pathLinea(xs, ys, x0, x1, y0, y1, ymin, ymax) {
  let d = "";
  for (let i = 0; i < xs.length; i++) {
    if (!Number.isFinite(ys[i])) continue;
    const x = x0 + (xs[i] / 100) * (x1 - x0);
    const y = y1 - ((ys[i] - ymin) / (ymax - ymin)) * (y1 - y0);
    d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  return d;
}

function pathBanda(xs, bajo, alto, x0, x1, y0, y1, ymin, ymax) {
  let d = "";
  for (let i = 0; i < xs.length; i++) {
    const x = x0 + (xs[i] / 100) * (x1 - x0);
    const y = y1 - ((alto[i] - ymin) / (ymax - ymin)) * (y1 - y0);
    d += (d ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  for (let i = xs.length - 1; i >= 0; i--) {
    const x = x0 + (xs[i] / 100) * (x1 - x0);
    const y = y1 - ((bajo[i] - ymin) / (ymax - ymin)) * (y1 - y0);
    d += "L" + x.toFixed(1) + " " + y.toFixed(1);
  }
  return d + "Z";
}

export function dibujarGrafica(svg, {
  art, mov, pct, curvaUser, mostrarBanda = true, compacta = false,
}) {
  const W = compacta ? 280 : 520, H = compacta ? 118 : 148;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const x0 = 36, x1 = W - 10, y0 = 16, y1 = H - 22;
  const norma = curvaNormativa(mov, art.id);
  const user = curvaUser?.[art.id];
  const pool = [];
  if (norma) pool.push(...norma.bajo, ...norma.alto, ...norma.media);
  if (user) pool.push(...user);
  const { min: ymin, max: ymax } = escalaY(pool);
  const xs = Array.from({ length: 101 }, (_, i) => i);

  const fases = fasesDe(mov);
  fases.forEach((f, i) => {
    const xa = x0 + (f.ini / 100) * (x1 - x0);
    const xb = x0 + (f.fin / 100) * (x1 - x0);
    const fill = f.grupo === "apoyo" ? "rgba(80,140,220,.10)" : f.grupo === "vuelo" ? "rgba(228,245,59,.08)" : "rgba(180,120,255,.08)";
    svg.appendChild(el("rect", { x: xa, y: y0, width: Math.max(0, xb - xa), height: y1 - y0, fill }));
    if (!compacta && xb - xa > 28) {
      const t = el("text", { x: (xa + xb) / 2, y: 12, fill: "#9fb0d6", "font-size": "9", "text-anchor": "middle" });
      t.textContent = f.corto;
      svg.appendChild(t);
    }
  });

  svg.appendChild(el("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: "#2a4278" }));
  svg.appendChild(el("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: "#2a4278" }));
  const yCero = y1 - ((0 - ymin) / (ymax - ymin)) * (y1 - y0);
  if (yCero > y0 && yCero < y1) svg.appendChild(el("line", { x1: x0, y1: yCero, x2: x1, y2: yCero, stroke: "#2a4278", "stroke-dasharray": "3 4" }));

  if (mostrarBanda && norma) {
    svg.appendChild(el("path", { d: pathBanda(xs, norma.bajo, norma.alto, x0, x1, y0, y1, ymin, ymax), fill: "rgba(100,181,246,.22)", stroke: "none" }));
    svg.appendChild(el("path", { d: pathLinea(xs, norma.media, x0, x1, y0, y1, ymin, ymax), fill: "none", stroke: "#64b5f6", "stroke-width": "1.6" }));
  }
  if (user) {
    svg.appendChild(el("path", { d: pathLinea(xs, user, x0, x1, y0, y1, ymin, ymax), fill: "none", stroke: "#e4f53b", "stroke-width": "2" }));
  }

  const td = despegueDe(mov);
  const xd = x0 + (td / 100) * (x1 - x0);
  svg.appendChild(el("line", { x1: xd, y1: y0, x2: xd, y2: y1, stroke: "#ffb74d", "stroke-width": "1.2", "stroke-dasharray": "4 3" }));

  const xp = x0 + (pct / 100) * (x1 - x0);
  svg.appendChild(el("line", { x1: xp, y1: y0, x2: xp, y2: y1, stroke: "#fff", "stroke-width": "1.3" }));

  const ticks = [0, 20, 40, 60, 80, 100];
  for (const tk of ticks) {
    const x = x0 + (tk / 100) * (x1 - x0);
    const t = el("text", { x, y: H - 6, fill: "#9fb0d6", "font-size": "9", "text-anchor": "middle" });
    t.textContent = String(tk);
    svg.appendChild(t);
  }
  const tmin = el("text", { x: 4, y: y1, fill: "#9fb0d6", "font-size": "9" });
  tmin.textContent = ymin.toFixed(0);
  const tmax = el("text", { x: 4, y: y0 + 8, fill: "#9fb0d6", "font-size": "9" });
  tmax.textContent = ymax.toFixed(0);
  svg.appendChild(tmin); svg.appendChild(tmax);

  const serie = user ?? norma?.media;
  const idx = Math.max(0, Math.min(100, Math.round(pct)));
  const actual = serie?.[idx];
  const met = metricasCurva(serie ?? []);
  return { actual, met, ymin, ymax };
}

export function artsDePlano(plano) {
  switch (plano) {
    case "sagital": return ARTICULACIONES.sagital;
    case "frontal": return ARTICULACIONES.frontal;
    case "transversal": return ARTICULACIONES.transversal;
    case "tres": return [...ARTICULACIONES.sagital, ...ARTICULACIONES.frontal, ...ARTICULACIONES.transversal];
    default:
      return ARTICULACIONES.sagital;
  }
}
