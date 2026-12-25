# Licencias de terceros

- **BodyParts3D** (capa «Anatomía realista», `datos/anatomia/`): © The Database Center for Life Science (DBCLS),
  licencia **CC BY-SA 2.1 Japón** (https://creativecommons.org/licenses/by-sa/2.1/jp/). Origen: polygon mesh data
  `isa_BP3D_4.0_obj_99.zip` y `partof_BP3D_4.0_obj_99.zip`, https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
  (descargados el 2026-11-30). Cambios: conversión de ejes y unidades (mm → m), simplificación de mallas, fusión por segmento
  y cuantización. **Compartir-igual:** si se redistribuye `datos/anatomia/anatomia_datos.js` (o algo derivado), debe ir con
  esta misma atribución y bajo CC BY-SA.
- **Jugador vestido** (`datos/jugador/`): modelos de **Quaternius** (https://quaternius.com), *Ultimate Modular Men Pack*,
  licencia **CC0 1.0 Universal** (dominio público, https://creativecommons.org/publicdomain/zero/1.0/). Descargados el 2026-11-30
  de Poly Pizza, sin cuenta: «Casual Character» https://poly.pizza/m/kZ3DmIoGip y «Beach Character» https://poly.pizza/m/DojKLcO34E
  (originales en `datos/jugador/original/`). Cambios: se quitaron animaciones y piezas, se juntó el pantalón corto del segundo
  con el primero y se cambiaron colores. CC0 no exige atribución; se deja por transparencia.
- **Clip de ejemplo del panel de video** (`datos/video/evd_derecha_ejemplo.webm`): derivado de «EVD-tenis-003.ogv»,
  Escuela Virtual de Deportes – COLDEPORTES (Colombia), autor User:Evdcoldeportes, licencia **CC BY-SA 2.5 Colombia**
  (https://creativecommons.org/licenses/by-sa/2.5/co/), https://commons.wikimedia.org/wiki/File:EVD-tenis-003.ogv (descargado el
  2026-11-30). Cambios: recorte 136,5–143,5 s, sin audio, recodificado a WebM VP9. El recorte se comparte bajo la misma licencia.
- **gltf-transform** (solo herramienta de preparación, no va en la app): licencia MIT.
- **three.js** r170 (incluido en `app.bundle.js` y en `futbol.bundle.js`, con su GLTFLoader): licencia MIT, © 2010-2024 three.js authors.
- **Inter** (solo `css/fonts/inter-latin-*.woff2`, la interfaz de `futbol.html`): licencia SIL Open Font License 1.1. El archivo `inter-latin-560.woff2` es el corte de peso 500; el nombre del archivo no cambia la licencia.
- **Maniquí del fútbol** (`assets/modelos/UAL1_Standard.glb`): Universal Animation Library, variante Standard, de **Quaternius**, licencia **CC0 1.0**. El `License.txt` del zip está en `assets/modelos/License.txt`. Quaternius cambió la licencia de las descargas nuevas el 28 de agosto de 2026; ese archivo es el de esta copia. El visor pinta `M_Main` en gris mate `#BDBDBD` y `M_Joints` un poco más oscuro, y oscurece el pie para que la zapatilla se lea. La marcha es `Walk_Loop`, `Jog_Fwd_Loop` y `Sprint_Loop` de ese GLB. No hay archivos de Mixamo ni de Bandai. `datos/futbol/maniqui.glb` (MakeHuman) ya no va en el repo. `herramientas/generar_maniqui.py` y `herramientas/comprimir_maniqui.mjs` quedan como herramientas viejas y el visor no las usa.
- **Gestos de fútbol** (`datos/futbol/cmu/*.bvh`, horneados en `datos/futbol/gestos.json`): CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, NSF EIA-0196217. Se pueden copiar, modificar y redistribuir. Conversión BVH de cgspeed, vía https://github.com/konyshevgmbh/cmu-mocap. Tomas 10_01, 10_02, 10_03, 10_05, 10_06 y 11_01 (patadas). Los centros se espejan. El pase con el borde interno, el saque de banda y los dos cabezazos se arman sobre el maniquí y el visor los marca como aproximados. Detalle en `CREDITS.md`.
- **Anatomía BodyParts3D**: solo la usa el tenis (`datos/anatomia/`, CC BY-SA 2.1 JP). El fútbol no la carga.
- **Luz de estudio** (`datos/futbol/studio_small_08_1k.hdr`): HDRI **studio small 08** de Poly Haven, **CC0**, https://polyhaven.com/a/studio_small_08 (resolución 1k).
- **meshopt** (compresión del GLB y decodificador dentro de three.js): MIT, © Arseny Kapoulkine.
- **Balón del fútbol**: textura dibujada en el código, sin modelo de terceros.
- Datos biomecánicos: tabla de Ingeniería de Rehabilitación y Biomecánica, con las fuentes citadas fila por fila (pestaña Fuentes).


## Datos de los golpes nuevos (v0.9)

Los números del revés y del saque son datos publicados (no tienen licencia de copia de texto: se citan, con su DOI/PMID/URL,
en `docs/fuentes.md` y en `datos/referencias/tenis_reves_*_refs.json` y `tenis_saque_refs.json`). Las copias de texto
de las revisiones de acceso abierto que se leyeron (Genevois et al. 2015, PMC4306773; Kovacs y Ellenbecker 2011, PMC3445225;
Stępień et al. 2011, PMC3588639) quedan solo en la carpeta de trabajo (`docs/fuentes_v09/`) y **no van en el zip** (no se
verificó su licencia de redistribución). No se añadió ningún vídeo nuevo: el panel de vídeo
sigue usando solo archivos locales del usuario o el clip de ejemplo de Coldeportes (CC BY-SA 2.5 CO).

## Modo «Desde video» (v1.0)

- **MediaPipe Tasks Vision 1.2.3** (`vendor/tasks-vision/`: `vision_bundle.mjs` y `wasm/`) y el modelo **Pose Landmarker
  (full)** (`modelos/pose_landmarker_full.task`): © Google, licencia **Apache 2.0** (https://www.apache.org/licenses/LICENSE-2.0).
  Copiados sin cambios del analizador `tenis_vision` v0.2 (que los bajó de npm `@mediapipe/tasks-vision@1.2.3` y de
  storage.googleapis.com/mediapipe-models). Si la página se abre con doble clic (file://) se usa la misma versión desde el CDN jsDelivr.
- **yt-dlp** (Unlicense, dominio público): NO va en el zip. `iniciar_windows.bat` ofrece instalarlo con `pip` en el equipo del usuario.
- `servidor.py` es una adaptación del `servidor.py` de `tenis_vision` v0.2 (mismo autor del proyecto).
- **Ningún video bajado de YouTube o Instagram va en el zip.** Los enlaces se bajan solo para uso personal a una carpeta
  temporal (`bio3d_videos_*`) que se borra al cerrar el servidor. Los videos de prueba (Dimitrov, de «Find Your Game» en YouTube;
  un reel público de @tennismedia_ir en Instagram) solo se usaron en el box para probar y no se redistribuyen; las capturas de
  pantalla de esas pruebas muestran cuadros del video, así que tampoco van en el zip (quedan solo en la carpeta de trabajo del box,
  `capturas/v1.0/`); el zip trae solo las capturas hechas con el clip de Coldeportes y la del mensaje de error de Instagram.
  El único video que trae el zip sigue siendo el clip CC BY-SA 2.5 CO de Coldeportes.
