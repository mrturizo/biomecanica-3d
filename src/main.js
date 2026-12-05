// Simulador 3D de biomecánica — interfaz y bucle principal.
import { Vector3 } from "three";
import { Golpe, ORIGEN } from "./golpe.js";
import { GolpeGenerico } from "./golpe_generico.js";
const crearGolpe = (d, r) => (d.motor === "generico" ? new GolpeGenerico(d, r) : new Golpe(d, r)); // v0.9: revés y saque usan el motor genérico
import { Escena } from "./escena.js";
import { Capas, NIVEL_COLOR } from "./capas.js";
import { GEOM, GEOM_TEXTO } from "./angulos.js";
import { Captura } from "./captura.js";
import { Anatomia } from "./anatomia.js";
import { Jugador } from "./jugador.js";
import { Video } from "./video.js";
import { Fantasma } from "./fantasma.js";
import { aLandmarks as aLandmarksPrueba } from "./esqueleto.js";
import { compararPoses, porQue, nombreArt } from "./diferencias.js";
import { calcularAngulos as calcularAngulosG, corto, fmt, fmtZ } from "./angulos_vivo.js";

const $ = (s) => document.querySelector(s);
const DATOS = window.BIO3D_DATOS;
const estado = { t: -0.9, play: false, vel: 0.25, bucle: true, golpeId: null, captura: null, tab: "fase" };
let G, E, C;

function iniciar() {
  E = new Escena($("#vista3d")); estado.fan = new Fantasma(E);
  window.__bio3d = { estado, get golpe() { return G; }, escena: E };
  llenarSelectorGolpes();
  cargarGolpe(Object.keys(DATOS.golpes)[0]);
  conectarUI();
  let ult = performance.now();
  const bucle = (ahora) => {
    const dt = Math.min(0.05, (ahora - ult) / 1000); ult = ahora;
    if (estado.play) { estado.t += dt * estado.vel; if (estado.t > G.def.t_fin) { if (estado.bucle) estado.t = G.def.t_inicio; else { estado.t = G.def.t_fin; estado.play = false; } } dibujar(); }
    E.render(); requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
  window.__bio3d.listo = true;
  window.__bio3d.anatomiaLista = () => !!estado.anatomia;
  window.__bio3d.jugadorListo = () => !!estado.jugador;
  window.__bio3d.cambiarVariante = cambiarVariante;
  // prototipo multiángulo: para renderizar el modelo desde varias cámaras y comparar con la verdad (herramientas/prueba_multiangulo_cg.py)
  window.__bio3d.irA = (t) => { estado.play = false; estado.t = t; dibujar(); E.render(); };
  window.__bio3d.landmarksEn = (t) => aLandmarksPrueba(G.estado(t).kin.P);
}

function llenarSelectorGolpes() {
  const s = $("#selGolpe"); s.innerHTML = "";
  for (const [id, g] of Object.entries(DATOS.golpes)) s.add(new Option(g.nombre, id));
}
function cargarGolpe(id, def) {
  if (def) DATOS.golpes[id] = def;
  const d = DATOS.golpes[id]; estado.golpeId = id;
  G = crearGolpe(d, DATOS.referencias[id] || DATOS.referencias[d.tabla_referencia_id] || Object.values(DATOS.referencias)[0]);
  const av = $("#avisoGolpe"); if (av) { av.innerHTML = d.aviso_golpe || ""; av.hidden = !d.aviso_golpe; }
  llenarVariantes(); reconstruir(); construirLineaTiempo(); $("#selGolpe").value = id;
  estado.fan?.poner(null); if ($("#difVariante")) $("#difVariante").hidden = true;
}
function reconstruir() {
  G.construir(); C ? Object.assign(C, { G }) : null;
  C = new Capas(E, G); estado.t = Math.max(G.def.t_inicio, Math.min(G.def.t_fin, estado.t));
  aplicarCapas(); dibujar(); panelVariantes(); marcarOpcionesSinEfecto();
}
// v0.8: opciones que en la combinación actual no cambian el cuerpo (p. ej. Paralelo fuera de ANS: Elliott 1989b solo midió ANS)
function marcarOpcionesSinEfecto() {
  for (const s of document.querySelectorAll("#variantes select")) for (const o of s.options) {
    const v = (G.def.variantes[s.dataset.grupo] || []).find((x) => x.id === o.value); if (!v) continue;
    const sin = v.solo_estancia && !v.solo_estancia.includes(G.sel.estancia);
    const sinSi = v.solo_si && !Object.entries(v.solo_si).every(([gr, l]) => l.includes(G.sel[gr])); // v0.9
    o.textContent = v.nombre + (sin ? " (en esta estancia solo cambia la bola)" : sinSi ? " (con esta combinación solo cambia la bola: la fuente no lo midió)" : "");
  }
}
// v0.8: al cambiar una variante, la combinación anterior queda como «fantasma» y se mide cuánto cambió el movimiento
const TITULOS = { efecto: "Efecto / trayectoria", estancia: "Estancia y situación", direccion: "Dirección", empunadura: "Empuñadura / fuente del codo" };
function cambiarVariante(grupo, valor, { silencio } = {}) {
  const viejo = G, antes = viejo.sel[grupo]; if (antes === valor) return;
  G = crearGolpe(viejo.def, viejo.refs); Object.assign(G.sel, viejo.sel, { [grupo]: valor });
  const s = document.querySelector(`[data-grupo="${grupo}"]`); if (s) s.value = valor;
  reconstruir(); if (!silencio) mostrarCambio(viejo, grupo, antes, valor);
}
function nombreVariante(grupo, id) { return (G.def.variantes[grupo] || []).find((v) => v.id === id)?.nombre || id; }
function mostrarCambio(Gv, grupo, antes, ahora) {
  const d = compararPoses(G, Gv); const cm = (x) => fmt(x * 100, 1);
  estado.fan.poner(Gv, G, `antes: ${nombreVariante(grupo, antes)}`); aplicarCapas();
  const quieto = d.maxCuerpo.d < 0.02;
  const pend = d.pendiente[0] != null && d.pendiente[1] != null && Math.abs(d.pendiente[0] - d.pendiente[1]) > 0.5 ? ` · pendiente de la raqueta al impacto ${fmt(d.pendiente[1], 1)}° → ${fmt(d.pendiente[0], 1)}°` : "";
  $("#difVariante").innerHTML = `<button class="cerrar" title="Cerrar">×</button><b>${TITULOS[grupo] || grupo}: ${nombreVariante(grupo, antes)} → ${nombreVariante(grupo, ahora)}</b><br>
    ${quieto ? `<span class="ilus">El cuerpo prácticamente no cambia</span> (máx. ${cm(d.maxCuerpo.d)} cm)` : `Cuerpo: ${cm(d.mediaCuerpo)} cm de media, máx. <b>${cm(d.maxCuerpo.d)} cm</b> (${nombreArt(d.maxCuerpo.j)}, ${d.maxCuerpo.kf})`}
    · raqueta: máx. <b>${cm(d.raquetaMax.d)} cm</b> ${d.raquetaMax.kf ? `(${d.raquetaMax.kf})` : ""}${pend}<br><span class="porque">${porQue(G, grupo, antes, ahora)}</span>
    <br><button class="irDif" data-t="${d.raquetaMax.t ?? d.maxCuerpo.t ?? 0}">Ver dónde cambia más (${d.raquetaMax.kf || d.maxCuerpo.kf})</button>
    <span class="nota">Naranja = antes (fantasma, capa «Comparar con la opción anterior»); celeste = trayectoria de la raqueta ahora.</span>`;
  $("#difVariante").hidden = false; estado.ultimaDif = { grupo, antes, ahora, d };
}

function llenarVariantes() {
  const cont = $("#variantes"); cont.innerHTML = "";
  const titulos = { efecto: "Efecto / trayectoria", estancia: "Estancia y situación", direccion: "Dirección", empunadura: "Empuñadura / fuente del codo" };
  for (const [grupo, lista] of Object.entries(G.def.variantes || {})) {
    const l = document.createElement("label"); l.textContent = titulos[grupo] || grupo;
    const s = document.createElement("select"); s.dataset.grupo = grupo;
    for (const v of lista) s.add(new Option(v.nombre, v.id)); s.value = G.sel[grupo];
    s.onchange = () => cambiarVariante(grupo, s.value);
    l.appendChild(s); cont.appendChild(l);
  }
}

// ---------------- línea de tiempo ----------------
function construirLineaTiempo() {
  const r = $("#tiempo"); r.min = G.def.t_inicio; r.max = G.def.t_fin; r.step = 1 / 240;
  const pista = $("#pistaFases"); pista.innerHTML = ""; const span = G.def.t_fin - G.def.t_inicio;
  for (const f of G.def.fases) { const d = document.createElement("div"); d.className = "bloque-fase"; d.style.left = ((f.t0 - G.def.t_inicio) / span) * 100 + "%"; d.style.width = ((f.t1 - f.t0) / span) * 100 + "%"; d.style.background = f.color; d.title = f.nombre; d.textContent = f.nombre; d.onclick = () => irFase(f); pista.appendChild(d); }
  for (const k of G.def.keyframes) { const m = document.createElement("div"); m.className = "marca-kf"; m.style.left = ((k.t - G.def.t_inicio) / span) * 100 + "%"; m.title = k.nombre + " (t = " + fmt(k.t, 3) + " s)"; pista.appendChild(m); }
  const bf = $("#botonesFase"); bf.innerHTML = "";
  G.def.fases.forEach((f, i) => { const b = document.createElement("button"); b.textContent = `${i + 1}. ${f.nombre}`; b.style.borderColor = f.color; b.onclick = () => irFase(f); bf.appendChild(b); });
}
function irFase(f) { const k = G.def.keyframes.find((x) => x.id === f.kf); estado.t = k ? k.t : f.t0; estado.play = false; dibujar(); }
function mover(dt) { estado.play = false; estado.t = Math.max(G.def.t_inicio, Math.min(G.def.t_fin, estado.t + dt)); dibujar(); }

// ---------------- capas ----------------
const CAPAS = ["jugador", "video", "fantasma", "anatomia", "anaHuesos", "anaMusculos", "anaOrganos", "anaNombres", "maniqui", "huesos", "musculos", "nombresMusculos", "fuerzas", "cadena", "estela", "trayectorias", "angulos", "raqueta", "bola", "normal", "captura"];
function aplicarCapas() {
  const on = (id) => $("#c_" + id)?.checked;
  for (const n of ["huesos", "musculos", "fuerzas", "cadena", "estela", "trayectorias", "angulos", "raqueta", "bola"]) E.grupos[n].visible = on(n);
  $("#panelVideo").hidden = !on("video");
  if (on("jugador")) cargarJugador();
  if (estado.jugador) estado.jugador.grupo.visible = on("jugador");
  if (on("anatomia")) cargarAnatomia();
  if (estado.anatomia) { estado.anatomia.grupo.visible = on("anatomia"); Object.assign(estado.anatomia.ver, { huesos: on("anaHuesos"), musculos: on("anaMusculos"), organos: on("anaOrganos") }); }
  E.grupos.maniqui.visible = on("maniqui");
  if (estado.fan) estado.fan.grupo.visible = on("fantasma") && !!estado.fan.G;
  E.opacidadManiqui(on("huesos") || on("musculos") ? Number($("#opManiqui").value) : 1);
  E.normalFlecha.visible = on("normal") && on("raqueta");
  E.grupos.captura.visible = on("captura") && !!estado.captura;
  dibujar();
}

// Anatomía realista: se carga bajo demanda (datos/anatomia/anatomia_datos.js, ~12 MB) con una etiqueta <script> (funciona con file://)
function cargarAnatomia() {
  if (estado.anatomia || estado.cargandoAnatomia) return;
  estado.cargandoAnatomia = true; $("#estadoAnatomia").textContent = "cargando anatomía…";
  const listo = () => { try { estado.anatomia = new Anatomia(E, window.BIO3D_ANATOMIA); $("#estadoAnatomia").textContent = "BodyParts3D · CC BY-SA 2.1 JP"; aplicarCapas(); } catch (e) { console.error(e); $("#estadoAnatomia").textContent = "error: " + e.message; } };
  if (window.BIO3D_ANATOMIA) return listo();
  const sc = document.createElement("script"); sc.src = "datos/anatomia/anatomia_datos.js"; sc.onload = listo; sc.onerror = () => ($("#estadoAnatomia").textContent = "no se encontró datos/anatomia/anatomia_datos.js"); document.body.appendChild(sc);
}

// Jugador vestido (v0.8): personaje CC0 de Quaternius, se carga bajo demanda (datos/jugador/jugador_datos.js, ~2 MB)
function cargarJugador() {
  if (estado.jugador || estado.cargandoJugador) return;
  estado.cargandoJugador = true; $("#estadoJugador").textContent = "cargando jugador…";
  const listo = () => Jugador.crear(E, window.BIO3D_JUGADOR).then((j) => { estado.jugador = j; $("#estadoJugador").textContent = "Quaternius · CC0"; aplicarCapas(); })
    .catch((e) => { console.error(e); $("#estadoJugador").textContent = "error: " + e.message; });
  if (window.BIO3D_JUGADOR) return listo();
  const sc = document.createElement("script"); sc.src = "datos/jugador/jugador_datos.js"; sc.onload = listo; sc.onerror = () => ($("#estadoJugador").textContent = "no se encontró datos/jugador/jugador_datos.js"); document.body.appendChild(sc);
}

// ---------------- dibujo de un instante ----------------
function dibujar() {
  if (!G) return;
  const t = estado.t; const st = G.estado(t); const prev = G.estado(t - 1 / 240, false);
  E.actualizarCuerpo(st.kin);
  if (st.bola) { E.bola.position.copy(st.bola); E.bola.rotation.x += 0; const giro = (G.bola.rpm || 0) / 60 * 2 * Math.PI * Math.max(0, t); E.bola.rotation.set(G.variante("efecto")?.id?.startsWith("slice") ? -giro : giro, 0, 0); E.flechaGiro.position.copy(st.bola).add(new Vector3(0, 0.07, 0)); E.flechaGiro.visible = t > 0; }
  const fase = G.fase(t);
  C.actualizarMusculos(st.kin, fase, $("#c_nombresMusculos").checked && $("#c_musculos").checked);
  C.actualizarEstela(t, Number($("#largoEstela").value));
  C.actualizarFuerzas(t, st.kin, prev.kin, 1 / 240);
  // captura
  let Pcap = null;
  if (estado.captura) { Pcap = estado.captura.en(t, st.kin.P.centro_pelvis); C.actualizarCaptura($("#c_captura").checked ? Pcap : null); }
  if (estado.jugador?.grupo.visible) estado.jugador.actualizar(st.kin);
  if (estado.fan?.grupo.visible) estado.fan.actualizar(t);
  estado.video?.sincronizar(t, estado.play, estado.vel);
  if (estado.anatomia?.grupo.visible) { estado.anatomia.listaMusculos = G.def.musculos.lista; estado.anatomia.actualizar(st.kin, fase, $("#c_anaNombres").checked); }
  const filas = calcularAngulos(st, Pcap);
  C.actualizarAngulos(st.kin, filas);
  // textos
  $("#tiempo").value = t; $("#lblTiempo").textContent = `t = ${fmt(t, 3)} s respecto al impacto`;
  $("#lblFase").textContent = fase.nombre; $("#lblFase").style.background = fase.color;
  const kf = G.keyframeCercano(t); const enKf = Math.abs(kf.t - t) < 0.006;
  const ilus = enKf ? Object.entries(kf.pose).filter(([, v]) => v.tipo === ORIGEN.ILUS).map(([d]) => NOMBRE_DOF[d] || d) : [];
  const av = $("#avisoIlustrativo");
  av.innerHTML = enKf ? `<b>${kf.nombre}</b> · ${ilus.length ? `<span class="ilus">Ilustrativo, sin dato verificado:</span> ${ilus.join(", ")}` : "todas las articulaciones con fuente"}` : `<span class="ilus">Entre cuadros clave: pose interpolada (ilustrativa)</span> · ${kf.nombre} está a ${fmt(Math.abs(kf.t - t) * 1000, 0)} ms`;
  panelFase(fase, st); panelAngulos(filas); panelCadena(t); panelComparar(filas);
  $("#btnPlay").textContent = estado.play ? "⏸ Pausa" : "▶ Play";
}

const NOMBRE_DOF = { pelvis_yaw: "giro de pelvis", tronco_yaw: "giro de hombros", tronco_flex: "inclinación del tronco", tronco_incl: "inclinación lateral", pelvis_tilt: "basculación de pelvis",
  cadera_der_flex: "flexión de cadera der.", cadera_der_abd: "abducción de cadera der.", cadera_der_rot: "rotación de cadera der.", rodilla_der_flex: "rodilla der.", hombro_der_flex: "flexión de hombro",
  hombro_der_abd: "abducción de hombro", hombro_der_rot: "rotación de hombro", codo_der_flex: "codo", antebrazo_pron: "pronación", muneca_der_ext: "muñeca", hombro_izq_flex: "brazo izquierdo",
  hombro_izq_abd: "brazo izquierdo (abd.)", codo_izq_flex: "codo izquierdo", raqueta_cara: "cara de la raqueta", talon_der: "talón derecho" };

function calcularAngulos(st, Pcap) { return calcularAngulosG(G, st, Pcap); }

function enlaceFuente(f) {
  if (!f) return "";
  const u = f.doi_pmid_url || ""; const doi = u.includes("doi.org/") ? "doi:" + u.split("doi.org/")[1] : u.replace(/^https?:\/\//, "");
  return `<a href="${u}" target="_blank" rel="noopener">${DATOS_FUENTE(f.fuente)} · ${doi}</a>`;
}
function textoRef(r) {
  if (!r || r.sinDato) return `<span class="ilus">sin dato verificado</span>${r?.fila ? " · " + enlaceFuente(r.fila) : ""}`;
  const f = r.fila;
  const rango = r.rango ? ` (rango ${fmt(r.min, 0)}–${fmt(r.max, 0)})` : r.de !== null ? ` ± ${fmt(r.de)}` : "";
  return `${fmt(r.valor)}°${rango} <span class="evt">(${r.kf?.nombre || r.evento})</span>${r.nota ? ` <span class="nota">${r.nota}</span>` : ""}${r.signoConvertido ? ` <span class="nota" title="${esc(f?.convencion_signo || "")}">signo convertido</span>` : ""} · ${enlaceFuente(f)}`;
}
function textoExtra(id) { const f = G.fila(id); if (!f) return ""; return `${f.valor} ${f.unidades || ""} <span class="evt">(${f.fase_evento}; ${f.variante})</span> · ${enlaceFuente(f)}`; }
function DATOS_FUENTE(id) { const f = G.refs.fuentes?.[id]; if (!f) return id || "—"; const m = f.cita.match(/^([^,.]+)[^(]*?(\d{4})/); return m ? `${m[1].split(" ")[0]} ${m[2]}` : id; }
const esc = (s) => String(s).replace(/"/g, "&quot;");

// ---------------- paneles ----------------
function panelFase(fase, st) {
  if (estado.tab !== "fase") return;
  const col = fase.col_musculos; const nt = G.def.musculos.niveles_texto;
  const mus = G.def.musculos.lista.map((m) => ({ m, n: m.niveles[col] })).sort((a, b) => (b.n ?? -9) - (a.n ?? -9));
  const kf = G.def.keyframes.find((k) => k.id === fase.kf);
  $("#panel").innerHTML = `<h2 style="border-color:${fase.color}">${fase.nombre}</h2><p>${fase.explicacion}</p>
   ${kf?.nota_tiempo ? `<p class="nota">${kf.nota_tiempo}</p>` : ""}
   <h3>Músculos que trabajan</h3><p class="nota">Intensidad cualitativa según estudios EMG (no son porcentajes). Morado = sin EMG, inferido del movimiento. Gris = sin dato en esta fase.</p>
   ${G.def.motor === "generico" ? "" : G.variante("efecto")?.id === "slice" || G.variante("estancia")?.id === "abierta_defensiva" ? `<p class="ilus"><b>Sin EMG propio del slice ni del defensivo:</b> los niveles son los del drive de ataque.</p>` : `<p class="nota">Sin EMG propio del slice ni del defensivo.</p>`}
   ${mus.some(({ n }) => n === null || n === undefined) ? `<p class="nota"><span class="punto" style="background:#${NIVEL_COLOR(null).getHexString()}"></span> <b>Sin dato en esta fase (gris):</b> ${mus.filter(({ n }) => n === null || n === undefined).map(({ m }) => m.nombre).join(", ")}.</p>` : ""}
   <ul class="lista-musculos">${mus.map(({ m, n }) => `<li><span class="punto" style="background:#${NIVEL_COLOR(n).getHexString()}"></span><b>${m.nombre}</b> · ${nt[String(n)] ?? "sin dato"} <small>${m.fuente}</small></li>`).join("")}</ul>
   <p class="nota">Fuentes EMG: ${G.def.musculos.nota}</p>
   <h3>Órganos y sistemas que participan</h3><ul>${fase.organos.map((o) => `<li>${o}</li>`).join("")}</ul>
   <p class="nota">Explicación general de fisiología, sin cifras. ${G.avisos.map((a) => `<br><span class="ilus">${a}</span>`).join("")}</p>`;
}
function panelAngulos(filas) {
  if (estado.tab !== "angulos") return;
  const filasHtml = Object.values(filas).map((f) => {
    const pobRef = f.cerca?.fila ? DATOS_FUENTE(f.cerca.fila.fuente) + (f.cerca.grupo ? ` grupo ${f.cerca.grupo}` : "") : "";
    const est = !f.juzgado ? "" : f.clase === "violeta" ? `<span class="insignia">otro estudio o población: ${pobRef}${f.z !== null ? ` · z ${fmtZ(f.z)}` : f.delta !== null ? ` · Δ ${f.delta >= 0 ? "+" : ""}${fmt(f.delta)}°` : ""}</span>`
      : f.clase === "sinde" ? `<span class="insignia sinde">objetivo sin DE: ${pobRef}${f.delta !== null ? ` · Δ ${f.delta >= 0 ? "+" : ""}${fmt(f.delta)}°` : ""}</span>`
      : f.z !== null ? `<span class="${f.clase}">${f.maxT !== null && f.maxT !== undefined ? `máx. de la ventana de apoyo ${fmt(f.vz)}° (t = ${fmt(f.maxT, 3)} s) → ` : f.vz !== f.v && f.vz !== undefined ? `ángulo geométrico ${fmt(f.vz)}° → ` : ""}z ${fmtZ(f.z)} (${pobRef})</span>`
      : f.cerca?.signo_dudoso ? `<span class="z-ambar">signo dudoso (Elliott 1989b, sin DE): ventana ilustrativa ${fmt(f.cerca.min, 1)}–${fmt(f.cerca.max, 1)}° · ${f.enRango ? "dentro" : "fuera"} · siempre ámbar, nunca rojo</span>`
      : f.enRango !== null && f.cerca?.rango && f.cerca?.fila?.fuente === "martin2021" ? `<span class="${f.clase}">${f.enRango ? "dentro" : "fuera"} del rango publicado (${fmt(f.cerca.min, 0)}–${fmt(f.cerca.max, 0)}°)</span>` : f.clase === "gris" ? `<span class="gris">sin dato verificado</span>` : "";
    const org = f.origen.tipo === ORIGEN.INTERP ? `interpolado entre «${f.origen.entre[0]}» y «${f.origen.entre[1]}»` : f.origen.tipo === ORIGEN.ILUS ? `<span class="ilus">ilustrativo, sin dato verificado</span>${f.origen.nota ? " · " + f.origen.nota : ""}` : f.origen.tipo === ORIGEN.AJUSTE ? `ajustado · ${f.origen.nota || ""}` : f.origen.tipo === ORIGEN.DER ? `derivado · ${f.origen.nota || ""}` : `con fuente${f.origen.nota ? " · " + f.origen.nota : ""}`;
    return `<div class="fila-ang ${f.clase}"><div class="cab"><b>${f.a.nombre}${f.etiqueta ? ` · <i>${f.etiqueta}</i>` : ""}</b><span class="valor">${fmt(f.v)}°</span></div>
      <div class="sub">${org} ${est}</div>
      <div class="refs">${f.refs.map((r) => `<div>Ref.: ${textoRef(r)}</div>`).join("")}${(f.a.extras || []).map((id) => `<div>Otra fuente: ${textoExtra(id)}</div>`).join("")}</div>
      ${f.a.rango_texto ? `<div class="sub rango">${f.a.rango_texto}</div>` : ""}
      <div class="sub">${f.a.conv}${f.cerca?.fila?.aplicabilidad_2d ? ` · con una cámara 2D: ${f.cerca.fila.aplicabilidad_2d}` : ""}</div></div>`;
  }).join("");
  $("#panel").innerHTML = `<h2>Ángulos articulares en vivo</h2><p class="nota">z = (modelo − media) / DE, solo en el cuadro clave de la referencia y solo para filas del mismo estudio y grupo que el conjunto activo: verde |z| ≤ 1 (o dentro de un rango publicado) · ámbar 1 < |z| ≤ 2 (o fuera de un rango publicado) · rojo |z| > 2. Violeta = otro estudio o población (insignia, nunca rojo). Azul = objetivo sin DE (insignia, nunca rojo). Ámbar claro = ilustrativo o derivado. Gris = interpolado o sin dato. Los máximos de Martin se comparan con el máximo de la VENTANA DE APOYO (inicio → impacto); después del impacto, gris. Etiqueta y z salen siempre de la misma magnitud (con la empuñadura Elliott, el ángulo incluido 3D convertido). Muñeca: flexión +, extensión − (Pedro 2022). Los ángulos de la pierna derecha son los efectivos de la IK.</p><p class="nota"><b>Conjunto activo:</b> ${G.talonPelvis?.conjunto || "—"}${G.variante("empunadura")?.tren_superior ? (["topspin", "plano"].includes(G.sel.efecto) ? " · empuñadura Elliott: hombro (tronco–brazo), codo y muñeca de Elliott 1989b Gm (fin del backswing e impacto) y línea de hombros al impacto; Pedro 2022 pasa a insignia violeta" : " · empuñadura Elliott en globo/slice: Elliott 1989b solo midió drives con topspin → sus filas del brazo son violeta y no fijan la pose") : ""}.</p>${filasHtml}`;
}
function panelCadena(t) {
  if (estado.tab !== "cadena") return;
  const c = G.def.cadena_cinetica, est = G.variante("estancia"), frs = est?.frs; const tm = t * 1000;
  const lista = [...c.picos_velocidad_lineal.map((p) => ({ n: `${p.segmento}: pico ${fmt(p.valor)} ${p.unidad}`, t: p.t_ms })), ...c.eventos.map((e) => ({ n: `${e.nombre}: ${e.valor}`, t: e.t_ms }))].sort((a, b) => a.t - b.t);
  $("#panel").innerHTML = `<h2>Cadena cinética y fuerzas</h2>
   <p>La energía nace en el suelo y sube de segmento en segmento: piernas → cadera → tronco → hombro → codo → muñeca → raqueta. Cada pico llega un poco después del anterior.</p>
   <div class="reloj">Ahora: <b>${fmt(tm, 0)} ms</b> respecto al impacto</div>
   <ul class="cadena">${lista.map((e) => `<li class="${Math.abs(e.t - tm) < 25 ? "activo" : e.t < tm ? "pasado" : ""}"><span class="ms">${e.t > 0 ? "+" : ""}${e.t} ms</span> ${e.n}</li>`).join("")}</ul>
   <p class="nota">${c.fuente}. ${c.nota_forma}</p>
   <h3>Quién aporta la velocidad de la raqueta</h3><ul class="barras">${c.contribuciones.items.map(([n, v]) => `<li><span>${n}</span><i style="width:${Math.max(0, v) * 1.8}px"></i> ${fmt(v)} %</li>`).join("")}</ul><p class="nota">${c.contribuciones.fuente}</p>
   <h3>Fuerza del suelo bajo el pie derecho</h3>${frs ? `<p>${est.nombre}: vertical <b>${fmt(frs.vertical)} N/kg</b> (${fmt(frs.vertical / 9.81, 2)} × peso corporal), lateral <b>${fmt(frs.lateral)}</b> (${fmt(frs.lateral / 9.81, 2)}×), anterior <b>${fmt(frs.anterior)}</b> (${fmt(frs.anterior / 9.81, 2)}×).</p>` : ""}
   <p class="nota">${G.def.fuerzas.frs_fuente}. ${G.def.fuerzas.conversion}. ${G.def.fuerzas.nota}</p>`;
}
const ESTADO_TXT = { verde: "verde", ambar: "ámbar", rojo: "|z| > 2", violeta: "otro estudio", sinde: "sin DE", gris: "ilustrativo / sin dato", ajuste: "ajuste" };
function fmtU(v, u) { return u === "m" ? `${fmt(v, 2)} m` : u === "cm" ? `${fmt(v, 0)} cm` : u === "m/s" ? `${fmt(v, 2)} m/s` : `${fmt(v, 1)}°`; }
function panelVariantes() {
  const r = G.resultadoRestricciones?.[0]; const tp = G.talonPelvis;
  const duras = G.fisicas || [];
  // v0.6: los grises (ilustrativo, derivado o sin dato) se listan UNA vez, en una línea, y no cuentan
  const grises = (G.blandas || []).filter((b) => b.estado === "gris");
  const bl = (G.blandas || []).filter((b) => b.estado !== "gris").map((b) => {
    const ven = b.min !== undefined && b.min !== null ? ` · ${b.z !== undefined ? "±1 DE" : "ventana"} ${fmtU(b.min, b.u)}${b.max !== null && b.max !== undefined ? ` a ${fmtU(b.max, b.u)}` : " o más"}` : "";
    const fs = [...(b.filas || []).map((id) => enlaceFuente(G.fila(id))), ...(b.fuentes || []).map((id) => { const f = G.refs.fuentes?.[id]; return f ? `<a href="https://doi.org/${f.doi}" target="_blank" rel="noopener">${DATOS_FUENTE(id)} · doi:${f.doi}</a>` : ""; })].filter(Boolean).join(" · ");
    const val = b.v2 !== undefined ? `${fmtU(b.v, b.u)} / ${fmtU(b.v2, b.u)}` : fmtU(b.v, b.u);
    const zTxt = b.z !== undefined && b.z !== null && b.media !== undefined ? ` · media ${fmtU(b.media, b.u)} ± ${fmt(b.de, 1)} → <b>z ${fmtZ(b.z)}</b>` : b.z !== undefined && b.z !== null ? ` · <b>z ${fmtZ(b.z)}</b> ${b.zIlustrativa ? "(ilustrativa)" : "(Choi y Kim 2005)"}` : "";
    const dTxt = b.delta !== undefined && b.delta !== null ? ` · Δ ${b.delta >= 0 ? "+" : ""}${fmtU(b.delta, b.u)}` : "";
    const refTxt = b.ref !== undefined ? ` · ref. ${fmtU(b.ref, b.u)}` : "";
    const insignia = b.estado === "violeta" ? `<span class="insignia">otro estudio: ${b.poblacion}${b.z === undefined ? refTxt + dTxt : ""}</span>`
      : b.estado === "sinde" ? `<span class="insignia sinde">sin DE${refTxt}${dTxt}${b.cumple === false ? " · NO CUMPLE" : b.cumple === true ? " · cumple" : ""}</span>`
      : b.estado === "ajuste" ? `<span class="insignia ajuste">${b.id === "alcance" && G.talonPelvis?.etapa === "estrechar_abd" ? "ajuste por abducción" : "ajuste por alcance"}</span>`
      : b.signoDudoso ? `<span class="est">ámbar · signo dudoso</span>${b.poblacion ? ` <span class="pob">· ${b.poblacion}</span>` : ""}`
      : b.fueraRango !== undefined ? `<span class="est">${b.fueraRango ? "fuera del rango publicado" : "dentro del rango publicado"}</span>${b.poblacion ? ` <span class="pob">· ${b.poblacion}</span>` : ""}`
      : `<span class="est">${ESTADO_TXT[b.estado]}</span>${b.poblacion && b.estado !== "ambar" ? ` <span class="pob">· ${b.poblacion}</span>` : ""}`;
    return `<li class="bl-${b.estado}" data-id="${b.id}"><span class="sem"></span><b>${b.nombre}:</b> ${b.sinDato ? `<span class="ilus">sin dato verificado</span> (modelo ${val})` : `${val}${zTxt}${b.ref !== undefined ? "" : ven}`} ${insignia}<br><small>${b.texto || ""}${fs ? " · " + fs : ""}</small></li>`;
  }).join("");
  const ajustes = tp ? [`optimizador Σz² sobre la posición de la pelvis = ${fmt(tp.sumaZ2, 2)} (${tp.items.filter((i) => i.z !== null).length} filas)${tp.etapa === "sin_solucion" ? " · sin solución con todas las filas dentro de ±1 DE: compromiso por mínimos cuadrados" : ""}; talón ${fmt(tp.talon, 1)}°${tp.troncoFlex !== undefined ? `; flexión propia del tronco en el fin del backswing ${fmt(tp.troncoFlex, 1)}° (ilustrativa, la elige el optimizador)` : ""}; dirección del pie derecho ${fmt(G.aperturaPie || 0, 0)}° respecto a la FK (ilustrativa; + = hacia la red)${G.tobilloDer ? `; tobillo derecho ≤ ${fmt(G.tobilloDer.d * 100, 1)} cm` : ""}`,
    `pelvis: curva suave (PCHIP) entre los cuadros clave de raíz; las piernas, por IK hacia los pies; ${G.ajustesRaiz ? `${G.ajustesRaiz.bajar} cuadros bajan la pelvis para que las piernas lleguen y ${G.ajustesRaiz.monotonia} la suben o bajan para que la rodilla derecha no vuelva a flexionarse` : ""}`].filter(Boolean) : [];
  const grisHtml = grises.length ? `<div class="grises"><span class="sem"></span><b>Ilustrativo o sin dato (no cuenta):</b> ${grises.map((b) => `${b.nombre.replace(/ \(.*\)$/, "")} ${b.v2 !== undefined ? `${fmtU(b.v, b.u)} / ${fmtU(b.v2, b.u)}` : fmtU(b.v, b.u)}`).join(" · ")}</div>` : "";
  const ef = G.variante("efecto"), es = G.variante("estancia"), di = G.variante("direccion");
  $("#infoVariante").innerHTML = `<div class="plegar" title="Plegar / desplegar">Comprobaciones ▾</div><div class="tit-bl">Restricciones DURAS (solo físicas) ${duras.every((d) => d.ok) ? "✔" : "⚠"}</div><div class="duras">${duras.map((d) => `<span class="${d.ok ? "ok" : "fuera"}">${d.n}: ${d.t}</span>`).join(" · ")}</div>
   <div class="tit-bl">COMPROBACIONES · conjunto activo: ${tp?.conjunto || "—"}</div>${tp?.aviso ? `<div class="aviso-martin">⚠ ${tp.aviso}</div>` : ""}<ul class="blandas">${bl}</ul>${grisHtml}
   ${G.def.motor === "generico" ? `<div class="nota">Motor genérico (v0.9): los valores con fuente se ponen tal cual en su cuadro clave (no se mueven dentro de ±1 DE); el brazo de la raqueta lo elige un ajuste para llegar al objetivo de raqueta (punto de impacto publicado o ilustrativo) sin atravesar el cuerpo. Verde |z| ≤ 1, ámbar 1–2, rojo > 2; violeta = otro estudio o definición; «sin DE» = valor publicado sin desviación (se muestra Δ).${G.auxiliares ? ` Cuadros auxiliares de física: ${G.auxiliares}.` : ""}</div>` : `<div class="nota">Filas del conjunto activo con media ± DE: se mueven hasta ±1 DE (optimizador Σz² sobre la posición de la pelvis) y se colorean por z: verde |z| ≤ 1, ámbar 1 < |z| ≤ 2 (o fuera de un rango publicado), rojo |z| > 2. Violeta = otro estudio o población (nunca rojo). Azul = objetivo sin DE (nunca rojo). Naranja = ajuste (estrechar por alcance o por abducción; se cuenta aparte). Ámbar con «signo dudoso» = sin DE y signo poco claro (nunca rojo). Gris = ilustrativo, derivado o sin dato (una vez por pose, no cuenta).</div>`}
   ${ajustes.length ? `<div class="nota">Apoyo: ${ajustes.join(" · ")}.</div>` : ""}
   ${G.ajusteAltura ? `<div class="nota">Defensivo: abducción de hombro al impacto (ilustrativa) ${fmt(G.ajusteAltura.de, 0)}→${fmt(G.ajusteAltura.a, 0)}° para bajar el impacto${G.ajusteAltura.limitadoPorPendiente ? " (limitado por la pendiente de la raqueta)" : ""}.</div>` : ""}
   ${di?.nota ? `<div class="nota">${di.nota}</div>` : ""}
   ${es?.aviso ? `<div class="ilus">${es.aviso}</div>` : ""}${ef?.aviso ? `<div class="ilus">${ef.aviso}</div>` : ""}<div class="ilus">Salida y efecto de la bola: ilustrativos.</div>`;
}
function panelComparar(filas) {
  if (estado.tab !== "comparar") return;
  const cap = estado.captura;
  let html = `<h2>Comparar con tu captura</h2><p>Carga un archivo <code>bio3d-captura/1</code> con los landmarks de MediaPipe de tu golpe (desde el analizador de cámara). Se dibuja en naranja sobre el maniquí y se comparan los ángulos que se pueden medir desde los puntos.</p>
   <p><button id="btnEjemplo">Cargar captura de ejemplo (sintética)</button> <label class="boton">Cargar archivo…<input type="file" id="archCaptura" accept=".json" hidden></label></p>`;
  if (cap) {
    html += `<p class="nota">${esc(cap.meta.descripcion || "")}</p><label>Giro de la captura <input type="range" id="giroCap" min="-180" max="180" step="1" value="${cap.giroExtra}"> ${cap.giroExtra}°</label>
     <label><input type="checkbox" id="anclarCap" ${cap.anclar ? "checked" : ""}> Anclar su pelvis a la del modelo</label>
     <table class="tabla-comp"><tr><th>Ángulo</th><th>Modelo</th><th>Captura</th><th>Dif.</th></tr>${Object.values(filas).filter((f) => f.a.geom).map((f) => `<tr><td title="${esc(GEOM_TEXTO[f.a.geom])}">${corto(f.a.nombre)}</td><td>${fmt(f.geo)}°</td><td>${fmt(f.cap)}°</td><td>${f.cap === null ? "—" : fmt(f.cap - f.geo)}°</td></tr>`).join("")}</table>
     <p class="nota">Ángulos calculados igual para ambos, desde los puntos (columna «Modelo» = geometría del maniquí, puede diferir un poco del valor anatómico del panel Ángulos). MediaPipe suele errar 3–9° frente a marcadores (Bini 2023).</p>`;
  }
  $("#panel").innerHTML = html;
  $("#btnEjemplo").onclick = () => usarCaptura(DATOS.ejemplos?.captura_sintetica);
  $("#archCaptura").onchange = (ev) => leerArchivo(ev.target.files[0], (j) => usarCaptura(j));
  if (cap) { $("#giroCap").oninput = (e) => { cap.giroExtra = Number(e.target.value); dibujar(); }; $("#anclarCap").onchange = (e) => { cap.anclar = e.target.checked; dibujar(); }; }
}
function usarCaptura(j) { try { if (!j) throw new Error("No hay captura de ejemplo"); estado.captura = new Captura(j); $("#c_captura").checked = true; aplicarCapas(); } catch (e) { alert(e.message); } }
function leerArchivo(f, cb) { if (!f) return; const r = new FileReader(); r.onload = () => { try { cb(JSON.parse(r.result)); } catch (e) { alert("No se pudo leer el JSON: " + e.message); } }; r.readAsText(f); }
function panelFuentes() {
  const fs = G.refs.fuentes || {};
  if (G.def.motor === "generico") { panelFuentesGenerico(fs); return; }
  $("#panel").innerHTML = `<h2>Fuentes</h2><p class="nota">Todas las cifras salen de la tabla de Biomecánica (angulos_referencia.json v${G.refs.meta?.version || "?"}, ${Object.keys(G.refs.filas || {}).length} filas) y de las figuras de la página del drive. Lo que no tiene dato se muestra como ilustrativo.</p>
   <h3>Raqueta y agarre (v0.8)</h3><p class="nota">Raqueta dibujada con medidas reales de fabricante (no de la tabla): 68,5 cm, cabeza ovalada de ~630 cm² por dentro, perfil 2,3 cm, cordaje 16×19, mango octogonal de ~11 cm de perímetro. El centro de la cabeza dibujada queda 1,5 cm por debajo del punto de impacto del modelo (imperceptible frente a los 6,7 cm de la bola). <b>Agarre:</b> el eje del mango va a 35° de la mano hacia el pulgar y 3 cm hacia la palma, con la culata 8 cm por debajo del agarre (ilustrativo); los dedos del jugador vestido se cierran sobre el mango (cálculo geométrico, solo de aspecto). <span class="ilus">La relación mano–cara es la misma en todas las opciones de empuñadura</span> (palma paralela al cordaje, como un Eastern): la cara de la raqueta sale de Elliott y Marsh 1989 y la pronación de Pedro 2022, así que girar la mano a otro bisel (semi-western, western) cambiaría una de las dos sin dato. Las opciones Eastern/Western cambian el codo (Reid 2013, ≈130° y ≈100° al impacto), no la posición de la mano en el mango.</p>
   <h3>Sin dato verificado</h3><ul>${G.def.sin_dato.map((s) => `<li>${s}</li>`).join("")}</ul>
   <h3>Referencias</h3><ol class="fuentes">${Object.values(fs).map((f) => `<li>${f.cita} ${f.doi ? `<a href="https://doi.org/${f.doi}" target="_blank">doi:${f.doi}</a>` : f.url ? `<a href="${f.url}" target="_blank">${f.url}</a>` : ""}</li>`).join("")}</ol>
   <h3>Avisos de la tabla</h3><ul>${(G.refs.meta?.advertencias || []).map((a) => `<li>${a}</li>`).join("")}</ul>`;
}

// v0.9: fuentes de los golpes con motor genérico (revés y saque): su propia tabla de referencias, con DOI/PMID/URL por fila
function panelFuentesGenerico(fs) {
  const filas = Object.values(G.refs.filas || {});
  $("#panel").innerHTML = `<h2>Fuentes · ${G.def.nombre}</h2><p class="ilus">${G.def.aviso_golpe || ""}</p>
   <p class="nota">Cifras de la tabla de este golpe (${G.def.tabla_referencia}, ${filas.length} filas). Ámbar = ilustrativo, sin fuente. «Derivado» = calculado con números publicados (se explica en cada caso). «Interpretado» = la definición de la fuente no es exactamente la del modelo.</p>
   <h3>Filas con fuente</h3><ul class="fuentes">${filas.map((f) => `<li><b>${f.articulacion}</b> · ${f.fase_evento} · ${f.variante}: <b>${f.valor}</b> ${f.unidades || ""} — ${enlaceFuente(f)}<br><small>${f.definicion || ""} ${f.notas || ""}</small></li>`).join("")}</ul>
   <h3>Sin dato verificado</h3><ul>${(G.def.sin_dato || []).map((s) => `<li>${s}</li>`).join("")}</ul>
   <h3>Referencias</h3><ol class="fuentes">${Object.values(fs).map((f) => `<li>${f.cita} ${f.doi ? `<a href="https://doi.org/${f.doi}" target="_blank">doi:${f.doi}</a>` : ""} ${f.url ? `<a href="${f.url}" target="_blank">${f.url}</a>` : ""} ${f.acceso ? `<small>(${f.acceso})</small>` : ""}</li>`).join("")}</ol>
   <h3>Avisos de la tabla</h3><ul>${(G.refs.meta?.advertencias || []).map((a) => `<li>${a}</li>`).join("")}</ul>`;
}

// ---------------- controles ----------------
function conectarUI() {
  estado.video = new Video($("#panelVideo"), (t) => { if (t !== undefined) { estado.t = t; estado.play = false; } dibujar(); });
  $("#btnPlay").onclick = () => { if (estado.t >= G.def.t_fin) estado.t = G.def.t_inicio; estado.play = !estado.play; dibujar(); };
  $("#btnInicio").onclick = () => { estado.t = G.def.t_inicio; estado.play = false; dibujar(); };
  $("#btnFin").onclick = () => { estado.t = G.def.t_fin; estado.play = false; dibujar(); };
  $("#btnAtras").onclick = () => mover(-0.05); $("#btnAdelante").onclick = () => mover(0.05);
  $("#btnCuadroAtras").onclick = () => mover(-1 / 120); $("#btnCuadroAdelante").onclick = () => mover(1 / 120);
  $("#tiempo").oninput = (e) => { estado.t = Number(e.target.value); estado.play = false; dibujar(); };
  $("#velocidad").onchange = (e) => (estado.vel = Number(e.target.value));
  $("#bucle").onchange = (e) => (estado.bucle = e.target.checked);
  for (const id of CAPAS) $("#c_" + id)?.addEventListener("change", aplicarCapas);
  $("#opManiqui").oninput = aplicarCapas; $("#largoEstela").oninput = dibujar;
  document.querySelectorAll("[data-vista]").forEach((b) => (b.onclick = () => E.vista(b.dataset.vista)));
  document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { estado.tab = b.dataset.tab; document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("activa", x === b)); if (estado.tab === "fuentes") panelFuentes(); else dibujar(); }));
  $("#selGolpe").onchange = (e) => cargarGolpe(e.target.value);
  $("#difVariante").addEventListener("click", (e) => { if (e.target.closest(".cerrar")) $("#difVariante").hidden = true;
    const b = e.target.closest(".irDif"); if (b) { estado.t = Number(b.dataset.t); estado.play = false; dibujar(); } });
  $("#infoVariante").addEventListener("click", (e) => { if (e.target.closest(".plegar")) $("#infoVariante").classList.toggle("plegado"); });
  $("#archGolpe").onchange = (ev) => leerArchivo(ev.target.files[0], (j) => { try { cargarGolpe(j.id || "golpe_cargado", j); } catch (e) { alert(e.message); } });
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" && e.target.type !== "range" && e.target.type !== "checkbox") return;
    if (e.code === "Space") { e.preventDefault(); $("#btnPlay").click(); }
    else if (e.key === "ArrowRight") mover(e.shiftKey ? 0.05 : 1 / 120); else if (e.key === "ArrowLeft") mover(e.shiftKey ? -0.05 : -1 / 120);
    else if (/^[1-9]$/.test(e.key) && G.def.fases[Number(e.key) - 1]) irFase(G.def.fases[Number(e.key) - 1]);
  });
  // parámetros de URL (útiles para pruebas y para compartir una vista): ?t=0&vista=atras&efecto=slice&tab=angulos
  const u = new URLSearchParams(location.search);
  if (u.get("golpe") && DATOS.golpes[u.get("golpe")]) cargarGolpe(u.get("golpe")); // v0.9: ?golpe=tenis_saque
  for (const g of Object.keys(G.def.variantes || {})) if (u.get(g)) { G.sel[g] = u.get(g); document.querySelector(`[data-grupo="${g}"]`).value = u.get(g); }
  if ([...u.keys()].some((k) => k in (G.def.variantes || {}))) reconstruir();
  // ?comparar=efecto:topspin → fantasma de esa combinación (pruebas y capturas)
  if (u.get("comparar")) { const [g0, v0] = u.get("comparar").split(":"); const ahora = G.sel[g0]; if (ahora && v0 && v0 !== ahora) { cambiarVariante(g0, v0, { silencio: true }); cambiarVariante(g0, ahora); } }
  if (u.get("video") === "ejemplo") { $("#c_video").checked = true; estado.video.cargarEjemplo(); }
  if (u.get("capas")) { const on = new Set(u.get("capas").split(",")); for (const id of CAPAS) { const c = $("#c_" + id); if (c) c.checked = on.has(id); } aplicarCapas(); }
  if (u.get("t")) { estado.t = Number(u.get("t")); }
  if (u.get("vista")) E.vista(u.get("vista"), false);
  if (u.get("tab")) document.querySelector(`[data-tab="${u.get("tab")}"]`)?.click();
  if (u.get("ejemplo")) usarCaptura(DATOS.ejemplos?.captura_sintetica);
  if (u.get("info") === "0") $("#infoVariante").classList.add("plegado");
  if (u.get("foco")) setTimeout(() => { const li = document.querySelector(`#infoVariante li[data-id="${u.get("foco")}"]`); if (li) { li.scrollIntoView({ block: "start" }); li.style.outline = "1px solid #e4f53b"; } }, 300);
  dibujar();
}

window.addEventListener("DOMContentLoaded", () => { try { iniciar(); } catch (e) { console.error(e); document.body.insertAdjacentHTML("afterbegin", `<div class="error">Error al iniciar: ${e.message}</div>`); } });
