"""Prueba de punta a punta del prototipo multiángulo con VIDEOS RENDERIZADOS del propio simulador (no son videos reales).
1) Renderiza la derecha del simulador (jugador vestido) desde 2 o 3 cámaras a 30 cuadros/s y guarda la verdad (landmarks del modelo).
2) Arma los MP4 con ffmpeg, abre multiangulo.html en Chrome sin pantalla, detecta la pose (MediaPipe), fusiona y exporta.
3) Compara con la verdad: error medio 3D (tras una rotación global, centrado en las caderas) de cada vista sola y de la fusión.
Uso: python3 herramientas/prueba_multiangulo_cg.py http://127.0.0.1:PUERTO/ carpeta_salida [vistas=lateral,frontal] [retraso_cuadros_vista2=5]
La vista 2 se retrasa a propósito (se repite su primer cuadro N veces) para probar la sincronización con un desfase conocido."""
import json, os, subprocess, sys, time
import numpy as np
from playwright.sync_api import sync_playwright
base, sal = sys.argv[1].rstrip("/") + "/", sys.argv[2]
vistas = (sys.argv[3] if len(sys.argv) > 3 else "lateral,frontal").split(",")
RETRASO = int(sys.argv[4]) if len(sys.argv) > 4 else 5
MANUAL = "--manual" in sys.argv  # impactos a mano con el desfase real (para ver la fusión sin el error de la sincronía automática)
os.makedirs(sal, exist_ok=True)
args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"]
FPS = 30
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=args)
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    verdad = None
    for v in vistas:
        if os.path.exists(f"{sal}/render_{v}.mp4") and os.path.exists(f"{sal}/verdad.json"):
            verdad = json.load(open(f"{sal}/verdad.json")); print("render", v, "ya existe", flush=True); continue
        pg.goto(base + f"index.html?capas=jugador&info=0&vista={v}"); pg.wait_for_function("window.__bio3d && window.__bio3d.listo", timeout=60000)
        pg.wait_for_function("window.__bio3d.jugadorListo()", timeout=180000)
        pg.evaluate("for (const s of ['#capas','#infoVariante','#sobre3d','#vistas','#difVariante']) { const e = document.querySelector(s); if (e) e.style.display = 'none'; }")
        t0, t1 = pg.evaluate("[window.__bio3d.golpe.def.t_inicio, window.__bio3d.golpe.def.t_fin]")
        ts = [round(t0 + k / FPS, 5) for k in range(int((t1 - t0) * FPS) + 1)]
        if verdad is None: verdad = {"t_inicio": t0, "fps": FPS, "cuadros": [{"t": t, "lm": pg.evaluate(f"window.__bio3d.landmarksEn({t})")} for t in ts]}
        r = pg.evaluate("(() => { const b = document.querySelector('#vista3d').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()")
        os.makedirs(f"{sal}/cuadros_{v}", exist_ok=True)
        for k, t in enumerate(ts):
            pg.evaluate(f"window.__bio3d.irA({t})"); time.sleep(0.05)
            pg.screenshot(path=f"{sal}/cuadros_{v}/{k:04d}.png", clip={"x": r[0], "y": r[1], "width": r[2] // 2 * 2, "height": r[3] // 2 * 2})
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", f"{sal}/cuadros_{v}/%04d.png", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", f"{sal}/render_{v}.mp4"], check=True)
        print("render", v, len(ts), "cuadros", flush=True)
    json.dump(verdad, open(f"{sal}/verdad.json", "w"))
    v2 = vistas[1]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{sal}/render_{v2}.mp4", "-vf", f"tpad=start={RETRASO}:start_mode=clone", "-c:v", "libx264", "-pix_fmt", "yuv420p", f"{sal}/render_{v2}_retrasado.mp4"], check=True)
    archivo = lambda i, v: f"render_{v}_retrasado.mp4" if i == 1 else f"render_{v}.mp4"
    # multiángulo
    cam = {"lateral": "lateral_derecha", "frontal": "frente", "atras": "atras", "tres_cuartos": "otra", "lateral_izq": "lateral_izquierda"}
    rel = os.path.relpath(sal, os.getcwd())
    q = "&".join(f"v{i+1}={rel}/{archivo(i, v)}&cam{i+1}={cam.get(v, 'otra')}" for i, v in enumerate(vistas))
    pg.goto(base + f"multiangulo.html?{q}{'&imp1=0.5&imp2=' + str(0.5 + RETRASO / FPS) if MANUAL else ''}&detectar=1&fusionar=1&fps=30&vista=lateral&capas=maniqui,puntos,raqueta")
    pg.wait_for_function("window.__ma && (window.__ma.resumen || window.__ma.error)", timeout=900000)
    err = pg.evaluate("window.__ma.error || null")
    if err: print("ERROR", err); sys.exit(1)
    pg.click("#dvExportar"); time.sleep(0.5)
    datos = pg.evaluate("({ resumen: window.__ma.resumen, captura: window.__ma.captura, vistas: window.__ma.st.vistas.filter(v => v.cuadros).map(v => ({ nombre: v.nombre, cuadros: v.cuadros.map(c => ({ t: c.t, lm: c.lm })) })) })")
    json.dump(datos, open(f"{sal}/resultado{'_manual' if MANUAL else ''}.json", "w"))
    if MANUAL: json.dump(datos, open(f"{sal}/resultado.json", "w"))
    pg.evaluate("window.__ma.st.t = window.__ma.st.ini + 0.75 * (window.__ma.st.fin - window.__ma.st.ini)")
    pg.evaluate("document.querySelector('#dvTiempo').value = window.__ma.st.t; document.querySelector('#dvTiempo').dispatchEvent(new Event('input'))"); time.sleep(1.5)
    pg.screenshot(path=f"{sal}/multiangulo_pantalla{'_manual' if MANUAL else ''}.png")
    b.close()

# ---------- comparación con la verdad ----------
V = json.load(open(f"{sal}/verdad.json")); R = json.load(open(f"{sal}/resultado.json"))
def gt_mp(t_video):  # verdad en el instante del video (t_video = t - t_inicio), ejes MediaPipe de cámara detrás, centrada en caderas
    k = int(round(t_video * V["fps"]));
    if k < 0 or k >= len(V["cuadros"]): return None
    lm = np.array([p if p else [np.nan] * 3 for p in V["cuadros"][k]["lm"]], float); c = (lm[23] + lm[24]) / 2
    return np.c_[-(lm[:, 0] - c[0]), -(lm[:, 1] - c[1]), lm[:, 2] - c[2]]
def kabsch(A, B):  # R tal que R·b ≈ a
    H = B.T @ A; U, S, Vt = np.linalg.svd(H); d = np.sign(np.linalg.det(Vt.T @ U.T)); D = np.diag([1, 1, d]); return Vt.T @ D @ U.T
J = list(range(11, 29))
def error(cuadros, desfase=0.0):
    A, B = [], []
    for c in cuadros:
        g = gt_mp(c["t"] + desfase) if c["t"] + desfase >= -1e-6 else None
        if g is None: continue
        lm = np.array([p[:3] for p in c["lm"]], float)
        for j in J:
            if not np.isnan(g[j]).any(): A.append(g[j]); B.append(lm[j])
    A, B = np.array(A), np.array(B); Rm = kabsch(A, B); e = np.linalg.norm((Rm @ B.T).T - A, axis=1)
    return float(np.mean(e)), float(np.median(e)), len(cuadros)
out = {"vistas": vistas, "solo": {}, "fusion": None}
for i, v in enumerate(R["vistas"]):
    out["solo"][vistas[i]] = error(v["cuadros"], -RETRASO / V["fps"] if i == 1 else 0.0)
out["fusion"] = error(R["captura"]["cuadros"])
out["desfases"] = [d["d"] for d in R["resumen"]["desfases"]]; out["desfase_real_vista2"] = RETRASO / V["fps"]; out["giros"] = R["resumen"]["angulos"]
out["consistencia_m"] = R["resumen"]["consistencia"]
json.dump(out, open(f"{sal}/comparacion{'_manual' if MANUAL else ''}.json", "w"), indent=1)
print(json.dumps(out, indent=1))
