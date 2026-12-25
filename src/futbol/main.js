// Simulador de biomecánica del fútbol. Sin red: todo corre en el navegador.
import { MOVIMIENTOS, POR_ID } from "./biblioteca.js";
import { muestra, faseEn, RADIO_BALON } from "./motor.js";
import { metricasDe, instanteDe, POR_METRICA } from "./metricas.js";
import { crearEscena } from "./escena.js";
import { esAproximado } from "./mocap.js";

const $ = (id) => document.getElementById(id);
const coma = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d).replace(".", ",") : "—");

const estado = {
  mov: MOVIMIENTOS[5],
  t: 0,
  playing: true,
  vel: 1,
  metrica: null,
  comparar: true,
  capa: "maniqui",
  serie: [],
};

const vista = $("vista");
const escena = crearEscena(vista);
let ultimo = performance.now();

function serieDe(mov) {
  if (mov._serie) return mov._serie;
  const hz = 90;
  const n = Math.round((mov.t1 - mov.t0) * hz);
  const out = [];
  for (let i = 0; i <= n; i++) out.push(muestra(mov, mov.t0 + (i / hz)));
  mov._serie = out;
  return out;
}

function pintarMenu() {
  const sel = $("mov");
  sel.innerHTML = "";
  for (const m of MOVIMIENTOS) {
    const o = document.createElement("option");
    o.value = m.id;
    o.textContent = esAproximado(m.id) ? m.nombre + " · aproximado" : m.nombre;
    sel.appendChild(o);
  }
  sel.value = estado.mov.id;
  const lista = $("metricas");
  lista.innerHTML = "";
  for (const met of metricasDe(estado.mov)) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.id = met.id;
    b.innerHTML = `<span>${met.titulo}</span>`;
    b.addEventListener("click", () => elegirMetrica(met.id));
    lista.appendChild(b);
  }
}

function elegirMetrica(id) {
  const met = POR_METRICA[id];
  if (!met) return;
  estado.metrica = met;
  estado.playing = false;
  estado.t = instanteDe(estado.mov, met);
  escena.setMetrica(met);
  document.querySelectorAll("#metricas button").forEach((b) => b.classList.toggle("activa", b.dataset.id === id));
  const s = muestra(estado.mov, estado.t);
  escena.mirar(met.vista, encuadre(met), 1200);
  $("play").textContent = "Reproducir";
  refrescar(true);
}

function encuadre(met) {
  const foco = escena.foco(met);
  if (met && met.vista === "cenital") return foco.clone();
  if (met && /rodilla|tobillo|pie_|cadera|balon|cabeza|cuello|codo/.test(met.articulacion || "")) return foco.clone();
  foco.y = Math.max(foco.y, 0.85);
  return foco;
}

function cintas() {
  const s = serieDe(estado.mov);
  const pie = s.filter((x) => x.t >= -0.2 && x.t <= 0.12).map((x) => x.contacto.clone());
  const bal = s.filter((x) => x.t >= 0).map((x) => x.balon.clone());
  escena.setCintas(pie, bal);
}

function textoDelta(valor, base, unidad) {
  if (!Number.isFinite(valor) || !Number.isFinite(base)) return "";
  const d = valor - base;
  const signo = d > 0 ? "+" : "";
  return `${signo}${coma(d, unidad === "m/s" ? 1 : 1)} ${unidad}`;
}

function refrescar(forzarCamara) {
  const mov = estado.mov;
  const s = muestra(mov, estado.t);
  const fase = faseEn(mov, estado.t);
  let fant = null;
  if (estado.comparar && mov.compararCon && POR_ID[mov.compararCon]) {
    const otro = POR_ID[mov.compararCon];
    fant = muestra(otro, Math.max(otro.t0, Math.min(otro.t1, estado.t)));
  }
  escena.setFantasma(fant);
  if (escena.listo() && (!estado.playing || estado._gesto !== mov.id)) {
    escena.ponerTiempo(mov, estado.t);
    estado._gesto = mov.id;
  }
  const met = estado.metrica;
  const lectura = $("lectura");
  if (!met) {
    lectura.hidden = true;
    escena.setEtiqueta("", "", "");
  } else {
    lectura.hidden = false;
    const valor = escena.medir(met.id);
    const numero = coma(valor, met.unidad === "m/s" ? 1 : 1) + (met.unidad === "°" ? "°" : "");
    $("lecTitulo").textContent = met.titulo;
    $("lecNum").textContent = numero;
    $("lecUnidad").textContent = met.unidad === "°" ? "" : met.unidad;
    $("lecFase").textContent = fase ? fase.nombre : "";
    escena.setEtiqueta(met.titulo.toUpperCase(), met.unidad === "cm" ? `${numero} cm` : numero, fase ? fase.nombre.toUpperCase() : "");
    const ref = met.ref ? met.ref(mov) : null;
    $("lecRef").textContent = ref && ref.texto ? ref.texto : "";
    let delta = "";
    if (mov.id === "saque_banda" && met.id === "angulo_salida" && Number.isFinite(valor)) {
      delta = `${textoDelta(valor, 30, "°")}  vs 30° óptimo`;
    }
    $("lecDelta").textContent = delta;
    if (forzarCamara) {
      escena.mirar(met.vista, encuadre(met), 1200);
    }
  }
  const origen = $("origen");
  if (origen) origen.textContent = escena.listo() ? escena.origen() : "";
  $("tAhora").textContent = coma(estado.t, 2) + " s";
  const rango = $("tiempo");
  rango.min = String(mov.t0);
  rango.max = String(mov.t1);
  rango.value = String(estado.t);
  dibujarGrafica();
  sincronizarVideo();
}

function dibujarGrafica() {
  const cv = $("grafica");
  const ctx = cv.getContext("2d");
  const w = cv.width = cv.clientWidth * 2;
  const h = cv.height = cv.clientHeight * 2;
  ctx.clearRect(0, 0, w, h);
  const met = estado.metrica;
  if (!met || !escena.listo()) return;
  const vals = escena.curva(met.id, estado.mov);
  if (!vals || vals.length < 2) return;
  const finitos = vals.filter((v) => Number.isFinite(v));
  if (!finitos.length) return;
  let lo = Math.min(...finitos);
  let hi = Math.max(...finitos);
  if (hi - lo < 1e-3) { lo -= 1; hi += 1; }
  const pad = 8;
  ctx.beginPath();
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  vals.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - lo) / (hi - lo)) * (h - pad * 2);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = "#ff3b3b";
  ctx.lineWidth = 3;
  ctx.stroke();
  const u = (estado.t - estado.mov.t0) / (estado.mov.t1 - estado.mov.t0);
  const x = pad + u * (w - pad * 2);
  ctx.beginPath();
  ctx.strokeStyle = "#ff3b3b";
  ctx.moveTo(x, 4);
  ctx.lineTo(x, h - 4);
  ctx.stroke();
}

function sincronizarVideo() {
  const video = $("video");
  if (video.hidden || !video.src || !$("vidSinc").checked) return;
  const impacto = Number($("vidImpacto").value) || 0;
  const escala = Number($("vidEscala").value) || 1;
  const destino = impacto + estado.t * escala;
  if (Number.isFinite(destino) && Math.abs(video.currentTime - destino) > 0.05) {
    const dur = video.duration;
    if (!dur || (destino >= 0 && destino <= dur)) video.currentTime = Math.max(0, destino);
  }
}

function loop(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000);
  ultimo = ahora;
  if (escena.listo() && estado._gesto !== estado.mov.id) {
    refrescar(false);
  } else if (estado.playing && escena.listo()) {
    estado.t = escena.avanzar(estado.mov, dt * estado.vel);
    estado._gesto = estado.mov.id;
    if (estado.t > estado.mov.t1) {
      estado.t = estado.mov.t0;
      escena.ponerTiempo(estado.mov, estado.t);
    }
    refrescar(false);
  }
  escena.frame(ahora);
  requestAnimationFrame(loop);
}

function camaraDelGesto() {
  if (estado.metrica) return;
  if (estado.mov.id === "pase_interior") escena.setCam(-22, 46, 4.8);
  else if (estado.mov.id === "saque_banda") escena.setCam(-78, 8, 5.3);
  else if (estado.mov.id === "cabezazo_defensivo" || estado.mov.id === "cabezazo_ofensivo") escena.setCam(-72, 8, 5.8);
  else escena.setCam(-68, 8, 7.35);
}

function aplicarQuery() {
  const q = new URLSearchParams(location.search);
  if (q.get("mov") && POR_ID[q.get("mov")]) estado.mov = POR_ID[q.get("mov")];
  if (q.get("capa")) estado.capa = q.get("capa");
  if (q.get("t")) estado.t = Number(q.get("t"));
  if (q.get("cromo") === "0") document.body.classList.add("cromo-off");
  if (q.get("comparar") === "0") {
    estado.comparar = false;
    $("comparar").checked = false;
  }
  pintarMenu();
  escena.setCapa(estado.capa);
  document.querySelectorAll("#capas button").forEach((b) => b.classList.toggle("activa", b.dataset.capa === estado.capa));
  cintas();
  if (q.get("metrica")) elegirMetrica(q.get("metrica"));
  else {
    estado.playing = q.get("play") !== "0";
    $("play").textContent = estado.playing ? "Pausa" : "Reproducir";
    camaraDelGesto();
    refrescar(false);
  }
  $("resumen").textContent = (esAproximado(estado.mov.id) ? "Aproximado, no hay mocap libre de este gesto. " : "") + estado.mov.resumen;
  const origen = $("origen");
  if (origen) origen.textContent = escena.origen();
}

$("mov").addEventListener("change", () => {
  estado.mov = POR_ID[$("mov").value];
  estado.t = 0;
  estado.metrica = null;
  escena.setMetrica(null);
  $("resumen").textContent = (esAproximado(estado.mov.id) ? "Aproximado, no hay mocap libre de este gesto. " : "") + estado.mov.resumen;
  pintarMenu();
  cintas();
  estado.playing = true;
  $("play").textContent = "Pausa";
  camaraDelGesto();
  refrescar(false);
});
$("play").addEventListener("click", () => {
  estado.playing = !estado.playing;
  $("play").textContent = estado.playing ? "Pausa" : "Reproducir";
});
$("lento").addEventListener("click", () => {
  estado.vel = estado.vel === 1 ? 0.35 : 1;
  $("lento").textContent = estado.vel === 1 ? "0,35×" : "1×";
  $("lento").classList.toggle("activa", estado.vel < 1);
});
$("tiempo").addEventListener("input", () => {
  estado.playing = false;
  estado.t = Number($("tiempo").value);
  $("play").textContent = "Reproducir";
  refrescar(false);
});
$("comparar").addEventListener("change", () => {
  estado.comparar = $("comparar").checked;
  refrescar(false);
});
document.querySelectorAll("#capas button").forEach((b) => b.addEventListener("click", () => {
  estado.capa = b.dataset.capa;
  escena.setCapa(estado.capa);
  document.querySelectorAll("#capas button").forEach((x) => x.classList.toggle("activa", x === b));
}));
$("vidToggle").addEventListener("click", () => {
  const panel = $("colVideo");
  panel.hidden = !panel.hidden;
  $("video").hidden = panel.hidden;
  requestAnimationFrame(() => escena.resize());
});
$("vidArchivo").addEventListener("change", () => {
  const f = $("vidArchivo").files && $("vidArchivo").files[0];
  if (!f) return;
  $("video").src = URL.createObjectURL(f);
  $("colVideo").hidden = false;
  $("video").hidden = false;
  escena.resize();
});
$("vidUrl").addEventListener("change", () => {
  const url = $("vidUrl").value.trim();
  if (!url) return;
  $("video").src = url;
  $("colVideo").hidden = false;
  $("video").hidden = false;
  escena.resize();
});
window.addEventListener("resize", () => escena.resize());

window.__futbol = {
  get listo() { return escena.listo(); },
  get fps() { return escena.fps(); },
  get mov() { return estado.mov.id; },
  get t() { return estado.t; },
  get metrica() { return estado.metrica && estado.metrica.id; },
  RADIO_BALON,
  ir(id, t) {
    if (POR_ID[id]) { estado.mov = POR_ID[id]; pintarMenu(); cintas(); }
    if (Number.isFinite(t)) estado.t = t;
    estado.playing = false;
    refrescar(false);
  },
  cam(az, el, dist) { escena.setCam(az, el, dist); escena.frame(performance.now()); },
  ciclo(nombre, t) {
    estado.playing = false;
    escena.ciclo(nombre, t);
    escena.frame(performance.now());
  },
  medir(id) { return escena.medir(id); },
  punto(nombre) { return escena.punto(nombre); },
  balon() { return escena.balon(); },
};

aplicarQuery();
requestAnimationFrame(loop);
