# Pose 3D desde video: una cámara, varias cámaras, y cómo llega al simulador (prototipo, 5 dic 2026)

## 1 · Opciones para sacar 3D de un solo video
Las licencias del código salen de la API de GitHub (5 dic 2026). Lo demás viene de cada README o de la documentación de MediaPipe.
No se corrió ninguno de los tres levantadores en Python. **No hay cifras de precisión propias para ellos.**

| Opción | Licencia del código | Lo que además hace falta | Dónde corre | Costo | Para este proyecto |
|---|---|---|---|---|---|
| **MediaPipe Pose Landmarker** (`worldLandmarks`) | Apache-2.0 (modelos incluidos) | nada | **navegador** (WASM, GPU o CPU), Python, Android, iOS | gratis | Ya lo usan «Desde video» y el analizador. 33 puntos en metros con origen entre las caderas ([doc](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)). |
| **MotionBERT** ([repo](https://github.com/Walter0807/MotionBERT)) | Apache-2.0 | pesos en OneDrive entrenados con Human3.6M (hay que revisar los términos de esos datos); entrada de 17 puntos en formato H36M, que hay que convertir desde los 2D de MediaPipe | Python + PyTorch (el README instala con CUDA) | gratis en local; con GPU propia o de Colab | Levanta 2D → 3D a partir de una secuencia. Sería un paso aparte, fuera del navegador. |
| **4DHumans / HMR 2.0** ([repo](https://github.com/shubham-goel/4D-Humans)) | MIT | **modelo SMPL**: hay que registrarse en smplify.is.tue.mpg.de y aceptar su licencia, que es aparte del MIT | Python + PyTorch, GPU | gratis, con registro | Da una malla SMPL por persona y sigue a la persona en el tiempo. Pesado. |
| **WHAM** ([repo](https://github.com/yohanshin/WHAM)) | MIT | **SMPL y SMPLify** (registro en las dos páginas) | Python + PyTorch, GPU | gratis, con registro | Estima también el movimiento global en el mundo (desplazamiento). Pesado. |
| **Pose2Sim** ([repo](https://github.com/perfanalytics/pose2sim)) | BSD-3-Clause | cámaras calibradas; RTMPose para 2D; OpenSim para la cinemática | Python | gratis | Ya trae multicámara: calibración, sincronización, triangulación y ángulos con OpenSim. |
| **anipose** ([repo](https://github.com/lambdaloop/anipose)) | BSD-2-Clause | cámaras calibradas | Python | gratis | Triangulación multicámara. |

**Recomendación**
- **Ahora (gratis, en el navegador, sin registro):** seguir con MediaPipe `worldLandmarks` y sumarle el **multiángulo sin calibrar** de este prototipo cuando haya 2 o más videos del mismo golpe.
- **Si se quiere medir en serio con cámaras propias:** calibrar con un tablero o con las líneas de la cancha y triangular. `triangularDLT` ya está, y Pose2Sim lo hace completo en Python.
- **MotionBERT, 4DHumans y WHAM** quedan para un experimento aparte en Python con GPU, nunca dentro de la app web. 4DHumans y WHAM exigen registrarse y aceptar la licencia de SMPL. Esa decisión le toca a Martín.

## 2 · Varios videos del mismo golpe (lo que hace el prototipo)
`src/multiangulo.js` (sin dependencias, se prueba con Node) y la página `multiangulo.html` (`src/multiangulo_app.js`):
1. **Pose por video.** MediaPipe Pose full, cuadro a cuadro, con un detector por video.
2. **Sincronizar.** Se puede de tres maneras:
   - **Movimiento** (por defecto): correlación de la «energía» de movimiento (rapidez de codos, muñecas, rodillas y tobillos, suavizada) en todo el tramo común.
   - **Muñeca:** el pico de rapidez de la muñeca en cada vista, afinado con la correlación alrededor del pico.
   - **A mano:** el impacto de cada video se escribe en la tabla. Es lo más fiable hoy (ver §4).
3. **Alinear.** Rotación de Kabsch/Horn de cada vista a los ejes de la vista 1, con todos los puntos 11–32 de todos los cuadros pesados por visibilidad.
4. **Fusionar.** Media pesada por visibilidad y **anisótropa**: cada cámara pesa 1/k² en su propio eje de profundidad, con k = 3 por defecto. k es un parámetro, no una medida.
5. **Calidad.** Se muestran el desfase, la correlación y el giro de cada vista, la **consistencia** entre vistas por articulación (mediana, en cm) y el ajuste al modelo. La consistencia dice cuánto coinciden las vistas entre sí, no la exactitud.
6. **Camino calibrado** (función lista, sin interfaz todavía): `triangularDLT(P[], uv[])` con matrices P 3×4 conocidas.

## 3 · Cómo alimenta al simulador
La fusión sale en el **mismo formato** que «Desde video»: cuadros `{t, lm: [[x,y,z,vis]×33]}` en `mediapipe_world`, en los ejes de la vista 1.
- En `multiangulo.html` pasa por `retargetear()` (`src/retarget.js`) con la cámara de la vista 1, y se ve en el **maniquí** o el **jugador vestido** con los puntos fusionados en naranja, más los videos sincronizados con su esqueleto.
- **Exportar** escribe `bio3d-captura/1` (`docs/FORMATO_CAPTURA.md`) con campos extra: `vistas` (desfase, correlación y giro de cada una) y `consistencia_m`. El archivo se carga en la pestaña **Comparar** de `index.html`.
- La raqueta sigue sin detectarse en 3D: va con la mano, igual que en «Desde video».

## 4 · Lo que se midió (y lo que no)
**a) Pruebas sintéticas** (`node --test tests/`, 8/8; salida en `docs/multiangulo/pruebas_node.txt`). La derecha del propio simulador se vio con cámaras virtuales y un ruido **elegido** de 1,5 cm lateral y 6 cm de profundidad. Esto prueba que el método funciona con ese ruido; no dice nada de videos reales.
- Error medio 3D: una vista **5,7 cm**, fusión de 2 vistas a 90° **2,8 cm**.
- Desfase recuperado: 0,154 s, con 0,137 s reales (dentro de 1 cuadro a 30 fps). Giro recuperado: 90,9°, con 90° reales.
- La rapidez de la muñeca llega a su pico **60 ms antes** del impacto del modelo. Por eso el «impacto» automático es una aproximación.
- DLT con 2 cámaras calibradas a unos 5 m y 1 px de ruido: **7,5 mm**.

**b) De punta a punta en Chrome sin pantalla, con videos RENDERIZADOS del simulador** (`herramientas/prueba_multiangulo_cg.py`). El jugador vestido es CC0 y no es un video real. Hay 2 cámaras (lateral y frontal), 41 cuadros a 30 fps, y la vista 2 va retrasada a propósito 0,167 s. Se compara con los landmarks exactos del modelo, centrados en las caderas y tras una rotación global, en los puntos 11–28 (`docs/multiangulo/prueba_cg_*.json`):

| | error medio | mediana |
|---|---:|---:|
| Solo vista lateral (MediaPipe) | 25,8 cm | 17,2 cm |
| Solo vista frontal (MediaPipe) | 16,7 cm | 13,3 cm |
| Fusión, sincronía automática por movimiento (desfase −0,546 s ✗) | 40,2 cm | 32,7 cm |
| Fusión, sincronía automática por muñeca (desfase +0,671 s ✗) | 36,7 cm | 23,4 cm |
| **Fusión con los impactos puestos a mano** (desfase real), k = 3 | **18,3 cm** | **11,2 cm** |

- En esta prueba **la sincronía automática falló** con los dos métodos. Con el desfase correcto, la fusión dejó la mediana por debajo de cualquiera de las dos vistas, pero la media quedó un poco por encima de la mejor vista. El giro recuperado fue 87,4°, con unos 90° reales.
- MediaPipe sobre un muñeco renderizado de pocos polígonos no representa a una persona real. Estos números **no** son la exactitud con videos reales.
- **No se probó con videos reales de varios ángulos:** no se encontró un par de videos con licencia libre del mismo golpe. Martín puede grabar uno con dos celulares.

## 5 · Siguientes pasos
1. Sincronizar por el **sonido del impacto** (pico de audio). En videos reales suele ser lo más preciso; aquí no se pudo probar porque los renders no tienen audio.
2. Interfaz para el camino calibrado: calibrar con un tablero o con las líneas de la cancha y triangular los 2D con `triangularDLT`.
3. Probar con dos videos reales grabados por Martín (dos celulares a 60 fps, de lado y de frente).
4. Raqueta en 3D: triangular la punta de la raqueta de tenis-vision v0.5 desde dos vistas calibradas.
