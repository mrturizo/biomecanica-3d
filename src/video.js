// v0.8: panel de video. Carga un video LOCAL del usuario (input file → URL de objeto; el archivo no sale del equipo) y lo
// sincroniza con la línea de tiempo del simulador: t = 0 del simulador = instante de impacto marcado en el video.
//   tiempo de video = impacto + t · escala   (escala = segundos de video por segundo real; 1 si el video es a velocidad real,
//   >1 si está en cámara lenta). Play/pausa, cuadro a cuadro, arrastre de la barra y saltos de fase mueven el video.
// No trae partidos ni clips con copyright. Trae UN clip de ejemplo con licencia libre (CC BY-SA 2.5 CO, Escuela Virtual de
// Deportes – Coldeportes, vía Wikimedia Commons), recortado a 7 s y sin audio; ver LICENCIAS.md.
export const EJEMPLO = {
  src: "datos/video/evd_derecha_ejemplo.webm", impacto: 4.0, escala: 3,
  credito: "Clip: «EVD-tenis-003» (golpe de derecha y revés), Escuela Virtual de Deportes – COLDEPORTES (Colombia), CC BY-SA 2.5 CO, vía Wikimedia Commons. Recortado (136,5–143,5 s) y sin audio.",
  url: "https://commons.wikimedia.org/wiki/File:EVD-tenis-003.ogv",
};
const RATE_MIN = 0.0625, RATE_MAX = 16;

export class Video {
  constructor(raiz, alPedirTiempo) {
    this.r = raiz; this.v = raiz.querySelector("video"); this.alPedirTiempo = alPedirTiempo; this.url = null;
    this.q = (s) => raiz.querySelector(s);
    this.q("#vidArchivo").onchange = (e) => { const f = e.target.files[0]; if (f) this.cargar(URL.createObjectURL(f), { nombre: f.name, propio: true }); };
    this.q("#vidEjemplo").onclick = () => this.cargarEjemplo();
    this.q("#vidMarcar").onclick = () => { this.q("#vidImpacto").value = this.v.currentTime.toFixed(3); this.q("#vidSinc").checked = true; this.modo(); this.alPedirTiempo?.(0); };
    this.q("#vidSinc").onchange = () => this.modo();
    this.q("#vidEspejo").onchange = () => this.v.classList.toggle("espejo", this.q("#vidEspejo").checked);
    this.q("#vidTam").oninput = (e) => (this.r.style.width = e.target.value + "px");
    this.q("#vidOpac").oninput = (e) => (this.v.style.opacity = e.target.value);
    this.v.addEventListener("loadedmetadata", () => { this.q("#vidInfo").textContent = `${this.nombre} · ${this.v.duration.toFixed(2)} s · ${this.v.videoWidth}×${this.v.videoHeight}`; this.listo = true; this.alPedirTiempo?.(); });
    this.v.addEventListener("error", () => (this.q("#vidInfo").textContent = "Este navegador no puede reproducir ese archivo (prueba MP4 H.264 o WebM)."));
    this.modo();
  }
  get impacto() { return Number(this.q("#vidImpacto").value) || 0; }
  get escala() { return Math.max(0.01, Number(this.q("#vidEscala").value) || 1); }
  get sincronizado() { return this.q("#vidSinc").checked; }
  cargar(src, { nombre, propio, impacto, escala, credito, url } = {}) {
    if (this.url) URL.revokeObjectURL(this.url); this.url = propio ? src : null; this.listo = false;
    this.nombre = nombre || src; this.v.muted = true; this.v.src = src; this.v.load();
    if (impacto !== undefined) this.q("#vidImpacto").value = impacto; if (escala !== undefined) this.q("#vidEscala").value = escala;
    this.q("#vidCredito").innerHTML = credito ? `${credito} <a href="${url}" target="_blank" rel="noopener">Fuente</a>` : "Tu video: se abre solo en este navegador, no se sube a ningún lado. Busca el cuadro del impacto con los controles del video y pulsa «Marcar impacto».";
    if (propio) { this.q("#vidSinc").checked = false; this.modo(); } else { this.q("#vidSinc").checked = true; this.modo(); }
  }
  cargarEjemplo() { this.cargar(EJEMPLO.src, { nombre: "Clip de ejemplo (CC BY-SA)", ...EJEMPLO }); }
  modo() { // sin sincronizar: controles nativos para buscar el impacto; sincronizado: lo mueve la línea de tiempo
    const s = this.sincronizado; this.v.controls = !s; this.r.classList.toggle("libre", !s);
    if (!s) this.v.pause();
  }
  sincronizar(t, play, vel) {
    if (!this.listo || !this.sincronizado || this.r.hidden) return;
    const d = this.v.duration || 0, obj = this.impacto + t * this.escala, dentro = obj >= 0 && obj <= d;
    this.q("#vidEstado").textContent = dentro ? `video ${obj.toFixed(2)} s` : "fuera del video (ajusta el impacto o la escala)";
    const meta = Math.min(Math.max(obj, 0), Math.max(0, d - 0.01)), rate = vel * this.escala;
    if (play && dentro && rate >= RATE_MIN && rate <= RATE_MAX) {
      if (Math.abs(this.v.playbackRate - rate) > 1e-3) this.v.playbackRate = rate;
      if (Math.abs(this.v.currentTime - meta) > 0.15 && !this.v.seeking) this.v.currentTime = meta;
      if (this.v.paused) this.v.play().catch(() => {});
    } else {
      if (!this.v.paused) this.v.pause();
      if (Math.abs(this.v.currentTime - meta) > 1 / 240 && !this.v.seeking) this.v.currentTime = meta;
    }
  }
}
