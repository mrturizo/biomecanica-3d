"""Capturas del simulador de fútbol. No abre el de tenis."""
import os, time
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAL = "/opt/cursor/artifacts"
os.makedirs(SAL, exist_ok=True)
URL = "file://" + os.path.join(BASE, "futbol.html")
PLAN = [
    ("mov=remate_al_arco&metrica=rodilla_golpeo&capa=maniqui&play=0", "futbol_remate_rodilla"),
    ("mov=remate_al_arco&metrica=separacion&capa=maniqui&play=0", "futbol_remate_separacion"),
    ("mov=remate_al_arco&metrica=velocidad_pie&capa=uniforme&play=0", "futbol_remate_uniforme"),
    ("mov=pase_interior&metrica=rodilla_golpeo&capa=rayosx&play=0", "futbol_pase_rayosx"),
    ("mov=tiro_penal&metrica=pie_apoyo&capa=mitad&play=0", "futbol_penal_mitad"),
    ("mov=saque_banda&metrica=angulo_salida&capa=maniqui&play=0", "futbol_saque"),
    ("mov=cabezazo_ofensivo&metrica=velocidad_balon&capa=uniforme&play=0", "futbol_cabeceo"),
    ("mov=despeje&metrica=tronco&capa=maniqui&play=0", "futbol_despeje_tronco"),
]

errores = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"])
    pg = b.new_page(viewport={"width": 1600, "height": 950})
    pg.on("console", lambda m: errores.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: errores.append(f"[pageerror] {e}"))
    frames = []
    for i, (q, nombre) in enumerate(PLAN):
        pg.goto(URL + "?" + q)
        pg.wait_for_function("window.__futbol && window.__futbol.listo", timeout=20000)
        time.sleep(0.9)
        num = pg.inner_text("#lecNum")
        titulo = pg.inner_text("#lecTitulo")
        print(nombre, titulo, num, "t", round(pg.evaluate("window.__futbol.t"), 3))
        path = os.path.join(SAL, nombre + ".png")
        pg.screenshot(path=path)
        frames.append(path)
    pg.goto(URL + "?mov=remate_al_arco&play=0")
    pg.wait_for_function("window.__futbol && window.__futbol.listo")
    pg.click("#metricas button[data-id='cadera_golpeo']")
    time.sleep(0.7)
    antes = pg.evaluate("window.__futbol.t")
    pg.click("#play")
    time.sleep(0.45)
    pg.click("#play")
    despues = pg.evaluate("window.__futbol.t")
    print("play", round(antes, 3), "->", round(despues, 3), "numero", pg.inner_text("#lecNum"))
    pg.click("[data-capa='rayosx']")
    time.sleep(0.3)
    pg.screenshot(path=os.path.join(SAL, "futbol_tras_click.png"))
    b.close()

print("errores", len(errores))
for e in errores[:12]:
    print(e)
