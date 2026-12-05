@echo off
chcp 65001 >nul
title Simulador 3D - Desde video
REM Abre el simulador en http://localhost:8766/desde_video.html (enlaces de YouTube/Instagram y archivos locales).
REM Nada se publica ni se sube: los videos bajados van a una carpeta temporal y se borran al cerrar esta ventana.
cd /d "%~dp0"
set PY=
py -3 --version >nul 2>nul && set PY=py -3
if not defined PY python --version >nul 2>nul && set PY=python
if not defined PY (
  echo.
  echo  No encontre Python en este computador.
  echo  El modo "Desde video" necesita el servidor local ^(Python^) para cargar el detector de pose y bajar enlaces.
  echo  Para instalarlo: https://www.python.org/downloads/  ^(marca "Add python.exe to PATH"^) y vuelve a abrir este archivo.
  echo  Mientras tanto abro el simulador normal ^(index.html^), que funciona con doble clic.
  echo.
  start "" "%~dp0index.html"
  pause
  exit /b
)
%PY% -c "import yt_dlp" >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Para usar enlaces de YouTube o Instagram hace falta instalar yt-dlp ^(gratis, unos 3 MB, con pip^).
  choice /c SN /m " Instalarlo ahora"
  if errorlevel 2 (
    echo  Sigo sin enlaces: puedes usar archivos de video de tu equipo. Para instalarlo despues:  %PY% -m pip install --user yt-dlp
  ) else (
    %PY% -m pip install --user --upgrade yt-dlp
    if errorlevel 1 echo  No se pudo instalar yt-dlp. La app abre igual, con archivos locales.
  )
)
echo.
%PY% servidor.py 8766
pause
