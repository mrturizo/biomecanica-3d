// Enganche mínimo del cliente de YouTube con desde_video.html.
// No modifica el bundle ni la captura de pestaña: reutiliza el campo y el botón que ya existen
// y deja #dvFuenteAlterna libre para la otra opción.
import { youtubeConfig } from "./youtube_config.js";
import {
  CLAVE_API,
  CLAVE_TOKEN,
  aplicarQueryServicio,
  bajarVideo,
  borrarServicio,
  configEfectiva,
  encabezados,
  guardarServicio,
  materializarVideo,
  resolverBackend,
} from "./youtube_cliente.js";

const $ = (s) => document.querySelector(s);

function configDePagina() {
  const ventana = window.BIO3D_YOUTUBE && typeof window.BIO3D_YOUTUBE === "object" ? window.BIO3D_YOUTUBE : {};
  return {
    search: location.search,
    archivo: youtubeConfig,
    ventana,
    almacen: localStorage,
    pageProtocol: location.protocol,
  };
}

function headersDePagina() {
  return encabezados(configEfectiva(configDePagina()));
}

function asegurarCaja() {
  let caja = $("#dvYoutubeApi");
  if (!caja) {
    caja = document.createElement("div");
    caja.id = "dvYoutubeApi";
    const fila = $("#dvEnlace")?.closest(".fila");
    if (fila) fila.insertAdjacentElement("afterend", caja);
    else $("#dvPanel")?.prepend(caja);
  }
  if (!$("#dvYtApiFila")) {
    const fila = document.createElement("div");
    fila.id = "dvYtApiFila";
    fila.className = "fila";
    const api = document.createElement("input");
    api.id = "dvYtApi";
    api.type = "url";
    api.placeholder = "https://….trycloudflare.com";
    api.autocomplete = "off";
    api.spellcheck = false;
    api.title = "URL del servicio de YouTube";
    const token = document.createElement("input");
    token.id = "dvYtToken";
    token.type = "password";
    token.placeholder = "Token, si lo pide";
    token.autocomplete = "off";
    token.spellcheck = false;
    token.title = "Token del servicio. No se escribe en la barra de direcciones.";
    const usar = document.createElement("button");
    usar.id = "dvYtApiUsar";
    usar.type = "button";
    usar.textContent = "Usar";
    const borrar = document.createElement("button");
    borrar.id = "dvYtApiBorrar";
    borrar.type = "button";
    borrar.textContent = "Borrar";
    fila.append(api, token, usar, borrar);
    caja.prepend(fila);
  }
  if (!$("#dvYtEstado")) {
    const p = document.createElement("p");
    p.id = "dvYtEstado";
    p.className = "nota";
    p.setAttribute("role", "status");
    caja.appendChild(p);
  }
  if (!$("#dvYtProgreso")) {
    const barra = document.createElement("progress");
    barra.id = "dvYtProgreso";
    barra.max = 100;
    barra.value = 0;
    barra.hidden = true;
    caja.appendChild(barra);
  }
  if (!$("#dvFuenteAlterna")) {
    const hueco = document.createElement("div");
    hueco.id = "dvFuenteAlterna";
    caja.insertAdjacentElement("afterend", hueco);
  }
  return caja;
}

function pintarMensaje(texto, esError) {
  const estado = $("#dvYtEstado");
  if (!estado) return;
  estado.replaceChildren();
  if (!esError) {
    estado.textContent = texto;
    return;
  }
  const span = document.createElement("span");
  span.className = "error-dv";
  span.textContent = texto;
  estado.appendChild(span);
}

function pintarProgreso({ status, progress, intento, max }) {
  const barra = $("#dvYtProgreso");
  const n = Number.isFinite(progress) ? Math.max(0, Math.min(100, progress)) : 0;
  if (barra) {
    barra.hidden = false;
    barra.value = n;
  }
  pintarMensaje(textoProgreso(status, n, intento, max), status === "error");
}

function textoProgreso(status, n, intento, max) {
  switch (status) {
    case "queued":
      return `En cola… ${n} %`;
    case "downloading":
      return `Bajando… ${n} %`;
    case "processing":
      return `Preparando el video… ${n} %`;
    case "done":
      return "Video listo.";
    case "error":
      return "El servicio no pudo bajar el video.";
    case "reintento":
      return `El servicio olvidó la descarga. Reintentando (${intento} de ${max})…`;
    default: {
      const otro = status;
      return `Estado ${otro}… ${n} %`;
    }
  }
}

function entregar(src, origen) {
  const dv = window.__dv;
  if (typeof dv?.cargarVideo === "function") {
    dv.cargarVideo(src, origen);
    return;
  }
  const video = $("#dvVideo");
  const st = dv?.st;
  if (st) {
    st.play = false;
    st.anim = null;
    st.crudo = null;
    st.origen = origen;
    st.video?.pause();
  }
  video?.pause();
  if (st?.video) {
    st.video.src = src;
    st.video.load();
  } else if (video) {
    video.src = src;
    video.load();
  }
  const credito = $("#dvCredito");
  if (credito) credito.textContent = origen.credito || "";
  const play = $("#dvPlay");
  if (play) play.disabled = true;
  const exportar = $("#dvExportar");
  if (exportar) exportar.disabled = true;
  const golpes = $("#dvGolpes");
  if (golpes) golpes.replaceChildren();
  const calidad = $("#dvCalidad");
  if (calidad) calidad.textContent = "—";
  const tiempo = $("#dvTiempo");
  if (tiempo) tiempo.disabled = true;
}

let ocupado = false;
let blobAnterior = "";
let backendActual = null;

async function resolverActual() {
  backendActual = await resolverBackend({
    ...configDePagina(),
    fetch: window.fetch.bind(window),
  });
  return backendActual;
}

function rellenarCampos() {
  const api = $("#dvYtApi");
  const token = $("#dvYtToken");
  if (api) api.value = localStorage.getItem(CLAVE_API) || "";
  if (token) token.value = localStorage.getItem(CLAVE_TOKEN) || "";
}

async function revisarServicio(errorQuery) {
  const backend = await resolverActual();
  const barra = $("#dvYtProgreso");
  if (barra) barra.hidden = true;
  if (errorQuery) pintarMensaje(errorQuery, true);
  else pintarMensaje(backend.mensaje, backend.modo === "ninguno");
  return backend;
}

async function usarCampos() {
  const textoApi = $("#dvYtApi")?.value ?? "";
  const textoToken = $("#dvYtToken")?.value ?? "";
  const guardado = guardarServicio(localStorage, { api: textoApi, token: textoToken });
  if (!guardado.ok) {
    pintarMensaje(guardado.mensaje, true);
    return;
  }
  rellenarCampos();
  await revisarServicio(null);
}

function borrarCampos() {
  borrarServicio(localStorage);
  rellenarCampos();
  void revisarServicio(null);
}

function habilitarBoton() {
  const boton = $("#dvBajar");
  if (!boton || ocupado) return;
  // revisarServidor() oculta Bajar en la versión web; el cliente remoto y la captura de pestaña conviven.
  boton.hidden = false;
  boton.disabled = false;
}

function vigilarBoton() {
  const boton = $("#dvBajar");
  if (!boton || boton.dataset.ytVigilado) return;
  boton.dataset.ytVigilado = "1";
  // revisarServidor() apaga u oculta el botón si no hay yt-dlp local; el cliente remoto igual tiene que poder pulsarse.
  const obs = new MutationObserver(() => {
    if (ocupado) return;
    if (boton.hidden) boton.hidden = false;
    if (boton.disabled) boton.disabled = false;
  });
  obs.observe(boton, { attributes: true, attributeFilter: ["disabled", "hidden"] });
  habilitarBoton();
}

async function alPulsar(evento) {
  evento?.preventDefault();
  const url = $("#dvEnlace")?.value.trim() ?? "";
  if (!url || ocupado) return;
  ocupado = true;
  const boton = $("#dvBajar");
  if (boton) boton.disabled = true;
  const barra = $("#dvYtProgreso");
  if (barra) {
    barra.hidden = false;
    barra.value = 0;
  }
  pintarMensaje("Buscando el servicio de YouTube…", false);
  try {
    const backend = await resolverActual();
    if (backend.modo === "ninguno") {
      if (barra) barra.hidden = true;
      pintarMensaje(backend.mensaje, true);
      return;
    }
    pintarMensaje(backend.mensaje, false);
    const headers = backend.modo === "nuevo" ? headersDePagina() : {};
    const resultado = await bajarVideo(backend, url, {
      fetch: window.fetch.bind(window),
      headers,
      timeoutMs: youtubeConfig.timeoutMs,
      intervaloMs: youtubeConfig.intervaloMs,
      onProgress: pintarProgreso,
    });
    let src = resultado.videoUrl;
    if (backend.modo === "nuevo") {
      if (blobAnterior) URL.revokeObjectURL(blobAnterior);
      src = await materializarVideo(resultado.videoUrl, {
        fetch: window.fetch.bind(window),
        headers,
        comoBlob: true,
      });
      blobAnterior = src;
    }
    const nombre = resultado.titulo || "Video";
    entregar(src, {
      nombre,
      tipo: backend.origen === "legacy" ? "servidor local" : "YouTube",
      credito: `Video bajado para uso personal${resultado.autor ? " — " + resultado.autor : ""}. No se publica.`,
    });
    if (window.__dv) window.__dv.descarga = { ...resultado, video: src };
    pintarProgreso({ status: "done", progress: 100 });
  } catch (e) {
    if (barra) barra.hidden = true;
    const mensaje = e?.message || "No se pudo bajar el video.";
    pintarMensaje(mensaje, true);
    if (window.__dv) window.__dv.errorDescarga = mensaje;
  } finally {
    ocupado = false;
    habilitarBoton();
  }
}

function enganchar() {
  asegurarCaja();
  const boton = $("#dvBajar");
  if (boton && !boton.dataset.ytApi) {
    boton.dataset.ytApi = "1";
    boton.onclick = null;
    boton.addEventListener("click", (evento) => { void alPulsar(evento); });
  }
  const campo = $("#dvEnlace");
  if (campo && !campo.dataset.ytApi) {
    campo.dataset.ytApi = "1";
    campo.onkeydown = (evento) => {
      if (evento.key !== "Enter") return;
      evento.preventDefault();
      void alPulsar(evento);
    };
  }
  const usar = $("#dvYtApiUsar");
  if (usar && !usar.dataset.ytApi) {
    usar.dataset.ytApi = "1";
    usar.addEventListener("click", () => { void usarCampos(); });
  }
  const borrar = $("#dvYtApiBorrar");
  if (borrar && !borrar.dataset.ytApi) {
    borrar.dataset.ytApi = "1";
    borrar.addEventListener("click", () => { borrarCampos(); });
  }
  for (const id of ["dvYtApi", "dvYtToken"]) {
    const entrada = document.getElementById(id);
    if (!entrada || entrada.dataset.ytApi) continue;
    entrada.dataset.ytApi = "1";
    entrada.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter") return;
      evento.preventDefault();
      void usarCampos();
    });
  }
  vigilarBoton();
  window.__dv = window.__dv || {};
  window.__dv.youtube = { resolver: resolverActual, bajar: () => alPulsar(), usar: () => usarCampos() };
}

async function arrancar() {
  if (arrancar.hecho) return;
  arrancar.hecho = true;
  enganchar();
  let errorQuery = null;
  try {
    const aplicado = aplicarQueryServicio({
      href: location.href,
      almacen: localStorage,
      replaceState: (estado, titulo, url) => history.replaceState(estado, titulo, url),
    });
    errorQuery = aplicado.error;
  } catch (e) {
    errorQuery = e?.message || "No se pudo leer la dirección del servicio.";
  }
  rellenarCampos();
  try {
    await revisarServicio(errorQuery);
  } catch (e) {
    pintarMensaje(e?.message || "No se pudo revisar el servicio de YouTube.", true);
  }
  habilitarBoton();
}

if (document.readyState === "loading" || document.readyState === "interactive") {
  document.addEventListener("DOMContentLoaded", () => { void arrancar(); });
} else {
  void arrancar();
}
