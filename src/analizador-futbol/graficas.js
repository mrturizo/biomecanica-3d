// Gráficos sincronizados: clic = saltar a ese cuadro.

function rango(series) {
  let min = Infinity, max = -Infinity;
  for (const s of series) {
    for (const v of s) {
      if (!Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min)) return { min: 0, max: 1 };
  if (max - min < 1e-6) { min -= 1; max += 1; }
  const pad = (max - min) * 0.08;
  return { min: min - pad, max: max + pad };
}

function trazo(g, serie, x0, y0, w, h, min, max, color) {
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  let empezado = false;
  const n = serie.length;
  for (let i = 0; i < n; i++) {
    const v = serie[i];
    if (!Number.isFinite(v)) { empezado = false; continue; }
    const x = x0 + (n <= 1 ? 0 : (i / (n - 1)) * w);
    const y = y0 + h - ((v - min) / (max - min)) * h;
    if (!empezado) { g.moveTo(x, y); empezado = true; }
    else g.lineTo(x, y);
  }
  g.stroke();
}

export function dibujarGrafica(canvas, series, iActual, opciones = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || 320;
  const cssH = canvas.clientHeight || 120;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cssW, cssH);
  g.fillStyle = "#141414";
  g.fillRect(0, 0, cssW, cssH);

  const padL = 36, padR = 8, padT = 18, padB = 16;
  const w = cssW - padL - padR, h = cssH - padT - padB;
  const datos = series.map((s) => s.valores);
  const { min, max } = rango(datos);

  g.strokeStyle = "rgba(255,255,255,0.08)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(padL, padT);
  g.lineTo(padL, padT + h);
  g.lineTo(padL + w, padT + h);
  g.stroke();

  g.fillStyle = "#8e8e8e";
  g.font = "10px Inter, Segoe UI, sans-serif";
  g.textAlign = "right";
  g.fillText(max.toFixed(opciones.dec ?? 0), padL - 4, padT + 8);
  g.fillText(min.toFixed(opciones.dec ?? 0), padL - 4, padT + h);

  for (const s of series) trazo(g, s.valores, padL, padT, w, h, min, max, s.color);

  const n = datos[0]?.length || 1;
  const x = padL + (n <= 1 ? 0 : (iActual / (n - 1)) * w);
  g.strokeStyle = "#ff3b3b";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x, padT);
  g.lineTo(x, padT + h);
  g.stroke();

  g.textAlign = "left";
  let lx = padL;
  for (const s of series) {
    g.fillStyle = s.color;
    g.fillRect(lx, 4, 8, 8);
    g.fillStyle = "#cfcfcf";
    g.fillText(s.nombre, lx + 11, 12);
    lx += g.measureText(s.nombre).width + 22;
  }
  canvas._geom = { padL, w, n };
}

export function cuadroDesdeClic(canvas, ev) {
  const geom = canvas._geom;
  if (!geom) return 0;
  const r = canvas.getBoundingClientRect();
  const x = ev.clientX - r.left;
  const u = (x - geom.padL) / geom.w;
  const i = Math.round(Math.max(0, Math.min(1, u)) * (geom.n - 1));
  return i;
}
