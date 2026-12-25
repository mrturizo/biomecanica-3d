// Comprueba marcha.html en Chrome headless: cero errores de consola y cambio de movimiento/plano.
// Uso: node herramientas/prueba_marcha_navegador.mjs [url]
import { spawn } from "child_process";
import fs from "fs";
import http from "http";

const url = process.argv[2] || "http://127.0.0.1:8765/marcha.html";
const puerto = 9223;
const chrome = process.env.CHROME || "google-chrome";
const outDir = "/opt/cursor/artifacts";
fs.mkdirSync(outDir, { recursive: true });

function get(path) {
  return new Promise((ok, mal) => {
    http.get({ host: "127.0.0.1", port: puerto, path }, (r) => {
      let d = ""; r.on("data", (c) => d += c); r.on("end", () => ok(d));
    }).on("error", mal);
  });
}

const proc = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--use-gl=swiftshader",
  `--remote-debugging-port=${puerto}`, "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });

async function esperarChrome() {
  for (let i = 0; i < 40; i++) {
    try { const v = JSON.parse(await get("/json/version")); if (v.webSocketDebuggerUrl) return v; } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Chrome no abrió el puerto de depuración");
}

function conectar(wsUrl) {
  return new Promise((ok, mal) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pend = new Map();
    const eventos = [];
    ws.addEventListener("open", () => ok({
      ws, eventos,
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
      } else if (m.method) eventos.push(m);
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
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "eval");
  return r.result?.value;
}

try {
  const ver = await esperarChrome();
  const tabs = JSON.parse(await get("/json/list"));
  const page = tabs.find((t) => t.type === "page") || tabs[0];
  const cdp = await conectar(page.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Console.enable");
  const errores = [];
  const onMsg = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      errores.push(m.params.args.map((a) => a.value ?? a.description).join(" "));
    }
    if (m.method === "Runtime.exceptionThrown") {
      errores.push(m.params.exceptionDetails?.text || "exception");
    }
  };
  cdp.ws.addEventListener("message", onMsg);
  await cdp.send("Page.navigate", { url });
  await new Promise((r) => setTimeout(r, 1800));
  const listo = await evaluar(cdp, "window.__marcha && window.__marcha.listo");
  if (!listo) throw new Error("marcha.html no llegó a listo");
  const titulo = await evaluar(cdp, "document.querySelector('#lblFase').textContent");
  const nGraf = await evaluar(cdp, "document.querySelectorAll('.graf').length");
  if (nGraf < 5) throw new Error("faltan gráficas sagitales: " + nGraf);
  await captura(cdp, "marcha_sagital_demo");

  await evaluar(cdp, "window.__marcha.setMovimiento('carrera')");
  await new Promise((r) => setTimeout(r, 400));
  const mov = await evaluar(cdp, "window.__marcha.st.mov");
  if (mov !== "carrera") throw new Error("no cambió a carrera");
  await captura(cdp, "marcha_carrera_sagital");

  for (const plano of ["frontal", "transversal", "tres", "sagital"]) {
    await evaluar(cdp, `window.__marcha.setPlano('${plano}')`);
    await new Promise((r) => setTimeout(r, 550));
    const p = await evaluar(cdp, "window.__marcha.st.plano");
    if (p !== plano) throw new Error("plano " + plano);
  }
  await evaluar(cdp, "window.__marcha.setMovimiento('marcha'); window.__marcha.setPlano('sagital'); window.__marcha.setPorcentaje(15)");
  await new Promise((r) => setTimeout(r, 500));
  await captura(cdp, "marcha_carga_15");

  await evaluar(cdp, "window.__marcha.setModo('video')");
  await new Promise((r) => setTimeout(r, 300));
  const modo = await evaluar(cdp, "window.__marcha.st.modo");
  if (modo !== "video") throw new Error("no cambió a modo video");
  await captura(cdp, "marcha_modo_video");

  const consola = errores.filter((e) => !/GPU|SwiftShader|WebGL/i.test(e));
  if (consola.length) throw new Error("errores de consola: " + consola.join(" | "));
  console.log("ok marcha navegador", { titulo, nGraf, capturas: 4 });
  cdp.ws.close();
} catch (e) {
  console.error("FALLO:", e.message);
  process.exitCode = 1;
} finally {
  proc.kill("SIGKILL");
}
