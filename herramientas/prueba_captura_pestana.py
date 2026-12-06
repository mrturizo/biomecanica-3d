#!/usr/bin/env python3
"""Captura de pestaña en Chrome headless (versión web, sin yt-dlp).

Abre una pestaña titulada «BIO3D Captura Simulada» con el clip CC y, en desde_video.html
(forzando el fallo de /api/estado, como en GitHub Pages), comparte esa pestaña con
getDisplayMedia. Chrome la elige solo con --auto-select-tab-capture-source-by-title
(el equivalente para pestañas de --auto-select-desktop-capture-source).

No usa --use-fake-ui-for-media-stream: ese flag se queda con la pestaña actual y no
hace caso del título. Comprueba pose de MediaPipe y que el modelo 3D se mueve.
"""
import json, os, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(BASE, "docs")
ART = os.environ.get("BIO3D_ARTEFACTOS", "/opt/cursor/artifacts")
os.makedirs(ART, exist_ok=True)
PUERTO = 8799
TITULO = "BIO3D Captura Simulada"
UA_IPHONE = ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 "
             "(KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")
ARGS = [
    "--no-sandbox", "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    f"--auto-select-tab-capture-source-by-title={TITULO}",
    "--enable-usermedia-screen-capturing", "--allow-http-screen-capture",
    "--disable-background-media-suspend", "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
    "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
]


def main():
    signal.signal(signal.SIGTERM, lambda *a: sys.exit("SIGTERM"))
    srv = subprocess.Popen([sys.executable, os.path.join(BASE, "servidor.py"), str(PUERTO), "--sin-navegador"],
                           cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    res = {"errores_consola": [], "pageerrors": []}
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{PUERTO}/desde_video.html", timeout=1)
                break
            except Exception:
                time.sleep(0.2)
        else:
            raise SystemExit("el servidor no arrancó")
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=ARGS)
            ctx = b.new_context(viewport={"width": 1280, "height": 960})
            ctx.route("**/api/estado", lambda r: r.abort())
            src = ctx.new_page()
            src.goto(f"http://127.0.0.1:{PUERTO}/herramientas/pestana_simulada.html", wait_until="domcontentloaded")
            src.wait_for_function("(() => { const v = document.querySelector('video'); return !!(v && v.readyState >= 2 && v.currentTime >= 2); })()", timeout=20000)
            t_antes = src.evaluate("document.querySelector('video').currentTime")
            pg = ctx.new_page()
            pg.on("console", lambda m: res["errores_consola"].append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: res["pageerrors"].append(str(e)))
            pg.goto(f"http://127.0.0.1:{PUERTO}/desde_video.html", wait_until="domcontentloaded")
            pg.wait_for_function("window.__dv && window.__dv.listo", timeout=30000)
            res["servidor"] = pg.inner_text("#dvServidor")
            res["bajar_oculto"] = pg.locator("#dvBajar").is_hidden()
            res["guia"] = "Abrir en otra pestaña" in pg.inner_text("#dvGuia")
            pg.select_option("#dvCamara", "lateral_derecha")
            pg.select_option("#dvFps", "15")
            pg.click("#dvCompartir")
            pg.wait_for_function("document.querySelector('#dvPrevia').videoWidth > 0", timeout=15000)
            pg.wait_for_timeout(400)
            recorte = os.path.join(ART, "captura_recorte.png")
            pg.screenshot(path=recorte)
            pg.click("#dvIniciarCap")
            pg.wait_for_function("window.__dv.estadoCaptura().grabando || window.__dv.estadoCaptura().error", timeout=90000)
            # En headless la pestaña de atrás a veces no reproduce sola. El test
            # adelanta el clip a mano para que la captura vea el golpe.
            tiempos = [t_antes]
            vivo = os.path.join(ART, "captura_en_vivo.png")
            for i in range(16):
                n_antes = pg.evaluate("window.__dv.estadoCaptura().muestras")
                tiempos.append(src.evaluate("""() => {
                  const v = document.querySelector('video');
                  const d = v.duration || 7;
                  try { v.currentTime = ((v.currentTime || 0) + 0.45) % d; } catch (e) {}
                  return v.currentTime;
                }"""))
                try:
                    pg.wait_for_function(f"window.__dv.estadoCaptura().muestras > {n_antes}", timeout=8000)
                except Exception:
                    pg.wait_for_timeout(400)
                estado = pg.evaluate("() => ({ n: window.__dv.estadoCaptura().muestras, r: !!window.__dv.resumen })")
                # La foto en vivo va justo después de un cuadro nuevo, antes del siguiente salto.
                if i == 6:
                    pg.screenshot(path=vivo)
                if estado["n"] >= 8 and estado["r"] and i >= 7:
                    break
            pg.click("#dvDetenerCap")
            pg.wait_for_function("!window.__dv.estadoCaptura().grabando && window.__dv.resumen", timeout=30000)
            res["t_pestaña"] = [round(t, 3) for t in tiempos]
            res["pestaña_avanza"] = max(tiempos) - min(tiempos) >= 1.2
            res["estado"] = pg.inner_text("#dvEstadoCap")
            res["resumen"] = pg.evaluate("window.__dv.resumen")
            res["movimiento"] = pg.evaluate("window.__dv.movimiento()")
            res["error"] = pg.evaluate("window.__dv.estadoCaptura().error")
            res["video"] = pg.evaluate("() => { const v = document.querySelector('#dvVideo'); return {w: v.videoWidth, h: v.videoHeight, d: v.duration, src: (v.currentSrc || '').slice(0, 24)}; }")
            res["fin"] = float(pg.input_value("#dvFin") or 0)
            res["tiempos_alineados"] = abs(res["fin"] - (res["video"].get("d") or 0)) < 0.35

            def ir(t):
                pg.evaluate("""(t) => new Promise((ok) => {
                  const v = document.querySelector('#dvVideo');
                  let listo = false; const fin = () => { if (listo) return; listo = true; v.removeEventListener('seeked', fin); ok(); };
                  v.addEventListener('seeked', fin); setTimeout(fin, 1500); v.currentTime = t;
                })""", t)
                pg.wait_for_timeout(300)

            fin = float(pg.input_value("#dvFin") or 1)
            ir(min(0.15, fin * 0.1))
            f1 = os.path.join(ART, "captura_pose_inicio.png")
            pg.screenshot(path=f1)
            ir(max(0.2, fin * 0.85))
            f2 = os.path.join(ART, "captura_pose_fin.png")
            pg.screenshot(path=f2)
            res["capturas"] = [recorte, vivo, f1, f2]

            ctx2 = b.new_context(viewport={"width": 1280, "height": 800})
            pg2 = ctx2.new_page()
            pg2.goto(f"http://127.0.0.1:{PUERTO}/desde_video.html")
            pg2.wait_for_function("window.__dv && window.__dv.listo", timeout=30000)
            res["con_servidor"] = pg2.inner_text("#dvServidor")
            res["bajar_visible"] = pg2.locator("#dvBajar").is_visible()

            ctxm = b.new_context(viewport={"width": 390, "height": 844}, user_agent=UA_IPHONE, is_mobile=True, has_touch=True)
            ctxm.route("**/api/estado", lambda r: r.abort())
            pgm = ctxm.new_page()
            pgm.goto(f"http://127.0.0.1:{PUERTO}/desde_video.html")
            pgm.wait_for_function("window.__dv && window.__dv.listo", timeout=30000)
            res["movil"] = pgm.inner_text("#dvAlternativa")
            res["captura_oculta_en_movil"] = pgm.locator("#dvCaptura").is_hidden()
            movil = os.path.join(ART, "captura_movil.png")
            pgm.screenshot(path=movil, full_page=True)
            res["capturas"].append(movil)
            b.close()
    finally:
        srv.terminate()
    json.dump(res, open(os.path.join(DOCS, "prueba_captura_pestana.json"), "w"), ensure_ascii=False, indent=1)
    mov = res.get("movimiento") or {}
    ok = (res.get("bajar_oculto") and res.get("guia") and not res.get("pageerrors")
          and (res.get("resumen") or {}).get("cuadros", 0) >= 5
          and (mov.get("maxMun", 0) >= 0.08 or mov.get("maxCodo", 0) >= 12)
          and res.get("pestaña_avanza") and res.get("tiempos_alineados")
          and res.get("bajar_visible") and "Servidor local" in (res.get("con_servidor") or "")
          and res.get("captura_oculta_en_movil") and "Archivo local" in (res.get("movil") or ""))
    print(json.dumps({k: res[k] for k in ("servidor", "bajar_oculto", "guia", "estado", "error", "movimiento", "t_pestaña", "video", "fin", "tiempos_alineados", "con_servidor", "bajar_visible", "captura_oculta_en_movil", "pageerrors", "resumen") if k in res}, ensure_ascii=False, indent=1)[:4000])
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
