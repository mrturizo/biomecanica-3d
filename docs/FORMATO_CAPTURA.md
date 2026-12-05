# Formato de captura `bio3d-captura/1` (poses reales del analizador de cámara)

Sirve para cargar un golpe tuyo (landmarks de MediaPipe Pose) y verlo en naranja sobre el maniquí de referencia,
con la tabla de ángulos lado a lado (pestaña **Comparar**).

```jsonc
{
  "formato": "bio3d-captura/1",
  "descripcion": "Derecha 3, sesión 2026-12-01",
  "origen": "tenis_vision v0.1.0",
  "sistema": "mediapipe_world",     // worldLandmarks de MediaPipe (metros, origen en las caderas). "bio3d" = ya en ejes del simulador
  "camara": "atras",                // atras | frente | lateral_derecha | lateral_izquierda (dónde estaba la cámara)
  "fps": 30, "lado": "derecho",
  "t_impacto": 1.50,                // segundo del impacto en el video: se alinea con t = 0 del simulador
  "cuadros": [
    { "t": 1.4667, "lm": [[x, y, z, visibilidad], … 33 puntos en el orden oficial de MediaPipe Pose …] }
  ]
}
```

- También se acepta `"worldLandmarks": [{x, y, z, visibility}, …]` en lugar de `"lm"`.
- Puntos con visibilidad < 0,3 se ignoran.
- Conversión (cámara detrás del jugador): `X = −x`, `Y = −y`, `Z = z`; para otras cámaras se gira sobre el eje vertical, y en la
  pestaña Comparar hay un control de giro fino y la opción de anclar la pelvis de la captura a la del modelo.
- Ángulos que se comparan (calculados igual en modelo y captura, `src/angulos.js`): línea de hombros, separación hombros–pelvis,
  flexión de cadera, rodilla, hombro (flexión y abducción proyectadas), codo y muñeca.

**Qué falta en el analizador (`/workspace/proyectos/tenis_vision/`)**: hoy guarda métricas por golpe pero no exporta los
`worldLandmarks` por cuadro. Hace falta un botón «Exportar golpe para el simulador 3D» que escriba este JSON
(los datos ya existen en `detectores.js`, variable `mundo`). No se tocó esa carpeta.

**v1.0:** la página «Desde video» (`desde_video.html`, botón **Exportar**) ya escribe este JSON desde cualquier video (enlace o
archivo): `origen: "biomecanica_3d v1.0 · desde_video"`, `sistema: "mediapipe_world"`, la cámara elegida y, como no se detecta
la pelota, `t_impacto` **estimado** (pico más alto de velocidad de la muñeca derecha en el tramo, `t_impacto_estimado: true`).
Ese archivo se puede cargar en la pestaña Comparar de `index.html`.

`datos/ejemplos/captura_sintetica.json` es un ejemplo **sintético** (hecho desde el modelo con cambios a propósito), no una captura real.
