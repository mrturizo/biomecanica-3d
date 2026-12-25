// Página marcha.html: demostración normativa + análisis desde video local.
import { ARTICULACIONES, IDS_ANGULO, interpolarSerie, metricasCurva } from "./angulos.js";
import { poseDemo, landmarksDesdePose } from "./cinematica.js";
import { csvNormativa, tablaCsv } from "./csv.js";
import { artsDePlano, dibujarGrafica } from "./graficas.js";
import { despegueDe, faseEn, FUENTES, muestraNormativa, NORMATIVA } from "./normativa.js";
import { analizarCuadros, avisoPrecision, detectarVideo } from "./video.js";
import { VisorMarcha, vistaDePlano } from "./visor.js";

const $ = (s) => document.querySelector(s);
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace(".", ",") : "—");

const st = {
  modo: "demo",
  mov: "marcha",
  plano: "sagital",
  pct: 0,
  play: false,
  vel: 0.5,
  banda: true,
  tPrev: 0,
  visor: null,
  video: null,
  crudo: null,
  analisis: null,
  curvasUser: null,
};

window.__marcha = {
  st,
  listo: false,
  setMovimiento,
  setPlano,
  setModo,
  setPorcentaje,
  estado: () => ({ ...st, visor: undefined, video: undefined, crudo: st.crudo ? { n: st.crudo.cuadros.length } : null }),
};

function curvasActivas() {
  if (st.modo === "video" && st.curvasUser) return st.curvasUser;
  const n = NORMATIVA[st.mov];
  const out = {};
  for (const id of IDS_ANGULO) out[id] = n[id].media;
  return out;
}

function pctDeNorma() {
  return Array.from({ length: 101 }, (_, i) => i);
}

function setMovimiento(mov) {
  st.mov = mov === "carrera" ? "carrera" : "marcha";
  $("#selMov").value = st.mov;
  if ($("#lblFuente")) $("#lblFuente").textContent = FUENTES[st.mov];
  pintarFases();
  pintar();
}

function setPlano(plano) {
  const ok = ["sagital", "frontal", "transversal", "tres"];
  st.plano = ok.includes(plano) ? plano : "sagital";
  for (const b of document.querySelectorAll("[data-plano]")) b.classList.toggle("activa", b.dataset.plano === st.plano);
  st.visor?.aplicarVista(vistaDePlano(st.plano), true);
  $("#avisoPrecision").hidden = !(st.modo === "video" && (st.plano === "frontal" || st.plano === "transversal" || st.plano === "tres"));
  construirGraficas();
  pintar();
}

function setModo(modo) {
  st.modo = modo === "video" ? "video" : "demo";
  $("#panelDemo").hidden = st.modo !== "demo";
  $("#panelVideo").hidden = st.modo !== "video";
  $("#btnModoDemo").classList.toggle("activa", st.modo === "demo");
  $("#btnModoVideo").classList.toggle("activa", st.modo === "video");
  $("#cajaVideo").hidden = st.modo !== "video";
  if (st.modo === "demo") st.curvasUser = null;
  construirGraficas();
  pintar();
}

function setPorcentaje(p) {
  st.pct = Math.max(0, Math.min(100, p));
  $("#barra").value = String(st.pct);
  pintar();
}

function pintarFases() {
  const box = $("#pistaFases");
  box.replaceChildren();
  const fases = st.mov === "carrera"
    ? [
      { n: "Apoyo", a: 0, b: 38, c: "#4a7ec8" },
      { n: "Vuelo", a: 38, b: 50, c: "#c9d44a" },
      { n: "Balanceo", a: 50, b: 85, c: "#9b7ad6" },
      { n: "Vuelo", a: 85, b: 100, c: "#c9d44a" },
    ]
    : [
      { n: "Apoyo 0–60 %", a: 0, b: 60, c: "#4a7ec8" },
      { n: "Balanceo 60–100 %", a: 60, b: 100, c: "#9b7ad6" },
    ];
  for (const f of fases) {
    const d = document.createElement("div");
    d.className = "bloque-fase";
    d.style.left = f.a + "%";
    d.style.width = (f.b - f.a) + "%";
    d.style.background = f.c;
    d.textContent = f.n;
    d.title = f.n;
    box.appendChild(d);
  }
}

function construirGraficas() {
  const host = $("#graficas");
  host.replaceChildren();
  host.classList.toggle("tres", st.plano === "tres");
  const arts = artsDePlano(st.plano);
  for (const art of arts) {
    const card = document.createElement("article");
    card.className = "graf";
    card.dataset.id = art.id;
    card.innerHTML = `<header><b>${art.nombre}</b><span class="conv">${art.conv}</span></header>
      <svg class="lienzo" role="img" aria-label="${art.nombre}"></svg>
      <footer><span class="ahora">—</span><span class="rom">ROM —</span></footer>`;
    host.appendChild(card);
  }
}

function pintar() {
  const demo = poseDemo(st.mov, st.pct);
  st.visor?.actualizar(demo.pose);
  const fase = faseEn(st.mov, st.pct);
  $("#lblFase").textContent = `${fase.nombre} · ${fmt(st.pct, 0)} %`;
  $("#lblTiempo").textContent = `${fmt(st.pct, 1)} % del ciclo · despegue ${despegueDe(st.mov)} %`;
  const user = st.modo === "video" ? st.curvasUser : null;
  const curvas = curvasActivas();
  for (const card of document.querySelectorAll(".graf")) {
    const id = card.dataset.id;
    const art = [...ARTICULACIONES.sagital, ...ARTICULACIONES.frontal, ...ARTICULACIONES.transversal].find((a) => a.id === id);
    const svg = card.querySelector("svg");
    const r = dibujarGrafica(svg, {
      art, mov: st.mov, pct: st.pct, curvaUser: user, mostrarBanda: st.banda, compacta: st.plano === "tres",
    });
    const actual = user ? interpolarSerie(pctDeNorma(), user[id] ?? [], st.pct) : muestraNormativa(st.mov, st.pct)[id];
    const met = metricasCurva(curvas[id] ?? []);
    card.querySelector(".ahora").textContent = `${fmt(actual)}°`;
    card.querySelector(".rom").textContent = `mín ${fmt(met.min)}° · máx ${fmt(met.max)}° · ROM ${fmt(met.rom)}°`;
    void r;
  }
  if (st.modo === "video" && st.video && st.crudo && st.analisis?.ciclos?.length) {
    const c = st.analisis.ciclos[0];
    const t0 = st.analisis.filas[c.i0]?.t ?? 0;
    const t1 = st.analisis.filas[c.i1]?.t ?? t0;
    const t = t0 + (t1 - t0) * (st.pct / 100);
    if (Math.abs(st.video.currentTime - t) > 0.04) st.video.currentTime = t;
  }
}

function tick(ahora) {
  if (st.play) {
    const dt = Math.min(0.05, (ahora - st.tPrev) / 1000);
    const ciclo = st.mov === "carrera" ? 0.72 : 1.10;
    st.pct = (st.pct + (dt * st.vel * 100) / ciclo) % 100;
    $("#barra").value = String(st.pct);
    pintar();
  }
  st.tPrev = ahora;
  st.visor?.render();
  requestAnimationFrame(tick);
}

function descargarCsv() {
  const pct = pctDeNorma();
  let texto;
  if (st.modo === "video" && st.curvasUser) {
    texto = tablaCsv({
      pct, curvas: st.curvasUser,
      extras: { movimiento: st.mov, origen: "video local MediaPipe", camara: $("#selCamara").value },
    });
  } else {
    texto = csvNormativa(st.mov, NORMATIVA[st.mov], pct);
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  a.download = `marcha_${st.mov}_${st.modo}.csv`;
  a.click();
}

async function analizar() {
  const v = $("#vidMarcha");
  if (!v.src) { $("#estadoVideo").textContent = "Primero abre un video local."; return; }
  $("#btnAnalizar").disabled = true;
  $("#progVideo").hidden = false;
  try {
    st.video = v;
    st.crudo = await detectarVideo(v, {
      fps: Number($("#selFps").value),
      onProgress: (m) => { $("#estadoVideo").textContent = m; $("#progVideo").value = 0.5; },
    });
    const ciclo = $("#chkManual").checked
      ? { i0: Number($("#manIni").value), i1: Number($("#manFin").value) }
      : null;
    st.analisis = analizarCuadros(st.crudo, {
      camara: $("#selCamara").value,
      mov: $("#selMovVideo").value,
      ciclo,
    });
    st.mov = $("#selMovVideo").value;
    $("#selMov").value = st.mov;
    if (!st.analisis.promedio) throw new Error("No se detectó un ciclo completo. Marca el recorte manual (cuadro de contacto inicial → siguiente contacto ipsilateral).");
    st.curvasUser = {};
    for (const id of IDS_ANGULO) st.curvasUser[id] = st.analisis.promedio[id];
    $("#estadoVideo").textContent = `Listo: ${st.analisis.ciclos.length} ciclo(s), pose en ${st.crudo.cuadros.length}/${st.crudo.total} cuadros.`;
    $("#avisoPrecision").hidden = false;
    $("#avisoPrecision").textContent = avisoPrecision($("#selCamara").value);
    $("#manIni").max = String(st.analisis.filas.length - 1);
    $("#manFin").max = String(st.analisis.filas.length - 1);
    if (st.analisis.ciclos[0]) {
      $("#manIni").value = String(st.analisis.ciclos[0].i0);
      $("#manFin").value = String(st.analisis.ciclos[0].i1);
    }
    construirGraficas();
    pintar();
  } catch (e) {
    console.error(e);
    $("#estadoVideo").textContent = e.message;
  } finally {
    $("#btnAnalizar").disabled = false;
    $("#progVideo").hidden = true;
  }
}

function conectar() {
  $("#btnModoDemo").onclick = () => setModo("demo");
  $("#btnModoVideo").onclick = () => setModo("video");
  $("#selMov").onchange = () => setMovimiento($("#selMov").value);
  $("#selMovVideo").onchange = () => { st.mov = $("#selMovVideo").value; $("#selMov").value = st.mov; pintarFases(); };
  for (const b of document.querySelectorAll("[data-plano]")) b.onclick = () => setPlano(b.dataset.plano);
  $("#btnPlay").onclick = () => {
    st.play = !st.play;
    $("#btnPlay").textContent = st.play ? "❚❚ Pausa" : "▶ Play";
  };
  $("#selVel").onchange = () => { st.vel = Number($("#selVel").value); };
  $("#barra").oninput = () => { st.play = false; $("#btnPlay").textContent = "▶ Play"; setPorcentaje(Number($("#barra").value)); };
  $("#chkBanda").onchange = () => { st.banda = $("#chkBanda").checked; pintar(); };
  $("#btnCsv").onclick = descargarCsv;
  $("#archVideo").onchange = () => {
    const f = $("#archVideo").files?.[0];
    if (!f) return;
    const v = $("#vidMarcha");
    v.src = URL.createObjectURL(f);
    $("#estadoVideo").textContent = `Video local: ${f.name} (no se sube).`;
    $("#btnAnalizar").disabled = false;
  };
  $("#btnAnalizar").onclick = analizar;
  $("#btnReanalizar").onclick = () => { $("#chkManual").checked = true; analizar(); };
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") { e.preventDefault(); $("#btnPlay").click(); }
    if (e.code === "ArrowRight") setPorcentaje(st.pct + 1);
    if (e.code === "ArrowLeft") setPorcentaje(st.pct - 1);
  });
}

function iniciar() {
  st.visor = new VisorMarcha($("#vista3d"));
  conectar();
  const q = new URLSearchParams(location.search);
  if (q.get("mov")) setMovimiento(q.get("mov"));
  else setMovimiento("marcha");
  if (q.get("plano")) setPlano(q.get("plano"));
  else setPlano("sagital");
  if (q.get("modo")) setModo(q.get("modo"));
  else setModo("demo");
  if (q.get("pct")) setPorcentaje(Number(q.get("pct")));
  construirGraficas();
  pintar();
  st.tPrev = performance.now();
  requestAnimationFrame(tick);
  window.__marcha.listo = true;
  window.__marcha.landmarksDemo = () => landmarksDesdePose(poseDemo(st.mov, st.pct).pose);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();
