import assert from "node:assert/strict";
import test from "node:test";
import {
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

test("bajarVideo sin backend rechaza con el mensaje", async () => {
  await assert.rejects(
    () => bajarVideo({ modo: "ninguno", mensaje: "no hay" }, "https://youtu.be/abc", {}),
    (e) => e.codigo === "sin-backend" && e.message === "no hay",
  );
});
