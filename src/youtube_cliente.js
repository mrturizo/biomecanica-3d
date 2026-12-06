// Cliente del servicio de YouTube (repo mrturizo/tenis-vision). No baja nada por su cuenta.
// Contrato: GET /api/health, POST /api/youtube, GET /api/youtube/{job_id}, GET /api/youtube/{job_id}/video.
// Si esta página la sirve el servidor local viejo (servidor.py, /api/estado) y el servicio nuevo no está,
// se usa ese servidor. La captura de pestaña no entra en este archivo.

export class ErrorYoutube extends Error {
  constructor(mensaje, codigo) {
    super(mensaje);
    this.name = "ErrorYoutube";
    this.codigo = codigo;
  }
}

const MSG_SIN_URL = "No hay servicio para bajar el enlace: esta página no responde en /api/health y no hay una URL remota configurada. Escríbela en src/youtube_config.js (la misma que use tenis-vision), en window.BIO3D_YOUTUBE, o abre la página con ?api=. Mientras tanto puedes usar «Archivo local».";

export const TIMEOUT_MISMO_ORIGEN_MS = 4000;
export const TIMEOUT_REMOTO_ARRANQUE_MS = 60000;
export const TIMEOUT_REMOTO_SONDEO_MS = 20000;
export const REINTENTOS_404 = 2;
export const MENSAJE_DESPERTAR = "Despertando el servicio…";

export function timeoutArranque(base) {
  return baseHttpValida(base) ? TIMEOUT_REMOTO_ARRANQUE_MS : TIMEOUT_MISMO_ORIGEN_MS;
}

export function mensaje503(datos) {
  const detalle = typeof datos?.error === "string" ? datos.error.trim() : "";
  const base = detalle || "El servicio de YouTube está desactivado o se agotó la cuota del día.";
  return /archivo local/i.test(base) ? base : `${base} Puedes usar «Archivo local».`;
}

function falloSi503(res, datos) {
  if (res.status === 503) throw new ErrorYoutube(mensaje503(datos), "cuota");
}

export function normalizarBase(valor) {
  return String(valor ?? "").trim().replace(/\/+$/, "");
}

export function baseHttpValida(base) {
  if (!base) return false;
  try {
    const u = new URL(base);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function configEfectiva({ search = "", archivo = {}, ventana = {} } = {}) {
  const q = new URLSearchParams(String(search).replace(/^\?/, ""));
  const apiQuery = q.get("api");
  const tokenQuery = q.get("token");
  const apiVentana = normalizarBase(ventana.api);
  const apiArchivo = normalizarBase(archivo.api);
  const forzado = apiQuery != null && apiQuery.trim() !== "";
  const api = forzado ? normalizarBase(apiQuery) : (apiVentana || apiArchivo);
  const token = tokenQuery != null && tokenQuery !== ""
    ? tokenQuery
    : (ventana.token || archivo.token || "");
  const tokenHeader = ventana.tokenHeader || archivo.tokenHeader || "Authorization";
  return { api, token, tokenHeader, forzado };
}

export function encabezados(config) {
  if (!config?.token) return {};
  const nombre = config.tokenHeader || "Authorization";
  const valor = nombre.toLowerCase() === "authorization" && !/^bearer\s+/i.test(config.token)
    ? `Bearer ${config.token}`
    : config.token;
  return { [nombre]: valor };
}

export function unir(base, ruta) {
  const limpia = String(ruta).replace(/^\/+/, "");
  const b = normalizarBase(base);
  return b ? `${b}/${limpia}` : limpia;
}

export function urlVideo(base, jobId) {
  return unir(base, `api/youtube/${encodeURIComponent(jobId)}/video`);
}

async function leerJson(res) {
  const texto = await res.text();
  if (!texto) return {};
  try {
    const datos = JSON.parse(texto);
    return datos && typeof datos === "object" ? datos : {};
  } catch {
    return { error: texto.slice(0, 240) };
  }
}

export async function comprobarSalud(base, {
  fetch: fetchFn,
  headers = {},
  timeoutMs = TIMEOUT_MISMO_ORIGEN_MS,
  programar = setTimeout,
  cancelar = clearTimeout,
} = {}) {
  const ctrl = new AbortController();
  const reloj = programar(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(unir(base, "api/health"), { headers, signal: ctrl.signal, cache: "no-store" });
    const datos = await leerJson(res);
    falloSi503(res, datos);
    if (!res.ok || datos.ok !== true) return null;
    return { ok: true, version: datos.version ?? null };
  } catch (e) {
    if (e instanceof ErrorYoutube) throw e;
    return null;
  } finally {
    cancelar(reloj);
  }
}

async function comprobarLegacy(base, {
  fetch: fetchFn,
  timeoutMs = TIMEOUT_MISMO_ORIGEN_MS,
  programar = setTimeout,
  cancelar = clearTimeout,
} = {}) {
  const ctrl = new AbortController();
  const reloj = programar(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchFn(unir(base, "api/estado"), { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return null;
    const datos = await leerJson(res);
    if (!datos.servidor || !datos.ytdlp) return null;
    return { ytdlp: datos.ytdlp };
  } catch {
    return null;
  } finally {
    cancelar(reloj);
  }
}

function listo(modo, base, origen, version, mensaje) {
  return { modo, base, origen, version: version ?? null, mensaje };
}

function ninguno(mensaje) {
  return { modo: "ninguno", base: null, origen: null, version: null, mensaje };
}

export async function resolverBackend({
  search = "",
  archivo = {},
  ventana = {},
  pageProtocol = "https:",
  fetch: fetchFn = globalThis.fetch,
  onEspera = () => {},
  programar = setTimeout,
  cancelar = clearTimeout,
} = {}) {
  const cfg = configEfectiva({ search, archivo, ventana });
  const headers = encabezados(cfg);
  const http = pageProtocol === "http:" || pageProtocol === "https:";
  const deps = { fetch: fetchFn, headers, programar, cancelar };

  try {
    if (cfg.forzado) {
      if (!baseHttpValida(cfg.api)) return ninguno("La URL de ?api= tiene que empezar por http:// o https://.");
      onEspera(MENSAJE_DESPERTAR);
      const salud = await comprobarSalud(cfg.api, { ...deps, timeoutMs: timeoutArranque(cfg.api) });
      if (!salud) return ninguno(`No responde el servicio de YouTube en ${cfg.api} (/api/health).`);
      const version = salud.version ? ` · ${salud.version}` : "";
      return listo("nuevo", cfg.api, "override", salud.version, `Servicio de YouTube en ${cfg.api}${version}.`);
    }

    if (http) {
      const local = await comprobarSalud("", { ...deps, timeoutMs: TIMEOUT_MISMO_ORIGEN_MS });
      if (local) {
        const version = local.version ? ` · ${local.version}` : "";
        return listo("nuevo", "", "local", local.version, `Servicio de YouTube de esta página${version}.`);
      }
      const legado = await comprobarLegacy("", { fetch: fetchFn, timeoutMs: TIMEOUT_MISMO_ORIGEN_MS, programar, cancelar });
      if (legado) return listo("legacy", "", "legacy", legado.ytdlp, `Servidor local listo · enlaces con yt-dlp ${legado.ytdlp}.`);
    }

    if (cfg.api) {
      if (!baseHttpValida(cfg.api)) return ninguno("La URL remota del servicio de YouTube tiene que empezar por http:// o https://.");
      onEspera(MENSAJE_DESPERTAR);
      const remoto = await comprobarSalud(cfg.api, { ...deps, timeoutMs: TIMEOUT_REMOTO_ARRANQUE_MS });
      if (remoto) {
        const version = remoto.version ? ` · ${remoto.version}` : "";
        return listo("nuevo", cfg.api, "remoto", remoto.version, `Servicio de YouTube remoto${version}.`);
      }
    }
  } catch (e) {
    if (e instanceof ErrorYoutube) return ninguno(e.message);
    throw e;
  }

  if (cfg.api) return ninguno(`No hay servicio para bajar el enlace: no responde /api/health en esta página ni en ${cfg.api}. Puedes usar «Archivo local».`);
  return ninguno(MSG_SIN_URL);
}

function relojPorDefecto() {
  return {
    now: () => Date.now(),
    sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
  };
}

async function pedir(url, opts, { fetch: fetchFn, ahora, inicio, timeoutMs, timeoutPeticionMs, programar = setTimeout, cancelar = clearTimeout }) {
  const restante = timeoutMs - (ahora() - inicio);
  if (restante <= 0) throw new ErrorYoutube("Se agotó el tiempo de espera del servicio de YouTube.", "timeout");
  const tope = timeoutPeticionMs ? Math.min(restante, timeoutPeticionMs) : restante;
  if (tope <= 0) throw new ErrorYoutube("Se agotó el tiempo de espera del servicio de YouTube.", "timeout");
  const ctrl = new AbortController();
  const reloj = programar(() => ctrl.abort(), tope);
  const senal = opts.signal;
  const cortar = () => ctrl.abort();
  senal?.addEventListener("abort", cortar);
  try {
    return await fetchFn(url, { ...opts, signal: ctrl.signal });
  } catch (e) {
    if (e instanceof ErrorYoutube) throw e;
    if (senal?.aborted) throw new ErrorYoutube("Descarga cancelada.", "cancelada");
    if (ctrl.signal.aborted) throw new ErrorYoutube("Se agotó el tiempo de espera del servicio de YouTube.", "timeout");
    throw new ErrorYoutube("No se pudo contactar el servicio de YouTube.", "red");
  } finally {
    cancelar(reloj);
    senal?.removeEventListener("abort", cortar);
  }
}

function etiqueta(status) {
  switch (status) {
    case "queued":
    case "downloading":
    case "processing":
    case "done":
    case "error":
      return status;
    default: {
      const otro = status;
      throw new ErrorYoutube(`Estado desconocido: ${otro}`, "estado");
    }
  }
}

export async function bajarNuevo(base, url, opciones = {}) {
  const fetchFn = opciones.fetch ?? globalThis.fetch;
  const headers = opciones.headers ?? {};
  const onProgress = opciones.onProgress ?? (() => {});
  const timeoutMs = opciones.timeoutMs ?? 180000;
  const intervaloMs = opciones.intervaloMs ?? 700;
  const reintentosMax = opciones.reintentos404 ?? REINTENTOS_404;
  const { now, sleep } = { ...relojPorDefecto(), ...opciones };
  const inicio = now();
  const remoto = baseHttpValida(base);
  const ctxBase = {
    fetch: fetchFn,
    ahora: now,
    inicio,
    timeoutMs,
    programar: opciones.programar,
    cancelar: opciones.cancelar,
  };
  let reenvios = 0;

  for (;;) {
    if (remoto && reenvios === 0) onProgress({ status: "despertando", progress: 0, error: null });
    const res = await pedir(unir(base, "api/youtube"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
      body: JSON.stringify({ url }),
      signal: opciones.signal,
    }, { ...ctxBase, timeoutPeticionMs: remoto ? TIMEOUT_REMOTO_ARRANQUE_MS : TIMEOUT_MISMO_ORIGEN_MS });
    const creado = await leerJson(res);
    falloSi503(res, creado);
    if (!res.ok) throw new ErrorYoutube(creado.error || `El servicio rechazó el enlace (${res.status}).`, "http");
    const jobId = creado.job_id;
    if (!jobId || typeof jobId !== "string") throw new ErrorYoutube("El servicio no devolvió job_id.", "contrato");

    let perdido = false;
    while (!perdido) {
      const est = await pedir(unir(base, `api/youtube/${encodeURIComponent(jobId)}`), {
        headers: { Accept: "application/json", ...headers },
        signal: opciones.signal,
        cache: "no-store",
      }, { ...ctxBase, timeoutPeticionMs: remoto ? TIMEOUT_REMOTO_SONDEO_MS : TIMEOUT_MISMO_ORIGEN_MS });
      if (est.status === 404) {
        if (reenvios >= reintentosMax) {
          throw new ErrorYoutube(
            `El servicio se reinició y perdió la descarga. Se reintentó ${reintentosMax} veces sin éxito. Prueba otra vez o usa «Archivo local».`,
            "perdido",
          );
        }
        reenvios += 1;
        onProgress({ status: "reintento", progress: 0, error: null, intento: reenvios, max: reintentosMax });
        perdido = true;
        break;
      }
      const job = await leerJson(est);
      falloSi503(est, job);
      if (!est.ok) throw new ErrorYoutube(job.error || `No se pudo consultar el trabajo (${est.status}).`, "http");
      const status = etiqueta(job.status);
      const progress = Number.isFinite(job.progress) ? job.progress : 0;
      const error = job.error ?? null;
      onProgress({ status, progress, error });
      if (status === "done") return { jobId, status, progress, error: null, videoUrl: urlVideo(base, jobId) };
      if (status === "error") throw new ErrorYoutube(error || "El servicio no pudo bajar el video.", "error");
      await sleep(intervaloMs);
    }
  }
}

function estadoLegacy(job) {
  switch (job.estado) {
    case "iniciando":
      return { status: "queued", progress: Number.isFinite(job.progreso) ? job.progreso : 0, error: null };
    case "descargando":
      return { status: "downloading", progress: Number.isFinite(job.progreso) ? job.progreso : 0, error: null };
    case "listo":
      return { status: "done", progress: 100, error: null };
    case "error":
      return { status: "error", progress: Number.isFinite(job.progreso) ? job.progreso : 0, error: job.error || "El servidor local no pudo bajar el video." };
    default: {
      const otro = job.estado;
      throw new ErrorYoutube(`Estado desconocido del servidor local: ${otro}`, "estado");
    }
  }
}

export async function bajarLegacy(base, url, opciones = {}) {
  const fetchFn = opciones.fetch ?? globalThis.fetch;
  const onProgress = opciones.onProgress ?? (() => {});
  const timeoutMs = opciones.timeoutMs ?? 180000;
  const intervaloMs = opciones.intervaloMs ?? 700;
  const { now, sleep } = { ...relojPorDefecto(), ...opciones };
  const inicio = now();
  const ctx = {
    fetch: fetchFn,
    ahora: now,
    inicio,
    timeoutMs,
    timeoutPeticionMs: TIMEOUT_MISMO_ORIGEN_MS,
    programar: opciones.programar,
    cancelar: opciones.cancelar,
  };

  const res = await pedir(unir(base, "api/descargar?url=" + encodeURIComponent(url)), { signal: opciones.signal, cache: "no-store" }, ctx);
  const creado = await leerJson(res);
  if (!res.ok || creado.error) throw new ErrorYoutube(creado.error || `El servidor local rechazó el enlace (${res.status}).`, "http");
  const jobId = creado.id;
  if (!jobId) throw new ErrorYoutube("El servidor local no devolvió el id del trabajo.", "contrato");

  while (true) {
    const est = await pedir(unir(base, "api/trabajo?id=" + encodeURIComponent(jobId)), { signal: opciones.signal, cache: "no-store" }, ctx);
    const job = await leerJson(est);
    if (!est.ok && !job.estado) throw new ErrorYoutube(job.error || `No se pudo consultar la descarga (${est.status}).`, "http");
    const mapeado = estadoLegacy(job);
    onProgress({ status: mapeado.status, progress: mapeado.progress, error: mapeado.error });
    if (mapeado.status === "done") {
      const ruta = typeof job.video === "string" ? job.video : "";
      return { jobId, status: "done", progress: 100, error: null, videoUrl: ruta, titulo: job.titulo || "", autor: job.autor || "" };
    }
    if (mapeado.status === "error") throw new ErrorYoutube(mapeado.error, "error");
    await sleep(intervaloMs);
  }
}

export async function bajarVideo(backend, url, opciones = {}) {
  switch (backend?.modo) {
    case "nuevo":
      return bajarNuevo(backend.base, url, opciones);
    case "legacy":
      return bajarLegacy(backend.base, url, opciones);
    case "ninguno":
      throw new ErrorYoutube(backend.mensaje || MSG_SIN_URL, "sin-backend");
    default: {
      const modo = backend?.modo;
      throw new ErrorYoutube(`Modo de backend desconocido: ${modo}`, "estado");
    }
  }
}

export async function materializarVideo(videoUrl, { fetch: fetchFn = globalThis.fetch, headers = {}, comoBlob = false } = {}) {
  if (!comoBlob && !Object.keys(headers).length) return videoUrl;
  const res = await fetchFn(videoUrl, { headers });
  if (res.status === 503) throw new ErrorYoutube(mensaje503(await leerJson(res)), "cuota");
  if (!res.ok) {
    const datos = await leerJson(res);
    throw new ErrorYoutube(datos.error || `No se pudo leer el video (${res.status}).`, "http");
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
