"""v0.9: capturas de cada golpe en el impacto (de frente y de lado) con maniquí, anatomía BodyParts3D y jugador vestido, y
comprobaciones en el navegador (sin errores de consola, selector de golpes, fantasma «Qué cambió», panel de vídeo local).
Uso: python3 herramientas/captura_golpes_v09.py  → capturas/v0.9/*.png y docs/prueba_navegador_v09.txt"""
import os, time, json
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAL = os.path.join(BASE, "capturas", "v0.9"); os.makedirs(SAL, exist_ok=True)
url0 = "file://" + os.path.join(BASE, "index.html")
GOLPES = {"tenis_reves_dos_manos": "reves2", "tenis_reves_una_mano": "reves1", "tenis_saque": "saque", "tenis_drive_diestro": "drive"}
CAPAS = {"maniqui": "maniqui,raqueta,bola,trayectorias", "anatomia": "anatomia,anaHuesos,anaMusculos,raqueta,bola", "jugador": "jugador,raqueta,bola"}
VISTAS = {"frente": "frontal", "lado": "lateral"}
log, errores = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader"])
    pg = b.new_page(viewport={"width": 1500, "height": 900})
    pg.on("console", lambda m: errores.append(f"[{m.type}] {m.text}") if m.type in ("error",) else None)
    pg.on("pageerror", lambda e: errores.append(f"[pageerror] {e}"))
    def abrir(q, esperar=()):
        pg.goto(url0 + "?" + q); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=60000)
        if "anatomia" in esperar: pg.wait_for_function("window.__bio3d.anatomiaLista()", timeout=180000)
        if "jugador" in esperar: pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=180000)
        time.sleep(1.2)
    extra = {"tenis_reves_una_mano": ["efecto=topspin", "efecto=slice_bajo", "efecto=slice_alto"], "tenis_saque": ["estancia=foot_back", "estancia=foot_up"]}
    for gid, corto in GOLPES.items():
        for var in extra.get(gid, [""]):
            for capa, lista in CAPAS.items():
                if gid == "tenis_drive_diestro" and capa != "jugador": continue
                for vn, vista in VISTAS.items():
                    vista2 = vista + "_alto" if gid == "tenis_saque" else vista
                    q = f"golpe={gid}&t=0&vista={vista2}&info=0&capas={lista}" + (f"&{var}" if var else "")
                    abrir(q, esperar=(capa,))
                    nombre = f"{corto}{'_' + var.split('=')[1] if var else ''}_{capa}_{vn}.png"
                    pg.screenshot(path=os.path.join(SAL, nombre))
                    g = pg.evaluate("(() => { const G = window.__bio3d.golpe; return { id: G.def.id, sel: G.sel, fis: (G.fisicas||[]).filter(f=>!f.ok).map(f=>f.n), aviso: document.querySelector('#avisoGolpe')?.hidden === false } })()")
                    log.append(f"captura {nombre}: golpe {g['id']} {json.dumps(g['sel'])} · fallos físicos {len(g['fis'])} · aviso visible {g['aviso']}")
                    print(log[-1])
    # selector de golpes, «Qué cambió» y fantasma
    abrir("golpe=tenis_reves_una_mano&t=0&vista=tres_cuartos&info=0&capas=maniqui,raqueta,bola,fantasma,trayectorias")
    pg.select_option('[data-grupo="efecto"]', "slice_bajo"); time.sleep(1.5)
    dif = pg.inner_text("#difVariante"); fan = pg.evaluate("!!window.__bio3d.estado.fan.G")
    pg.screenshot(path=os.path.join(SAL, "reves1_que_cambio_fantasma.png"))
    log.append(f"«Qué cambió» revés a una mano topspin→slice_bajo: fantasma {fan} · texto: {dif[:300]!r}")
    pg.select_option('[data-grupo="direccion"]', "paralelo"); time.sleep(1.5)
    opc = pg.evaluate("[...document.querySelector('[data-grupo=\"direccion\"]').options].map(o=>o.textContent)")
    log.append(f"slice_bajo + paralelo: opciones {opc} · «Qué cambió»: {pg.inner_text('#difVariante')[:200]!r}")
    abrir("golpe=tenis_reves_dos_manos&t=-0.11&vista=tres_cuartos&info=0&capas=maniqui,raqueta,bola,fantasma,trayectorias&comparar=direccion:cruzado&direccion=paralelo")
    pg.screenshot(path=os.path.join(SAL, "reves2_que_cambio_fantasma.png")); log.append(f"«Qué cambió» revés a dos manos cruzado→paralelo: {pg.inner_text('#difVariante')[:220]!r}")
    # selector de golpes con el ratón: drive → saque → drive
    abrir("t=0"); ids = pg.evaluate("[...document.querySelector('#selGolpe').options].map(o=>o.value)")
    for gid in ids:
        pg.select_option("#selGolpe", gid); time.sleep(1.0)
        r = pg.evaluate("(() => { const G = window.__bio3d.golpe; return [G.def.id, G.constructor.name, (G.fisicas||[]).filter(f=>!f.ok).length] })()")
        pg.click("#btnPlay"); time.sleep(0.8); pg.click("#btnPlay")
        for tab in ["fase", "angulos", "cadena", "fuentes"]: pg.click(f'[data-tab="{tab}"]'); time.sleep(0.2)
        log.append(f"selector de golpes → {r[0]} (motor {r[1]}) · fallos físicos {r[2]} · play y pestañas sin errores hasta aquí: {len(errores) == 0}")
    # panel de vídeo local con el vídeo sintético (no se descarga nada)
    vid = "/tmp/sintetico.webm"
    if os.path.exists(vid):
        abrir("golpe=tenis_saque&t=0&info=0&capas=maniqui,raqueta,bola,video")
        try:
            pg.set_input_files("#panelVideo input[type=file]", vid); time.sleep(2)
            ok = pg.evaluate("document.querySelector('#panelVideo video')?.readyState >= 1")
            pg.screenshot(path=os.path.join(SAL, "saque_panel_video_local.png")); log.append(f"panel de vídeo local (saque, vídeo sintético {vid}): cargado {ok}")
        except Exception as e: log.append(f"panel de vídeo local: no se pudo probar ({e})")
    else: log.append("panel de vídeo local: /tmp/sintetico.webm no existe (no probado)")
    b.close()
log.append(f"errores de consola: {len(errores)}"); log += errores
open(os.path.join(BASE, "docs", "prueba_navegador_v09.txt"), "w").write("\n".join(log) + "\n")
print("\n".join(log[-12:]))
