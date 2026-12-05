# v0.8: capturas lado a lado de varias combinaciones (misma vista y mismo instante) para ver qué cambia el movimiento.
# Uso: python3 herramientas/captura_comparacion.py salida.png "titulo" "t=..&vista=..&capas=.." "etiqueta1|params1" "etiqueta2|params2" ...
import os, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sal, titulo, comun, combos = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
fuente = lambda n: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", n) if os.path.exists("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf") else ImageFont.load_default()
ims = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width": 1600, "height": 950})
    for c in combos:
        et, par = c.split("|", 1)
        pg.goto("file://" + raiz + "/index.html?" + comun + "&" + par); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=60000)
        if "jugador" in comun: pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=120000)
        pg.evaluate("for (const s of ['#capas','#infoVariante','#sobre3d','#vistas','#difVariante']) { const e = document.querySelector(s); if (e) e.style.display = 'none'; }")
        time.sleep(1.2); r = pg.evaluate("(() => { const b = document.querySelector('#vista3d').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()")
        f = "/tmp/_cmp.png"; pg.screenshot(path=f, clip={"x": r[0], "y": r[1], "width": r[2], "height": r[3]})
        im = Image.open(f).convert("RGB"); w, h = im.size; im = im.crop((int(w * 0.18), int(h * 0.04), int(w * 0.82), int(h * 0.98)))
        d = ImageDraw.Draw(im); d.rectangle([0, 0, im.size[0], 44], fill=(13, 26, 56)); d.text((12, 9), et, fill=(255, 255, 255), font=fuente(24)); ims.append(im)
    b.close()
W = sum(i.size[0] for i in ims); H = ims[0].size[1] + 56
out = Image.new("RGB", (W, H), (8, 16, 36)); x = 0
for i in ims: out.paste(i, (x, 56)); x += i.size[0]
ImageDraw.Draw(out).text((14, 12), titulo, fill=(228, 245, 59), font=fuente(28))
if out.size[0] > 3000: out = out.resize((3000, int(H * 3000 / W)))
out.save(sal); print("ok", sal, out.size)
