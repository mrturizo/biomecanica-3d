#!/usr/bin/env python3
"""Servidor local del Simulador 3D de biomecánica, modo «Desde video» (v1.0).
Mismo patrón que el servidor de Tenis Visión v0.2.0 (tenis_vision/app/servidor.py), adaptado: YouTube e Instagram.

- Sirve el simulador en http://localhost:PUERTO (MediaPipe necesita http para cargar su wasm y el modelo de pose locales).
- /api/estado                -> {"servidor": true, "ytdlp": versión o null}
- /api/descargar?url=ENLACE  -> inicia la descarga local (yt-dlp) de un video de YouTube o Instagram, ≤720p, solo video.
  (/api/youtube sigue funcionando igual, por compatibilidad.)
- /api/trabajo?id=ID       -> estado de la descarga; cuando termina trae "video": "/videos_temporales/ARCHIVO".
Solo escucha en 127.0.0.1 (este computador). No sube ni publica nada.
Los videos se guardan en una carpeta temporal y se borran al cerrar el servidor.
Uso: python servidor.py [puerto]
"""
import atexit, glob, json, os, re, shutil, signal, sys, tempfile, threading, uuid, webbrowser
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

RAIZ = os.path.dirname(os.path.abspath(__file__))
# Si una sesión anterior se cerró de golpe (ventana cerrada), borra sus videos temporales.
for _viejo in glob.glob(os.path.join(tempfile.gettempdir(), "bio3d_videos_*")):
    shutil.rmtree(_viejo, ignore_errors=True)
TEMP = tempfile.mkdtemp(prefix="bio3d_videos_")
atexit.register(lambda: shutil.rmtree(TEMP, ignore_errors=True))
TRABAJOS = {}
DOM_YT = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be"}
DOM_IG = {"instagram.com", "www.instagram.com", "m.instagram.com"}
DOMINIOS = DOM_YT | DOM_IG
# Preferir H.264 (avc1) en mp4 sin audio (no necesita ffmpeg para unir); si no hay, cualquier video ≤720p.
FORMATO = ("bv*[height<=720][ext=mp4][vcodec^=avc1]/bv*[height<=720][ext=mp4]/bv*[height<=720][ext=webm]"
           "/b[height<=720][ext=mp4]/b[height<=720]/b")  # «/b» al final: Instagram a veces no informa la altura
MAX_DURACION_S = 20 * 60


def version_ytdlp():
    try:
        import yt_dlp  # noqa
        return yt_dlp.version.__version__
    except Exception:
        return None


def enlace_valido(url):
    try:
        u = urlparse(url.strip())
        return u.scheme in ("http", "https") and u.hostname in DOMINIOS
    except Exception:
        return False


def descargar(id_trabajo, url):
    t = TRABAJOS[id_trabajo]
    try:
        import yt_dlp

        def progreso(d):
            if d.get("status") == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                t["progreso"] = round(100 * d.get("downloaded_bytes", 0) / total) if total else None
                t["estado"] = "descargando"

        def filtro(info, *, incomplete):
            dur = info.get("duration")
            if dur and dur > MAX_DURACION_S:
                return f"El video dura {round(dur / 60)} min; el máximo es {MAX_DURACION_S // 60} min."
            return None

        opciones = {
            "format": FORMATO, "noplaylist": True, "quiet": True, "no_warnings": True,
            "outtmpl": os.path.join(TEMP, f"{id_trabajo}.%(ext)s"), "progress_hooks": [progreso],
            "match_filter": filtro, "restrictfilenames": True,
        }
        with yt_dlp.YoutubeDL(opciones) as ydl:
            info = ydl.extract_info(url, download=True)
        archivos = [f for f in os.listdir(TEMP) if f.startswith(id_trabajo) and not f.endswith((".part", ".ytdl"))]
        if not archivos:
            raise RuntimeError("yt-dlp no dejó ningún archivo (¿video filtrado por duración, privado o con restricción de edad?)")
        t.update(estado="listo", progreso=100, video="/videos_temporales/" + archivos[0],
                 titulo=info.get("title"), autor=info.get("uploader"), duracion=info.get("duration"),
                 alto=info.get("height"), fps=info.get("fps"), codec=info.get("vcodec"))
    except Exception as e:  # mensaje legible para la app
        msg = str(e)
        msg = re.sub(r"\x1b\[[0-9;]*m", "", msg)
        es_ig = (urlparse(url).hostname or "") in DOM_IG
        bajo = msg.lower()
        if "Sign in to confirm" in msg:
            msg = "YouTube pidió verificar que no eres un robot. Prueba otro video o más tarde, o descárgalo tú y usa «Archivo local»."
        elif es_ig and any(k in bajo for k in ("login", "log in", "cookies", "rate-limit", "rate limit", "not available", "empty media", "private", "restricted", "401", "403")):
            msg = ("Instagram no entregó este video sin iniciar sesión, o la publicación es privada o no existe (pasa con muchas publicaciones y reels). "
                   "Esta app no usa tu cuenta ni tus cookies. Guarda el video en tu equipo y ábrelo con «Archivo local». "
                   "Detalle: " + msg[:160])
        t.update(estado="error", error=msg[:400])


class Manejador(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm", ".mjs": "text/javascript", ".js": "text/javascript", ".task": "application/octet-stream", ".webm": "video/webm", ".mp4": "video/mp4"}
    def __init__(self, *a, **k):
        super().__init__(*a, directory=RAIZ, **k)

    def log_message(self, fmt, *args):  # consola más limpia
        if "/api/trabajo" not in (str(args[0]) if args else ""):  # v1.0: str() — con un 404, args[0] es HTTPStatus y antes rompía la respuesta
            sys.stderr.write("  " + (fmt % args) + "\n")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def json(self, datos, codigo=200):
        cuerpo = json.dumps(datos, ensure_ascii=False).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def translate_path(self, path):
        p = urlparse(path).path
        if p.startswith("/videos_temporales/"):
            nombre = os.path.basename(p)
            return os.path.join(TEMP, nombre)
        return super().translate_path(path)

    def rango(self):
        """v1.0: respuestas 206 (Range) para que el navegador pueda saltar a cualquier instante del video (sin esto Chrome no
        puede hacer «seek» en un MP4 servido por SimpleHTTPRequestHandler y todos los cuadros salen iguales)."""
        r = self.headers.get("Range", "")
        m = re.match(r"bytes=(\d*)-(\d*)$", r.strip())
        ruta = self.translate_path(self.path)
        if not m or not os.path.isfile(ruta):
            return False
        tam = os.path.getsize(ruta)
        a = int(m.group(1)) if m.group(1) else max(0, tam - int(m.group(2) or 0))
        b = int(m.group(2)) if m.group(1) and m.group(2) else tam - 1
        b = min(b, tam - 1)
        if a >= tam or a > b:
            self.send_response(416); self.send_header("Content-Range", f"bytes */{tam}"); self.end_headers(); return True
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(ruta))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {a}-{b}/{tam}")
        self.send_header("Content-Length", str(b - a + 1))
        self.end_headers()
        with open(ruta, "rb") as f:
            f.seek(a); falta = b - a + 1
            try:
                while falta > 0:
                    trozo = f.read(min(1 << 16, falta))
                    if not trozo: break
                    self.wfile.write(trozo); falta -= len(trozo)
            except (BrokenPipeError, ConnectionResetError):
                pass
        return True

    def do_GET(self):
        u = urlparse(self.path)
        if self.headers.get("Range") and not u.path.startswith("/api/") and self.rango():
            return
        q = parse_qs(u.query)
        if u.path == "/api/estado":
            return self.json({"servidor": True, "ytdlp": version_ytdlp()})
        if u.path in ("/api/descargar", "/api/youtube"):
            url = (q.get("url") or [""])[0]
            if not enlace_valido(url):
                return self.json({"error": "Pega un enlace de YouTube (youtube.com/watch?v=…, youtu.be/…, /shorts/…) o de Instagram (instagram.com/reel/… o /p/…)."}, 400)
            if not version_ytdlp():
                return self.json({"error": "Falta yt-dlp. Cierra la app y abre de nuevo iniciar_windows.bat (te ofrece instalarlo), o ejecuta: python -m pip install --user yt-dlp"}, 503)
            id_trabajo = uuid.uuid4().hex[:12]
            TRABAJOS[id_trabajo] = {"id": id_trabajo, "estado": "iniciando", "progreso": 0}
            threading.Thread(target=descargar, args=(id_trabajo, url), daemon=True).start()
            return self.json(TRABAJOS[id_trabajo])
        if u.path == "/api/trabajo":
            t = TRABAJOS.get((q.get("id") or [""])[0])
            return self.json(t or {"error": "trabajo desconocido"}, 200 if t else 404)
        return super().do_GET()


def main():
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8766
    abrir = "--sin-navegador" not in sys.argv
    srv = None
    for p in range(puerto, puerto + 10):
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", p), Manejador)
            puerto = p
            break
        except OSError:
            continue
    if not srv:
        print("No encontré un puerto libre entre", puerto, "y", puerto + 9)
        sys.exit(1)
    url = f"http://localhost:{puerto}/desde_video.html"
    v = version_ytdlp()
    print("=" * 60)
    print(f" Simulador 3D v1.0 · Desde video: {url}")
    print(f" Simulador normal (golpes con fuente): http://localhost:{puerto}/index.html")
    print(f" YouTube / Instagram: {'listo (yt-dlp ' + v + ')' if v else 'NO disponible (falta yt-dlp)'}")
    print(" Para apagar: cierra esta ventana o pulsa Ctrl+C")
    print("=" * 60)
    signal.signal(signal.SIGTERM, lambda *a: sys.exit(0))
    if abrir:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        shutil.rmtree(TEMP, ignore_errors=True)


if __name__ == "__main__":
    main()
