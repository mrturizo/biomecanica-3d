// Comprueba analizador-futbol.html y que futbol.html sigue intacto.
// Uso: node herramientas/prueba_analizador_futbol.mjs [urlBase]
import { spawn } from "child_process";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const urlBase = process.argv[2] || "http://127.0.0.1:8765";
const puertoCdp = 9224;
const chrome = process.env.CHROME || "google-chrome";
const outDir = "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

function get(port, p) {
  return new Promise((ok, mal) => {
    http.get({ host: "127.0.0.1", port, path: p }, (r) => {
      let d = ""; r.on("data", (c) => d += c); r.on("end", () => ok(d));
    }).on("error", mal);
  });
}

function servir() {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json",
    ".wasm": "application/wasm",
    ".task": "application/octet-stream",
    ".webm": "video/webm",
    ".woff2": "font/woff2",
    ".png": "image/png",
  };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = u === "/" ? "/index.html" : u;
    const f = path.join(raiz, rel);
    if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404); res.end("no"); return;
    }
    res.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(8765, "127.0.0.1", () => ok(srv)));
}

const procChrome = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--use-gl=swiftshader",
  "--autoplay-policy=no-user-gesture-required",
  `--remote-debugging-port=${puertoCdp}`, "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });

async function esperarChrome() {
  for (let i = 0; i < 50; i++) {
    try { const v = JSON.parse(await get(puertoCdp, "/json/version")); if (v.webSocketDebuggerUrl) return v; } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Chrome no abrió el puerto de depuración");
}

function conectar(wsUrl) {
  return new Promise((ok, mal) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pend = new Map();
    ws.addEventListener("open", () => ok({
      ws,
      send(method, params = {}) {
        const n = ++id;
        ws.send(JSON.stringify({ id: n, method, params }));
        return new Promise((res, rej) => pend.set(n, { res, rej }));
      },
    }));
    ws.addEventListener("error", mal);
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) {
        const { res, rej } = pend.get(m.id); pend.delete(m.id);
        if (m.error) rej(new Error(m.error.message)); else res(m.result);
      }
    });
  });
}

async function captura(cdp, nombre) {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  const ruta = `${outDir}/${nombre}.png`;
  fs.writeFileSync(ruta, Buffer.from(data, "base64"));
  return ruta;
}

async function evaluar(cdp, expr) {
  const r = await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const t = r.exceptionDetails.exception?.description || r.exceptionDetails.text || "eval";
    throw new Error(t);
  }
  return r.result?.value;
}

async function esperar(cdp, expr, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const v = await evaluar(cdp, expr);
    if (v) return v;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("timeout: " + expr);
}

let srv = null;
try {
  try { await get(8765, "/analizador-futbol.html"); }
  catch { srv = await servir(); }

  await esperarChrome();
  const tabs = JSON.parse(await get(puertoCdp, "/json/list"));
  const page = tabs.find((t) => t.type === "page") || tabs[0];
  const cdp = await conectar(page.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Console.enable");
  const errores = [];
  cdp.ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      errores.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
    }
    if (m.method === "Runtime.exceptionThrown") {
      errores.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || "exception");
    }
  });

  await cdp.send("Page.navigate", { url: urlBase + "/analizador-futbol.html" });
  await esperar(cdp, "window.__af && window.__af.listo", 15000);
  const titulo = await evaluar(cdp, "document.title");
  if (!/Analizador de fútbol/.test(titulo)) throw new Error("título inesperado: " + titulo);
  const nGestos = await evaluar(cdp, "document.querySelectorAll('#gesto option').length");
  if (nGestos !== 10) throw new Error("faltan gestos: " + nGestos);
  await captura(cdp, "analizador-futbol-inicio");

  // Flujo con clip real de persona (el demo sintético puede no detectar pose).
  await evaluar(cdp, `(async () => {
    const r = await fetch('datos/video/evd_derecha_ejemplo.webm');
    const b = await r.blob();
    const f = new File([b], 'ejemplo.webm', { type: 'video/webm' });
    await window.__af.usarArchivo(f);
    document.querySelector('#fps').value = '15';
    document.querySelector('#modelo').value = 'lite';
    document.querySelector('#fin').value = '2.4';
    await window.__af.analizar();
    return true;
  })()`);
  await esperar(cdp, "window.__af.st.analisis && window.__af.st.analisis.filas.length > 4", 120000);
  const cob = await evaluar(cdp, "window.__af.st.analisis.resumen.cobertura_pct");
  const nFilas = await evaluar(cdp, "window.__af.st.analisis.filas.length");
  if (!(nFilas > 4)) throw new Error("pocas filas de análisis");
  await evaluar(cdp, "window.__af.irACuadro(Math.min(8, window.__af.st.analisis.filas.length-1))");
  await new Promise((r) => setTimeout(r, 400));
  await captura(cdp, "analizador-futbol-analisis");

  await evaluar(cdp, "document.querySelector('#gAngulos').scrollIntoView({block:'center'})");
  await new Promise((r) => setTimeout(r, 250));
  await captura(cdp, "analizador-futbol-graficos");

  const csv = await evaluar(cdp, "window.__af.csv()");
  const json = await evaluar(cdp, "window.__af.json()");
  if (!csv.includes("rodilla_izq")) throw new Error("CSV incompleto");
  if (!json || json.formato !== "bio3d-analizador-futbol/1") throw new Error("JSON incompleto");
  if (!json.series || !json.resumen) throw new Error("JSON sin series/resumen");

  // Demo sintético: debe cargar y analizar aunque la cobertura sea baja.
  await evaluar(cdp, "window.__af.probarDemo()");
  await esperar(cdp, "window.__af.st.fuente === 'demo' && window.__af.st.analisis && window.__af.st.analisis.filas.length > 4", 90000);

  const consolaAf = errores.filter((e) => !/GPU|SwiftShader|WebGL|GPU stall/i.test(e));

  errores.length = 0;
  await cdp.send("Page.navigate", { url: urlBase + "/futbol.html" });
  await new Promise((r) => setTimeout(r, 2500));
  const futbolTitulo = await evaluar(cdp, "document.title");
  const hayPlay = await evaluar(cdp, "!!document.querySelector('#play')");
  const hayLienzo = await evaluar(cdp, "!!document.querySelector('#vista')");
  const enlace = await evaluar(cdp, "!!document.querySelector('a[href=\"analizador-futbol.html\"]')");
  if (!/Fútbol/.test(futbolTitulo)) throw new Error("futbol.html título cambió");
  if (!hayPlay || !hayLienzo) throw new Error("futbol.html perdió controles");
  if (!enlace) throw new Error("falta el enlace discreto al analizador");
  const consolaFut = errores.filter((e) => !/GPU|SwiftShader|WebGL|THREE/i.test(e));

  if (consolaAf.length) throw new Error("errores de consola en analizador: " + consolaAf.join(" | "));
  if (consolaFut.length) throw new Error("errores de consola en futbol.html: " + consolaFut.join(" | "));

  console.log("ok analizador futbol", { nFilas, cobertura: cob, csv: csv.length, json: json.resumen.n_cuadros });
  cdp.ws.close();
} catch (e) {
  console.error("FALLO:", e.message);
  process.exitCode = 1;
} finally {
  procChrome.kill("SIGKILL");
  if (srv) srv.close();
}
