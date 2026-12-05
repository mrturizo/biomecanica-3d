"""v1.0: prueba del modo «Desde video» en el navegador (Chrome sin pantalla) con el servidor local.
Escenarios:
  enlace URL [ini fin camara]  → baja el video con el servidor (yt-dlp), detecta pose en todo el tramo, retargetea y saca capturas
                                 lado a lado (video + modelo) en los picos de velocidad de la muñeca, con maniquí, jugador y anatomía.
  archivo RUTA [ini fin camara] → lo mismo con un archivo local (input file).
  instagram URL                → solo comprueba el mensaje de error/éxito de la descarga.
Salida: capturas/v1.0/<nombre>_*.png y docs/prueba_desde_video_v10_<nombre>.json. Uso: python3 herramientas/prueba_desde_video_v10.py ESCENARIO ARG [ini fin camara] [nombre]
No sube ni publica nada; el video bajado queda en la carpeta temporal del servidor y se borra al cerrarlo."""
import json, os, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAL = os.path.join(BASE, "capturas", "v1.0"); os.makedirs(SAL, exist_ok=True)
esc, arg = sys.argv[1], sys.argv[2]
ini, fin, cam = (sys.argv[3:6] + [None, None, None])[:3]
nombre = sys.argv[6] if len(sys.argv) > 6 else esc
TIEMPOS = [float(x) for x in sys.argv[7].split(",")] if len(sys.argv) > 7 else None  # instantes fijos para las capturas (s del video)
PUERTO = 8786
signal.signal(signal.SIGTERM, lambda *a: (_ for _ in ()).throw(SystemExit("SIGTERM (tiempo agotado)")))  # que el JSON se escriba igual
srv = subprocess.Popen([sys.executable, os.path.join(BASE, "servidor.py"), str(PUERTO), "--sin-navegador"], cwd=BASE, stdout=subprocess.DEVNULL, stderr=open("/tmp/srv_prueba.log", "w"))
res = {"escenario": esc, "arg": arg, "errores_consola": []}
try:
    for _ in range(50):
        try: urllib.request.urlopen(f"http://127.0.0.1:{PUERTO}/api/estado", timeout=1); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"])
        pg = b.new_page(viewport={"width": 1600, "height": 860})
        pg.on("console", lambda m: res["errores_consola"].append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: res["errores_consola"].append("pageerror: " + str(e)))
        pg.on("requestfailed", lambda r: res.setdefault("peticiones_fallidas", []).append(f"{r.url} · {r.failure}"))
        pg.goto(f"http://localhost:{PUERTO}/desde_video.html"); pg.wait_for_function("window.__dv && window.__dv.listo", timeout=60000)
        res["servidor"] = pg.inner_text("#dvServidor")
        if esc in ("enlace", "instagram"):
            pg.fill("#dvEnlace", arg); pg.click("#dvBajar")
            pg.wait_for_function("window.__dv.descarga || window.__dv.errorDescarga", timeout=240000)
            res["descarga"] = pg.evaluate("window.__dv.descarga || null"); res["error_descarga"] = pg.evaluate("window.__dv.errorDescarga || null")
            res["estado_video"] = pg.inner_text("#dvEstadoVideo")
            if esc == "instagram" or not res["descarga"]:
                pg.screenshot(path=os.path.join(SAL, f"{nombre}_descarga.png")); raise SystemExit
        else:
            pg.set_input_files("#dvArchivo", arg)
        pg.wait_for_function("document.querySelector('#dvVideo').readyState >= 1", timeout=60000)
        if ini: pg.fill("#dvIni", ini)
        if fin: pg.fill("#dvFin", fin)
        if cam: pg.select_option("#dvCamara", cam)
        t0 = time.time(); pg.click("#dvDetectar")
        pg.wait_for_function("window.__dv.resumen || window.__dv.errorDeteccion", timeout=1500000)
        res["segundos_deteccion"] = round(time.time() - t0, 1)
        res["resumen"] = pg.evaluate("window.__dv.resumen || null"); res["error_deteccion"] = pg.evaluate("window.__dv.errorDeteccion || null")
        res["calidad"] = pg.inner_text("#dvCalidad")
        if not res["resumen"]: raise SystemExit
        if os.environ.get("DV_VOLCAR"): open(os.environ["DV_VOLCAR"], "w").write(json.dumps(pg.evaluate("window.__dv.st.crudo")))
        if os.environ.get("DV_SOLO_DETECCION"): raise SystemExit
        golpes = res["resumen"]["golpes"] or [{"t": float(ini or 0) + 0.5}]
        g = max(golpes, key=lambda x: x.get("v", 0)); res["golpe_capturado"] = g
        capas = {"maniqui": "maniqui,raqueta,puntos,esq2d", "jugador": "jugador,raqueta,esq2d", "anatomia": "anatomia,raqueta,esq2d"}
        def poner(capa):
            pg.evaluate("(on) => { for (const c of document.querySelectorAll('[id^=dc_]')) c.checked = on.includes(c.id.slice(3)); document.querySelector('#dc_maniqui').dispatchEvent(new Event('change')); }", capas[capa].split(","))
            if capa == "anatomia": pg.wait_for_function("window.__dv.st.anatomia", timeout=180000)
            if capa == "jugador": pg.wait_for_function("window.__dv.st.jugador", timeout=180000)
        def ir(t):
            pg.evaluate("(t) => new Promise((ok) => { const v = document.querySelector('#dvVideo'); v.addEventListener('seeked', () => setTimeout(ok, 250), { once: true }); v.currentTime = t; })", t); time.sleep(0.5)
        fotos = []
        for capa in ("maniqui", "jugador", "anatomia"):
            poner(capa)
            for vista in (["lateral", "frontal"] if capa == "maniqui" else ["lateral"]):
                pg.evaluate("(v) => window.__dv && document.querySelector(`[data-vista=${v}]`).click()", vista); time.sleep(0.8)
                lista = TIEMPOS if TIEMPOS else [g["t"] + dt for dt in [-0.45, -0.2, 0.0, 0.2]]
                if not (capa == "maniqui" and vista == "lateral"): lista = lista[1:3] if len(lista) >= 3 else lista
                for t in lista:
                    t = max(float(ini or 0), t); ir(t)
                    n = f"{nombre}_{capa}_{vista}_t{t:.2f}.png"; pg.screenshot(path=os.path.join(SAL, n)); fotos.append(n)
        res["capturas"] = fotos
        # reproducción: play a 0,25× durante 2 s y comprobar que el modelo avanza
        pg.click("#dvPlay"); time.sleep(2.0); res["play_t"] = pg.evaluate("document.querySelector('#dvVideo').currentTime"); pg.click("#dvPlay")
        # suavizado 0 vs 3: cambia el ajuste
        for s in ("0", "3"):
            pg.evaluate("(s) => { const r = document.querySelector('#dvSuave'); r.value = s; r.dispatchEvent(new Event('input')); }", s)
            res[f"suavizado_{s}"] = pg.evaluate("({cm_mediana: window.__dv.resumen.errorMediana * 100, grados_mediana: window.__dv.resumen.errorAngMediana, grados_p90: window.__dv.resumen.errorAngP90})")
        b.close()
except SystemExit as e:
    if e.code:
        res["cortado"] = str(e.code)
        try: res["progreso_al_cortar"] = pg.inner_text("#dvProgreso span", timeout=3000)
        except Exception: pass
finally:
    srv.terminate()
json.dump(res, open(os.path.join(BASE, "docs", f"prueba_desde_video_v10_{nombre}.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in res.items() if k != "capturas"}, ensure_ascii=False, indent=1)[:3000])
