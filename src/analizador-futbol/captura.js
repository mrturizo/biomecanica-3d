// Captura de pestaña (YouTube u otro reproductor) y grabación en memoria con MediaRecorder.
import { TOPE_CAPTURA_S } from "./constantes.js";

export function entornoCaptura() {
  const ua = navigator.userAgent || "";
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const api = !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function");
  const recorder = typeof MediaRecorder === "function";
  const seguro = window.isSecureContext;
  const tactil = window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(hover: none)").matches;
  return { ios, android, api, recorder, seguro, movil: ios || android || tactil };
}

export function mensajeErrorCaptura(e) {
  const n = e?.name || "";
  if (n === "NotAllowedError") return "No se compartió la pestaña. Elige la pestaña de YouTube (no esta) y acepta.";
  if (n === "NotFoundError") return "No apareció ninguna pestaña para compartir. Abre YouTube en otra pestaña e inténtalo de nuevo.";
  if (n === "NotReadableError") return "El navegador no pudo leer esa pestaña. Prueba otra pestaña o sube un archivo.";
  if (n === "NotSupportedError" || n === "SecurityError") return "Este navegador no puede compartir la pestaña. Sube un archivo de video.";
  if (n === "AbortError") return "Se canceló el compartir.";
  if (n === "OverconstrainedError") return "El navegador no pudo compartir con esas opciones. Elige la pestaña del video.";
  return e?.message || "No se pudo compartir la pestaña.";
}

function mimeGrabacion() {
  const cand = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  if (typeof MediaRecorder === "undefined") return "";
  return cand.find((t) => MediaRecorder.isTypeSupported(t)) || "";
}

export function crearCaptura(videoEl) {
  let stream = null;
  let rec = null;
  let trozos = [];
  let t0 = 0;
  let topeId = 0;
  let tickId = 0;

  const cortar = () => {
    if (stream) {
      for (const p of stream.getTracks()) p.stop();
      stream = null;
    }
    videoEl.srcObject = null;
  };

  return {
    get activa() { return !!stream; },
    get grabando() { return !!(rec && rec.state === "recording"); },

    async compartir() {
      this.soltar();
      const pedido = navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: false,
        preferCurrentTab: false,
      });
      stream = await pedido;
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play();
      const pista = stream.getVideoTracks()[0];
      pista.addEventListener("ended", () => this.soltar());
      return pista.getSettings?.() || {};
    },

    soltar() {
      this.detenerGrabacion().catch(() => {});
      cortar();
    },

    iniciarGrabacion({ onTick = () => {}, onTope = () => {}, topeSeg = TOPE_CAPTURA_S } = {}) {
      if (!stream) throw new Error("Primero comparte la pestaña de YouTube.");
      if (typeof MediaRecorder !== "function") throw new Error("Este navegador no puede grabar (MediaRecorder).");
      trozos = [];
      const mime = mimeGrabacion();
      rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 })
        : new MediaRecorder(stream);
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) trozos.push(ev.data); };
      rec.start(200);
      t0 = performance.now();
      const tick = () => {
        const s = (performance.now() - t0) / 1000;
        onTick(s);
        if (s >= topeSeg) {
          onTope();
          return;
        }
        tickId = requestAnimationFrame(tick);
      };
      tickId = requestAnimationFrame(tick);
      topeId = setTimeout(() => onTope(), topeSeg * 1000);
    },

    detenerGrabacion() {
      return new Promise((ok) => {
        cancelAnimationFrame(tickId);
        clearTimeout(topeId);
        tickId = 0;
        topeId = 0;
        if (!rec || rec.state === "inactive") {
          rec = null;
          ok(null);
          return;
        }
        rec.onstop = () => {
          const tipo = rec?.mimeType || trozos[0]?.type || "video/webm";
          const blob = new Blob(trozos, { type: tipo });
          rec = null;
          trozos = [];
          ok(blob);
        };
        try { rec.stop(); } catch { rec = null; ok(null); }
      });
    },
  };
}
