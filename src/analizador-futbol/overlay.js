// Dibujo del esqueleto, ángulos y trayectoria del pie de golpeo sobre el video.
import { HUESOS, LADO, MP } from "./constantes.js";
import { visible, xyz } from "./angulos.js";

export function marcoVideo(video, caja) {
  const vr = video.getBoundingClientRect();
  const cr = caja.getBoundingClientRect();
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh || vr.width < 2 || vr.height < 2) return null;
  const esc = Math.min(vr.width / vw, vr.height / vh);
  const w = vw * esc, h = vh * esc;
  return {
    x: vr.left + (vr.width - w) / 2 - cr.left,
    y: vr.top + (vr.height - h) / 2 - cr.top,
    w, h, vw, vh,
  };
}

function xy(p, marco) {
  const q = xyz(p);
  return { x: marco.x + q.x * marco.w, y: marco.y + q.y * marco.h };
}

export function dibujarOverlay(canvas, video, cuadro, analisis, i, capas) {
  const caja = canvas.parentElement;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = caja.clientWidth, ch = caja.clientHeight;
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + "px";
    canvas.style.height = ch + "px";
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cw, ch);
  const marco = marcoVideo(video, caja);
  if (!marco || !cuadro?.landmarks) return marco;

  const pts = cuadro.landmarks;
  if (capas.trayectoria && analisis) {
    const lado = analisis.resumen.pie_golpeo;
    const idx = LADO[lado].pie;
    g.strokeStyle = "rgba(255, 80, 80, 0.9)";
    g.lineWidth = 2;
    g.beginPath();
    let empezado = false;
    const hasta = Math.min(i, analisis.filas.length - 1);
    for (let k = 0; k <= hasta; k++) {
      const lm = analisis._landmarks?.[k];
      if (!lm || !visible(lm[idx])) { empezado = false; continue; }
      const p = xy(lm[idx], marco);
      if (!empezado) { g.moveTo(p.x, p.y); empezado = true; }
      else g.lineTo(p.x, p.y);
    }
    g.stroke();
  }

  if (capas.esqueleto) {
    g.lineWidth = 3;
    g.lineCap = "round";
    for (const [a, b] of HUESOS) {
      if (!visible(pts[a]) || !visible(pts[b])) continue;
      const A = xy(pts[a], marco), B = xy(pts[b], marco);
      const der = a >= 12 && a % 2 === 0;
      g.strokeStyle = der ? "#ff6b6b" : "#7ec8ff";
      g.beginPath();
      g.moveTo(A.x, A.y);
      g.lineTo(B.x, B.y);
      g.stroke();
    }
    for (let k = 0; k < pts.length; k++) {
      if (!visible(pts[k])) continue;
      const p = xy(pts[k], marco);
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  if (capas.angulos && analisis?.filas[i]) {
    const f = analisis.filas[i];
    const etiquetas = [
      [MP.rodilla_izq, f.rodilla_izq, "RI"],
      [MP.rodilla_der, f.rodilla_der, "RD"],
      [MP.cadera_izq, f.cadera_izq, "CI"],
      [MP.cadera_der, f.cadera_der, "CD"],
      [MP.tobillo_izq, f.tobillo_izq, "TI"],
      [MP.tobillo_der, f.tobillo_der, "TD"],
    ];
    g.font = "600 12px Inter, Segoe UI, sans-serif";
    g.textAlign = "left";
    for (const [idx, val, nom] of etiquetas) {
      if (!visible(pts[idx]) || !Number.isFinite(val)) continue;
      const p = xy(pts[idx], marco);
      const txt = `${nom} ${val.toFixed(0)}°`;
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(p.x + 6, p.y - 14, g.measureText(txt).width + 8, 16);
      g.fillStyle = "#ffe08a";
      g.fillText(txt, p.x + 10, p.y - 2);
    }
    if (Number.isFinite(f.tronco) && visible(pts[MP.hombro_izq]) && visible(pts[MP.cadera_izq])) {
      const hi = xy(pts[MP.hombro_izq], marco), hd = xy(pts[MP.hombro_der], marco);
      const ci = xy(pts[MP.cadera_izq], marco), cd = xy(pts[MP.cadera_der], marco);
      const sx = (hi.x + hd.x) / 2, sy = (hi.y + hd.y) / 2;
      const cx = (ci.x + cd.x) / 2, cy = (ci.y + cd.y) / 2;
      g.strokeStyle = "#e4f53b";
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(sx, sy);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#e4f53b";
      g.fillText(`Tronco ${f.tronco.toFixed(0)}°`, sx + 8, sy - 6);
    }
  }
  return marco;
}
