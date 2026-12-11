// Página «Multiángulo» (prototipo): 2–4 videos del mismo golpe → MediaPipe Pose en cada uno → sincronizar por el impacto →
// fusionar (src/multiangulo.js) → retargetear al modelo del simulador (src/retarget.js) → maniquí / jugador vestido.
import * as THREE from "three";
import { Escena } from "./escena.js";
import { Jugador } from "./jugador.js";
import { HUESOS, MP } from "./esqueleto.js";
import { retargetear, poseEn, puntosEnModelo } from "./retarget.js";
import { fusionarVistas, tiempoImpacto, aCaptura } from "./multiangulo.js";

const $ = (s) => document.querySelector(s);
const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace(".", ",") : "—");
const VER_MP = "1.2.3";
const CDN = { lib: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/vision_bundle.mjs`, wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER_MP}/wasm`,
  modelo: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task" };
const LOCAL = { lib: "vendor/tasks-vision/vision_bundle.mjs", wasm: "vendor/tasks-vision/wasm", modelo: "modelos/pose_landmarker_full.task" };
const CONEX = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
const CAMARAS = [["atras", "detrás del jugador"], ["frente", "delante (desde la red)"], ["lateral_derecha", "a su derecha"], ["lateral_izquierda", "a su izquierda"], ["otra", "otro ángulo"]];

const st = { vistas: [], res: null, anim: null, play: false, t: 0, ini: 0, fin: 1, jugador: null, mp: null };
let E, lineas;
window.__ma = { st, listo: false };

function crearVista(i) {
  const v = { i, nombre: `Vista ${i + 1}`, camara: i === 0 ? "atras" : "lateral_derecha", cuadros: null, video: document.createElement("video"), impacto: null };
  v.video.muted = true; v.video.playsInline = true; v.video.preload = "auto";
  const caja = document.createElement("div"); caja.className = "maCaja"; caja.innerHTML = `<span class="etq">${v.nombre}</span>`; caja.prepend(v.video);
  v.lienzo = document.createElement("canvas"); caja.appendChild(v.lienzo); $("#maVideos").appendChild(caja); v.caja = caja;
  const p = document.createElement("div"); p.className = "maVista";
  p.innerHTML = `<h4>${v.nombre}${i === 0 ? " (referencia)" : ""}</h4>
    <div class="fila"><label class="boton">Archivo…<input type="file" accept="video/*" hidden></label> <span class="nota archivo">sin video</span></div>
    <div class="fila"><label>Cámara <select class="cam">${CAMARAS.map(([k, n]) => `<option value="${k}"${k === v.camara ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
    <div class="fila"><label>De <input class="ini" type="number" step="0.01" min="0" value="0" style="width:64px"> a <input class="fin" type="number" step="0.01" min="0" value="0" style="width:64px"> s</label></div>`;
  p.querySelector("input[type=file]").onchange = (e) => { const f = e.target.files[0]; if (f) usarVideo(v, URL.createObjectURL(f), f.name); };
  p.querySelector(".cam").onchange = (e) => (v.camara = e.target.value);
  v.panel = p; $("#maListaVistas").appendChild(p); st.vistas.push(v);
  $("#maVideos").classList.toggle("dos", st.vistas.length > 2);
  return v;
}
function usarVideo(v, src, nombre) {
  v.video.src = src; v.cuadros = null; v.panel.querySelector(".archivo").textContent = nombre;
  v.video.addEventListener("loadedmetadata", () => { const fin = v.panel.querySelector(".fin"); if (!(Number(fin.value) > 0)) fin.value = v.video.duration.toFixed(2); }, { once: true });
}

async function cargarPose(progreso) {
  if (st.mp) return st.mp;
  const local = location.protocol.startsWith("http") && (await fetch(LOCAL.modelo, { method: "HEAD" }).then((r) => r.ok).catch(() => false));
  const F = local ? Object.fromEntries(Object.entries(LOCAL).map(([k, x]) => [k, new URL(x, location.href).href])) : CDN;
  progreso(`Cargando MediaPipe Pose (${local ? "local" : "internet"})…`);
  const mp = await import(/* @vite-ignore */ F.lib);
  const fileset = await mp.FilesetResolver.forVisionTasks(F.wasm);
  const op = (delegate) => ({ baseOptions: { modelAssetPath: F.modelo, delegate }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  // Un detector por video: el modo VIDEO de MediaPipe sigue a la persona entre cuadros y no debe mezclar videos.
  const crear = async () => { try { return { pose: await mp.PoseLandmarker.createFromOptions(fileset, op("GPU")), delegado: "GPU" }; } catch { return { pose: await mp.PoseLandmarker.createFromOptions(fileset, op("CPU")), delegado: "CPU" }; } };
  st.mp = { crear }; return st.mp;
}
async function detectarVista(v, fps, progreso) {
  const video = v.video; if (!video.src) throw new Error(`${v.nombre}: falta el video.`);
  if (!(video.readyState >= 1 && Number.isFinite(video.duration))) await new Promise((ok) => video.addEventListener("loadedmetadata", ok, { once: true }));
  const { pose, delegado } = await (await cargarPose(progreso)).crear();
  const ini = Math.max(0, Number(v.panel.querySelector(".ini").value)), fin = Math.min(video.duration, Number(v.panel.querySelector(".fin").value) || video.duration);
  if (!(fin > ini)) throw new Error(`${v.nombre}: el fin del tramo debe ser mayor que el inicio.`);
  const n = Math.floor((fin - ini) * fps) + 1, cuadros = []; let malSalto = 0;
  for (let k = 0; k < n; k++) {
    const t = ini + k / fps;
    await new Promise((ok) => { let hecho = false; const h = () => { if (hecho) return; hecho = true; video.removeEventListener("seeked", h); ok(); }; video.addEventListener("seeked", h); setTimeout(h, 5000); video.currentTime = Math.min(t, video.duration - 1e-3); });
    // como en «Desde video»: si el navegador no puede saltar dentro del video, los cuadros saldrían repetidos
    if (Math.abs(video.currentTime - Math.min(t, video.duration - 1e-3)) > 0.05) { malSalto++; if (malSalto > 5 && malSalto > k / 2) throw new Error(`${v.nombre}: el navegador no puede saltar dentro de este video (los cuadros saldrían repetidos). Prueba con otro archivo.`); }
    const r = pose.detectForVideo(video, Math.round(t * 1000) + 1 + k);
    if (r.worldLandmarks?.[0]?.length === 33) cuadros.push({ t, lm: r.worldLandmarks[0].map((p) => [p.x, p.y, p.z, p.visibility ?? 1]), img: r.landmarks[0].map((p) => [p.x, p.y, p.visibility ?? 1]) });
    $("#dvProgreso progress").value = (k + 1) / n; progreso(`${v.nombre}: cuadro ${k + 1}/${n} (${delegado})`);
    if (k % 5 === 0) await new Promise((ok) => setTimeout(ok, 0));
  }
  pose.close?.();
  if (cuadros.length < 5) throw new Error(`${v.nombre}: solo hubo pose en ${cuadros.length} de ${n} cuadros.`);
  v.cuadros = cuadros; v.total = n; v.delegado = delegado;
}
async function detectarTodas() {
  const listas = st.vistas.filter((v) => v.video.src); if (listas.length < 2) { $("#maImpactos").innerHTML = `<span class="error-dv">Carga al menos 2 videos del mismo golpe.</span>`; return; }
  const barra = $("#dvProgreso"); barra.hidden = false; const progreso = (m) => (barra.querySelector("span").textContent = m);
  $("#maDetectar").disabled = true;
  try {
    for (const v of listas) await detectarVista(v, Number($("#maFps").value), progreso);
    const lado = $("#maLado").value;
    $("#maImpactos").innerHTML = `<table class="maTabla"><tr><th>Vista</th><th>pose</th><th>impacto (s)</th></tr>${listas.map((v) => { v.impacto = tiempoImpacto(v.cuadros, { lado }); return `<tr><td>${v.nombre}</td><td>${v.cuadros.length}/${v.total}</td><td><input class="maImp" data-i="${v.i}" type="number" step="0.01" value="${v.impacto ? v.impacto.t.toFixed(3) : ""}"></td></tr>`; }).join("")}</table>
      <span class="nota">El impacto se estima con el pico de velocidad de la muñeca (suele caer un poco antes del impacto real). Para sincronizar se usa la correlación del movimiento de codos, muñecas, rodillas y tobillos en todo el tramo. Si cambias un impacto a mano, la sincronía usa esos impactos tal cual (pon el de todas las vistas).</span>`;
    for (const inp of document.querySelectorAll(".maImp")) inp.oninput = () => (st.vistas[Number(inp.dataset.i)].impactoManual = true);
    $("#maFusionar").disabled = false; progreso("Pose lista en todas las vistas.");
    window.__ma.detectado = true;
  } catch (e) { console.error(e); progreso(""); $("#maImpactos").innerHTML = `<span class="error-dv">${e.message}</span>`; window.__ma.error = e.message; }
  finally { $("#maDetectar").disabled = false; }
}

function fusionar() {
  const vs = st.vistas.filter((v) => v.cuadros);
  const algunoManual = vs.some((v) => v.impactoManual);
  const impactos = vs.map((v) => (algunoManual ? Number(document.querySelector(`.maImp[data-i="${v.i}"]`).value) : undefined));
  try {
    st.res = fusionarVistas(vs.map((v) => ({ nombre: v.nombre, camara: v.camara, cuadros: v.cuadros })), { lado: $("#maLado").value, k: Number($("#maK").value) || 3, impactos });
    st.fusionadas = vs;
    const camRef = vs[0].camara === "otra" ? "atras" : vs[0].camara;
    st.anim = retargetear(st.res.cuadros, { camara: camRef, zurdo: $("#maLado").value === "izquierdo" });
  } catch (e) { console.error(e); $("#dvCalidad").innerHTML = `<span class="error-dv">${e.message}</span>`; window.__ma.error = e.message; return; }
  const R = st.res, A = st.anim;
  st.ini = R.tiempos[0]; st.fin = R.tiempos[R.tiempos.length - 1]; st.t = st.ini;
  const T = $("#dvTiempo"); T.min = st.ini; T.max = st.fin; T.step = 0.001; T.disabled = false; T.value = st.ini;
  const cons = Object.entries(R.consistencia).filter(([, x]) => x != null);
  $("#dvCalidad").innerHTML = `<table class="maTabla"><tr><th>Vista</th><th>desfase</th><th>correlación</th><th>giro a la vista 1</th></tr>
    ${vs.map((v, i) => `<tr><td>${v.nombre}</td><td>${fmt(R.desfases[i].d, 3)} s</td><td>${R.desfases[i].r == null ? "manual" : fmt(R.desfases[i].r, 2) + (R.desfases[i].metodo === "energia" ? " (movimiento)" : R.desfases[i].metodo === "impacto" ? " (muñeca)" : "")}</td><td>${fmt(R.angulosRotacion[i], 0)}°</td></tr>`).join("")}</table>
    <p>Consistencia entre vistas (mediana de la distancia de cada vista a la fusión): ${cons.map(([k, x]) => `${k.replace("_", " ")} ${fmt(x * 100, 1)} cm`).join(" · ")}.</p>
    <p>Ajuste al modelo: dirección de segmentos mediana ${fmt(A.errorAngMediana, 1)}°, p90 ${fmt(A.errorAngP90, 1)}° · ${R.cuadros.length} cuadros fusionados.</p>
    <p>Esto mide cuánto coinciden las vistas y el modelo con los puntos, <b>no</b> la exactitud frente a la realidad (para eso hacen falta cámaras calibradas o un laboratorio).</p>`;
  $("#dvPlay").disabled = false; $("#dvExportar").disabled = false;
  window.__ma.resumen = { desfases: R.desfases, angulos: R.angulosRotacion, consistencia: R.consistencia, cuadros: R.cuadros.length, errorAngMediana: A.errorAngMediana, errorAngP90: A.errorAngP90 };
  irA(st.ini);
}

function irA(t, buscar = true) {
  st.t = Math.max(st.ini, Math.min(st.fin, t));
  if (buscar && st.res) st.fusionadas.forEach((v, i) => { v.video.currentTime = Math.max(0, st.t + st.res.desfases[i].d); });
  dibujar();
}
function dibujar() {
  if (!st.anim) return;
  const f = poseEn(st.anim, st.t); if (!f) return;
  E.actualizarCuerpo(f.kin);
  if (st.jugador?.grupo.visible) st.jugador.actualizar(f.kin);
  if (lineas.visible) {
    const pts = puntosEnModelo(f), a = lineas.geometry.attributes.position.array; let k = 0;
    for (const [n1, n2] of HUESOS) { const p = pts[MP[n1]], q = pts[MP[n2]]; for (const v of [p, q]) { a[k++] = v ? v.x : 0; a[k++] = v ? v.y : -10; a[k++] = v ? v.z : 0; } }
    lineas.geometry.attributes.position.needsUpdate = true;
  }
  const d = f.dof; $("#dvInfo3d").innerHTML = `t = ${fmt(st.t, 3)} s (vista 1) · <span class="nota">aprox.: codo der. ${fmt(d.codo_der_flex, 0)}° · hombros ${fmt(d.tronco_yaw, 0)}° · caderas ${fmt(d.pelvis_yaw, 0)}°</span>`;
  $("#dvTiempo").value = st.t; $("#dvLblTiempo").textContent = `t = ${fmt(st.t, 3)} s de la vista 1`;
  dibujar2D();
}
function dibujar2D() {
  for (const v of st.vistas) {
    const c = v.lienzo, g = c.getContext("2d"), r = v.video.getBoundingClientRect(); c.width = r.width; c.height = r.height; g.clearRect(0, 0, c.width, c.height);
    if (!v.cuadros || !st.res) continue;
    const i = st.fusionadas.indexOf(v); if (i < 0) continue; const tv = st.t + st.res.desfases[i].d;
    let best = null, dm = Infinity; for (const q of v.cuadros) { const dd = Math.abs(q.t - tv); if (dd < dm) { dm = dd; best = q; } }
    if (!best || dm > 0.05) continue;
    g.lineWidth = 2.5; g.strokeStyle = "#ff9800";
    for (const [a, b] of CONEX) { const p = best.img[a], q = best.img[b]; if (p[2] < 0.3 || q[2] < 0.3) continue; g.beginPath(); g.moveTo(p[0] * c.width, p[1] * c.height); g.lineTo(q[0] * c.width, q[1] * c.height); g.stroke(); }
  }
}
function aplicarCapas() {
  const on = (id) => $("#dc_" + id).checked;
  E.grupos.maniqui.visible = on("maniqui"); E.grupos.raqueta.visible = on("raqueta");
  if (on("jugador") && !st.jugador && !st.cargandoJug) {
    st.cargandoJug = true; const listo = () => Jugador.crear(E, window.BIO3D_JUGADOR).then((j) => { st.jugador = j; aplicarCapas(); });
    if (window.BIO3D_JUGADOR) listo(); else { const s = document.createElement("script"); s.src = "datos/jugador/jugador_datos.js"; s.onload = listo; document.body.appendChild(s); }
  }
  if (st.jugador) st.jugador.grupo.visible = on("jugador");
  lineas.visible = on("puntos") && !!st.anim; dibujar();
}
function exportar() {
  if (!st.res) return;
  const j = aCaptura(st.res, st.fusionadas.map((v) => ({ nombre: v.nombre, camara: v.camara })), { lado: $("#maLado").value === "izquierdo" ? "izquierdo" : "derecho" });
  window.__ma.captura = j;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: "application/json" })); a.download = "captura_multiangulo.json"; a.click();
}

async function iniciar() {
  E = new Escena($("#vista3d")); window.__ma.E = E;
  for (const n of ["bola", "fuerzas", "cadena", "estela", "trayectorias", "angulos", "huesos", "musculos", "captura"]) if (E.grupos[n]) E.grupos[n].visible = false;
  if (E.normalFlecha) E.normalFlecha.visible = false;
  E.vista("lateral", false);
  lineas = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ff9800", depthTest: false, transparent: true, opacity: 0.95 }));
  lineas.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(HUESOS.length * 6), 3)); lineas.renderOrder = 10; lineas.visible = false; E.scene.add(lineas);
  crearVista(0); crearVista(1);
  $("#maAgregar").onclick = () => { if (st.vistas.length < 4) crearVista(st.vistas.length); };
  $("#maDetectar").onclick = detectarTodas; $("#maFusionar").onclick = fusionar; $("#dvExportar").onclick = exportar;
  $("#dvTiempo").oninput = (e) => { st.play = false; $("#dvPlay").textContent = "▶ Play"; irA(Number(e.target.value)); };
  $("#dvPlay").onclick = () => { st.play = !st.play; $("#dvPlay").textContent = st.play ? "⏸ Pausa" : "▶ Play"; if (st.play && st.t >= st.fin - 1e-3) st.t = st.ini; };
  for (const c of document.querySelectorAll("[id^=dc_]")) c.onchange = aplicarCapas;
  for (const b of document.querySelectorAll("[data-vista]")) b.onclick = () => E.vista(b.dataset.vista);
  let ult = performance.now();
  const bucle = (ahora) => { const dt = Math.min(0.05, (ahora - ult) / 1000); ult = ahora;
    if (st.play && st.anim) { st.t += dt * Number($("#dvVel").value); if (st.t > st.fin) st.t = st.ini; irA(st.t); }
    E.render(); requestAnimationFrame(bucle); };
  requestAnimationFrame(bucle);
  aplicarCapas();
  // automatización para pruebas: ?v1=url&cam1=atras&ini1=0&fin1=2&v2=url&cam2=lateral_derecha&...&detectar=1&fusionar=1
  const q = new URLSearchParams(location.search);
  for (let i = 1; i <= 4; i++) if (q.get("v" + i)) {
    const v = st.vistas[i - 1] ?? crearVista(i - 1);
    const blob = await (await fetch(q.get("v" + i))).blob(); // en memoria: saltar cuadro a cuadro no depende de que el servidor acepte rangos
    usarVideo(v, URL.createObjectURL(blob), q.get("v" + i));
    if (q.get("cam" + i)) { v.camara = q.get("cam" + i); v.panel.querySelector(".cam").value = v.camara; }
    await new Promise((ok) => v.video.addEventListener("loadedmetadata", ok, { once: true }));
    if (q.get("ini" + i)) v.panel.querySelector(".ini").value = q.get("ini" + i); if (q.get("fin" + i)) v.panel.querySelector(".fin").value = q.get("fin" + i);
  }
  if (q.get("fps")) $("#maFps").value = q.get("fps");
  if (q.get("capas")) { const on = new Set(q.get("capas").split(",")); for (const c of document.querySelectorAll("[id^=dc_]")) c.checked = on.has(c.id.slice(3)); aplicarCapas(); }
  window.__ma.listo = true;
  if (q.get("detectar")) {
    await detectarTodas();
    for (let i = 1; i <= 4; i++) if (q.get("imp" + i) && st.vistas[i - 1]) { const inp = document.querySelector(`.maImp[data-i="${i - 1}"]`); if (inp) { inp.value = q.get("imp" + i); st.vistas[i - 1].impactoManual = true; } }
    if (q.get("fusionar") && window.__ma.detectado) fusionar();
  }
  if (q.get("vista")) E.vista(q.get("vista"), false);
}
window.addEventListener("DOMContentLoaded", () => iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML("afterbegin", `<div class="error">Error al iniciar: ${e.message}</div>`); }));
