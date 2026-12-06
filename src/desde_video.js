// v1.0 · modo «Desde video»: un video (enlace bajado con yt-dlp en el servidor local, archivo local, o captura de
// pestaña en la versión web) → MediaPipe Pose
// (worldLandmarks 3D) → retargeting a los grados de libertad del simulador → maniquí, anatomía y jugador vestido, lado a lado con el
// video. TODO ES APROXIMADO (pose monocular); ver el aviso de la página y src/retarget.js.
import * as THREE from "three";
import { Escena } from "./escena.js";
import { Anatomia } from "./anatomia.js";
import { Jugador } from "./jugador.js";
import { HUESOS, MP } from "./esqueleto.js";
import { EJEMPLO } from "./video.js";
import { retargetear, poseEn, puntosEnModelo, candidatosGolpe } from "./retarget.js";
import { entornoCaptura, enlaceYouTube, abrirEnPestana, mensajeErrorMedios, crearRecorte, marcoVideo, dibujarEsqueleto, crearGrabador } from "./captura_pestana.js";

const $ = (s) => document.querySelector(s);
const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace(".", ",") : "—");
const VER_MP = "1.2.3";
const CDN = { lib: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/vision_bundle.mjs`, wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/wasm`,
  modelo: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task" };
const LOCAL = { lib: "vendor/tasks-vision/vision_bundle.mjs", wasm: "vendor/tasks-vision/wasm", modelo: "modelos/pose_landmarker_full.task" };
const CONEX_2D = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32], [16, 20], [16, 18], [18, 20], [15, 19], [15, 17], [17, 19]];

const st = { servidor: false, ytdlp: null, video: null, origen: null, crudo: null, anim: null, play: false, golpes: [], pose: null, anatomia: null, jugador: null, grabando: false, muestrasPose: 0, intentosPose: 0, cuadrosCap: [], errorCaptura: null, entorno: null, grabador: null, recorte: null, urlCaptura: null, youtubeId: null };
let E, lineasPuntos;
window.__dv = { st, listo: false, estadoCaptura, dofEn, movimiento };

async function iniciar() {
  E = new Escena($("#vista3d")); window.__dv.E = E; window.__dv.centroModelo = () => centroModelo();
  for (const n of ["bola", "fuerzas", "cadena", "estela", "trayectorias", "angulos", "huesos", "musculos", "captura"]) if (E.grupos[n]) E.grupos[n].visible = false;
  if (E.normalFlecha) E.normalFlecha.visible = false;
  verVista("lateral", false);
  // puntos detectados (naranja) sobre el modelo
  lineasPuntos = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ff9800", depthTest: false, transparent: true, opacity: 0.95 }));
  lineasPuntos.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(HUESOS.length * 6), 3)); lineasPuntos.renderOrder = 10; lineasPuntos.visible = false;
  E.scene.add(lineasPuntos);
  conectar();
  await revisarServidor();
  const bucle = () => { if (st.play && st.anim) { const v = st.video; const ini = Number($("#dvIni").value), fin = Number($("#dvFin").value); if ($("#dvBucle").checked && (v.currentTime >= fin - 1e-3 || v.ended)) { v.currentTime = ini; if (v.paused) v.play(); } else if (v.currentTime >= fin) pausar(); dibujar(v.currentTime); } E.render(); requestAnimationFrame(bucle); };
  requestAnimationFrame(bucle);
  aplicarCapas();
  const q = new URLSearchParams(location.search);
  if (q.get("ejemplo")) await cargarEjemplo();
  if (q.get("enlace")) { $("#dvEnlace").value = q.get("enlace"); if (st.servidor) await bajarEnlace(); else $("#dvEstadoCap").textContent = "Enlace listo. Pulsa «Abrir en otra pestaña» y, cuando se vea el video, «Compartir pestaña»."; }
  if (st.video?.src && !(st.video.readyState >= 1)) await new Promise((ok) => st.video.addEventListener("loadedmetadata", () => setTimeout(ok, 0), { once: true })); // que «loadedmetadata» no pise ini/fin de la URL
  for (const [k, id] of [["camara", "#dvCamara"], ["fps", "#dvFps"], ["ini", "#dvIni"], ["fin", "#dvFin"]]) if (q.get(k)) $(id).value = q.get(k);
  if (q.get("zurdo")) $("#dvZurdo").checked = true;
  if (q.get("capas")) { const on = new Set(q.get("capas").split(",")); for (const c of document.querySelectorAll("[id^=dc_]")) c.checked = on.has(c.id.slice(3)); aplicarCapas(); }
  if (q.get("vista")) verVista(q.get("vista"), false);
  window.__dv.listo = true;
  if (q.get("detectar") && st.video?.src) await detectar();
}

// v1.0: las vistas de Escena apuntan al origen; aquí se centran en el modelo (mediana de la raíz en el tramo) y se alejan
// si el panel 3D es angosto, para que el cuerpo entero quepa.
let vistaActual = "lateral";
function centroModelo() {
  const c = st.anim?.cuadros; if (!c?.length) return new THREE.Vector3();
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
  const cen = (q) => { const P = q.kin?.P, n = ["cadera_der", "cadera_izq", "tobillo_der", "tobillo_izq"].filter((k) => P?.[k]); if (!n.length) return q.opts.raiz; const v = new THREE.Vector3(); for (const k of n) v.add(P[k]); return v.multiplyScalar(1 / n.length); };
  const cs = c.map(cen); // centro real del cuerpo dibujado (caderas y tobillos de la cinemática), no solo la raíz
  return new THREE.Vector3(med(cs.map((v) => v.x)) + 0.2, 0, med(cs.map((v) => v.z)) + 0.2);
}
function verVista(nombre, animar = true) {
  vistaActual = nombre;
  const p0 = E.camara.position.clone(), t0 = E.controles.target.clone();
  E.vista(nombre, false);
  const c = centroModelo(); const T = E.controles.target.clone().add(c), D = E.camara.position.clone().add(c);
  const asp = E.camara.aspect || 1; const k = asp < 1.3 ? Math.min(1.6, 1.3 / asp) : 1;
  D.sub(T).multiplyScalar(k).add(T);
  if (!animar) { E.camara.position.copy(D); E.controles.target.copy(T); E.controles.update(); return; }
  E.camara.position.copy(p0); E.controles.target.copy(t0);
  const ini = performance.now();
  const paso = () => { const u = Math.min(1, (performance.now() - ini) / 600), e = u * u * (3 - 2 * u); E.camara.position.lerpVectors(p0, D, e); E.controles.target.lerpVectors(t0, T, e); if (u < 1) requestAnimationFrame(paso); };
  paso();
}

const LEGAL_PAGINA = "En esta página el enlace de YouTube no se baja: se abre en otra pestaña y compartes esa pestaña. Uso personal: respeta los términos de YouTube y los derechos del autor; no publiques el video ni el resultado sin permiso.";
const LEGAL_SERVIDOR = "Los enlaces se bajan con yt-dlp a una carpeta temporal de tu computador (≤720p, sin audio) y se borran al cerrar la ventana del servidor. Uso personal: respeta los términos de YouTube/Instagram y los derechos del autor; no publiques el video ni el resultado sin permiso. Instagram suele pedir sesión: si falla, guarda el video y usa «Archivo local». También puedes capturar la pestaña sin bajar el video.";

function textoAlternativa(e) {
  if (!e.seguro) return "Para compartir la pestaña la página tiene que abrirse por https o con el servidor local. Con doble clic usa «Archivo local…».";
  if (e.ios) return "<b>En el iPhone no se puede compartir la pestaña</b> desde el navegador. Abre YouTube, graba el golpe con la grabación de pantalla del Centro de control (o guarda el video) y pulsa <b>Archivo local…</b> para elegirlo en Fotos.";
  if (!e.api) return "<b>Este navegador no puede compartir la pestaña.</b> Abre YouTube y, si el teléfono lo permite, graba la pantalla (en Android, la grabación de pantalla del sistema). Luego pulsa <b>Archivo local…</b> y elige el clip en la galería. También vale un video que ya tengas guardado.";
  return "";
}

function aplicarEntorno() {
  const e = entornoCaptura();
  st.entorno = e;
  const alt = textoAlternativa(e);
  const muestra = e.seguro && e.api && !e.ios;
  const cap = $("#dvCaptura"), altBox = $("#dvAlternativa");
  if (cap) cap.hidden = !muestra;
  if (altBox) { altBox.hidden = !alt; if (alt) $("#dvTextoAlternativa").innerHTML = alt; }
  const nota = $("#dvNotaAndroid");
  if (nota) nota.hidden = !(muestra && e.android);
  const abrir = $("#dvAbrir");
  if (abrir) abrir.hidden = !muestra;
}

async function revisarServidor() {
  aplicarEntorno();
  if (!location.protocol.startsWith("http")) {
    $("#dvServidor").textContent = "Abierto con doble clic (file://): sin enlaces ni captura de pestaña. Usa «Archivo local» o abre la versión web.";
    $("#dvBajar").hidden = true;
    $("#dvLegal").textContent = "Con doble clic solo se abren archivos de tu equipo. La captura de pestaña necesita https (GitHub Pages) o el servidor local.";
    return;
  }
  try { const r = await (await fetch("api/estado")).json(); st.servidor = !!r.servidor; st.ytdlp = r.ytdlp; } catch { st.servidor = false; }
  $("#dvBajar").hidden = !st.servidor;
  $("#dvBajar").disabled = !(st.servidor && st.ytdlp);
  $("#dvEnlace").placeholder = st.servidor ? "Enlace de YouTube o Instagram" : "Enlace de YouTube";
  if (st.servidor) {
    $("#dvServidor").textContent = `Servidor local listo · enlaces ${st.ytdlp ? "con yt-dlp " + st.ytdlp : "NO disponibles (falta yt-dlp)"}`;
    $("#dvLegal").textContent = LEGAL_SERVIDOR;
  } else {
    $("#dvServidor").textContent = "Versión web: YouTube se abre en otra pestaña y se comparte. El archivo local también sirve.";
    $("#dvLegal").textContent = LEGAL_PAGINA;
  }
}

function conectar() {
  st.video = $("#dvVideo");
  $("#dvArchivo").onchange = (e) => { const f = e.target.files[0]; if (f) usarVideo(URL.createObjectURL(f), { nombre: f.name, tipo: "archivo local" }); };
  $("#dvEjemplo").onclick = cargarEjemplo;
  $("#dvBajar").onclick = bajarEnlace;
  $("#dvEnlace").onkeydown = (e) => { if (e.key === "Enter") { if (st.servidor && st.ytdlp) bajarEnlace(); else abrirVideo(); } };
  st.grabador = crearGrabador($("#dvPrevia"));
  st.recorte = crearRecorte($("#dvCajaCaptura"), $("#dvPrevia"), $("#dvRecorte"));
  $("#dvAbrir").onclick = abrirVideo;
  $("#dvCompartir").onclick = compartirPestaña;
  $("#dvIniciarCap").onclick = () => { iniciarCaptura().catch((e) => { st.errorCaptura = e.message; $("#dvEstadoCap").innerHTML = `<span class="error-dv">${e.message}</span>`; }); };
  $("#dvDetenerCap").onclick = () => st.grabador?.parar(false);
  $("#dvRecorteTodo").onclick = () => st.recorte?.reset();
  const previa = $("#dvPrevia");
  previa.addEventListener("loadeddata", previaLista);
  previa.addEventListener("resize", previaLista);
  $("#dvMarcarIni").onclick = () => ($("#dvIni").value = st.video.currentTime.toFixed(2));
  $("#dvMarcarFin").onclick = () => ($("#dvFin").value = st.video.currentTime.toFixed(2));
  $("#dvDetectar").onclick = detectar;
  $("#dvPlay").onclick = () => (st.play ? pausar() : reproducir());
  $("#dvVel").onchange = () => (st.video.playbackRate = Number($("#dvVel").value));
  const paso = (s) => { pausar(); const dt = 1 / Number($("#dvFps").value); irA(st.video.currentTime + s * dt); };
  $("#dvAtras").onclick = () => paso(-1); $("#dvAdelante").onclick = () => paso(1);
  $("#dvTiempo").oninput = (e) => { pausar(); irA(Number(e.target.value)); };
  $("#dvSuave").oninput = () => { $("#dvSuaveV").textContent = fmt(Number($("#dvSuave").value), 1); rehacer(); };
  $("#dvGiro").oninput = () => { $("#dvGiroV").textContent = $("#dvGiro").value + "°"; rehacer(); };
  for (const id of ["#dvCamara", "#dvZurdo"]) $(id).onchange = rehacer;
  for (const c of document.querySelectorAll("[id^=dc_]")) c.onchange = aplicarCapas;
  for (const b of document.querySelectorAll("[data-vista]")) b.onclick = () => verVista(b.dataset.vista);
  $("#dvExportar").onclick = exportar;
  st.video.addEventListener("loadedmetadata", () => {
    const v = st.video;
    const dur = v.duration;
    if (!st.origen?.captura && Number.isFinite(dur)) { $("#dvFin").value = Math.min(dur, 6).toFixed(2); $("#dvIni").value = "0"; }
    $("#dvDetectar").disabled = false;
    const durTxt = Number.isFinite(dur) && dur < 1e5 ? `${fmt(dur)} s` : "duración por confirmar";
    $("#dvEstadoVideo").textContent = `${st.origen.nombre} (${st.origen.tipo}) · ${durTxt} · ${v.videoWidth}×${v.videoHeight}`; ajustarLienzo();
  });
  st.video.addEventListener("seeked", () => { if (!st.play && !st.detectando) dibujar(st.video.currentTime); });
  new ResizeObserver(() => { ajustarLienzo(); st.recorte?.colocar(); }).observe($("#dvVideoCol"));
}

function usarVideo(src, origen) {
  pausar(); st.anim = null; st.crudo = null; st.origen = origen; st.video.src = src; st.video.load();
  $("#dvCredito").textContent = origen.credito || ""; $("#dvPlay").disabled = true; $("#dvExportar").disabled = true; $("#dvGolpes").innerHTML = ""; $("#dvCalidad").textContent = "—";
  $("#dvTiempo").disabled = true; lineasPuntos.visible = false;
}
async function cargarEjemplo() {
  usarVideo(EJEMPLO.src, { nombre: "EVD-tenis-003 (recorte)", tipo: "clip de ejemplo CC BY-SA 2.5 CO", credito: EJEMPLO.credito });
  await new Promise((r) => st.video.addEventListener("loadedmetadata", r, { once: true }));
  $("#dvIni").value = "2.4"; $("#dvFin").value = "5.6"; $("#dvCamara").value = "lateral_derecha";
}

async function bajarEnlace() {
  const url = $("#dvEnlace").value.trim(); const out = $("#dvEstadoVideo");
  if (!url) return;
  if (!st.servidor) { out.innerHTML = `<span class="error-dv">Aquí el enlace no se descarga. Pulsa «Abrir en otra pestaña» y luego «Compartir pestaña». En el celular, sube el video con «Archivo local».</span>`; return; }
  out.textContent = "Pidiendo el video…";
  try {
    let r = await (await fetch("api/descargar?url=" + encodeURIComponent(url))).json();
    if (r.error) throw new Error(r.error);
    const id = r.id;
    while (true) {
      await new Promise((ok) => setTimeout(ok, 700));
      r = await (await fetch("api/trabajo?id=" + id)).json();
      if (r.estado === "error") throw new Error(r.error);
      if (r.estado === "listo") break;
      out.textContent = `Bajando… ${r.progreso ?? "?"} %`;
    }
    window.__dv.descarga = r;
    usarVideo(r.video, { nombre: r.titulo || "video", tipo: (/instagram/.test(url) ? "Instagram" : "YouTube") + (r.autor ? " · " + r.autor : ""), credito: `Video bajado para uso personal: «${r.titulo || ""}»${r.autor ? " — " + r.autor : ""}. No se guarda ni se publica.` });
    await new Promise((ok) => st.video.addEventListener("loadedmetadata", ok, { once: true }));
  } catch (e) { out.innerHTML = `<span class="error-dv">${e.message}</span>`; window.__dv.errorDescarga = e.message; }
}

async function cargarPose(progreso) {
  if (st.pose) return st.pose;
  const local = location.protocol.startsWith("http") && (await fetch(LOCAL.modelo, { method: "HEAD" }).then((r) => r.ok).catch(() => false));
  const F = local ? Object.fromEntries(Object.entries(LOCAL).map(([k, v]) => [k, new URL(v, location.href).href])) : CDN;
  progreso(`Cargando MediaPipe Pose (${local ? "local" : "internet"})…`);
  const mp = await import(/* @vite-ignore */ F.lib);
  const fileset = await mp.FilesetResolver.forVisionTasks(F.wasm);
  const op = (delegate) => ({ baseOptions: { modelAssetPath: F.modelo, delegate }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  let pose, delegado = "GPU";
  try { pose = await mp.PoseLandmarker.createFromOptions(fileset, op("GPU")); } catch (e) { console.warn("GPU no disponible, uso CPU", e); pose = await mp.PoseLandmarker.createFromOptions(fileset, op("CPU")); delegado = "CPU"; }
  st.pose = { pose, delegado, origen: local ? "local" : "internet" };
  return st.pose;
}

async function detectar() {
  const v = st.video; if (!v.src) return;
  if (!(v.readyState >= 1 && Number.isFinite(v.duration))) await new Promise((ok) => v.addEventListener("loadedmetadata", ok, { once: true })); // v1.0: con ?detectar=1 el video aún no tenía duración
  pausar(); st.detectando = true; $("#dvDetectar").disabled = true;
  const barra = $("#dvProgreso"), txt = barra.querySelector("span"), pr = barra.querySelector("progress"); barra.hidden = false;
  const progreso = (m) => (txt.textContent = m);
  try {
    const { pose, delegado, origen } = await cargarPose(progreso);
    const ini = Math.max(0, Number($("#dvIni").value)), fin = Math.min(v.duration, Number($("#dvFin").value) || v.duration), fps = Number($("#dvFps").value);
    if (!(fin > ini)) throw new Error("El fin del tramo debe ser mayor que el inicio.");
    const n = Math.floor((fin - ini) * fps) + 1; const cuadros = []; let sinPose = 0, malSalto = 0; const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      const t = ini + i / fps;
      // v1.0: con tope de 5 s por salto; si el navegador no avisa «seeked», el cuadro cuenta como salto fallido en vez de colgar todo
      await new Promise((ok) => { let hecho = false; const h = () => { if (hecho) return; hecho = true; v.removeEventListener("seeked", h); ok(); }; v.addEventListener("seeked", h); setTimeout(h, 5000); v.currentTime = Math.min(t, v.duration - 1e-3); });
      if (Math.abs(v.currentTime - Math.min(t, v.duration - 1e-3)) > 0.05) { malSalto++; if (malSalto > 5 && malSalto > i / 2) throw new Error("El navegador no puede saltar dentro de este video (¿servidor sin soporte de rangos o archivo dañado?): los cuadros saldrían repetidos. Prueba con otro archivo o reabre iniciar_windows.bat."); }
      const r = pose.detectForVideo(v, Math.round(t * 1000) + 1 + i); // marcas de tiempo crecientes
      if (r.worldLandmarks?.[0]?.length === 33) cuadros.push({ t, lm: r.worldLandmarks[0].map((p) => [p.x, p.y, p.z, p.visibility ?? 1]), img: r.landmarks[0].map((p) => [p.x, p.y, p.visibility ?? 1]) });
      else sinPose++;
      pr.value = (i + 1) / n; progreso(`Detectando pose… cuadro ${i + 1}/${n} (${delegado}, modelo ${origen})`);
      if (i % 5 === 0) await new Promise((ok) => setTimeout(ok, 0));
    }
    st.crudo = { cuadros, sinPose, total: n, fps, ini, fin, delegado, origen, segundos: (performance.now() - t0) / 1000 };
    if (cuadros.length < 5) throw new Error(`Solo hubo pose en ${cuadros.length} de ${n} cuadros: prueba otro tramo, un video donde el jugador se vea entero, o menos gente en cuadro.`);
    rehacer(); verVista(vistaActual, false); progreso(`Listo: pose en ${cuadros.length}/${n} cuadros en ${fmt(st.crudo.segundos, 1)} s.`);
    irA(ini);
  } catch (e) { console.error(e); progreso(""); $("#dvEstadoVideo").innerHTML = `<span class="error-dv">${e.message}</span>`; window.__dv.errorDeteccion = e.message; }
  finally { st.detectando = false; $("#dvDetectar").disabled = false; }
}

function nombreParte(j) { return j <= 10 ? "cabeza" : j <= 22 ? (j % 2 ? "brazo/mano izquierda" : "brazo/mano derecha") : j <= 24 ? "cadera" : j % 2 ? "pierna/pie izquierdo" : "pierna/pie derecho"; }
function rehacer() {
  if (!st.crudo) return;
  const o = { camara: $("#dvCamara").value, giro: Number($("#dvGiro").value), zurdo: $("#dvZurdo").checked, sigma: Number($("#dvSuave").value) };
  try { st.anim = retargetear(st.crudo.cuadros, o); } catch (e) { $("#dvCalidad").innerHTML = `<span class="error-dv">${e.message}</span>`; st.anim = null; window.__dv.errorDeteccion = "retarget: " + e.message; return; }
  const A = st.anim, c = st.crudo;
  const rell = Object.entries(A.relleno).filter(([, k]) => k > 0).length;
  $("#dvCalidad").innerHTML = `Pose en ${c.cuadros.length}/${c.total} cuadros (${Math.round(100 * c.cuadros.length / c.total)} %) · ${c.fps} cuadros/s · ${c.delegado}<br>
    Escala al modelo ×${fmt(A.escala, 3)} · ajuste modelo↔puntos: dirección de los segmentos mediana ${fmt(A.errorAngMediana, 1)}°, p90 ${fmt(A.errorAngP90, 1)}°;
    posición mediana ${fmt(A.errorMediana * 100, 1)} cm (incluye que MediaPipe da hombros y caderas más anchos que el modelo)<br>
    ${rell} de 33 puntos con cuadros rellenados (visibilidad &lt; 0,3).${A.inventados.length ? `<br><span class="error-dv">⚠ ${A.inventados.length} puntos nunca se vieron con claridad en el tramo (fuera del cuadro o tapados: ${[...new Set(A.inventados.map(nombreParte))].join(", ")}). Su movimiento lo adivina el detector: no lo tomes como real.</span>` : ""} El ajuste mide cuánto se separa el modelo de los puntos de MediaPipe, NO la exactitud frente a la realidad.`;
  st.golpes = candidatosGolpe(A);
  $("#dvGolpes").innerHTML = st.golpes.length ? `<div class="nota">Movimientos rápidos de la muñeca derecha (posibles golpes; no se clasifican):</div>` + st.golpes.map((g, i) => `<button data-i="${i}">${fmt(g.t)} s · ${fmt(g.v, 1)} m/s</button>`).join("") : `<div class="nota">No hay picos claros de velocidad de la muñeca.</div>`;
  for (const b of document.querySelectorAll("#dvGolpes button")) b.onclick = () => { const g = st.golpes[Number(b.dataset.i)]; $("#dvIni").value = Math.max(c.ini, g.t - 0.7).toFixed(2); $("#dvFin").value = Math.min(c.fin, g.t + 0.5).toFixed(2); pausar(); irA(Math.max(c.ini, g.t - 0.7)); };
  const T = $("#dvTiempo"); T.min = c.ini; T.max = c.fin; T.step = 1 / c.fps / 4; T.disabled = false;
  $("#dvPlay").disabled = false; $("#dvExportar").disabled = false;
  window.__dv.errorDeteccion = null; window.__dv.resumen = { inventados: [...new Set(A.inventados.map(nombreParte))], cuadros: c.cuadros.length, total: c.total, escala: A.escala, errorMediana: A.errorMediana, errorP90: A.errorP90, errorAngMediana: A.errorAngMediana, errorAngP90: A.errorAngP90, errorAngPorSegmento: A.errorAngPorSegmento, golpes: st.golpes, segundos: c.segundos, delegado: c.delegado };
  dibujar(st.video.currentTime);
}

function irA(t) { const v = st.video; v.currentTime = Math.max(0, Math.min(v.duration || 0, t)); dibujar(v.currentTime); }
function reproducir() { if (!st.anim) return; const v = st.video, ini = Number($("#dvIni").value), fin = Number($("#dvFin").value); if (v.currentTime < ini || v.currentTime >= fin - 1e-3) v.currentTime = ini; v.playbackRate = Number($("#dvVel").value); v.play(); st.play = true; $("#dvPlay").textContent = "⏸ Pausa"; }
function pausar() { st.play = false; st.video?.pause(); $("#dvPlay").textContent = "▶ Play"; }

function aplicarCapas() {
  const on = (id) => $("#dc_" + id).checked;
  E.grupos.maniqui.visible = on("maniqui"); E.grupos.raqueta.visible = on("raqueta");
  if (on("anatomia")) cargarAnatomia(); if (st.anatomia) st.anatomia.grupo.visible = on("anatomia");
  if (on("jugador")) cargarJugador(); if (st.jugador) st.jugador.grupo.visible = on("jugador");
  lineasPuntos.visible = on("puntos") && !!st.anim;
  dibujar(st.video?.currentTime ?? 0);
}
function cargarScript(src, ok, err) { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = err; document.body.appendChild(s); }
function cargarAnatomia() {
  if (st.anatomia || st.cargandoAna) return; st.cargandoAna = true; $("#dvEstadoCapas").textContent = "cargando anatomía (~12 MB)…";
  const listo = () => { st.anatomia = new Anatomia(E, window.BIO3D_ANATOMIA); st.anatomia.listaMusculos = []; $("#dvEstadoCapas").textContent = "Anatomía: BodyParts3D · CC BY-SA 2.1 JP (músculos sin colores de EMG: el video no los mide)"; aplicarCapas(); };
  window.BIO3D_ANATOMIA ? listo() : cargarScript("datos/anatomia/anatomia_datos.js", listo, () => ($("#dvEstadoCapas").textContent = "no se encontró la anatomía"));
}
function cargarJugador() {
  if (st.jugador || st.cargandoJug) return; st.cargandoJug = true;
  const listo = () => Jugador.crear(E, window.BIO3D_JUGADOR).then((j) => { st.jugador = j; aplicarCapas(); }).catch((e) => ($("#dvEstadoCapas").textContent = "jugador: " + e.message));
  window.BIO3D_JUGADOR ? listo() : cargarScript("datos/jugador/jugador_datos.js", listo, () => ($("#dvEstadoCapas").textContent = "no se encontró el jugador"));
}

const FASE_NEUTRA = { col_musculos: null };
function dibujar(t) {
  if (!E) return;
  dibujar2D(t);
  if (!st.anim) { $("#dvInfo3d").textContent = st.crudo ? "" : "Elige un video y pulsa «Detectar pose y replicar»."; return; }
  const f = poseEn(st.anim, t); if (!f) return;
  E.actualizarCuerpo(f.kin);
  if (st.anatomia?.grupo.visible) st.anatomia.actualizar(f.kin, FASE_NEUTRA, false);
  if (st.jugador?.grupo.visible) st.jugador.actualizar(f.kin);
  if (lineasPuntos.visible) {
    const pts = puntosEnModelo(f), a = lineasPuntos.geometry.attributes.position.array; let k = 0;
    for (const [n1, n2] of HUESOS) { const p = pts[MP[n1]], q = pts[MP[n2]]; for (const v of [p, q]) { a[k++] = v ? v.x : 0; a[k++] = v ? v.y : -10; a[k++] = v ? v.z : 0; } }
    lineasPuntos.geometry.attributes.position.needsUpdate = true;
  }
  const d = f.dof;
  const ea = Object.values(f.errAng || {}); const eaMed = ea.length ? [...ea].sort((x, y) => x - y)[Math.floor(ea.length / 2)] : NaN;
  $("#dvInfo3d").innerHTML = `t = ${fmt(t)} s · ajuste ${fmt(eaMed, 0)}° / ${fmt((f.error ?? NaN) * 100, 1)} cm<br><span class="nota">aprox.: codo der. ${fmt(d.codo_der_flex, 0)}° · hombros ${fmt(d.tronco_yaw, 0)}° · caderas ${fmt(d.pelvis_yaw, 0)}°</span>`;
  const T = $("#dvTiempo"); if (!T.disabled) T.value = t; $("#dvLblTiempo").textContent = `t = ${fmt(t, 3)} s del video`;
}

function ajustarLienzo() {
  const v = st.video, c = $("#dvLienzo"); if (!v || !v.videoWidth) return;
  const r = v.getBoundingClientRect(), p = $(".dvCaja").getBoundingClientRect();
  c.width = r.width; c.height = r.height; c.style.left = r.left - p.left + "px"; c.style.top = r.top - p.top + "px";
  dibujar2D(v.currentTime);
}
function dibujar2D(t) {
  const c = $("#dvLienzo"), g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height);
  if (!st.crudo || !$("#dc_esq2d").checked) return;
  const C = st.crudo.cuadros; let best = null, dm = Infinity; for (const q of C) { const dd = Math.abs(q.t - t); if (dd < dm) { dm = dd; best = q; } }
  const fpsRef = st.crudo.fpsReal || st.crudo.fps;
  if (!best || dm > 1.5 / fpsRef) return;
  const P = best.img.map((p) => [p[0] * c.width, p[1] * c.height, p[2]]);
  g.lineWidth = 2.5; g.strokeStyle = "#ff9800";
  for (const [a, b] of CONEX_2D) { if (P[a][2] < 0.3 || P[b][2] < 0.3) continue; g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke(); }
  g.fillStyle = "#e4f53b"; for (const p of P) if (p[2] >= 0.3) { g.beginPath(); g.arc(p[0], p[1], 3, 0, 7); g.fill(); }
}

function exportar() {
  const c = st.crudo; if (!c) return;
  const j = { formato: "bio3d-captura/1", descripcion: `Desde video (v1.0): ${st.origen?.nombre || ""} · tramo ${fmt(c.ini)}–${fmt(c.fin)} s · pose monocular APROXIMADA (MediaPipe Pose full)`,
    origen: "biomecanica_3d v1.0 · desde_video", sistema: "mediapipe_world", camara: $("#dvCamara").value, fps: c.fps, lado: $("#dvZurdo").checked ? "izquierdo" : "derecho",
    // v1.0: no se detecta la pelota; el «impacto» es ESTIMADO = pico más alto de velocidad de la muñeca en el tramo
    t_impacto: st.golpes?.length ? +st.golpes.reduce((a, b) => (b.v > a.v ? b : a)).t.toFixed(4) : null, t_impacto_estimado: true,
    cuadros: c.cuadros.map((q) => ({ t: +q.t.toFixed(4), lm: q.lm.map((p) => p.map((x) => +x.toFixed(4))) })) };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: "application/json" })); a.download = "captura_desde_video.json"; a.click();
}

function estadoCaptura() {
  return { conPose: st.muestrasPose || 0, grabando: !!st.grabando, error: st.errorCaptura || null, entorno: st.entorno, muestras: st.muestrasPose || 0, porTope: !!st.grabador?.porTope };
}
function dofEn(t) {
  if (!st.anim) return null;
  const f = poseEn(st.anim, t);
  if (!f) return null;
  const p = f.kin?.P?.muneca_der;
  return { t: f.t, codo: f.dof.codo_der_flex, yaw: f.dof.tronco_yaw, muneca: p ? [p.x, p.y, p.z] : null };
}
function movimiento() {
  const C = st.anim?.cuadros;
  if (!C?.length) return null;
  const p0 = C[0].kin?.P?.muneca_der, c0 = C[0].dof.codo_der_flex;
  let maxMun = 0, maxCodo = 0;
  for (const f of C) {
    const p = f.kin?.P?.muneca_der;
    if (p && p0) maxMun = Math.max(maxMun, p.distanceTo(p0));
    maxCodo = Math.max(maxCodo, Math.abs((f.dof.codo_der_flex ?? 0) - (c0 ?? 0)));
  }
  return { maxMun, maxCodo, n: C.length };
}

function mostrarPrevia(on) {
  $("#dvCajaCaptura").hidden = !on;
  $("#dvCajaVideo").hidden = on;
  if (on) requestAnimationFrame(() => requestAnimationFrame(() => { st.recorte?.colocar(); previaLista(); }));
  else ajustarLienzo();
}
function previaLista() {
  const v = $("#dvPrevia");
  const hay = v.videoWidth > 0;
  $("#dvIniciarCap").disabled = !hay || st.grabando;
  $("#dvRecorteTodo").disabled = !hay || st.grabando;
  st.recorte?.colocar();
}
function nombreSuperficie(s) {
  if (s === "browser") return "una pestaña";
  if (s === "window") return "una ventana";
  if (s === "monitor") return "la pantalla";
  return "una fuente";
}
function abrirVideo() {
  const yt = enlaceYouTube($("#dvEnlace").value);
  const out = $("#dvEstadoCap");
  if (!yt) {
    out.innerHTML = `<span class="error-dv">Pega un enlace de YouTube (youtube.com/watch?v=…, youtu.be/… o /shorts/). ${st.servidor ? "Instagram se baja con «Bajar»." : "Instagram en la web: guarda el video y usa «Archivo local…»."}</span>`;
    return;
  }
  if (!abrirEnPestana(yt.ver)) { out.innerHTML = `<span class="error-dv">El navegador bloqueó la pestaña. Permite ventanas emergentes para este sitio y vuelve a pulsar.</span>`; return; }
  st.youtubeId = yt.id;
  out.textContent = "Video abierto en otra pestaña. Dale a play, vuelve aquí y pulsa «Compartir pestaña». Elige la pestaña de YouTube, no esta.";
}
function compartirPestaña() {
  const e = st.entorno || entornoCaptura();
  if (!e.seguro || !e.api || e.ios) { aplicarEntorno(); $("#dvEstadoCap").textContent = "En este equipo no se puede compartir la pestaña. Usa «Archivo local…»."; return; }
  st.errorCaptura = null;
  $("#dvEstadoCap").textContent = "Elige la pestaña del video…";
  $("#dvCompartir").disabled = true;
  st.grabador.compartir().then((ajustes) => {
    mostrarPrevia(true);
    previaLista();
    const sup = nombreSuperficie(ajustes.displaySurface);
    $("#dvEstadoCap").textContent = `Compartiendo ${sup}${ajustes.width ? ` · ${ajustes.width}×${ajustes.height}` : ""}. Arrastra el recuadro hasta el video y pulsa «Iniciar captura».`;
    if (ajustes.displaySurface && ajustes.displaySurface !== "browser") $("#dvEstadoCap").textContent += " Si puedes, comparte solo la pestaña del video.";
    cargarPose(() => {}).catch(() => {});
  }).catch((err) => {
    st.errorCaptura = mensajeErrorMedios(err);
    $("#dvEstadoCap").innerHTML = `<span class="error-dv">${st.errorCaptura}</span>`;
    if (err?.name === "NotSupportedError" || err?.name === "SecurityError") {
      $("#dvCaptura").hidden = true;
      $("#dvAlternativa").hidden = false;
      $("#dvTextoAlternativa").innerHTML = textoAlternativa({ ...entornoCaptura(), api: false, seguro: true, ios: false });
    }
  }).finally(() => { if (!st.grabando) $("#dvCompartir").disabled = false; });
}
function dibujarVivo(landmarks) {
  const c = $("#dvPoseVivo"), caja = $("#dvCajaCaptura");
  const r = caja.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  if (!landmarks || !st.recorte) return;
  const m = marcoVideo($("#dvPrevia"), caja);
  if (!m) return;
  const f = st.recorte.fraccion();
  dibujarEsqueleto(g, landmarks.map((p) => [m.x + (f.x + p.x * f.w) * m.w, m.y + (f.y + p.y * f.h) * m.h, p.visibility ?? 1]));
}
function publicarCaptura() {
  const cuadros = st.cuadrosCap || [];
  if (cuadros.length < 5) return;
  const dt = cuadros.length > 1 ? (cuadros[cuadros.length - 1].t - cuadros[0].t) / (cuadros.length - 1) : 1 / 15;
  st.crudo = {
    cuadros, sinPose: Math.max(0, (st.intentosPose || cuadros.length) - cuadros.length), total: Math.max(st.intentosPose || 0, cuadros.length),
    fps: Number($("#dvFps").value) || 15, fpsReal: 1 / Math.max(dt, 1e-3), ini: 0, fin: cuadros[cuadros.length - 1].t,
    delegado: st.delegadoCap || st.pose?.delegado || "GPU", origen: st.origenMp || st.pose?.origen || "local", segundos: cuadros[cuadros.length - 1].t,
  };
  rehacer();
  if (st.grabando) { $("#dvPlay").disabled = true; $("#dvExportar").disabled = true; dibujar(cuadros[cuadros.length - 1].t); }
}
// La pose se marca con el reloj de pared. MediaRecorder deja un clip más corto:
// detectar bloquea el hilo y el canvas no entrega un cuadro por cada instante.
// Se estiran los tiempos al largo del clip para que, al reproducir, el esqueleto
// y el modelo caigan en el mismo cuadro que se ve.
function alinearTiemposAlClip(dur) {
  const C = st.cuadrosCap;
  if (!C?.length || !(dur > 0) || dur >= 1e5) return 0;
  const t0 = C[0].t;
  const span = Math.max(1e-3, C[C.length - 1].t - t0);
  const escala = dur + 0.05 < span ? dur / span : 1;
  for (const q of C) q.t = (q.t - t0) * escala;
  return escala === 1 ? Math.max(dur, C[C.length - 1].t) : dur;
}
function fijarDuracion(v) {
  if (Number.isFinite(v.duration) && v.duration > 0 && v.duration < 1e5) return Promise.resolve(v.duration);
  const esperar = (accion) => new Promise((ok) => {
    let listo = false;
    const fin = () => { if (listo) return; listo = true; v.removeEventListener("seeked", fin); v.removeEventListener("durationchange", fin); ok(); };
    v.addEventListener("seeked", fin); v.addEventListener("durationchange", fin); setTimeout(fin, 2000);
    try { accion(); } catch { fin(); }
  });
  return esperar(() => { v.currentTime = 1e101; }).then(() => { const dur = v.duration; return esperar(() => { v.currentTime = 0; }).then(() => dur); });
}
async function iniciarCaptura() {
  if (st.grabando || !$("#dvPrevia").videoWidth) return;
  const out = $("#dvEstadoCap");
  st.errorCaptura = null; st.muestrasPose = 0; st.intentosPose = 0; st.cuadrosCap = [];
  out.textContent = "Cargando el detector de pose…";
  $("#dvIniciarCap").disabled = true;
  let det;
  try {
    det = await cargarPose((m) => { if (!st.grabando) out.textContent = m; });
  } catch (e) {
    previaLista();
    throw e;
  }
  st.delegadoCap = det.delegado; st.origenMp = det.origen;
  st.grabando = true;
  st.recorte.fijar(false);
  $("#dvDetenerCap").disabled = false; $("#dvCompartir").disabled = true; $("#dvDetectar").disabled = true;
  const fps = Number($("#dvFps").value) || 15;
  let publicado = 0;
  try { st.grabador.iniciar({
    fps,
    recorte: () => st.recorte.fraccion(),
    detectar: (lienzo, ts) => det.pose.detectForVideo(lienzo, ts),
    onCuadro: (q) => {
      st.intentosPose++;
      if (q.error) { st.errorCaptura = q.error.message || String(q.error); return; }
      const r = q.r;
      if (r?.worldLandmarks?.[0]?.length === 33) {
        st.cuadrosCap.push({ t: q.t, lm: r.worldLandmarks[0].map((p) => [p.x, p.y, p.z, p.visibility ?? 1]), img: (r.landmarks?.[0] || []).map((p) => [p.x, p.y, p.visibility ?? 1]) });
        st.muestrasPose = st.cuadrosCap.length;
        dibujarVivo(r.landmarks[0]);
        if (st.cuadrosCap.length >= 5 && st.cuadrosCap.length - publicado >= 4) { publicado = st.cuadrosCap.length; publicarCaptura(); }
      } else dibujarVivo(null);
      out.textContent = `Capturando… ${fmt(q.t, 1)} s · pose en ${st.muestrasPose} cuadros`;
    },
    onFin: (blob) => { finalizarCaptura(blob).catch((e) => { st.grabando = false; st.errorCaptura = e.message; out.innerHTML = `<span class="error-dv">${e.message}</span>`; previaLista(); }); },
  }); }
  catch (e) {
    st.grabando = false; st.recorte?.fijar(true);
    $("#dvDetenerCap").disabled = true; $("#dvCompartir").disabled = false; $("#dvDetectar").disabled = !$("#dvVideo").src;
    previaLista();
    throw e;
  }
  out.textContent = "Capturando… deja correr el golpe y pulsa Detener.";
}
async function finalizarCaptura(blob) {
  const porTope = !!st.grabador?.porTope;
  $("#dvDetenerCap").disabled = true; $("#dvCompartir").disabled = false;
  st.recorte?.fijar(true);
  try { st.pose?.pose?.close?.(); } catch { /* el detector se vuelve a crear si hace falta */ }
  st.pose = null;
  const n = st.cuadrosCap?.length || 0;
  const out = $("#dvEstadoCap");
  if (!blob || blob.size < 80) {
    st.grabando = false; st.errorCaptura = "grabación vacía";
    out.innerHTML = `<span class="error-dv">No se grabó el clip. Vuelve a compartir la pestaña e inicia la captura.</span>`;
    $("#dvDetectar").disabled = !$("#dvVideo").src;
    previaLista();
    return;
  }
  if (st.urlCaptura) URL.revokeObjectURL(st.urlCaptura);
  st.urlCaptura = URL.createObjectURL(blob);
  const id = st.youtubeId ? ` ${st.youtubeId}` : "";
  usarVideo(st.urlCaptura, { nombre: "YouTube" + id + " (captura de pestaña)", tipo: "captura de pestaña", captura: true, credito: "Captura de la pestaña, solo en este navegador. No se subió a ningún servidor. Uso personal: no publiques el video ni el resultado sin permiso." });
  mostrarPrevia(false);
  if (st.video.readyState < 1) await new Promise((ok) => st.video.addEventListener("loadedmetadata", ok, { once: true }));
  await fijarDuracion(st.video);
  const durOk = Number.isFinite(st.video.duration) && st.video.duration > 0 && st.video.duration < 1e5;
  const finClip = durOk ? alinearTiemposAlClip(st.video.duration) : (n ? st.cuadrosCap[n - 1].t : 0);
  $("#dvIni").value = "0";
  $("#dvFin").value = Math.max(0.01, finClip || 0).toFixed(2);
  const durTxt = durOk ? `${fmt(st.video.duration)} s` : `${fmt(finClip, 1)} s`;
  $("#dvEstadoVideo").textContent = `${st.origen.nombre} (${st.origen.tipo}) · ${durTxt} · ${st.video.videoWidth}×${st.video.videoHeight}`;
  publicarCaptura();
  const extra = porTope ? " Se detuvo sola a los 3 min." : "";
  if (n >= 5) out.textContent = `Listo: clip de ${fmt(Number($("#dvFin").value), 1)} s con pose en ${n} cuadros. El modelo repite ese movimiento.${extra}`;
  else { st.errorCaptura = "poca pose"; out.innerHTML = `<span class="error-dv">Casi no hubo pose (${n} cuadros). Recorta para que el jugador se vea entero y captura otra vez. Si el clip se ve bien, pulsa «Detectar pose y replicar».</span>`; }
  st.grabando = false;
  $("#dvDetectar").disabled = false;
  if (n >= 5) { $("#dvPlay").disabled = false; $("#dvExportar").disabled = false; }
  irA(0);
  previaLista();
}

window.addEventListener("DOMContentLoaded", () => iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML("afterbegin", `<div class="error">Error al iniciar: ${e.message}</div>`); }));
