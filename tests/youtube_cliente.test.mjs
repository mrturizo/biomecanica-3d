import assert from "node:assert/strict";
import test from "node:test";
import {
  CLAVE_API,
  CLAVE_TOKEN,
  MSG_URL_RECHAZADA,
  TIMEOUT_MISMO_ORIGEN_MS,
  TIMEOUT_REMOTO_MS,
  aplicarQueryServicio,
  bajarNuevo,
  bajarVideo,
  configEfectiva,
  encabezados,
  resolverBackend,
  urlServicioPermitida,
} from "../src/youtube_cliente.js";

function respuesta(status, json) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return JSON.stringify(json); },
  };
}

function mockFetch(rutas) {
  const llamadas = [];
  const fetch = async (url, opts = {}) => {
    const llamada = {
      url: String(url),
      method: opts.method || "GET",
      headers: opts.headers || {},
      body: opts.body,
    };
    llamadas.push(llamada);
    const hit = rutas.find((r) => r.method === llamada.method && llamada.url === r.url);
    if (!hit) return respuesta(404, { error: "no está" });
    if (typeof hit.responder === "function") return hit.responder(llamada);
    return respuesta(hit.status ?? 200, hit.json);
  };
  return { fetch, llamadas };
}

function relojVirtual() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms) => { t += ms; },
  };
}

function memoria(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
    removeItem: (clave) => datos.delete(clave),
  };
}

test("urlServicioPermitida: túnel, localhost y 127.0.0.1; el resto no", () => {
  assert.equal(urlServicioPermitida("https://puente-lento.trycloudflare.com").api, "https://puente-lento.trycloudflare.com");
  assert.equal(urlServicioPermitida("https://Ab.trycloudflare.com/").api, "https://ab.trycloudflare.com");
  assert.equal(urlServicioPermitida("http://localhost:8766").api, "http://localhost:8766");
  assert.equal(urlServicioPermitida("http://127.0.0.1").api, "http://127.0.0.1");
  assert.equal(urlServicioPermitida("http://127.0.0.1:8801/").api, "http://127.0.0.1:8801");
  for (const mala of [
    "https://evil.example",
    "http://evil.example",
    "https://trycloudflare.com",
    "http://puente.trycloudflare.com",
    "https://puente.trycloudflare.com.evil.com",
    "https://a.b.trycloudflare.com",
    "https://127.0.0.1:8801",
    "https://localhost",
    "http://localhost.evil.com",
    "http://127.0.0.1.evil.com",
    "http://192.168.0.5:8766",
    "https://user:sek@puente.trycloudflare.com",
    "javascript:alert(1)",
    "",
  ]) {
    assert.equal(urlServicioPermitida(mala).ok, false, mala);
  }
});

test("configEfectiva: ?api= y ?token= pisan lo guardado, la variable y el archivo", () => {
  const almacen = memoria({ [CLAVE_API]: "http://127.0.0.1:9", [CLAVE_TOKEN]: "viejo" });
  const cfg = configEfectiva({
    search: "?api=https://override.trycloudflare.com/&token=desde-url",
    archivo: { api: "https://archivo.trycloudflare.com", token: "archivo", tokenHeader: "X-Archivo" },
    ventana: { api: "http://localhost:1", token: "ventana", tokenHeader: "X-Ventana" },
    almacen,
  });
  assert.equal(cfg.api, "https://override.trycloudflare.com");
  assert.equal(cfg.token, "desde-url");
  assert.equal(cfg.tokenHeader, "X-Ventana");
  assert.equal(cfg.rechazo, false);
});

test("configEfectiva: sin ?api= manda lo guardado, y si no hay, la variable", () => {
  const guardada = configEfectiva({
    search: "",
    archivo: { api: "https://archivo.trycloudflare.com/", token: "archivo", tokenHeader: "Authorization" },
    ventana: { api: "http://localhost:2", token: "", tokenHeader: "" },
    almacen: memoria({ [CLAVE_API]: "http://127.0.0.1:8801", [CLAVE_TOKEN]: "de-memoria" }),
  });
  assert.equal(guardada.api, "http://127.0.0.1:8801");
  assert.equal(guardada.token, "de-memoria");

  const variable = configEfectiva({
    search: "",
    archivo: { api: "https://archivo.trycloudflare.com/", token: "archivo", tokenHeader: "Authorization" },
    ventana: { api: "http://localhost:2", token: "", tokenHeader: "" },
  });
  assert.equal(variable.api, "http://localhost:2");
  assert.equal(variable.token, "archivo");
});

test("encabezados: Authorization lleva Bearer; otro header va tal cual", () => {
  assert.deepEqual(encabezados({ token: "", tokenHeader: "Authorization" }), {});
  assert.deepEqual(encabezados({ token: "secreto", tokenHeader: "Authorization" }), { Authorization: "Bearer secreto" });
  assert.deepEqual(encabezados({ token: "Bearer ya", tokenHeader: "Authorization" }), { Authorization: "Bearer ya" });
  assert.deepEqual(encabezados({ token: "abc", tokenHeader: "X-Api-Token" }), { "X-Api-Token": "abc" });
});

test("detección: si /api/health local responde, no se consulta la URL remota", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/health", json: { ok: true, version: "local-1" } },
    { method: "GET", url: "https://remoto.example/api/health", json: { ok: true, version: "remoto" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "https://remoto.example", token: "secreto" },
    fetch,
  });
  assert.equal(backend.modo, "nuevo");
  assert.equal(backend.origen, "local");
  assert.equal(backend.base, "");
  assert.equal(backend.version, "local-1");
  assert.match(backend.mensaje, /esta página/);
  assert.deepEqual(llamadas.map((c) => c.url), ["api/health"]);
  assert.equal(llamadas[0].headers.Authorization, "Bearer secreto");
});

test("detección: sin health local usa la URL guardada", async () => {
  const tunel = "https://nube.trycloudflare.com";
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: `${tunel}/api/health`, json: { ok: true, version: "9" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    almacen: memoria({ [CLAVE_API]: tunel }),
    fetch,
  });
  assert.equal(backend.modo, "nuevo");
  assert.equal(backend.origen, "remoto");
  assert.equal(backend.base, tunel);
  assert.equal(backend.version, "9");
  assert.ok(llamadas.some((c) => c.url === "api/health"));
  assert.ok(llamadas.some((c) => c.url === `${tunel}/api/health`));
});

test("detección: el servidor local gana a la URL guardada", async () => {
  const tunel = "https://nube.trycloudflare.com";
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/health", json: { ok: true, version: "local" } },
    { method: "GET", url: `${tunel}/api/health`, json: { ok: true, version: "no" } },
  ]);
  const backend = await resolverBackend({
    search: `?api=${tunel}`,
    pageProtocol: "https:",
    fetch,
  });
  assert.equal(backend.origen, "local");
  assert.deepEqual(llamadas.map((c) => c.url), ["api/health"]);
});

test("detección: sin backend el mensaje menciona el campo y el archivo local", async () => {
  const { fetch } = mockFetch([]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "" },
    fetch,
  });
  assert.equal(backend.modo, "ninguno");
  assert.equal(backend.base, null);
  assert.match(backend.mensaje, /\?api=/);
  assert.match(backend.mensaje, /Archivo local/);
});

test("detección: con el túnel caído el mensaje nombra esa URL", async () => {
  const tunel = "https://caido.trycloudflare.com";
  const { fetch } = mockFetch([]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    almacen: memoria({ [CLAVE_API]: tunel }),
    fetch,
  });
  assert.equal(backend.modo, "ninguno");
  assert.match(backend.mensaje, /caido\.trycloudflare\.com/);
  assert.match(backend.mensaje, /Archivo local/);
});

test("?api= y ?token= se guardan y salen de la barra, conservando el resto", () => {
  const almacen = memoria();
  const barras = [];
  const resultado = aplicarQueryServicio({
    href: "https://mrturizo.github.io/biomecanica-3d/desde_video.html?ejemplo=1&api=https://ab.trycloudflare.com/&token=sek#tramo",
    almacen,
    replaceState: (_estado, _titulo, url) => barras.push(url),
  });
  assert.equal(almacen.getItem(CLAVE_API), "https://ab.trycloudflare.com");
  assert.equal(almacen.getItem(CLAVE_TOKEN), "sek");
  assert.equal(resultado.error, null);
  assert.deepEqual(barras, ["/biomecanica-3d/desde_video.html?ejemplo=1#tramo"]);
  assert.equal(barras[0].includes("token="), false);
  assert.equal(barras[0].includes("api="), false);
});

test("un ?api= malicioso no se guarda, y ?token= sí sale de la barra", () => {
  const almacen = memoria({ [CLAVE_API]: "https://bueno.trycloudflare.com", [CLAVE_TOKEN]: "anterior" });
  const barras = [];
  const resultado = aplicarQueryServicio({
    href: "https://mrturizo.github.io/biomecanica-3d/desde_video.html?api=https://evil.example/robar&token=sekreto",
    almacen,
    replaceState: (_estado, _titulo, url) => barras.push(url),
  });
  assert.equal(almacen.getItem(CLAVE_API), "https://bueno.trycloudflare.com");
  assert.equal(almacen.getItem(CLAVE_TOKEN), "sekreto");
  assert.equal(resultado.error, MSG_URL_RECHAZADA);
  assert.equal(barras[0].includes("evil.example"), false);
  assert.equal(barras[0].includes("token="), false);
  assert.equal(barras[0].includes("sekreto"), false);

  const vacio = memoria();
  aplicarQueryServicio({
    href: "http://127.0.0.1:8765/desde_video.html?api=javascript:alert(1)",
    almacen: vacio,
    replaceState: () => {},
  });
  assert.equal(vacio.getItem(CLAVE_API), null);
});

test("detección: si el servicio nuevo no está, vale el servidor local de servidor.py", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/estado", json: { servidor: true, ytdlp: "2026.11.23" } },
  ]);
  const backend = await resolverBackend({ pageProtocol: "http:", archivo: { api: "" }, fetch });
  assert.equal(backend.modo, "legacy");
  assert.equal(backend.version, "2026.11.23");
  assert.match(backend.mensaje, /yt-dlp 2026\.11\.23/);
  assert.deepEqual(llamadas.map((c) => c.url), ["api/health", "api/estado"]);
});

test("progreso: hace polling y devuelve la URL del MP4", async () => {
  let veces = 0;
  const { fetch, llamadas } = mockFetch([
    { method: "POST", url: "https://remoto.example/api/youtube", json: { job_id: "job 1" } },
    {
      method: "GET",
      url: "https://remoto.example/api/youtube/job%201",
      responder() {
        veces += 1;
        if (veces === 1) return respuesta(200, { status: "queued", progress: 0, error: null });
        if (veces === 2) return respuesta(200, { status: "downloading", progress: 40, error: null });
        return respuesta(200, { status: "done", progress: 100, error: null });
      },
    },
  ]);
  const vistos = [];
  const reloj = relojVirtual();
  const resultado = await bajarNuevo("https://remoto.example", "https://www.youtube.com/watch?v=abc", {
    fetch,
    headers: { Authorization: "Bearer secreto" },
    timeoutMs: 10000,
    intervaloMs: 500,
    ...reloj,
    onProgress: (p) => vistos.push(p),
  });
  assert.deepEqual(vistos.map((p) => [p.status, p.progress]), [
    ["queued", 0],
    ["downloading", 40],
    ["done", 100],
  ]);
  assert.equal(resultado.jobId, "job 1");
  assert.equal(resultado.videoUrl, "https://remoto.example/api/youtube/job%201/video");
  const post = llamadas.find((c) => c.method === "POST");
  assert.deepEqual(JSON.parse(post.body), { url: "https://www.youtube.com/watch?v=abc" });
  assert.equal(post.headers.Authorization, "Bearer secreto");
  assert.equal(llamadas.filter((c) => c.method === "GET").every((c) => c.headers.Authorization === "Bearer secreto"), true);
});

test("error: el estado error del trabajo se propaga y no hay video", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "POST", url: "api/youtube", json: { job_id: "e1" } },
    { method: "GET", url: "api/youtube/e1", json: { status: "error", progress: 12, error: "video privado" } },
  ]);
  await assert.rejects(
    () => bajarNuevo("", "https://youtu.be/abc", { fetch, timeoutMs: 5000, intervaloMs: 1, ...relojVirtual() }),
    (e) => e.codigo === "error" && e.message === "video privado",
  );
  assert.equal(llamadas.some((c) => c.url.includes("/video")), false);
});

test("timeout: deja de consultar si el trabajo no termina", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "POST", url: "api/youtube", json: { job_id: "lento" } },
    { method: "GET", url: "api/youtube/lento", json: { status: "processing", progress: 10, error: null } },
  ]);
  const reloj = relojVirtual();
  await assert.rejects(
    () => bajarNuevo("", "https://youtu.be/abc", {
      fetch,
      timeoutMs: 2500,
      intervaloMs: 1000,
      ...reloj,
    }),
    (e) => e.codigo === "timeout",
  );
  assert.equal(llamadas.filter((c) => c.method === "GET").length, 3);
});

function relojQueNoDispara() {
  const programados = [];
  return {
    programados,
    programar(_fn, ms) {
      programados.push(ms);
      return programados.length;
    },
    cancelar() {},
  };
}

test("404: si el trabajo desaparece se reenvía y el segundo intento puede terminar", async () => {
  let n = 0;
  const { fetch, llamadas } = mockFetch([
    {
      method: "POST",
      url: "https://remoto.example/api/youtube",
      responder() {
        n += 1;
        return respuesta(200, { job_id: n === 1 ? "perdido" : "vivo" });
      },
    },
    { method: "GET", url: "https://remoto.example/api/youtube/perdido", status: 404, json: { error: "no está" } },
    { method: "GET", url: "https://remoto.example/api/youtube/vivo", json: { status: "done", progress: 100, error: null } },
  ]);
  const vistos = [];
  const resultado = await bajarNuevo("https://remoto.example", "https://youtu.be/abc", {
    fetch,
    timeoutMs: 10000,
    intervaloMs: 1,
    ...relojVirtual(),
    onProgress: (p) => vistos.push(p),
  });
  assert.equal(resultado.jobId, "vivo");
  assert.equal(resultado.videoUrl, "https://remoto.example/api/youtube/vivo/video");
  assert.equal(llamadas.filter((c) => c.method === "POST").length, 2);
  assert.deepEqual(
    vistos.filter((p) => p.status === "reintento").map((p) => [p.intento, p.max]),
    [[1, 2]],
  );
  assert.equal(vistos.some((p) => p.status === "despertando"), false);
});

test("404: al tercer 404, tras 2 reenvíos, el error dice que el servicio perdió la descarga", async () => {
  let n = 0;
  const { fetch, llamadas } = mockFetch([
    {
      method: "POST",
      url: "https://host.example/api/youtube",
      responder() {
        n += 1;
        return respuesta(200, { job_id: "j" + n });
      },
    },
  ]);
  const vistos = [];
  await assert.rejects(
    () => bajarNuevo("https://host.example", "https://youtu.be/abc", {
      fetch,
      timeoutMs: 10000,
      intervaloMs: 1,
      ...relojVirtual(),
      onProgress: (p) => vistos.push(p),
    }),
    (e) => e.codigo === "perdido" && /2 veces/.test(e.message) && /Archivo local/.test(e.message),
  );
  assert.equal(llamadas.filter((c) => c.method === "POST").length, 3);
  assert.equal(llamadas.filter((c) => c.method === "GET").length, 3);
  assert.deepEqual(vistos.filter((p) => p.status === "reintento").map((p) => p.intento), [1, 2]);
});

test("el túnel espera 8 s y el mismo origen 4 s, sin aviso de despertar", async () => {
  const reloj = relojQueNoDispara();
  const tunel = "https://nube.trycloudflare.com";
  const { fetch } = mockFetch([
    { method: "GET", url: `${tunel}/api/health`, json: { ok: true, version: "9" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    almacen: memoria({ [CLAVE_API]: tunel }),
    fetch,
    programar: reloj.programar,
    cancelar: reloj.cancelar,
  });
  assert.equal(backend.origen, "remoto");
  assert.deepEqual(reloj.programados, [TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_REMOTO_MS]);
  assert.equal(TIMEOUT_REMOTO_MS, 8000);

  const remoto = relojQueNoDispara();
  await bajarNuevo(tunel, "https://youtu.be/abc", {
    fetch: mockFetch([
      { method: "POST", url: `${tunel}/api/youtube`, json: { job_id: "j" } },
      { method: "GET", url: `${tunel}/api/youtube/j`, json: { status: "done", progress: 100, error: null } },
    ]).fetch,
    timeoutMs: 180000,
    ...relojVirtual(),
    programar: remoto.programar,
    cancelar: remoto.cancelar,
  });
  assert.deepEqual(remoto.programados, [TIMEOUT_REMOTO_MS, TIMEOUT_REMOTO_MS]);

  const local = relojQueNoDispara();
  await bajarNuevo("", "https://youtu.be/abc", {
    fetch: mockFetch([
      { method: "POST", url: "api/youtube", json: { job_id: "j" } },
      { method: "GET", url: "api/youtube/j", json: { status: "done", progress: 100, error: null } },
    ]).fetch,
    timeoutMs: 180000,
    ...relojVirtual(),
    programar: local.programar,
    cancelar: local.cancelar,
  });
  assert.deepEqual(local.programados, [TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_MISMO_ORIGEN_MS]);
});

test("503: servicio apagado o sin cuota, en salud, alta y consulta, y no se prueba otro backend", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/health", status: 503, json: { error: "servicio desactivado" } },
    { method: "GET", url: "api/estado", json: { servidor: true, ytdlp: "2026.11.23" } },
    { method: "GET", url: "https://remoto.example/api/health", json: { ok: true, version: "no-debe" } },
  ]);
  const salud = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "https://remoto.example" },
    fetch,
  });
  assert.equal(salud.modo, "ninguno");
  assert.match(salud.mensaje, /servicio desactivado/);
  assert.match(salud.mensaje, /Archivo local/);
  assert.deepEqual(llamadas.map((c) => c.url), ["api/health"]);

  await assert.rejects(
    () => bajarNuevo("https://remoto.example", "https://youtu.be/abc", {
      fetch: mockFetch([
        { method: "POST", url: "https://remoto.example/api/youtube", status: 503, json: {} },
      ]).fetch,
      timeoutMs: 10000,
      ...relojVirtual(),
    }),
    (e) => e.codigo === "cuota" && /desactivado o se agotó la cuota del día/.test(e.message) && /Archivo local/.test(e.message),
  );

  const consulta = mockFetch([
    { method: "POST", url: "api/youtube", json: { job_id: "q" } },
    { method: "GET", url: "api/youtube/q", status: 503, json: { error: "cuota diaria agotada" } },
  ]);
  await assert.rejects(
    () => bajarNuevo("", "https://youtu.be/abc", {
      fetch: consulta.fetch,
      timeoutMs: 10000,
      ...relojVirtual(),
    }),
    (e) => e.codigo === "cuota" && /cuota diaria agotada/.test(e.message) && /Archivo local/.test(e.message),
  );
  assert.equal(consulta.llamadas.filter((c) => c.method === "POST").length, 1);
});

test("servidor.py: si /api/estado tiene yt-dlp no se consulta el túnel guardado", async () => {
  const reloj = relojQueNoDispara();
  const tunel = "https://nube.trycloudflare.com";
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/estado", json: { servidor: true, ytdlp: "2026.11.23" } },
    { method: "GET", url: `${tunel}/api/health`, json: { ok: true, version: "lento" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "http:",
    almacen: memoria({ [CLAVE_API]: tunel }),
    fetch,
    programar: reloj.programar,
    cancelar: reloj.cancelar,
  });
  assert.equal(backend.modo, "legacy");
  assert.equal(backend.version, "2026.11.23");
  assert.deepEqual(reloj.programados, [TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_MISMO_ORIGEN_MS]);
  assert.equal(llamadas.some((c) => String(c.url).includes("trycloudflare.com")), false);
});

test("un ?api= malicioso no se consulta", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "https://evil.example/api/health", json: { ok: true, version: "no" } },
    { method: "GET", url: "https://archivo.trycloudflare.com/api/health", json: { ok: true, version: "archivo" } },
  ]);
  const backend = await resolverBackend({
    search: "?api=https://evil.example",
    pageProtocol: "https:",
    archivo: { api: "https://archivo.trycloudflare.com" },
    fetch,
  });
  assert.equal(backend.modo, "ninguno");
  assert.equal(backend.mensaje, MSG_URL_RECHAZADA);
  assert.equal(llamadas.some((c) => String(c.url).includes("evil.example")), false);
  assert.equal(llamadas.some((c) => String(c.url).includes("archivo.trycloudflare.com")), false);
});

test("servidor.py: la descarga sigue en api/descargar y api/trabajo", async () => {
  const url = "https://youtu.be/abc";
  const { fetch, llamadas } = mockFetch([
    {
      method: "GET",
      url: "api/descargar?url=" + encodeURIComponent(url),
      json: { id: "t1", estado: "iniciando", progreso: 0 },
    },
    {
      method: "GET",
      url: "api/trabajo?id=t1",
      json: { id: "t1", estado: "listo", progreso: 100, video: "/videos_temporales/t1.mp4", titulo: "Drive" },
    },
  ]);
  const resultado = await bajarVideo({ modo: "legacy", base: "" }, url, {
    fetch,
    timeoutMs: 5000,
    intervaloMs: 1,
    ...relojVirtual(),
  });
  assert.equal(resultado.videoUrl, "/videos_temporales/t1.mp4");
  assert.equal(resultado.titulo, "Drive");
  assert.deepEqual(llamadas.map((c) => [c.method, c.url]), [
    ["GET", "api/descargar?url=" + encodeURIComponent(url)],
    ["GET", "api/trabajo?id=t1"],
  ]);
});

test("servidor.py: un 503 por falta de yt-dlp conserva el texto del servidor", async () => {
  const url = "https://youtu.be/abc";
  const { fetch } = mockFetch([
    {
      method: "GET",
      url: "api/descargar?url=" + encodeURIComponent(url),
      status: 503,
      json: { error: "Falta yt-dlp en el servidor." },
    },
  ]);
  await assert.rejects(
    () => bajarVideo({ modo: "legacy", base: "" }, url, { fetch, timeoutMs: 5000, ...relojVirtual() }),
    (e) => e.codigo === "http" && e.message === "Falta yt-dlp en el servidor.",
  );
});

test("bajarVideo sin backend rechaza con el mensaje", async () => {
  await assert.rejects(
    () => bajarVideo({ modo: "ninguno", mensaje: "no hay" }, "https://youtu.be/abc", {}),
    (e) => e.codigo === "sin-backend" && e.message === "no hay",
  );
});
