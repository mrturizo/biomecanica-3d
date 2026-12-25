# Marcha y carrera

Página `marcha.html` (`src/marcha/` → `marcha.bundle.js`). No entra en el motor del drive de tenis ni en el de fútbol.

## Cómo abrirlo

`python3 -m http.server` en la carpeta del repo y abrir `marcha.html`. En GitHub Pages es estático: no hay backend. El modo demostración funciona al cargar, sin subir archivos.

## Qué muestra

- **Demostración.** Marcha normal (por defecto) o carrera. Maniquí 3D sincronizado con el ciclo 0–100 %. La cámara pasa a sagital, frontal o transversal según la pestaña del plano.
- **Curvas.** Plano sagital (principal): cadera, rodilla, tobillo, inclinación pélvica y tronco. Frontal: oblicuidad pélvica, aducción de cadera, valgo/varo, tronco. Transversal: rotaciones de pelvis, tronco y cadera, y progresión del pie. Bandas ±1 DE de referencia docente. Cursor vertical, lectura en grados, mín/máx y ROM. Exportación CSV.
- **Fases.** Marcha: apoyo 0–60 % (contacto inicial, respuesta a la carga, apoyo medio, apoyo terminal, pre-balanceo) y balanceo 60–100 %. Carrera: apoyo ≈ 0–38 %, vuelo y balanceo. Línea vertical de despegue.
- **Desde video.** MP4/WebM local. MediaPipe Pose local (`vendor/`, `modelos/pose_landmarker_full.task`), el mismo esquema que `desde_video.html`. Cámara: sagital derecha/izquierda, frontal anterior/posterior o transversal. Detección de contactos por mínimos de altura del talón, con recorte manual de ciclo. Las curvas medidas se superponen a la banda normativa.

## Convenciones

Sagital: + flexión / − extensión; tobillo + dorsiflexión / − plantiflexión; pelvis + inclinación anterior; tronco + adelante.

Frontal: + aducción / − abducción; rodilla + valgo / − varo; oblicuidad + hemipelvis ipsilateral alta.

Transversal: + rotación interna; pie + punta hacia fuera.

## Límites

Las curvas de demostración siguen la forma publicada (Winter y Perry en marcha; Novacheck 1998 en carrera) con DE de referencia docente: no son una norma de laboratorio. Con un solo video monocular, el plano sagital es el más usable; las rotaciones frontales y transversales se marcan como estimación poco fiable.

## Pruebas

`npm test` incluye `tests/marcha.test.mjs`. Empaquetado solo de este módulo: `node herramientas/construir_marcha.mjs`.
