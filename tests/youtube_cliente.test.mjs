import assert from "node:assert/strict";
import test from "node:test";
import {
  MENSAJE_DESPERTAR,
  TIMEOUT_MISMO_ORIGEN_MS,
  TIMEOUT_REMOTO_ARRANQUE_MS,
  TIMEOUT_REMOTO_SONDEO_MS,
  bajarNuevo,
  bajarVideo,
  configEfectiva,
  encabezados,
  resolverBackend,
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

test("configEfectiva: ?api= y ?token= pisan archivo y variable", () => {
  const cfg = configEfectiva({
    search: "?api=https://override.example/&token=desde-url",
    archivo: { api: "https://archivo.example", token: "archivo", tokenHeader: "X-Archivo" },
    ventana: { api: "https://ventana.example", token: "ventana", tokenHeader: "X-Ventana" },
  });
  assert.equal(cfg.api, "https://override.example");
  assert.equal(cfg.token, "desde-url");
  assert.equal(cfg.tokenHeader, "X-Ventana");
  assert.equal(cfg.forzado, true);
});

test("configEfectiva: la variable pisa el archivo si no hay ?api=", () => {
  const cfg = configEfectiva({
    search: "",
    archivo: { api: "https://archivo.example/", token: "archivo", tokenHeader: "Authorization" },
    ventana: { api: "https://ventana.example", token: "", tokenHeader: "" },
  });
  assert.equal(cfg.api, "https://ventana.example");
  assert.equal(cfg.token, "archivo");
  assert.equal(cfg.forzado, false);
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

test("detección: sin health local usa la URL remota", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "https://remoto.example/api/health", json: { ok: true, version: "9" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "https://remoto.example/" },
    fetch,
  });
  assert.equal(backend.modo, "nuevo");
  assert.equal(backend.origen, "remoto");
  assert.equal(backend.base, "https://remoto.example");
  assert.equal(backend.version, "9");
  assert.ok(llamadas.some((c) => c.url === "api/health"));
  assert.ok(llamadas.some((c) => c.url === "https://remoto.example/api/health"));
});

test("detección: ?api= manda y no cae al remoto del archivo si no responde", async () => {
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/health", json: { ok: true, version: "local" } },
    { method: "GET", url: "https://archivo.example/api/health", json: { ok: true, version: "archivo" } },
  ]);
  const caido = await resolverBackend({
    search: "?api=https://forzado.example",
    pageProtocol: "https:",
    archivo: { api: "https://archivo.example" },
    fetch,
  });
  assert.equal(caido.modo, "ninguno");
  assert.match(caido.mensaje, /forzado\.example/);
  assert.deepEqual(llamadas.map((c) => c.url), ["https://forzado.example/api/health"]);

  const vivo = await resolverBackend({
    search: "?api=https://forzado.example",
    pageProtocol: "https:",
    archivo: { api: "https://archivo.example" },
    fetch: mockFetch([
      { method: "GET", url: "https://forzado.example/api/health", json: { ok: true, version: "f" } },
    ]).fetch,
  });
  assert.equal(vivo.origen, "override");
  assert.equal(vivo.base, "https://forzado.example");
});

test("detección: sin backend el mensaje dice cómo configurarlo y menciona el archivo local", async () => {
  const { fetch } = mockFetch([]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "" },
    fetch,
  });
  assert.equal(backend.modo, "ninguno");
  assert.equal(backend.base, null);
  assert.match(backend.mensaje, /youtube_config\.js/);
  assert.match(backend.mensaje, /Archivo local/);
});

test("detección: con URL remota caída el mensaje nombra esa URL", async () => {
  const { fetch } = mockFetch([]);
  const backend = await resolverBackend({
    pageProtocol: "file:",
    archivo: { api: "https://remoto.example" },
    fetch,
  });
  assert.equal(backend.modo, "ninguno");
  assert.match(backend.mensaje, /remoto\.example/);
  assert.match(backend.mensaje, /Archivo local/);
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
    ["despertando", 0],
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
  assert.equal(vistos.filter((p) => p.status === "despertando").length, 1);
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

test("arranque en frío: la URL remota espera 60 s y avisa; el mismo origen, 4 s", async () => {
  const reloj = relojQueNoDispara();
  const avisos = [];
  const { fetch } = mockFetch([
    { method: "GET", url: "https://remoto.example/api/health", json: { ok: true, version: "9" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "https:",
    archivo: { api: "https://remoto.example" },
    fetch,
    programar: reloj.programar,
    cancelar: reloj.cancelar,
    onEspera: (texto) => avisos.push(texto),
  });
  assert.equal(backend.origen, "remoto");
  assert.deepEqual(reloj.programados, [TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_REMOTO_ARRANQUE_MS]);
  assert.deepEqual(avisos, [MENSAJE_DESPERTAR]);

  const remoto = relojQueNoDispara();
  await bajarNuevo("https://remoto.example", "https://youtu.be/abc", {
    fetch: mockFetch([
      { method: "POST", url: "https://remoto.example/api/youtube", json: { job_id: "j" } },
      { method: "GET", url: "https://remoto.example/api/youtube/j", json: { status: "done", progress: 100, error: null } },
    ]).fetch,
    timeoutMs: 180000,
    ...relojVirtual(),
    programar: remoto.programar,
    cancelar: remoto.cancelar,
  });
  assert.deepEqual(remoto.programados, [TIMEOUT_REMOTO_ARRANQUE_MS, TIMEOUT_REMOTO_SONDEO_MS]);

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

test("servidor.py: si /api/estado tiene yt-dlp no se espera el arranque remoto", async () => {
  const reloj = relojQueNoDispara();
  const avisos = [];
  const { fetch, llamadas } = mockFetch([
    { method: "GET", url: "api/estado", json: { servidor: true, ytdlp: "2026.11.23" } },
    { method: "GET", url: "https://remoto.example/api/health", json: { ok: true, version: "lento" } },
  ]);
  const backend = await resolverBackend({
    pageProtocol: "http:",
    archivo: { api: "https://remoto.example" },
    fetch,
    programar: reloj.programar,
    cancelar: reloj.cancelar,
    onEspera: (texto) => avisos.push(texto),
  });
  assert.equal(backend.modo, "legacy");
  assert.equal(backend.version, "2026.11.23");
  assert.deepEqual(reloj.programados, [TIMEOUT_MISMO_ORIGEN_MS, TIMEOUT_MISMO_ORIGEN_MS]);
  assert.deepEqual(avisos, []);
  assert.equal(llamadas.some((c) => String(c.url).includes("remoto.example")), false);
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
