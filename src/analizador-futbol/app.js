// Analizador de fútbol: captura, pose, métricas, reproductor y exportación. Todo en el navegador.
import { ALTURA_DEFECTO_M, FPS_DEFECTO, GESTOS, TOPE_ARCHIVO_S, TOPE_CAPTURA_S, gestoPorId } from "./constantes.js";
import { FiltroPose } from "./oneeuro.js";
import { analizarClip } from "./metricas.js";
import { paqueteJson, tablaCsv, textoJson } from "./exportar.js";
import { cargarPose, detectarClip } from "./pose.js";
import { crearCaptura, entornoCaptura, mensajeErrorCaptura } from "./captura.js";
import { generarClipDemo } from "./demo.js";
import { resolverDuracion } from "./duracion.js";
import { dibujarOverlay } from "./overlay.js";
import { cuadroDesdeClic, dibujarGrafica } from "./graficas.js";

const $ = (s) => document.querySelector(s);

const st = {
  fuente: null,
  url: null,
  blob: null,
  analisis: null,
  landmarks: null,
  i: 0,
  play: false,
  vel: 1,
  raf: 0,
  cancelar: false,
  analizando: false,
  capas: { esqueleto: true, angulos: true, trayectoria: true },
  captura: null,
  duracion: 0,
  grabadoSeg: 0,
};

function fmt(x, d = 1) {
  if (!Number.isFinite(x)) return "—";
  return x.toFixed(d).replace(".", ",");
}

function setEstado(txt, tipo = "") {
  const el = $("#estado");
  el.textContent = txt;
  el.dataset.tipo = tipo;
}

function progresoCarga(p) {
  $("#barraCarga").hidden = false;
  $("#barraCarga").value = p.pct ?? 0;
  $("#txtCarga").textContent = p.texto || "";
}

function progresoAnalisis(p) {
  $("#barraAnalisis").hidden = false;
  $("#barraAnalisis").value = p.pct ?? 0;
  $("#txtAnalisis").textContent = p.n ? `Cuadro ${p.i} / ${p.n}` : "";
}

function revocar() {
  if (st.url) URL.revokeObjectURL(st.url);
  st.url = null;
}

function videoListo() {
  const v = $("#video");
  return new Promise((ok, mal) => {
    if (v.readyState >= 1) { ok(); return; }
    const t = setTimeout(() => mal(new Error("El video tardó demasiado en abrir.")), 12000);
    v.addEventListener("loadedmetadata", () => { clearTimeout(t); ok(); }, { once: true });
    v.addEventListener("error", () => { clearTimeout(t); mal(new Error("Este navegador no puede reproducir ese archivo. Prueba MP4, MOV o WebM.")); }, { once: true });
  });
}

async function usarBlob(blob, { nombre, fuente, duracionHint = 0 }) {
  revocar();
  st.blob = blob;
  st.fuente = fuente;
  st.analisis = null;
  st.landmarks = null;
  st.url = URL.createObjectURL(blob);
  const v = $("#video");
  v.srcObject = null;
  v.src = st.url;
  v.muted = true;
  await videoListo();
  const dur = await resolverDuracion(v, duracionHint);
  st.duracion = dur;
  $("#ini").value = "0";
  $("#fin").value = Math.min(dur, TOPE_ARCHIVO_S).toFixed(2);
  $("#infoVideo").textContent = `${nombre} · ${fmt(dur, 2)} s · ${v.videoWidth}×${v.videoHeight}`;
  $("#btnAnalizar").disabled = false;
  $("#escena").classList.add("con-video");
  $("#panelResultado").hidden = true;
  setEstado("Video listo. Ajusta el recorte si hace falta y pulsa Analizar.");
  dibujar();
}

async function usarArchivo(file) {
  if (!file) return;
  const ok = /\.(mp4|mov|webm)$/i.test(file.name) || /video\/(mp4|quicktime|webm)/.test(file.type);
  if (!ok) {
    setEstado("Formato no admitido. Usa .mp4, .mov o .webm.", "error");
    return;
  }
  await usarBlob(file, { nombre: file.name, fuente: "archivo" });
}

function pintarResumen() {
  const caja = $("#tarjetas");
  if (!st.analisis) { caja.innerHTML = ""; return; }
  const r = st.analisis.resumen;
  const gesto = gestoPorId($("#gesto").value);
  const ladoG = r.pie_golpeo === "der" ? "derecho" : "izquierdo";
  const ladoA = r.pie_apoyo === "der" ? "derecho" : "izquierdo";
  const items = [
    ["Gesto", gesto.nombre, ""],
    ["Cobertura de pose", `${fmt(r.cobertura_pct, 0)} %`, `${r.n_con_pose} / ${r.n_cuadros} cuadros`],
    ["Pico vel. pie de golpeo", `${fmt(r.pico_vel_golpeo_px_s.valor, 0)} px/s`, `≈ ${fmt(r.pico_vel_golpeo_m_s.valor, 2)} m/s (aprox.)`],
    ["Rodilla de golpeo (mín.)", `${fmt(r.min_rodilla_golpeo.valor, 1)}°`, `pie ${ladoG} · t=${fmt(r.min_rodilla_golpeo.t, 2)} s`],
    ["Cadera de golpeo (mín.)", `${fmt(r.min_cadera_golpeo.valor, 1)}°`, `t=${fmt(r.min_cadera_golpeo.t, 2)} s`],
    ["Tronco (máx. |inclinación|)", `${fmt(r.pico_tronco_abs.valor, 1)}°`, `t=${fmt(r.pico_tronco_abs.t, 2)} s`],
    ["Estabilidad pie de apoyo", `${fmt(r.estabilidad_apoyo, 0)} / 100`, `pie ${ladoA}`],
    ["Talla en imagen", `${fmt(r.talla_px, 0)} px`, `altura ${fmt(r.altura_m, 2)} m`],
  ];
  caja.innerHTML = items.map(([k, v, s]) =>
    `<article class="tarjeta"><small>${k}</small><b>${v}</b><span>${s}</span></article>`).join("");
}

function dibujarGraficas() {
  if (!st.analisis) return;
  const s = st.analisis.series;
  dibujarGrafica($("#gAngulos"), [
    { nombre: "Rod. izq", valores: s.rodilla_izq, color: "#7ec8ff" },
    { nombre: "Rod. der", valores: s.rodilla_der, color: "#ff6b6b" },
    { nombre: "Cad. izq", valores: s.cadera_izq, color: "#9ad0a8" },
    { nombre: "Cad. der", valores: s.cadera_der, color: "#f0c36a" },
    { nombre: "Tronco", valores: s.tronco, color: "#e4f53b" },
  ], st.i, { dec: 0 });
  dibujarGrafica($("#gVel"), [
    { nombre: "Vel. pie golpeo (px/s)", valores: s.vel_pie_golpeo_px_s, color: "#ff3b3b" },
    { nombre: "Vel. aprox (m/s ×100)", valores: s.vel_pie_golpeo_m_s.map((v) => (Number.isFinite(v) ? v * 100 : NaN)), color: "#c9a0ff" },
  ], st.i, { dec: 0 });
}

function dibujar() {
  const v = $("#video");
  const canvas = $("#overlay");
  const cuadro = st.landmarks ? { landmarks: st.landmarks[st.i] } : null;
  if (st.analisis) st.analisis._landmarks = st.landmarks;
  dibujarOverlay(canvas, v, cuadro, st.analisis, st.i, st.capas);
  if (st.analisis) {
    const f = st.analisis.filas[st.i];
    $("#tAhora").textContent = `${fmt(f?.t ?? v.currentTime, 2)} s · cuadro ${st.i + 1}/${st.analisis.filas.length}`;
    $("#barraTiempo").max = String(Math.max(0, st.analisis.filas.length - 1));
    $("#barraTiempo").value = String(st.i);
    $("#lectura").hidden = false;
    $("#lecVel").textContent = fmt(f?.vel_pie_golpeo_px_s, 0);
    $("#lecAng").textContent = Number.isFinite(f?.rodilla_der) ? `${fmt(f.rodilla_der, 0)}°` : "—";
    dibujarGraficas();
  } else {
    $("#tAhora").textContent = v.duration ? `${fmt(v.currentTime, 2)} s` : "0,00 s";
  }
}

async function irACuadro(i) {
  if (!st.analisis) return;
  const n = st.analisis.filas.length;
  st.i = Math.max(0, Math.min(n - 1, i));
  const t = st.analisis.filas[st.i].t;
  const v = $("#video");
  if (Math.abs(v.currentTime - t) > 0.001) {
    await new Promise((ok) => {
      const h = () => { v.removeEventListener("seeked", h); ok(); };
      v.addEventListener("seeked", h);
      setTimeout(h, 800);
      v.currentTime = t;
    });
  }
  dibujar();
}

function pausar() {
  st.play = false;
  $("#btnPlay").textContent = "Play";
  $("#video").pause();
  if (st.raf) cancelAnimationFrame(st.raf);
  st.raf = 0;
}

function buclePlay() {
  if (!st.play || !st.analisis) return;
  const v = $("#video");
  const t = v.currentTime;
  let i = st.i;
  while (i < st.analisis.filas.length - 1 && st.analisis.filas[i + 1].t <= t + 1e-3) i++;
  st.i = i;
  dibujar();
  if (v.ended || st.i >= st.analisis.filas.length - 1) { pausar(); return; }
  st.raf = requestAnimationFrame(buclePlay);
}

async function alternarPlay() {
  if (!st.analisis) {
    const v = $("#video");
    if (v.paused) { await v.play(); $("#btnPlay").textContent = "Pausa"; }
    else { v.pause(); $("#btnPlay").textContent = "Play"; }
    return;
  }
  if (st.play) { pausar(); return; }
  st.play = true;
  $("#btnPlay").textContent = "Pausa";
  const v = $("#video");
  v.playbackRate = st.vel;
  if (st.i >= st.analisis.filas.length - 1) await irACuadro(0);
  await v.play();
  st.raf = requestAnimationFrame(buclePlay);
}

async function analizar() {
  const v = $("#video");
  if (!v.src && !st.blob) {
    setEstado("Carga un video, graba una jugada o prueba el clip demo.", "error");
    return;
  }
  if (st.captura?.grabando) {
    setEstado("Detén la grabación antes de analizar.", "error");
    return;
  }
  st.analizando = true;
  st.cancelar = false;
  $("#btnAnalizar").disabled = true;
  $("#btnCancelar").hidden = false;
  $("#btnCancelar").disabled = false;
  pausar();
  try {
    const modelo = $("#modelo").value;
    const fps = Number($("#fps").value) || FPS_DEFECTO;
    const alturaM = Number($("#altura").value) || ALTURA_DEFECTO_M;
    const ini = Math.max(0, Number($("#ini").value) || 0);
    const dur = st.duracion || await resolverDuracion(v, 0);
    let fin = Number($("#fin").value);
    if (!Number.isFinite(fin) || fin <= ini) fin = dur;
    fin = Math.min(fin, ini + TOPE_ARCHIVO_S, dur);
    $("#barraAnalisis").hidden = false;
    $("#barraAnalisis").value = 0;
    $("#txtAnalisis").textContent = "Preparando cuadros…";

    const { pose, delegado, origen } = await cargarPose({ modelo, onProgress: progresoCarga });
    setEstado(`Analizando a ${fps} fps (${delegado}, ${origen})…`);
    const crudo = await detectarClip(v, pose, {
      fps, ini, fin,
      cancelar: () => st.cancelar,
      onProgress: progresoAnalisis,
    });

    const filtro = new FiltroPose(33, { freq: fps, minCutoff: 1.2, beta: 0.02, dCutoff: 1 });
    const landmarks = crudo.cuadros.map((c) => (c.landmarks ? filtro.aplicar(c.landmarks, c.t) : null));
    const cuadros = crudo.cuadros.map((c, i) => ({ t: c.t, landmarks: landmarks[i] }));
    const analisis = analizarClip(cuadros, {
      ancho: crudo.ancho, alto: crudo.alto, alturaM,
    });
    st.landmarks = landmarks;
    st.analisis = analisis;
    st.i = 0;
    $("#panelResultado").hidden = false;
    $("#btnCsv").disabled = false;
    $("#btnJson").disabled = false;
    $("#btnPlay").disabled = false;
    pintarResumen();
    await irACuadro(0);
    const cob = analisis.resumen.cobertura_pct;
    setEstado(cob < 25
      ? `Análisis listo, pero la pose solo cubre el ${fmt(cob, 0)} %. Prueba un plano donde se vea el cuerpo entero.`
      : `Análisis listo · cobertura ${fmt(cob, 0)} % · pie de golpeo ${analisis.resumen.pie_golpeo === "der" ? "derecho" : "izquierdo"}.`);
  } catch (e) {
    if (e.cancelado) setEstado("Análisis cancelado.");
    else setEstado(e.message || String(e), "error");
  } finally {
    st.analizando = false;
    $("#btnAnalizar").disabled = !st.blob && !$("#video").src;
    $("#btnCancelar").hidden = true;
  }
}

function descargar(nombre, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function metadatos() {
  const v = $("#video");
  return {
    gesto: $("#gesto").value,
    fps: Number($("#fps").value) || FPS_DEFECTO,
    altura_m: Number($("#altura").value) || ALTURA_DEFECTO_M,
    modelo: $("#modelo").value,
    fuente: st.fuente,
    ancho: v.videoWidth,
    alto: v.videoHeight,
    inicio_s: Number($("#ini").value) || 0,
    fin_s: Number($("#fin").value) || v.duration,
    generado: new Date().toISOString(),
  };
}

function exportarCsv() {
  if (!st.analisis) return;
  const csv = tablaCsv(st.analisis, {
    gesto: gestoPorId($("#gesto").value).nombre,
    cobertura_pct: st.analisis.resumen.cobertura_pct.toFixed(1),
    aviso: "velocidad m/s aproximada sin calibracion de cancha",
  });
  descargar("analisis-futbol.csv", csv, "text/csv;charset=utf-8");
}

function exportarJson() {
  if (!st.analisis) return;
  const pack = paqueteJson({
    analisis: st.analisis,
    metadatos: metadatos(),
    landmarks: st.landmarks,
  });
  descargar("analisis-futbol.json", textoJson(pack), "application/json");
}

async function compartirPestana() {
  const env = entornoCaptura();
  if (!env.api) {
    setEstado("Este navegador no permite capturar pestaña. Sube un archivo de video.", "error");
    return;
  }
  try {
    setEstado("Elige la pestaña de YouTube (no esta) y acepta compartir.");
    await st.captura.compartir();
    $("#escena").classList.add("en-vivo");
    $("#btnGrabar").disabled = false;
    $("#btnDetenerCap").disabled = true;
    $("#infoVideo").textContent = "Vista previa en vivo de la pestaña compartida.";
    setEstado("Vista previa lista. Pon Play en YouTube y pulsa Grabar jugada.");
    dibujar();
  } catch (e) {
    setEstado(mensajeErrorCaptura(e), "error");
  }
}

function iniciarGrabacion() {
  try {
    $("#cronometro").hidden = false;
    $("#cronometro").textContent = "0,0 s";
    st.captura.iniciarGrabacion({
      topeSeg: TOPE_CAPTURA_S,
      onTick: (s) => { st.grabadoSeg = s; $("#cronometro").textContent = `${fmt(s, 1)} s / ${TOPE_CAPTURA_S} s`; },
      onTope: () => { detenerYAnalizar(); },
    });
    $("#btnGrabar").disabled = true;
    $("#btnDetenerCap").disabled = false;
    setEstado("Grabando… máximo 30 s.");
  } catch (e) {
    setEstado(e.message, "error");
  }
}

async function detenerYAnalizar() {
  if (!st.captura?.grabando) return;
  $("#btnDetenerCap").disabled = true;
  const blob = await st.captura.detenerGrabacion();
  $("#cronometro").hidden = true;
  $("#escena").classList.remove("en-vivo");
  st.captura.soltar();
  $("#btnGrabar").disabled = true;
  if (!blob || blob.size < 1000) {
    setEstado("La grabación quedó vacía. Vuelve a compartir la pestaña.", "error");
    return;
  }
  await usarBlob(blob, { nombre: "captura-pestana.webm", fuente: "captura", duracionHint: st.grabadoSeg || TOPE_CAPTURA_S });
  await analizar();
}

async function probarDemo() {
  try {
    setEstado("Generando clip de demostración…");
    $("#btnDemo").disabled = true;
    const { blob, duracion } = await generarClipDemo();
    await usarBlob(blob, { nombre: "demo-pase-sintetico.webm", fuente: "demo", duracionHint: duracion });
    $("#gesto").value = "pase_borde_interno";
    await analizar();
  } catch (e) {
    setEstado(e.message || String(e), "error");
  } finally {
    $("#btnDemo").disabled = false;
  }
}

function enlazar() {
  const env = entornoCaptura();
  st.captura = crearCaptura($("#video"));
  if (!env.api || env.movil) {
    $("#avisoCaptura").hidden = false;
    $("#avisoCaptura").textContent = env.movil
      ? "En el celular casi nunca se puede capturar otra pestaña. Sube el video desde la galería o usa el clip demo."
      : "Este navegador no soporta getDisplayMedia. Deja lista la subida de archivo.";
    $("#btnCompartir").disabled = !env.api;
  }

  $("#btnCompartir").onclick = () => compartirPestana();
  $("#btnGrabar").onclick = () => iniciarGrabacion();
  $("#btnDetenerCap").onclick = () => detenerYAnalizar();
  $("#btnDemo").onclick = () => probarDemo();
  $("#btnAnalizar").onclick = () => analizar();
  $("#btnCancelar").onclick = () => { st.cancelar = true; };
  $("#btnPlay").onclick = () => alternarPlay();
  $("#btnMenos").onclick = () => irACuadro(st.i - 1);
  $("#btnMas").onclick = () => irACuadro(st.i + 1);
  $("#btnCsv").onclick = () => exportarCsv();
  $("#btnJson").onclick = () => exportarJson();

  $("#arch").onchange = (e) => usarArchivo(e.target.files[0]);
  const zona = $("#zonaDrop");
  zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("activa"); });
  zona.addEventListener("dragleave", () => zona.classList.remove("activa"));
  zona.addEventListener("drop", (e) => {
    e.preventDefault();
    zona.classList.remove("activa");
    usarArchivo(e.dataTransfer.files[0]);
  });

  $("#barraTiempo").oninput = () => irACuadro(Number($("#barraTiempo").value));
  for (const b of document.querySelectorAll("[data-vel]")) {
    b.onclick = () => {
      st.vel = Number(b.dataset.vel);
      $("#video").playbackRate = st.vel;
      document.querySelectorAll("[data-vel]").forEach((x) => x.classList.toggle("activa", x === b));
    };
  }
  for (const c of document.querySelectorAll("[data-capa]")) {
    c.onclick = () => {
      const k = c.dataset.capa;
      st.capas[k] = !st.capas[k];
      c.classList.toggle("activa", st.capas[k]);
      dibujar();
    };
  }
  $("#gAngulos").onclick = (ev) => irACuadro(cuadroDesdeClic($("#gAngulos"), ev));
  $("#gVel").onclick = (ev) => irACuadro(cuadroDesdeClic($("#gVel"), ev));
  $("#gesto").onchange = () => pintarResumen();
  $("#modelo").onchange = () => { setEstado("El modelo se recargará en el próximo análisis."); };

  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input, select, textarea")) return;
    if (e.code === "Space") { e.preventDefault(); alternarPlay(); }
    if (e.code === "ArrowLeft") { e.preventDefault(); irACuadro(st.i - 1); }
    if (e.code === "ArrowRight") { e.preventDefault(); irACuadro(st.i + 1); }
  });
  window.addEventListener("resize", () => dibujar());
  $("#video").addEventListener("loadeddata", () => dibujar());
}

function iniciar() {
  const sel = $("#gesto");
  sel.innerHTML = GESTOS.map((g) => `<option value="${g.id}">${g.nombre}</option>`).join("");
  enlazar();
  window.__af = {
    listo: true,
    st,
    analizar,
    probarDemo,
    usarArchivo,
    exportarCsv,
    exportarJson,
    irACuadro,
    csv: () => (st.analisis ? tablaCsv(st.analisis) : ""),
    json: () => (st.analisis ? paqueteJson({ analisis: st.analisis, metadatos: metadatos(), landmarks: st.landmarks }) : null),
  };
}

iniciar();
