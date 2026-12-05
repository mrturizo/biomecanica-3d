"""Prueba headless: abre index.html (file://), registra errores de consola y toma capturas.
Uso: python3 herramientas/probar.py [salida_dir] [consulta1 nombre1 consulta2 nombre2 ...]"""
import sys, os, time, json
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sal = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, "capturas")
pares = sys.argv[2:] or ["t=-0.24&vista=tres_cuartos", "prueba"]
os.makedirs(sal, exist_ok=True)
url0 = "file://" + os.path.join(BASE, "index.html")
errores = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"])
    pg = b.new_page(viewport={"width": 1600, "height": 950})
    pg.on("console", lambda m: errores.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errores.append(f"[pageerror] {e}"))
    for i in range(0, len(pares), 2):
        pg.goto(url0 + "?" + pares[i]); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=30000)
        if "anatomia" in pares[i]: pg.wait_for_function("window.__bio3d.anatomiaLista()", timeout=120000)
        if "jugador" in pares[i]: pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=120000)
        if "video=" in pares[i]: pg.wait_for_function("document.querySelector('#panelVideo video').readyState >= 2", timeout=60000)
        time.sleep(1.5)
        pg.screenshot(path=os.path.join(sal, pares[i + 1] + ".png"))
        print("captura", pares[i + 1], "fase:", pg.inner_text("#lblFase"))
    # prueba de controles: play 1 s, cuadro a cuadro, saltos de fase, variantes
    pg.goto(url0); pg.wait_for_function("window.__bio3d && window.__bio3d.listo")
    t0 = pg.evaluate("window.__bio3d.estado.t"); pg.click("#btnPlay"); time.sleep(1.0); pg.click("#btnPlay"); t1 = pg.evaluate("window.__bio3d.estado.t")
    pg.click("#btnCuadroAdelante"); t2 = pg.evaluate("window.__bio3d.estado.t")
    pg.click("#botonesFase button:nth-child(4)"); t3 = pg.evaluate("window.__bio3d.estado.t")
    for ef in ["plano", "slice", "globo", "topspin"]:
        pg.select_option('[data-grupo="efecto"]', ef); r = pg.evaluate("window.__bio3d.golpe.resultadoRestricciones[0]")
        print("efecto", ef, "ref", r["grados"], "modelo", round(r["logrado"], 1))
    for es in ["abierta_ataque", "abierta_defensiva", "neutra_ataque"]: pg.select_option('[data-grupo="estancia"]', es)
    for tab in ["angulos", "cadena", "comparar", "fuentes", "fase"]: pg.click(f'[data-tab="{tab}"]')
    pg.click('[data-tab="comparar"]'); pg.click("#btnEjemplo") if pg.query_selector("#btnEjemplo") else None
    for c in ["huesos", "musculos", "fuerzas", "cadena", "trayectorias", "anatomia"]:
        el = pg.query_selector("#c_" + c)
        if el: el.check()
    time.sleep(0.5)
    print(json.dumps(dict(play=[t0, round(t1, 3)], cuadro=round(t2 - t1, 4), salto_impacto=t3)))
    b.close()
print("ERRORES:", len(errores)); [print("  ", e) for e in errores[:30]]
