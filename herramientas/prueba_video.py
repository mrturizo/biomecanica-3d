# Prueba del panel de video (v0.8): carga un video LOCAL por el input file, marca el impacto y comprueba la sincronía con la
# línea de tiempo (pausa, cuadro a cuadro, salto de fase y play). Uso: python3 herramientas/prueba_video.py video.webm
import os, sys, time
from playwright.sync_api import sync_playwright
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
video = os.path.abspath(sys.argv[1]); errores = []; ok = True
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1600, "height": 950})
    pg.on("console", lambda m: errores.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto("file://" + raiz + "/index.html?capas=maniqui,raqueta,video"); pg.wait_for_function("window.__bio3d && window.__bio3d.listo")
    pg.set_input_files("#vidArchivo", video); pg.wait_for_function("document.querySelector('#panelVideo video').readyState >= 2", timeout=30000)
    ev = lambda s: pg.evaluate(s)
    print("info:", pg.inner_text("#vidInfo"), "| controles nativos (sin sincronizar):", ev("document.querySelector('#panelVideo video').controls"))
    # el usuario busca el impacto en el video (aquí 2,0 s) y lo marca
    ev("document.querySelector('#panelVideo video').currentTime = 2.0"); time.sleep(0.5); pg.click("#vidMarcar"); time.sleep(0.5)
    imp = float(pg.input_value("#vidImpacto")); vt = lambda: ev("document.querySelector('#panelVideo video').currentTime"); st = lambda: ev("window.__bio3d.estado.t")
    def chk(n, esperado, tol=0.02):
        global ok; v = vt(); bien = abs(v - esperado) <= tol; ok &= bien; print(f"{n}: t={st():+.4f} video={v:.4f} esperado={esperado:.4f} {'OK' if bien else 'FALLA'}")
    print("impacto marcado:", imp, "| sincronizado:", ev("document.querySelector('#vidSinc').checked"))
    chk("marcar → t=0", imp)
    pg.click("#btnCuadroAtras"); time.sleep(0.4); chk("cuadro atrás", imp + st())
    pg.click("#botonesFase button:nth-child(2)"); time.sleep(0.4); chk("salto a Backswing", imp + st())
    pg.fill("#vidEscala", "2"); pg.click("#btnCuadroAdelante"); time.sleep(0.4); chk("escala 2 + cuadro adelante", imp + 2 * st())
    pg.fill("#vidEscala", "1"); pg.select_option("#velocidad", "0.25"); pg.click("#btnPlay"); time.sleep(1.2)
    corriendo = not ev("document.querySelector('#panelVideo video').paused"); rate = ev("document.querySelector('#panelVideo video').playbackRate")
    pg.click("#btnPlay"); time.sleep(0.4); print("en play: video corriendo", corriendo, "rate", rate); ok &= corriendo and abs(rate - 0.25) < 1e-6
    chk("pausa tras play", imp + st())
    pg.uncheck("#c_video"); print("panel oculto al apagar la capa:", ev("document.querySelector('#panelVideo').hidden"))
    b.close()
print("ERRORES:", len(errores), errores[:3]); print("RESULTADO:", "OK" if ok and not errores else "FALLA")
