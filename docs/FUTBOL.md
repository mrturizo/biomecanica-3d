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

A la izquierda está el movimiento y la lista de métricas. Al elegir una, el modelo se queda en la fase clave y la cámara va en medio segundo a la vista de esa métrica (lateral, frontal, cenital u oblicua).

El número grande es el valor del modelo en ese instante. Debajo, en rojo, la diferencia contra la línea base del otro gesto (el fantasma gris). El texto chico dice de qué artículo sale la referencia, cuando la hay.

El cuerpo es una malla con piel (MakeHuman, CC0), no primitivas. Plata satinada, mapa de estudio de Poly Haven, tono Neutral (el ACES lavaba el azul), oclusión ambiental, sombra de contacto y un bloom solo en el rojo de la articulación activa. La cámara de entrada deja al jugador en unos dos tercios de la altura del lienzo y, si no hay una métrica fija, sigue el pecho. El GLB pesa unos 1,2 MB; con el HDRI el bundle queda cerca de 4,3 MB. La anatomía de BodyParts3D no va dentro de ese archivo: se carga aparte, el mismo `datos/anatomia/anatomia_datos.js` del tenis.

Capas: maniquí de plata; uniforme (camiseta, pantalón y medias como mallas aparte, un poco separadas de la piel, con pliegues en el normal); músculos (la anatomía real del tenis, retargeteada al gesto); rayos X (el mismo esqueleto de BodyParts3D dentro del cuerpo de vidrio); mitad (un lado el maniquí, el otro músculos y huesos, cortados por el plano sagital). Los guayos son una bota modelada, con suela y tacos, pegada al hueso del pie.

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
- `src/futbol/motor.js` solo arma la muestra simulada. No importa MediaPipe.
- El bundle es `futbol.bundle.js`, aparte de `app.bundle.js`. Se regenera con `node herramientas/construir_futbol.mjs`.

`node herramientas/prueba_futbol.mjs` revisa rangos articulares, largo de segmentos, pies bajo el suelo, que el apoyo no resbale y que el cuerpo no se cruce.

## Qué quedó aproximado o pendiente

Está detallado en `docs/fuentes_futbol.md`. En corto:

- La rodilla del empeine al impacto (45°) es el punto medio del rango de élite 35–55°, no una media.
- Los ángulos sagitales del pase y de los centros con la cara interna se copian del empeine: Nunome et al. 2002 no publican la flexión.
- La dirección del centro, del despeje, del tiro libre y del pase (salvo la velocidad) no tiene un ángulo publicado. El despeje sale a 28° y el tiro libre a 12° como lectura del gesto, no como dato.
- El saque de banda cae en 12–19 m/s y cerca de 30°, pero la altura de la suelta en este esqueleto (1,78 m, proporciones de Winter) queda cerca de 1,6 m, por debajo de los 2,3 m que usa Linthorne como altura representativa. No se estiró el cuerpo para forzar esa altura. Los ángulos de hombro y codo del saque no están publicados.
- La velocidad del pie en el remate ronda 12 m/s. Dörge et al. 2002 midieron 18,6 m/s con otra carrera (recta, 3 m). El modelo de cuadros clave no reproduce ese látigo entero; la referencia se muestra al lado, no se inventa un coeficiente para alcanzarla.
- El cabeceo defensivo sube el balón sin un ángulo publicado (Shewchenko lo describe hacia arriba y adelante). El ofensivo sale horizontal porque Becker pidió un envío horizontal. Los ángulos cervicales de Becker son de otro conjunto de marcadores.
- El salto de 0,22 m es el diámetro del balón que Becker puso por encima de la cabeza, no un salto medido del centro de masa.
- El balón va en parábola, sin rozamiento ni efecto. La relación balón/pie de la literatura (1,06–1,65) no se convierte en un número único.
- El pie de apoyo del penal queda más separado (~48 cm) que los 32,7±7 cm de Scurr y Hall 2009: con la abducción publicada y este ancho de cadera, el modelo no entra en esa banda. Se enseña el valor del modelo.
- Falta el analizador que saque estas métricas de un partido filmado.
- La cabeza conserva cráneo, mandíbula, orejas y una nariz baja. Ojos y boca están cerrados: sigue siendo un maniquí sin rostro. Con la plata, de perfil las facciones se aplanan.
- El uniforme son tres mallas (camiseta, pantalón, medias), no pintura. El corte del cuello y de la manga es el borde de la zona de piel y de cerca se ve irregular. Los pliegues son un normal procedural, no tela simulada.
- Los guayos están modelados (empeine, suela y tacos) a partir del pie de MakeHuman. No son un escaneo de una bota.
- Músculos y huesos son BodyParts3D, los mismos del tenis, unidos rígidos a cada segmento. En el cuello, el codo y la rodilla queda el mismo hueco que en el tenis: no hay deformación de piel. El esqueleto va dentro del cuerpo de vidrio; no son huesos estilizados.
- La mitad corta por el plano sagital. En vista lateral el corte se ve de canto y el lado lejano parece al lado del perfil, no un primer plano frontal.
- No hay foto de cancha. El suelo sigue siendo el estudio oscuro.
- En el render por software de esta máquina la página va a unos 2 fotogramas por segundo con oclusión, bloom, sombra y la anatomía. El peso de la malla (unos 51 000 vértices, más la ropa) no es el cuello de botella: lo es el software renderer.
