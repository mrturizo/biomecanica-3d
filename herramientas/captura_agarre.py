# v0.8: captura de cerca del agarre (jugador vestido y maniquí) y de la raqueta completa. Uso: python3 herramientas/captura_agarre.py
import os, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", n)
def camara(pg, a, b, dist, sube=-0.05, centro="agarre"):
    pg.evaluate(f"""(() => {{ const G = window.__bio3d.golpe, E = window.__bio3d.escena, st = G.estado(window.__bio3d.estado.t); const r = st.kin.raqueta, M = st.kin.M.brazoDer;
      const c = r.{centro}.clone(); const d = M.palmaMano.clone().multiplyScalar({a}).addScaledVector(M.pulgar, {b}).normalize();
      E.controles.target.copy(c); E.camara.position.copy(c).addScaledVector(d, {dist}).addScaledVector(r.eje, {sube}); E.controles.update(); }})()""")
    time.sleep(0.9)
tomas = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1400, "height": 900})
    for capas, nombre in [("jugador,raqueta", "Jugador vestido"), ("maniqui,raqueta", "Maniquí")]:
        pg.goto(f"file://{raiz}/index.html?t=0&capas={capas}"); pg.wait_for_function("window.__bio3d.listo", timeout=60000)
        if "jugador" in capas: pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=120000)
        pg.evaluate("for (const s of ['#capas','#infoVariante','#sobre3d','#vistas','#difVariante']) { const e = document.querySelector(s); if (e) e.style.display = 'none'; }")
        for a, bb, et in [(-1, 0, "dorso de la mano"), (0.6, 0.6, "palma y pulgar"), (0, 1, "desde el pulgar")]:
            camara(pg, a, bb, 0.38); f = "/tmp/_ag.png"; pg.screenshot(path=f, clip={"x": 330, "y": 170, "width": 640, "height": 520})
            tomas.append((Image.open(f).convert("RGB"), f"{nombre} · {et}"))
    camara(pg, 1, 0.25, 1.0, 0.0, "centro"); r = pg.evaluate("(() => { const b = document.querySelector('#vista3d').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()")
    pg.screenshot(path="/tmp/_rq.png", clip={"x": r[0] + (r[2] - 800) / 2, "y": r[1] + 10, "width": 800, "height": min(760, r[3] - 20)})
    b.close()
W, H = 640, 520; out = Image.new("RGB", (W * 3, H * 2 + 50), (8, 16, 36)); d = ImageDraw.Draw(out)
d.text((12, 12), "Agarre en el impacto (t = 0): el mango a 3 cm hacia la palma y dedos cerrados sobre él", fill=(228, 245, 59), font=F(24))
for i, (im, et) in enumerate(tomas):
    x, y = (i % 3) * W, 50 + (i // 3) * H; out.paste(im, (x, y)); d.rectangle([x, y, x + W, y + 34], fill=(13, 26, 56)); d.text((x + 10, y + 6), et, fill=(255, 255, 255), font=F(19))
out.save(os.path.join(raiz, "capturas/v08_13_agarre_de_cerca.png"))
rq = Image.open("/tmp/_rq.png").convert("RGB"); d2 = ImageDraw.Draw(rq); d2.rectangle([0, 0, 800, 40], fill=(13, 26, 56))
d2.text((10, 8), "Raqueta v0.8: 68,5 cm · cabeza ~630 cm² · cordaje 16×19 · grip octogonal", fill=(255, 255, 255), font=F(19))
rq.save(os.path.join(raiz, "capturas/v08_14_raqueta.png")); print("ok")
