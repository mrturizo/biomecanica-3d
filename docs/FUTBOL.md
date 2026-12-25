# Simulador de biomecánica del fútbol

Estudio personal. Diez gestos, del arquero al delantero, con un maniquí 3D en el navegador. No hay servidor ni cuenta: todo está en esta carpeta.

## Cómo abrirlo

El cuerpo y la luz se cargan como archivos aparte, así que la página se abre por un servidor estático. En la carpeta del proyecto:

```bash
python3 -m http.server 8765
```

y entra a `http://localhost:8765/futbol.html`. El doble clic en `futbol.html` no alcanza: el navegador bloquea la lectura de `assets/modelos/UAL1_Standard.glb` y del HDR cuando la dirección es `file://`.

El simulador de tenis sigue en `index.html`. Desde su cabecera hay un enlace «Fútbol».

Arrastrar el lienzo orbita la cámara. La rueda acerca. «Reproducir» corre el gesto. La barra de tiempo y la gráfica van con la métrica elegida.

## Qué se ve

A la izquierda, en una barra de un cuarto del ancho, está el movimiento y la lista de métricas. La activa se marca con una píldora roja. Al elegir una, el modelo se queda en la fase clave y la cámara orbita en algo más de un segundo hasta la vista de esa métrica: lateral, cenital para el tronco y la pelvis, o acercada a la pierna. En la vista de estudio el cuerpo ocupa cerca de la mitad del alto.

El número grande flota en el lienzo, siempre de frente, y sale de los huesos del maniquí, no de la curva de prueba. El texto chico dice de qué artículo sale la referencia, cuando la hay. «0,35×» baja la velocidad; la barra de tiempo recorre el gesto a mano. Bajo el menú, una línea dice la toma (por ejemplo «CMU 11_01») o «aproximado» cuando el gesto se armó a mano.

El cuerpo es el maniquí Standard de Quaternius (CC0, `assets/modelos/UAL1_Standard.glb`), gris mate `#BDBDBD`, con las zapatillas un poco más oscuras. En rayos X la misma malla se vuelve vidrio y dentro hay esferas blancas en las articulaciones y cilindros blancos entre ellas, sacados de los huesos `DEF-*`. El segmento que se mide es un tubo rojo #FF3B3B y la articulación activa, una esfera roja. El arco del ángulo es un sector rojo semitransparente que se abre en medio segundo. El suelo es una cuadrícula que se apaga hacia el fondo #111, con sombra de contacto y oclusión suave. No hay bloom. El GLB pesa unos 1,1 MB: solo quedan `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop` y `Sprint_Loop`. El bundle pesa unos 846 KB y pide el GLB y el HDR por su ruta. La cuadrícula se apaga en círculo alrededor del jugador hasta el fondo #111.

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

Seis gestos salen de captura de CMU, retargeteada por delta de cuaterniones en el mundo y horneada. Los dos centros son la misma patada espejada. En CMU no hay un pase con el borde interno, ni un saque de banda, ni un cabezazo: esos cuatro se arman sobre el maniquí y el menú los marca como aproximados. La toma 10_04 era un disparo de potencia con el empeine, no un pase con el borde interno, y ya no está en el repo. Créditos en `CREDITS.md`.

El número del lienzo es el del hueso en ese instante. La frase de debajo sigue citando el artículo. No se fuerza la rodilla a 45° ni el balón a 28 m/s: eso era el modelo de prueba, que `motor.js` conserva para `prueba_futbol.mjs` y que ya no dibuja el cuerpo.

## Qué quedó aproximado o pendiente

Está detallado en `docs/fuentes_futbol.md` para el modelo de prueba. En el cuerpo que se ve:

- El pase con el borde interno, el saque de banda y los dos cabezazos son poses armadas. El pase abre la cadera y gira el pie hacia fuera, con el apoyo clavado; la cámara de ese gesto se eleva a 46° para que se vea la cara interna y el balón salir recto. El saque lleva el balón detrás de la cabeza y lo suelta con los dos pies en el suelo. El cabezazo salta, encuentra el balón en la frente y cae con las rodillas flexionadas, sin cruzar las piernas.
- Los centros son patadas espejadas, no una toma del otro perfil.
- La velocidad del balón en pantalla ya no sale del pie lento de la toma. En el instante del golpe: pase 14,0 m/s, despeje 28,0, centro natural 20,0, centro cambiado 21,0, remate 28,0, tiro libre 27,0, penal 20,0, saque 15,0, cabezazo defensivo 4,92 y ofensivo 8,30. El texto de cada métrica sigue citando el artículo, aunque la cifra del penal en pantalla (20 m/s) queda por debajo de los 25,15 m/s de Scurr.
- El maniquí es de juego, no un escaneo. Las manos tienen dedos de maniquí y la cabeza no tiene cara.
- En el apoyo del sprint, con el tobillo a 19 cm del suelo o menos, el pie se mueve 0,005 cm por fotograma de media y 0,009 cm en el peor fotograma, medido a 30 fotogramas por segundo durante tres segundos.
- No hay foto de cancha. El fondo es el estudio #111.
- El bundle pesa unos 846 KB y el GLB unos 1,1 MB. En el render por software la página va lenta.
- Si la página se abre en pausa, el primer fotograma espera a que cargue el maniquí y recién entonces planta el gesto. Antes se quedaba la pose del archivo.
