# Simulador de biomecánica del fútbol

Estudio personal. Diez gestos, del arquero al delantero, con un maniquí 3D en el navegador. No hay servidor ni cuenta: todo está en esta carpeta.

## Cómo abrirlo

1. Abre `futbol.html` con doble clic en **Chrome o Edge**.
2. Si el navegador bloquea el archivo local, en la carpeta del proyecto:

```bash
python3 -m http.server 8765
```

y entra a `http://localhost:8765/futbol.html`.

El simulador de tenis sigue en `index.html`. Desde su cabecera hay un enlace «Fútbol».

Arrastrar el lienzo orbita la cámara. La rueda acerca. «Reproducir» corre el gesto. La barra de tiempo y la gráfica van con la métrica elegida.

## Qué se ve

A la izquierda, en una barra de un cuarto del ancho, está el movimiento y la lista de métricas. La activa se marca con una píldora roja. Al elegir una, el modelo se queda en la fase clave y la cámara orbita en algo más de un segundo hasta la vista de esa métrica: lateral, cenital para el tronco y la pelvis, o acercada a la pierna. En la vista de estudio el cuerpo ocupa cerca de la mitad del alto.

El número grande flota en el lienzo, siempre de frente, y sale de los huesos del maniquí, no de la curva de prueba. El texto chico dice de qué artículo sale la referencia, cuando la hay. «0,35×» baja la velocidad; la barra de tiempo recorre el gesto a mano. Bajo el menú, una línea dice la toma (por ejemplo «CMU 11_01») o «aproximado» cuando el gesto se armó a mano.

El cuerpo es el maniquí Standard de Quaternius (CC0, `assets/modelos/UAL1_Standard.glb`), gris mate `#BDBDBD`, con las zapatillas un poco más oscuras. En rayos X la misma malla se vuelve vidrio y dentro hay esferas blancas en las articulaciones y cilindros blancos entre ellas, sacados de los huesos `DEF-*`. El segmento que se mide es un tubo rojo #FF3B3B y la articulación activa, una esfera roja. El arco del ángulo es un sector rojo semitransparente que se abre en medio segundo. El suelo es una cuadrícula que se apaga hacia el fondo #111, con sombra de contacto y oclusión suave. No hay bloom. El GLB pesa unos 6,4 MB y el bundle lo trae dentro, así que `futbol.html` sigue abriéndose con doble clic.

«Video al lado» abre un archivo de tu equipo o un enlace directo a un video (no un enlace de YouTube: eso sigue en el modo de tenis). Se sincroniza con t = 0 en el impacto.

## Los diez gestos

| Gesto | Contacto | Referencia de velocidad |
| --- | --- | --- |
| Control y pase con el borde interno | cara interna | 23,4±1,7 m/s, side-foot (Nunome et al. 2002) |
| Despeje / balón largo | empeine | 28,0±2,1 m/s, instep; tronco atrás 17° |
| Centro, perfil natural | cara interna | 23,4±1,7 m/s |
| Centro, perfil cambiado | empeine, cruza el cuerpo | 28,0±2,1 m/s |
| Saque de banda | las dos manos, pies en el suelo | el modelo, dentro de 12–19 m/s |
| Remate al arco | empeine | 28,0±2,1 m/s |
| Tiro libre | empeine | la misma del instep: no hay una media propia |
| Tiro penal | empeine | 25,15±2,07 m/s (Scurr y Hall 2009) |
| Cabezazo defensivo | frente, en salto | 4,92 m/s (Becker et al. 2021, salto) |
| Cabezazo ofensivo a portería | frente, en carrera | 8,30 m/s, salida horizontal |

t = 0 es el contacto o la suelta. Las fases tienen nombre (aproximación, apoyo, armado, impacto, seguimiento; en el saque y el cabeceo, las suyas).

## Arquitectura, para el analizador que viene después

No está el analizador de video. Sí está el sitio donde se enchufa:

- `src/futbol/metricas.js` mide sobre puntos con nombre de MediaPipe (`rodilla_der`, `cadera_der`, …) o sobre la muestra. Un gesto detectado, después de `src/retarget.js`, puede llamar a las mismas funciones.
- `src/futbol/motor.js` solo arma la muestra simulada que usa la prueba. No importa MediaPipe y no mueve al maniquí.
- `src/futbol/mocap.js` mueve el cuerpo que se ve: los clips de marcha del GLB y los gestos horneados en `datos/futbol/gestos.json`. `node herramientas/hornear_mocap.mjs` regenera ese JSON desde los BVH.
- El bundle es `futbol.bundle.js`, aparte de `app.bundle.js`. Se regenera con `node herramientas/construir_futbol.mjs`.

`node herramientas/prueba_futbol.mjs` revisa rangos articulares, largo de segmentos, pies bajo el suelo, que el apoyo no resbale y que el cuerpo no se cruce.

## De dónde sale el movimiento

La marcha, el trote y el sprint son clips del GLB de Quaternius. El pie de apoyo se clava en el suelo y, si aún resbala, un IK de dos eslabones lo acerca al punto clavado.

Siete gestos salen de captura de CMU, retargeteada por delta de cuaterniones en el mundo y horneada. Los dos centros son la misma patada espejada. El saque de banda y los dos cabezazos no tienen toma libre: se arman a mano encima de la marcha y el menú los marca con «aproximado». Créditos en `CREDITS.md`.

El número del lienzo es el del hueso en ese instante. La frase de debajo sigue citando el artículo. No se fuerza la rodilla a 45° ni el balón a 28 m/s: eso era el modelo de prueba, que `motor.js` conserva para `prueba_futbol.mjs` y que ya no dibuja el cuerpo.

## Qué quedó aproximado o pendiente

Está detallado en `docs/fuentes_futbol.md` para el modelo de prueba. En el cuerpo que se ve:

- El saque de banda y los dos cabezazos son poses de mano. El saque sostiene el balón sobre la cabeza. El cabezazo lo pone en la frente, con los brazos cerca de la carrera.
- Los centros son patadas espejadas, no una toma del otro perfil.
- La velocidad del balón en pantalla es la del pie de la toma (cerca de 9–11 m/s en las patadas), no los 28 m/s de Nunome ni los 25 m/s de Scurr. La cita del artículo se queda en el texto.
- El maniquí es de juego, no un escaneo. Las manos tienen dedos de maniquí y la cabeza no tiene cara.
- `09_01` y `35_01` están en el repo y no se reproducen: la marcha usa los loops de Quaternius.
- El sprint todavía deja unos centímetros de desliz del tobillo en el apoyo. La caminata y el trote quedan más quietos.
- No hay foto de cancha. El fondo es el estudio #111.
- El bundle pesa unos 11 MB porque el GLB va dentro. En el render por software la página va lenta.
