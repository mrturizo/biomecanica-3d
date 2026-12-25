// Clip sintético de demostración: silueta humana que ejecuta un pase/remate.
// Se dibuja en un canvas y se convierte a video con MediaRecorder, todo en memoria.

function mime() {
  const cand = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  if (typeof MediaRecorder === "undefined") return "";
  return cand.find((t) => MediaRecorder.isTypeSupported(t)) || "";
}

function lerp(a, b, t) { return a + (b - a) * t; }
function clamp01(t) { return Math.max(0, Math.min(1, t)); }
function suave(t) { return t * t * (3 - 2 * t); }

/** Pose 2D en píxeles de un diestro pateando hacia la derecha. t = 0–1. */
export function poseDemo(t, w, h) {
  const u = clamp01(t);
  const cx = w * 0.42, suelo = h * 0.86;
  const escala = h * 0.52;
  const fase = u < 0.28 ? "aprox" : u < 0.48 ? "apoyo" : u < 0.62 ? "golpe" : "fin";
  let avance = 0, swing = 0, tronco = 0, brazo = 0;
  if (fase === "aprox") {
    const k = suave(u / 0.28);
    avance = lerp(0, 0.06, k);
    swing = lerp(-0.15, -0.55, k);
    tronco = lerp(0.02, 0.08, k);
  } else if (fase === "apoyo") {
    const k = suave((u - 0.28) / 0.2);
    avance = 0.06;
    swing = lerp(-0.55, -0.85, k);
    tronco = lerp(0.08, 0.12, k);
    brazo = lerp(0, 0.2, k);
  } else if (fase === "golpe") {
    const k = suave((u - 0.48) / 0.14);
    avance = 0.06;
    swing = lerp(-0.85, 0.95, k);
    tronco = lerp(0.12, -0.04, k);
    brazo = lerp(0.2, -0.15, k);
  } else {
    const k = suave((u - 0.62) / 0.38);
    avance = lerp(0.06, 0.1, k);
    swing = lerp(0.95, 0.35, k);
    tronco = lerp(-0.04, 0.02, k);
    brazo = lerp(-0.15, 0, k);
  }

  const hipY = suelo - escala * 0.52;
  const hipX = cx + avance * w;
  const shY = hipY - escala * 0.32;
  const shX = hipX + tronco * escala;
  const headX = shX + tronco * escala * 0.15;
  const headY = shY - escala * 0.16;

  const apoyoX = hipX - escala * 0.06;
  const apoyoRodX = apoyoX + escala * 0.02;
  const apoyoRodY = lerp(hipY, suelo, 0.52);
  const apoyoTobX = apoyoX;
  const apoyoTobY = suelo - escala * 0.04;

  const golRodX = hipX + Math.sin(swing) * escala * 0.28;
  const golRodY = hipY + Math.cos(Math.min(swing, 0.4)) * escala * 0.26;
  const golTobX = golRodX + Math.sin(swing) * escala * 0.30;
  const golTobY = Math.min(suelo - 4, golRodY + Math.cos(swing * 0.7) * escala * 0.26);
  const golPieX = golTobX + Math.cos(swing) * escala * 0.10;
  const golPieY = golTobY + escala * 0.03;

  return {
    cabeza: [headX, headY],
    hombro_izq: [shX - escala * 0.10, shY],
    hombro_der: [shX + escala * 0.10, shY + escala * 0.01],
    codo_izq: [shX - escala * 0.16, shY + escala * 0.16],
    codo_der: [shX + escala * (0.14 + brazo * 0.1), shY + escala * 0.15],
    muneca_izq: [shX - escala * 0.18, shY + escala * 0.30],
    muneca_der: [shX + escala * (0.16 + brazo * 0.18), shY + escala * 0.28],
    cadera_izq: [hipX - escala * 0.07, hipY],
    cadera_der: [hipX + escala * 0.07, hipY],
    rodilla_izq: [apoyoRodX, apoyoRodY],
    rodilla_der: [golRodX, golRodY],
    tobillo_izq: [apoyoTobX, apoyoTobY],
    tobillo_der: [golTobX, golTobY],
    pie_izq: [apoyoTobX + escala * 0.08, suelo],
    pie_der: [golPieX, Math.min(suelo, golPieY)],
    balon: [
      hipX + escala * 0.42 + (u > 0.55 ? (u - 0.55) * w * 0.7 : 0),
      suelo - escala * 0.06 - (u > 0.55 ? (u - 0.55) * h * 0.18 : 0),
    ],
  };
}

function capsula(g, a, b, r, color) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = r * 2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.stroke();
}

export function dibujarDemo(g, w, h, t) {
  g.fillStyle = "#1a3d24";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#214a2c";
  for (let y = 0; y < h; y += 28) g.fillRect(0, y, w, 14);
  g.strokeStyle = "rgba(255,255,255,0.18)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, h * 0.86);
  g.lineTo(w, h * 0.86);
  g.stroke();

  const p = poseDemo(t, w, h);
  const piel = "#e0b089";
  const camiseta = "#d32f2f";
  const pantalon = "#1a237e";
  const media = "#f5f5f5";
  const r = h * 0.028;

  capsula(g, p.cadera_izq, p.rodilla_izq, r * 1.15, pantalon);
  capsula(g, p.cadera_der, p.rodilla_der, r * 1.15, pantalon);
  capsula(g, p.rodilla_izq, p.tobillo_izq, r * 0.95, media);
  capsula(g, p.rodilla_der, p.tobillo_der, r * 0.95, media);
  capsula(g, p.tobillo_izq, p.pie_izq, r * 0.7, "#222");
  capsula(g, p.tobillo_der, p.pie_der, r * 0.7, "#222");

  g.fillStyle = camiseta;
  g.beginPath();
  g.moveTo(p.hombro_izq[0], p.hombro_izq[1]);
  g.lineTo(p.hombro_der[0], p.hombro_der[1]);
  g.lineTo(p.cadera_der[0] + 6, p.cadera_der[1]);
  g.lineTo(p.cadera_izq[0] - 6, p.cadera_izq[1]);
  g.closePath();
  g.fill();

  capsula(g, p.hombro_izq, p.codo_izq, r * 0.85, camiseta);
  capsula(g, p.codo_izq, p.muneca_izq, r * 0.7, piel);
  capsula(g, p.hombro_der, p.codo_der, r * 0.85, camiseta);
  capsula(g, p.codo_der, p.muneca_der, r * 0.7, piel);

  g.fillStyle = piel;
  g.beginPath();
  g.arc(p.cabeza[0], p.cabeza[1], r * 1.7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3e2723";
  g.beginPath();
  g.arc(p.cabeza[0], p.cabeza[1] - r * 0.5, r * 1.55, Math.PI, 0);
  g.fill();

  g.fillStyle = "#fafafa";
  g.beginPath();
  g.arc(p.balon[0], p.balon[1], r * 1.15, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#333";
  g.lineWidth = 1.5;
  g.stroke();
}

export async function generarClipDemo({ duracion = 3.2, fps = 24, ancho = 640, alto = 480 } = {}) {
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const g = lienzo.getContext("2d");
  dibujarDemo(g, ancho, alto, 0);

  if (typeof MediaRecorder !== "function" || !lienzo.captureStream) {
    throw new Error("Este navegador no puede generar el clip de demostración (MediaRecorder).");
  }
  const stream = lienzo.captureStream(fps);
  const tipo = mime();
  const rec = tipo ? new MediaRecorder(stream, { mimeType: tipo }) : new MediaRecorder(stream);
  const trozos = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) trozos.push(e.data); };
  const listo = new Promise((ok, mal) => {
    rec.onstop = () => ok(new Blob(trozos, { type: rec.mimeType || "video/webm" }));
    rec.onerror = () => mal(new Error("Falló la grabación del clip demo."));
  });
  rec.start(100);
  const n = Math.round(duracion * fps);
  for (let i = 0; i <= n; i++) {
    dibujarDemo(g, ancho, alto, i / n);
    await new Promise((ok) => setTimeout(ok, 1000 / fps));
  }
  rec.stop();
  stream.getTracks().forEach((t) => t.stop());
  const blob = await listo;
  return { blob, duracion };
}
