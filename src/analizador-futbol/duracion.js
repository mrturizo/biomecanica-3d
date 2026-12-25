// Los WebM de MediaRecorder a menudo reportan duration = Infinity o NaN.
// Chrome suele calcularla al buscar un tiempo muy grande.

export function duracionFinita(video) {
  const d = video?.duration;
  return Number.isFinite(d) && d > 0 && d < 1e6;
}

export async function resolverDuracion(video, pistaSeg = 0) {
  if (duracionFinita(video)) return video.duration;
  await new Promise((ok) => {
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      video.removeEventListener("durationchange", fin);
      ok();
    };
    video.addEventListener("durationchange", fin);
    setTimeout(fin, 2800);
    try { video.currentTime = 1e10; } catch { fin(); }
  });
  if (duracionFinita(video)) {
    try { video.currentTime = 0; } catch { /* ignore */ }
    return video.duration;
  }
  if (pistaSeg > 0.2) return pistaSeg;
  throw new Error("No se pudo leer la duración del video. Prueba un MP4 o vuelve a grabar.");
}
