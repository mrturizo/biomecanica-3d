"""v1.0: exporta una captura desde «Desde video» (clip CC, tramo corto) y la carga en la pestaña Comparar de index.html.
Comprueba que el JSON es bio3d-captura/1 y que la tabla de Comparar muestra ángulos de la captura. Salida: docs/prueba_exportar_v10.txt"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUERTO = 8788; sal = []; errores = []
srv = subprocess.Popen([sys.executable, os.path.join(BASE, "servidor.py"), str(PUERTO), "--sin-navegador"], cwd=BASE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"])
        pg = b.new_page(viewport={"width": 1600, "height": 900}, accept_downloads=True)
        pg.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
        pg.goto(f"http://localhost:{PUERTO}/desde_video.html?ejemplo=1&ini=4&fin=5&fps=15&camara=lateral_derecha&detectar=1")
        pg.wait_for_function("window.__dv.resumen || window.__dv.errorDeteccion", timeout=300000)
        sal.append("detección: " + json.dumps(pg.evaluate("[window.__dv.errorDeteccion || null, window.__dv.resumen && window.__dv.resumen.cuadros, window.__dv.resumen && window.__dv.resumen.total]")))
        with pg.expect_download() as d: pg.click("#dvExportar")
        ruta = "/tmp/captura_desde_video_prueba.json"; d.value.save_as(ruta)
        j = json.load(open(ruta)); sal.append(f"JSON: formato={j['formato']} sistema={j['sistema']} camara={j['camara']} fps={j['fps']} lado={j['lado']} t_impacto={j['t_impacto']} cuadros={len(j['cuadros'])} puntos/cuadro={len(j['cuadros'][0]['lm'])}")
        pg.goto("file://" + os.path.join(BASE, "index.html") + "?tab=comparar&vista=lateral&t=0"); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=60000)
        pg.set_input_files("#archCaptura", ruta); time.sleep(1.5)
        filas = pg.evaluate("[...document.querySelectorAll('.tabla-comp tr')].slice(1).map(r => [...r.cells].map(c => c.textContent.trim()))")
        con = [f for f in filas if len(f) > 2 and any(ch.isdigit() for ch in f[2])]
        sal.append(f"Comparar: {len(filas)} filas, {len(con)} con ángulo de la captura")
        for f in filas: sal.append("  " + " | ".join(f))
        pg.screenshot(path=os.path.join(BASE, "capturas", "v1.0", "clip_cc_exportado_en_comparar.png"))
        b.close()
finally:
    srv.terminate()
sal.append(f"errores de consola: {len(errores)} {errores[:5]}")
sal.append("RESULTADO: " + ("OK" if not errores and "con ángulo" in sal[2] and not sal[2].startswith("Comparar: 0") and ", 0 con" not in sal[2] else "REVISAR"))
open(os.path.join(BASE, "docs", "prueba_exportar_v10.txt"), "w").write("\n".join(sal) + "\n"); print("\n".join(sal))
