// Pose local (MediaPipe ya vendorizado) → ángulos de marcha/carrera. Todo en el navegador.
import { angulosDePose, imagenALab, mundoALab, MP } from "./angulos.js";
import { detectarYNormalizar } from "./ciclo.js";

const VER_MP = "1.2.3";
const CDN = {
  lib: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/wasm`,
  modelo: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
};
const LOCAL = { lib: "vendor/tasks-vision/vision_bundle.mjs", wasm: "vendor/tasks-vision/wasm", modelo: "modelos/pose_landmarker_full.task" };

let poseCache = null;

export async function cargarPose(progreso = () => {}) {
  if (poseCache) return poseCache;
  const local = location.protocol.startsWith("http") && (await fetch(LOCAL.modelo, { method: "HEAD" }).then((r) => r.ok).catch(() => false));
  const F = local ? Object.fromEntries(Object.entries(LOCAL).map(([k, v]) => [k, new URL(v, location.href).href])) : CDN;
  progreso(`Cargando MediaPipe Pose (${local ? "local" : "internet"})…`);
  const mp = await import(/* @vite-ignore */ F.lib);
  const fileset = await mp.FilesetResolver.forVisionTasks(F.wasm);
  const op = (delegate) => ({
    baseOptions: { modelAssetPath: F.modelo, delegate },
    runningMode: "VIDEO", numPoses: 1,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  let pose, delegado = "GPU";
  try { pose = await mp.PoseLandmarker.createFromOptions(fileset, op("GPU")); }
  catch (e) { console.warn("GPU no disponible, uso CPU", e); pose = await mp.PoseLandmarker.createFromOptions(fileset, op("CPU")); delegado = "CPU"; }
  poseCache = { pose, delegado, origen: local ? "local" : "internet" };
  return poseCache;
}

function ladoDeCamara(camara) {
  if (camara === "sagital_izquierda") return "izq";
  return "der";
}

function ptsDesdeCuadro(cuadro, camara) {
  const usarMundo = camara === "transversal" || camara.startsWith("frontal");
  if (usarMundo && cuadro.mundo) return cuadro.mundo.map(mundoALab);
  if (cuadro.img) {
    const pts = cuadro.img.map(imagenALab);
    if (camara === "sagital_izquierda") {
      // Espejo horizontal para que +X siga siendo hacia la izquierda del sujeto visto de lado.
      return pts.map((p) => (p ? { ...p, x: -p.x } : null));
    }
    return pts;
  }
  return (cuadro.mundo ?? []).map(mundoALab);
}

export async function detectarVideo(video, { fps = 30, ini = 0, fin = null, onProgress = () => {} } = {}) {
  if (!(video.readyState >= 1 && Number.isFinite(video.duration))) {
    await new Promise((ok) => video.addEventListener("loadedmetadata", ok, { once: true }));
  }
  const { pose, delegado, origen } = await cargarPose(onProgress);
  const tFin = Math.min(video.duration, fin ?? video.duration);
  const tIni = Math.max(0, ini);
  if (!(tFin > tIni)) throw new Error("El fin del tramo debe ser mayor que el inicio.");
  const n = Math.floor((tFin - tIni) * fps) + 1;
  const cuadros = [];
  let sinPose = 0;
  for (let i = 0; i < n; i++) {
    const t = tIni + i / fps;
    await new Promise((ok) => {
      let hecho = false;
      const h = () => { if (hecho) return; hecho = true; video.removeEventListener("seeked", h); ok(); };
      video.addEventListener("seeked", h);
      setTimeout(h, 5000);
      video.currentTime = Math.min(t, video.duration - 1e-3);
    });
    const r = pose.detectForVideo(video, Math.round(t * 1000) + 1 + i);
    if (r.landmarks?.[0]?.length === 33) {
      cuadros.push({
        t,
        img: r.landmarks[0].map((p) => [p.x, p.y, p.visibility ?? 1]),
        mundo: r.worldLandmarks?.[0]?.length === 33 ? r.worldLandmarks[0].map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) : null,
      });
    } else sinPose++;
    onProgress(`Detectando pose… cuadro ${i + 1}/${n} (${delegado}, ${origen})`);
    if (i % 4 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  if (cuadros.length < 8) throw new Error(`Solo hubo pose en ${cuadros.length} de ${n} cuadros. Prueba un video donde se vea el cuerpo entero.`);
  return { cuadros, sinPose, total: n, fps, ini: tIni, fin: tFin, delegado, origen };
}

export function analizarCuadros(crudo, { camara = "sagital_derecha", mov = "marcha", ciclo = null } = {}) {
  const lado = ladoDeCamara(camara);
  const filas = crudo.cuadros.map((c) => {
    const pts = ptsDesdeCuadro(c, camara);
    const ang = angulosDePose(pts, { lado }) || {};
    const talDer = pts[MP.talon_der], talIzq = pts[MP.talon_izq];
    return {
      t: c.t,
      ...ang,
      talon_der_y: talDer?.y ?? NaN,
      talon_izq_y: talIzq?.y ?? NaN,
    };
  });
  const det = detectarYNormalizar(filas, { lado, mov, ciclo });
  return { lado, filas, ...det };
}

export function avisoPrecision(camara) {
  if (camara === "sagital_derecha" || camara === "sagital_izquierda") {
    return "Cámara sagital: la flexión/extensión es la más fiable con una sola cámara. Aun así, la pose es monocular y aproximada.";
  }
  return "Precisión limitada: con un solo video monocular, las rotaciones del plano frontal y del transversal (valgo, rotaciones, oblicuidad) son estimaciones poco fiables. Úsalas como orientación, no como medida clínica.";
}
