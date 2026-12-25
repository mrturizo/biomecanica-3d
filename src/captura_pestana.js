// Captura de pestaña o pantalla (getDisplayMedia) para usar un video de YouTube en la versión estática
// (GitHub Pages), sin backend. El iframe de YouTube no sirve: es de otro origen y el canvas quedaría
// manchado, y capturar ESTA pestaña se espeja con la vista previa. Se abre el video en otra pestaña,
// el usuario la comparte, recorta el reproductor y la app lee esos píxeles.
const CONEX = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32], [16, 20], [16, 18], [18, 20], [15, 19], [15, 17], [17, 19]];

export function entornoCaptura() {
  const ua = navigator.userAgent || "";
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const api = !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function");
  const seguro = window.isSecureContext;
  const tactil = window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(hover: none)").matches;
  return { ios, android, api, seguro, movil: ios || android || tactil };
}

/** Devuelve {id, ver} si el texto es un enlace de YouTube; si no, null. */
export function enlaceYouTube(texto) {
  let u;
  try { u = new URL(String(texto || "").trim()); } catch { return null; }
  const host = u.hostname.replace(/^www\./, "");
  let id = "";
  if (host === "youtu.be" || host === "www.youtu.be") id = u.pathname.split("/").filter(Boolean)[0] || "";
  else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
    else {
      const p = u.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live", "v"].includes(p[0])) id = p[1] || "";
    }
  }
  if (!/^[\w-]{6,}$/.test(id)) return null;
  return { id, ver: "https://www.youtube.com/watch?v=" + id };
}

export function abrirEnPestana(url) {
  const w = window.open(url, "bio3d_video");
  return !!w;
}

export function mensajeErrorMedios(e) {
  const n = e?.name || "";
  if (n === "NotAllowedError") return "No se compartió la pestaña. En el cuadro del navegador elige la pestaña del video (no esta) y acepta.";
  if (n === "NotFoundError") return "No apareció ninguna pestaña para compartir. Abre el video en otra pestaña y vuelve a intentarlo.";
  if (n === "NotReadableError") return "El navegador no pudo leer esa pestaña. Prueba de nuevo o elige otra pestaña.";
  if (n === "NotSupportedError" || n === "SecurityError") return "Este navegador no puede compartir la pestaña.";
  if (n === "AbortError") return "Se canceló el compartir.";
  if (n === "OverconstrainedError") return "El navegador no pudo compartir con esas opciones. Prueba de nuevo eligiendo la pestaña del video.";
  return e?.message || "No se pudo compartir la pestaña.";
}

export function marcoVideo(video, caja) {
  const vr = video.getBoundingClientRect();
  const cr = caja.getBoundingClientRect();
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh || vr.width < 2 || vr.height < 2) return null;
  const esc = Math.min(vr.width / vw, vr.height / vh);
  const w = vw * esc, h = vh * esc;
  return { x: vr.left + (vr.width - w) / 2 - cr.left, y: vr.top + (vr.height - h) / 2 - cr.top, w, h };
}

export function pixelesRecorte(video, f) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  let x = Math.round((f.x || 0) * vw), y = Math.round((f.y || 0) * vh);
  let w = Math.round((f.w || 1) * vw), h = Math.round((f.h || 1) * vh);
  x = Math.max(0, Math.min(vw - 2, x));
  y = Math.max(0, Math.min(vh - 2, y));
  w = Math.max(2, Math.min(vw - x, w));
  h = Math.max(2, Math.min(vh - y, h));
  return { x, y, w, h };
}

export function tamanoSalida(w, h, lado = 960) {
  const m = Math.max(w, h);
  if (m <= lado) return { w, h };
  const k = lado / m;
  return { w: Math.max(2, Math.round(w * k)), h: Math.max(2, Math.round(h * k)) };
}

/** Recuadro arrastrable sobre la vista previa. fraccion() es 0–1 del cuadro de video (no del CSS). */
export function crearRecorte(caja, video, box) {
  const min = 0.08;
  let f = { x: 0, y: 0, w: 1, h: 1 };
  let drag = null;
  function colocar() {
    const m = marcoVideo(video, caja);
    if (!m) return;
    box.style.left = m.x + f.x * m.w + "px";
    box.style.top = m.y + f.y * m.h + "px";
    box.style.width = f.w * m.w + "px";
    box.style.height = f.h * m.h + "px";
  }
  function clamp() {
    f.w = Math.min(1, Math.max(min, f.w));
    f.h = Math.min(1, Math.max(min, f.h));
    f.x = Math.min(1 - f.w, Math.max(0, f.x));
    f.y = Math.min(1 - f.h, Math.max(0, f.y));
  }
  box.addEventListener("pointerdown", (e) => {
    if (box.style.pointerEvents === "none") return;
    const m = marcoVideo(video, caja);
    if (!m) return;
    drag = { asa: e.target.dataset.asa || "move", px: e.clientX, py: e.clientY, f: { ...f }, m };
    box.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = (e.clientX - drag.px) / drag.m.w, dy = (e.clientY - drag.py) / drag.m.h, o = drag.f;
    if (drag.asa === "move") f = { ...o, x: o.x + dx, y: o.y + dy };
    else {
      let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
      if (drag.asa.includes("w")) x1 = o.x + dx;
      if (drag.asa.includes("e")) x2 = o.x + o.w + dx;
      if (drag.asa.includes("n")) y1 = o.y + dy;
      if (drag.asa.includes("s")) y2 = o.y + o.h + dy;
      f = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
    }
    clamp();
    colocar();
  });
  const soltar = () => { drag = null; };
  box.addEventListener("pointerup", soltar);
  box.addEventListener("pointercancel", soltar);
  return {
    colocar,
    reset() { f = { x: 0, y: 0, w: 1, h: 1 }; colocar(); },
    fraccion() { return { ...f }; },
    fijar(activo) { box.style.pointerEvents = activo ? "auto" : "none"; },
  };
}

export function dibujarEsqueleto(g, puntos) {
  g.lineWidth = 2.5;
  g.strokeStyle = "#ff9800";
  g.lineCap = "round";
  for (const [a, b] of CONEX) {
    const p = puntos[a], q = puntos[b];
    if (!p || !q || p[2] < 0.3 || q[2] < 0.3) continue;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.lineTo(q[0], q[1]);
    g.stroke();
  }
  g.fillStyle = "#e4f53b";
  for (const p of puntos) {
    if (!p || p[2] < 0.3) continue;
    g.beginPath();
    g.arc(p[0], p[1], 3, 0, Math.PI * 2);
    g.fill();
  }
}

function mimeGrabacion() {
  if (typeof MediaRecorder === "undefined") return "";
  const tipos = ["video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm"];
  return tipos.find((t) => MediaRecorder.isTypeSupported(t)) || "";
}

/**
 * Comparte una pestaña y graba el recorte en un canvas (MediaRecorder).
 * `detectar(lienzo, timestampMs)` es MediaPipe en modo VIDEO; puede ser null hasta que cargue.
 * Devuelve el blob del clip. Los cuadros de pose los recibe `onCuadro`.
 */
export function crearGrabador(video) {
  let stream = null, rec = null, raf = 0, activo = false, parando = false, t0 = 0, ultimo = 0, ultimoTs = 0;
  const lienzo = document.createElement("canvas");
  const g = lienzo.getContext("2d", { willReadFrequently: true });
  const cortarPistas = () => { if (stream) { for (const t of stream.getTracks()) t.stop(); stream = null; } };
  return {
    get activo() { return activo; },
    async compartir() {
      this.soltar();
      // La llamada tiene que salir del clic, sin un await delante: si no, el navegador la rechaza.
      const pedido = navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: false,
        preferCurrentTab: false,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        monitorTypeSurfaces: "exclude",
      });
      stream = await pedido;
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      const pista = stream.getVideoTracks()[0];
      return pista?.getSettings?.() || {};
    },
    soltar() {
      activo = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      try { if (rec && rec.state === "recording") rec.stop(); } catch { /* ya parado */ }
      rec = null;
      cortarPistas();
      video.srcObject = null;
    },
    iniciar({ fps, detectar, recorte, onCuadro, onFin, topeSeg = 180 }) {
      if (!stream) throw new Error("Primero comparte la pestaña.");
      const px0 = pixelesRecorte(video, recorte());
      if (!px0) throw new Error("La pestaña compartida todavía no tiene imagen.");
      const tam = tamanoSalida(px0.w, px0.h);
      lienzo.width = tam.w;
      lienzo.height = tam.h;
      g.drawImage(video, px0.x, px0.y, px0.w, px0.h, 0, 0, tam.w, tam.h);
      activo = true;
      parando = false;
      t0 = performance.now();
      ultimo = 0;
      ultimoTs = 0;
      const trozos = [];
      const mime = mimeGrabacion();
      const salida = lienzo.captureStream(Math.min(30, Math.max(5, fps || 15)));
      try {
        rec = new MediaRecorder(salida, mime ? { mimeType: mime, videoBitsPerSecond: 2_500_000 } : undefined);
      } catch {
        rec = new MediaRecorder(salida);
      }
      const grab = rec;
      rec.ondataavailable = (e) => { if (e.data && e.data.size) trozos.push(e.data); };
      rec.onstop = () => {
        parando = false;
        const blob = new Blob(trozos, { type: grab.mimeType || mime || "video/webm" });
        onFin?.(blob);
      };
      const loop = () => {
        if (!activo) return;
        const px = pixelesRecorte(video, recorte());
        if (px && video.readyState >= 2) {
          g.drawImage(video, px.x, px.y, px.w, px.h, 0, 0, lienzo.width, lienzo.height);
          const ahora = performance.now();
          const cada = 1000 / Math.max(1, fps || 15);
          if (detectar && ahora - ultimo >= cada) {
            ultimo = ahora;
            let ts = Math.round(ahora);
            if (ts <= ultimoTs) ts = ultimoTs + 1;
            ultimoTs = ts;
            try {
              const r = detectar(lienzo, ts);
              onCuadro?.({ t: (ahora - t0) / 1000, r });
            } catch (e) { onCuadro?.({ t: (ahora - t0) / 1000, error: e }); }
          }
          if ((ahora - t0) / 1000 >= topeSeg) { this.parar(true); return; }
        }
        raf = requestAnimationFrame(loop);
      };
      rec.start(200);
      loop();
      const pista = stream.getVideoTracks()[0];
      if (pista) pista.onended = () => { if (activo) this.parar(false); };
    },
    parar(porTope = false) {
      if (parando) return;
      if (!activo && (!rec || rec.state !== "recording")) return;
      parando = true;
      activo = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      this.porTope = !!porTope;
      try { if (rec && rec.state === "recording") rec.stop(); } catch { parando = false; }
      cortarPistas();
    },
  };
}
