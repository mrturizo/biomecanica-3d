// Carga MediaPipe PoseLandmarker (WASM + modelo) desde CDN estable, con respaldo local.
const VER_MP = "1.2.3";

export const MODELOS = {
  lite: {
    id: "lite",
    nombre: "pose_landmarker_lite",
    url: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task",
  },
  full: {
    id: "full",
    nombre: "pose_landmarker_full",
    url: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
  },
};

const CDN = {
  lib: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/wasm`,
};

const LOCAL = {
  lib: "vendor/tasks-vision/vision_bundle.mjs",
  wasm: "vendor/tasks-vision/wasm",
  modeloFull: "modelos/pose_landmarker_full.task",
};

let cache = { clave: null, pose: null, mp: null };

async function existe(url) {
  try {
    const r = await fetch(url, { method: "HEAD" });
    return r.ok;
  } catch {
    return false;
  }
}

async function fetchConProgreso(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo descargar ${url} (${r.status})`);
  const total = Number(r.headers.get("content-length")) || 0;
  if (!r.body || !r.body.getReader) {
    const buf = await r.arrayBuffer();
    onProgress(1, buf.byteLength, buf.byteLength);
    return buf;
  }
  const reader = r.body.getReader();
  const trozos = [];
  let rec = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    trozos.push(value);
    rec += value.byteLength;
    onProgress(total ? rec / total : 0, rec, total);
  }
  const out = new Uint8Array(rec);
  let o = 0;
  for (const t of trozos) { out.set(t, o); o += t.byteLength; }
  return out.buffer;
}

function mensajeRed(e) {
  const m = e?.message || String(e);
  if (/Failed to fetch|NetworkError|CDN|Load failed/i.test(m)) {
    return "No hay conexión con el CDN de MediaPipe. Revisa internet o abre la página desde un servidor estático.";
  }
  return m;
}

export async function cargarPose({ modelo = "lite", onProgress = () => {} } = {}) {
  const clave = modelo;
  if (cache.pose && cache.clave === clave) return cache;
  if (cache.pose) {
    try { cache.pose.close(); } catch { /* ya cerrado */ }
    cache = { clave: null, pose: null, mp: null };
  }

  const info = MODELOS[modelo] || MODELOS.lite;
  onProgress({ fase: "inicio", pct: 0.02, texto: "Cargando MediaPipe Pose…" });

  let origen = "cdn";
  let lib = CDN.lib;
  let wasm = CDN.wasm;
  let modeloUrl = info.url;
  let modeloBuffer = null;

  try {
    onProgress({ fase: "lib", pct: 0.08, texto: "Descargando el motor de visión…" });
    const mp = await import(/* @vite-ignore */ lib);
    onProgress({ fase: "wasm", pct: 0.22, texto: "Preparando WASM…" });
    const fileset = await mp.FilesetResolver.forVisionTasks(wasm);
    onProgress({ fase: "modelo", pct: 0.35, texto: `Descargando ${info.nombre}…` });
    try {
      modeloBuffer = await fetchConProgreso(modeloUrl, (p, rec, total) => {
        const mb = (n) => (n / 1e6).toFixed(1);
        onProgress({
          fase: "modelo",
          pct: 0.35 + 0.5 * (p || 0),
          texto: total ? `Modelo ${info.nombre}: ${mb(rec)} / ${mb(total)} MB` : `Descargando ${info.nombre}…`,
        });
      });
    } catch (eCdn) {
      const localFull = new URL(LOCAL.modeloFull, location.href).href;
      if (await existe(localFull)) {
        origen = "local";
        modeloUrl = localFull;
        onProgress({ fase: "modelo", pct: 0.5, texto: "CDN no disponible; uso el modelo local (full)…" });
        modeloBuffer = await fetchConProgreso(localFull, (p) => {
          onProgress({ fase: "modelo", pct: 0.5 + 0.35 * (p || 0), texto: "Cargando modelo local…" });
        });
      } else {
        throw eCdn;
      }
    }

    const crear = async (delegate) => mp.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: modeloBuffer
        ? { modelAssetBuffer: new Uint8Array(modeloBuffer), delegate }
        : { modelAssetPath: modeloUrl, delegate },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });

    onProgress({ fase: "crear", pct: 0.9, texto: "Iniciando PoseLandmarker…" });
    let pose, delegado = "GPU";
    try { pose = await crear("GPU"); }
    catch (eGpu) {
      console.warn("GPU no disponible, uso CPU", eGpu);
      pose = await crear("CPU");
      delegado = "CPU";
    }
    cache = { clave, pose, mp, delegado, origen, modelo: info.id };
    onProgress({ fase: "listo", pct: 1, texto: `Pose lista (${info.nombre}, ${delegado}, ${origen})` });
    return cache;
  } catch (eCdn) {
    // Segundo intento: bundle y WASM locales del repositorio.
    try {
      const libLocal = new URL(LOCAL.lib, location.href).href;
      if (!(await existe(libLocal))) throw eCdn;
      origen = "local";
      onProgress({ fase: "local", pct: 0.2, texto: "CDN falló; cargo MediaPipe local…" });
      const mp = await import(/* @vite-ignore */ libLocal);
      const wasmLocal = new URL(LOCAL.wasm, location.href).href;
      const fileset = await mp.FilesetResolver.forVisionTasks(wasmLocal);
      const modeloLocal = new URL(LOCAL.modeloFull, location.href).href;
      if (!(await existe(modeloLocal))) throw eCdn;
      modeloBuffer = await fetchConProgreso(modeloLocal, (p) => {
        onProgress({ fase: "modelo", pct: 0.4 + 0.45 * (p || 0), texto: "Cargando modelo local…" });
      });
      const crear = async (delegate) => mp.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: new Uint8Array(modeloBuffer), delegate },
        runningMode: "VIDEO", numPoses: 1,
        minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45,
      });
      let pose, delegado = "GPU";
      try { pose = await crear("GPU"); }
      catch { pose = await crear("CPU"); delegado = "CPU"; }
      cache = { clave, pose, mp, delegado, origen, modelo: "full" };
      onProgress({ fase: "listo", pct: 1, texto: `Pose lista (local full, ${delegado})` });
      return cache;
    } catch (e2) {
      const err = new Error(mensajeRed(eCdn) + (e2 && e2 !== eCdn ? " " + mensajeRed(e2) : ""));
      err.causa = eCdn;
      throw err;
    }
  }
}

export function cerrarPose() {
  if (cache.pose) {
    try { cache.pose.close(); } catch { /* ignore */ }
  }
  cache = { clave: null, pose: null, mp: null };
}

function esperarSeek(video, t) {
  return new Promise((ok) => {
    const durOk = Number.isFinite(video.duration) && video.duration > 0 && video.duration < 1e6;
    const destino = Math.min(Math.max(0, t), Math.max(0, (durOk ? video.duration : t + 1) - 1e-3));
    if (Math.abs(video.currentTime - destino) < 0.001 && video.readyState >= 2) {
      ok();
      return;
    }
    let hecho = false;
    const fin = () => { if (hecho) return; hecho = true; video.removeEventListener("seeked", fin); ok(); };
    video.addEventListener("seeked", fin);
    setTimeout(fin, 4000);
    video.currentTime = destino;
  });
}

export async function detectarClip(video, pose, {
  fps = 22, ini = 0, fin = null, cancelar = () => false, onProgress = () => {},
} = {}) {
  if (video.readyState < 1) {
    await new Promise((ok, mal) => {
      const t = setTimeout(() => mal(new Error("El video no cargó a tiempo.")), 8000);
      video.addEventListener("loadedmetadata", () => { clearTimeout(t); ok(); }, { once: true });
      video.addEventListener("error", () => { clearTimeout(t); mal(new Error("No se pudo leer el video.")); }, { once: true });
    });
  }
  const dur = Number.isFinite(video.duration) && video.duration > 0 && video.duration < 1e6
    ? video.duration
    : (Number.isFinite(fin) ? fin : NaN);
  if (!Number.isFinite(dur) || dur <= 0) throw new Error("No se pudo leer la duración del video.");
  const tFin = Math.min(dur, Number.isFinite(fin) ? fin : dur);
  const tIni = Math.max(0, ini);
  if (!(tFin > tIni)) throw new Error("El fin del tramo debe ser mayor que el inicio.");
  const n = Math.max(1, Math.floor((tFin - tIni) * fps) + 1);
  const cuadros = [];
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    if (cancelar()) {
      const err = new Error("Análisis cancelado.");
      err.cancelado = true;
      throw err;
    }
    const t = tIni + i / fps;
    await esperarSeek(video, t);
    const ts = Math.round(t0 + i * (1000 / fps) + 1);
    let landmarks = null;
    try {
      const r = pose.detectForVideo(video, ts);
      if (r.landmarks?.[0]?.length === 33) {
        landmarks = r.landmarks[0].map((p) => ({
          x: p.x, y: p.y, z: p.z ?? 0, visibility: p.visibility ?? 1,
        }));
      }
    } catch (e) {
      console.warn("cuadro sin pose", i, e);
    }
    cuadros.push({ t, landmarks });
    onProgress({ i: i + 1, n, pct: (i + 1) / n, t });
    if (i % 3 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  return { cuadros, fps, ini: tIni, fin: tFin, ancho: video.videoWidth, alto: video.videoHeight };
}
