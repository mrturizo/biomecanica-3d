#!/usr/bin/env sh
# Abre el simulador en http://localhost:8766/desde_video.html. Nada se publica ni se sube.
cd "$(dirname "$0")"
PY=python3; command -v python3 >/dev/null 2>&1 || PY=python
if ! $PY -c "import yt_dlp" >/dev/null 2>&1; then
  echo "Para enlaces de YouTube/Instagram instala yt-dlp:  $PY -m pip install --user yt-dlp  (sin él, funcionan los archivos locales)"
fi
exec $PY servidor.py 8766
