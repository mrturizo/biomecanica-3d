"""v0.9: capturas del saque en la MER (t = -0,09 s) en las tres capas, de frente y de lado, para foot-back y foot-up,
y una tira de fases (maniquí, de lado) para revisar poses en todo el gesto.
Uso: python3 herramientas/captura_saque_fases_v09.py → capturas/v0.9/saque_*_mer_*.png, capturas/v0.9/saque_fases_*.png"""
import os, time, json
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAL = os.path.join(BASE, "capturas", "v0.9"); os.makedirs(SAL, exist_ok=True)
url0 = "file://" + os.path.join(BASE, "index.html")
CAPAS = {"maniqui": "maniqui,raqueta,bola,trayectorias", "anatomia": "anatomia,anaHuesos,anaMusculos,raqueta,bola", "jugador": "jugador,raqueta,bola"}
VISTAS = {"frente": "frontal_alto", "lado": "lateral_alto"}
FASES = [-1.6, -0.9, -0.6, -0.32, -0.2, -0.09, -0.03, 0.0, 0.1, 0.2, 0.4, 0.55]
log, errores = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"])
    pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("console", lambda m: errores.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    pg.on("pageerror", lambda e: errores.append(f"[pageerror] {e}"))
    def abrir(q, esperar=()):
        pg.goto(url0 + "?" + q); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=60000)
        if "anatomia" in esperar: pg.wait_for_function("window.__bio3d.anatomiaLista()", timeout=180000)
        if "jugador" in esperar: pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=180000)
        time.sleep(1.2)
    def estado():
        return pg.evaluate("(() => { const G = window.__bio3d.golpe; return { sel: G.sel, fis: (G.fisicas||[]).filter(f=>!f.ok).map(f=>f.n) } })()")
    for est in ("foot_back", "foot_up"):
        for capa, lista in CAPAS.items():
            for vn, vista in VISTAS.items():
                abrir(f"golpe=tenis_saque&estancia={est}&t=-0.09&vista={vista}&info=0&capas={lista}", esperar=(capa,))
                n = f"saque_{est}_mer_{capa}_{vn}.png"; pg.screenshot(path=os.path.join(SAL, n))
                g = estado(); log.append(f"captura {n}: {json.dumps(g['sel'])} · fallos físicos {len(g['fis'])}"); print(log[-1])
        for t in FASES:
            abrir(f"golpe=tenis_saque&estancia={est}&t={t}&vista=lateral_alto&info=0&capas=maniqui,raqueta,bola")
            n = f"/tmp/saque_fase_{est}_{t:+.2f}.png"; pg.screenshot(path=n)
    b.close()
log.append(f"errores de consola: {len(errores)}"); log += errores
open(os.path.join(BASE, "docs", "prueba_navegador_saque_v09.txt"), "w").write("\n".join(log) + "\n"); print(log[-1])
