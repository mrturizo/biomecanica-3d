# Simulador 3D de la biomecánica del tenis: drive, revés y saque + modo «Desde video» (v1.0)

> v1.0 (04-12-2026): **modo «Desde video»**. Pegas un enlace de YouTube o Instagram (o abres un video de tu computador), el
> programa detecta la postura del jugador en cada cuadro con MediaPipe y el modelo 3D (maniquí, anatomía o jugador vestido)
> repite ese movimiento, con el video al lado y sincronizado. La pose es **aproximada** (una sola cámara) y la raqueta no se
> detecta. Cómo usarlo en Windows: sección «Desde video (v1.0)» al final. Lo de v0.9 (golpes con fuente) sigue igual en `index.html`.

> v0.8 (30-11-2026): cuatro cosas nuevas, sin tocar la biomecánica (las 96 combinaciones dan lo mismo que en v0.7).
> 0. **«Cambio Efecto/Dirección/Estancia y el personaje hace siempre lo mismo»:** diagnóstico y arreglo en «Qué cambia cada
>    selector» abajo. Ahora, al cambiar un selector, la opción anterior queda dibujada en naranja (fantasma) y un aviso dice
>    cuánto cambió y por qué.
> 0b. **Raqueta realista y agarre:** raqueta de 68,5 cm con cabeza ovalada, cordaje, garganta abierta y grip; la mano cierra el mango.
> 1. Capa **«Jugador vestido»**: un tenista con camiseta blanca, pantalón corto azul marino, zapatillas blancas y la raqueta,
>    que hace el MISMO drive que el maniquí (mismo esqueleto, mismos cuadros clave, variantes, fases y atajos). El personaje es
>    un modelo 3D real con esqueleto, de **Quaternius (CC0, dominio público)**, estilo low-poly. Ver «Jugador vestido» abajo.
> 2. Capa **«Video»**: abre un video TUYO (archivo local; no se sube a ningún lado) y lo sincroniza con la línea de tiempo
>    (t = 0 = impacto). Trae además un clip corto de ejemplo con licencia libre (CC BY-SA 2.5 CO, Escuela Virtual de Deportes –
>    Coldeportes, vía Wikimedia Commons). No trae partidos, ni YouTube, ni clips con copyright.

> v0.7 (30-11-2026): aplica la sexta revisión de Biomecánica. La «≈10° atrás» de Elliott es la inclinación del tronco en el plano
> sagital de la PISTA (ángulo geométrico nuevo) y la flexión propia del tronco del backswing la elige el optimizador (lateral ≤ ±15°,
> ilustrativo): la cadera tronco–muslo del ANS pasa de z −2,1 a −0,3. El tobillo derecho queda casi quieto del inicio al impacto
> (≤ 3 cm, ilustrativo; el pie gira levantando el talón, sin barrer el suelo) y la abducción de cadera de Martin baja de z +2,9/+3,0
> a +1,3/+1,8. Tabla 2 de Martin 2020 (mínimos y rangos) en la ventana de apoyo; límites pasivos de Roaas y Andersson 1982;
> filas del brazo de Elliott en violeta en globo y slice; muñeca con la convención de Pedro 2022. Tabla v1.6 (99 filas), sin
> modificarla. Cambios en [CHANGELOG.md](CHANGELOG.md).

Simulador interactivo en el navegador: un maniquí articulado blanco (tipo figura de madera) sobre una cancha azul hace el
**drive de un jugador diestro** con raqueta, pelota y estela del swing. Encima se pueden prender huesos, músculos activos,
fuerzas, cadena cinética, trayectorias y ángulos en vivo, o cambiar a la **anatomía realista** (huesos, músculos y órganos
reales de BodyParts3D que se mueven con el golpe).

Todo funciona **sin internet** y sin instalar nada. Nada se publicó ni se desplegó.

## Cómo abrirlo (2 pasos)
1. Descomprime `entrega/biomecanica_3d_v1.0.zip`.
2. Abre `index.html` con doble clic en **Chrome o Edge** (golpes con fuente). Para el modo «Desde video» usa
   `iniciar_windows.bat` (ver «Desde video (v1.0)» al final).

## Marcha y carrera

`marcha.html` es el módulo de locomoción: marcha normal y carrera, con curvas articulares en los tres planos y énfasis en el sagital de la marcha. El modo demostración arranca solo, con curvas de referencia (Winter / Perry; Novacheck) y un maniquí sincronizado. El modo «Desde video» abre un MP4 o WebM local, detecta la pose con el MediaPipe ya vendorizado y superpone los ángulos medidos sobre las bandas normativas. Todo corre en el navegador. Detalle: [docs/MARCHA.md](docs/MARCHA.md). Prueba: `node --test tests/marcha.test.mjs`.

## Fútbol

`futbol.html` es el simulador de los diez gestos de fútbol (pase, despeje, centros, saque de banda, remate, tiro libre, penal y los dos cabeceos). Se abre igual: doble clic en Chrome o Edge, o `python3 -m http.server` en la carpeta. No usa el motor del drive: la huella de las 96 combinaciones no cambia. Cómo está armado, qué número es de un artículo y qué quedó aproximado: [docs/FUTBOL.md](docs/FUTBOL.md) y [docs/fuentes_futbol.md](docs/fuentes_futbol.md).

Atajos: `espacio` play/pausa · `←/→` cuadro a cuadro · `Shift+←/→` ±50 ms · `1`–`5` saltar a cada fase · ratón: arrastrar = rotar,
rueda = zoom, clic derecho = desplazar.

## Qué trae
| Función | Detalle |
|---|---|
| Modelo 3D | Maniquí con volumen (cápsulas y articulaciones esféricas), raqueta y pelota, sombras de estudio. |
| Jugador vestido (v0.8) | Tenista low-poly vestido (Quaternius, CC0) movido por el esqueleto del simulador; se carga al marcar la capa (~2 MB). Se puede ver solo o junto al maniquí y la anatomía. |
| Video (v0.8) | Panel arriba a la derecha: «Cargar video…» (archivo local) o «Clip de ejemplo». Marca el cuadro del impacto y el video sigue a play/pausa, cuadro a cuadro, la barra y los saltos de fase. |
| Anatomía realista | 214 huesos, 126 músculos y 83 piezas de órganos (BodyParts3D, CC BY-SA 2.1 JP), unidos a cada segmento. Los 14 grupos musculares con EMG se colorean según su actividad en la fase. Se carga al marcar la capa (~12 MB). |
| Cámara | Órbita, zoom y desplazamiento; vistas frontal, lateral (der./izq.), superior, desde atrás, 3/4 y pies. |
| Línea de tiempo | Play/pausa, cuadro a cuadro (1/120 s), ±50 ms, velocidad 0,05×–1×, repetir y saltos a las 5 fases (preparación, backswing, swing, impacto, terminación). |
| Capas | Maniquí, anatomía (huesos, músculos y órganos por separado), huesos y segmentos, músculos activos con nombres, fuerzas (fuerza del suelo y velocidades), brillo de la cadena cinética, estela del swing, trayectorias, ángulos 3D, raqueta (y normal de la cara), pelota y tu captura. |
| Variantes | Efecto: topspin, plano, globo con topspin y slice. Estancia: de ataque neutra (ANS), abierta de ataque (AOS) y defensiva abierta (DOS). Dirección: cruzado y paralelo. Empuñadura / fuente del codo: Pedro 2022 (66,3°), Elliott 1989b (≈40°), Eastern y Western. |
| Paneles | Fase (explicación simple, músculos y órganos), Ángulos (valor del modelo, referencia media ± DE, cita con enlace, fiabilidad con una cámara 2D), Cadena y fuerzas, Comparar, Fuentes. |
| Comparar | Carga un `bio3d-captura/1` (landmarks de MediaPipe) y lo dibuja en naranja sobre el maniquí, con la tabla de ángulos modelo vs. captura. Trae un ejemplo sintético. |

## Qué tiene fuente y qué es ilustrativo
**Con fuente** (tabla v1.6 de 99 filas de Biomecánica; los números se leen del JSON, no se teclean; cada referencia muestra su DOI en el panel):
- Fin del backswing e impacto: línea de hombros (−92,2° → 19,3°), separación hombros–pelvis (22,1° → −16,5°), flexión,
  abducción y rotación del hombro, flexión del codo, pronación y extensión de muñeca (Pedro 2022).
- Pelvis al impacto +2,8° abierta (19,3 − 16,5, convención de Pedro 2022). Rango de la línea de hombros al impacto: de 7–9° aún
  cerrados (Elliott 1989b) a +8,5° inside-out y +19,3° cruzado (Pedro 2022).
- ANS, Elliott 1989b **grupo Gm** (leído de la celda «Gm · Gs» de la tabla): rodilla derecha 54,5 ± 8,6° (fin del backswing) y
  45,4 ± 10,3° (impacto); cadera tronco–muslo 55,7 ± 10,9° y 25,9 ± 10,3°; inclinación del tronco en el plano sagital de la pista
  −9,7 ± 5,7° en el fin del backswing (2D). El optimizador Σz² las mueve dentro de ±1 DE.
- AOS/DOS (y ANS como comparación), Martin 2020 tabla 2: máximos, mínimos y rangos de flexión, abducción y rotación de la cadera
  derecha, comparados con la ventana de apoyo (inicio → impacto). Límites pasivos de la cadera: extensión ≤ 35°, abducción ≤ 55°
  (Roaas y Andersson 1982, doi:10.3109/17453678208992202).
- AOS/DOS, Martin 2021 (tabla 2): rodilla derecha máxima 70 ± 6° / 86 ± 7° y mínima 27 ± 7° / 30 ± 9°; Martin 2020: flexión
  máxima de cadera 58 ± 9° / 68 ± 8°.
- Cadera derecha al impacto: abducción ≈0–9° (se usa 4,5°) y rotación externa ≈12° (Pedro 2026, lectura de figura, confianza baja-media).
- Abducción y rotación externa máximas de la cadera derecha en cada estancia (Martin 2020) en el fin del backswing. La flexión
  máxima en el apoyo (53/58/68°): en ANS es insignia violeta (otro estudio); en AOS y DOS es fila del conjunto activo.
- Rodilla izquierda (IK): 41,9 ± 15,5° (fin del backswing) y 28,2 ± 9,2° (impacto), Elliott 1989b Gm, con su z dentro del Σz²; en el
  slice, insignia violeta; en las estancias abiertas, «sin dato verificado».
- Talón derecho elevado pivotando sobre los metatarsianos (dirección: Seeley 2011, doi:10.1080/14763141.2011.629305; Choi y Kim 2005,
  doi:10.5103/kjsb.2005.15.3.161). Los grados (3–8°) son ilustrativos.
- Velocidad pico de la cadera derecha: 1,4–1,5 m/s (Landlinger 2010a, PMC3761808, élite) y ≈0,5 m/s (Pedro 2026 Fig. 3,
  doi:10.3390/s26072244, lectura de figura): insignia violeta. El avance 0,05–0,16 m de la v0.5 se retiró (salía de esa velocidad,
  que incluye el giro de la pelvis); queda la comprobación cualitativa de que la pelvis no retrocede respecto a la red.
- Ancho de la estancia abierta 74,2 ± 11,2 cm (Choi y Kim 2005, solo resumen): objetivo blando para colocar los pies y comparación
  (el modelo mide tobillo a tobillo; Choi no indica el punto de medida). Neutra: «sin dato verificado».
- Punto de impacto delante del pie (blanda): ventana −0,32 a +0,26 m. +0,26 m = golpe de aproximación (Elliott & Marsh 1989);
  −0,09 ± 0,23 m en drives parados de aficionados (Caprioli 2024, doi:10.5220/0013073100003828). Paralelo: solo la diferencia
  relativa, el cruzado va 17 cm más adelante respecto al pie y 14 cm respecto al hombro (Elliott 1989b; ±5 cm ilustrativo).
- Distancia lateral (comparación con aficionados, Caprioli 2025): banda 79,3–120,3 cm solo en neutra (× 1,78/1,73 = 81,6–123,8 cm)
  y 128,7 ± 18,8 cm en abierta, con rango observado 78,8–160,6 cm.
- Altura del impacto: objetivo ≥ +6 cm (Semi-Western/Western, Elliott 1989 vía Reid 2013, sin DE) con Pedro 2022 y Western; el
  ≈ +51 cm (hombro − trocánter, Winter 2009 + protocolo de Martin 2020) es solo insignia de comparación, no un máximo. Eastern −4 cm
  y codo de Elliott «≈ altura de la cadera»: objetivos sin DE.
- Codo al impacto con dos fuentes: 41,3 ± 6,9° (Elliott 1989b Gm, 2,42 ± 0,12 rad: la DE la dio Biomecánica en su 4.ª revisión;
  la celda de la tabla v1.4 solo trae las medias) y 66,3 ± 18,9° (Pedro 2022).
- Pendiente de la raqueta al llegar al impacto (objetivos sin DE): plano ≈20°, topspin ≈40°, globo ≈70° (Reid 2013; el 70° es de
  Takahashi 1996) y slice −19,5° (Elliott & Marsh 1989). El programa ajusta el brazo justo antes del impacto y, si no basta, el codo
  dentro de ±1 DE; muestra el valor logrado (con Pedro: 40,1°, 20,1°, 69,9° y −19,5°).
- Cara de la raqueta: cerrada 7,4° en el topspin y abierta 6,3° en el slice. Codo al impacto con Eastern (≈130° incluido) y
  Western (≈100°). Terminación: elevación del húmero ≈90° y codo ≈90° («3 × 90°», heurística citada por Reid 2013; es elevación, no flexión).
- Tiempo del fin del backswing (≈0,24 s antes del impacto) y orden y tiempos de los picos de la cadena cinética (Landlinger 2010a).
- Picos de fuerza del suelo por estancia (Martin 2020, convertidos a × peso corporal) y aportes a la velocidad de la raqueta (Pedro 2022).
- Nivel cualitativo de los 16 grupos musculares por fase (síntesis EMG de la página).

**Ilustrativo, sin dato verificado** (en pantalla sale en ámbar con la etiqueta «ilustrativo»):
- En ámbar: tobillo (sale de la IK con el pie apoyado), rodilla en preparación y terminación (20–46°), inclinación del tronco
  al impacto (4–6° adelante, Elliott 1989b, sin DE y signo poco claro: siempre ámbar), terminación salvo la elevación del húmero y el codo,
  tren superior del defensivo, sidespin y «bola pesada».
- Punto de impacto y rodilla izquierda del slice defensivo en estancia abierta: «sin dato verificado»; su altura usa una ventana
  ilustrativa de −10 a +10 cm. En élite, distancia lateral: «sin dato».
- Músculos: sin EMG propio del slice ni del defensivo (se usan los niveles del drive). En la terminación, subescapular, pectoral
  mayor, serrato anterior, dorsal ancho, deltoides medio y tríceps salen en gris (sin dato).
- Poses de la preparación, el swing intermedio y la terminación media; brazo izquierdo, cabeza, pies y tronco (inclinaciones).
- Posición de los pies (condiciones de contorno por estancia), dirección del pie derecho (elegida por barrido, ver «Límites de la
  v0.7»), giro del pie con el talón (≤ 3 cm de tobillo), torsión rodilla–pie ≤ 30°, flexión propia del tronco y límite lateral ±15°, trayectoria y efecto de la pelota, forma en el tiempo de la fuerza del suelo y de las campanas de la cadena
  (los picos y sus tiempos sí tienen fuente).
- Ubicación de las cápsulas musculares del maniquí y proporciones del cuerpo (genéricas, 1,78 m).
- **Calibración del maniquí:** el cero de la rotación del húmero del modelo no es el del modelo Visual3D de Pedro 2022. Por eso a la
  animación se le suman +30° de rotación interna y el mango va a 5° de la mano, para que la raqueta quede en un sitio plausible.
  Los paneles muestran siempre el valor publicado.

**Para que Biomecánica lo revise:**
- Separación al impacto: con la misma convención del backswing, pelvis = 19,3 + (−16,5) = **2,8°**. La figura 1 de la página dibujó
  ≈36° (signo contrario) y el artículo no define el signo. El simulador usa 2,8°.
- **Dirección del pie derecho:** la 6.ª revisión propuso «abrir más el pie» como medida secundaria. Con los datos pasa lo contrario:
  girar la punta HACIA LA RED (menos rotación externa de cadera) baja la z de Martin; abrirla la sube. Se eligió por barrido
  (`herramientas/elegir_apertura_pie.mjs`, `docs/apertura_pie_v07.txt`): ANS 30°, AOS 25°, DOS 55° respecto a la FK. Es ilustrativo.
- **Torsión rodilla–pie ≤ 30° (ilustrativa):** con el pie fijo y la rodilla sobre los dedos la rotación de cadera salía 70–100°; con la
  rodilla siguiendo a la pelvis la torsión rodilla–pie salía 60–120°. Se dejó el compromiso de 30°.
- **Margen de la base (2 cm) y semiancho del pie (4,5 cm):** ilustrativos.

## Jerarquía de restricciones (v0.7, 6.ª revisión de Biomecánica)
1. **Duras = solo físicas, comprobadas cuadro a cuadro (240 Hz) en toda la animación:**
   - **centro de la pelvis dentro de la base de apoyo** de los dos pies (margen 2 cm);
   - las dos piernas llegan a sus pies por IK; pie izquierdo en su marca; sin flotar ni atravesar el suelo;
   - **tobillo derecho casi quieto del inicio al impacto: ≤ 3 cm en horizontal** (ilustrativo). El pie gira sobre la bola levantando
     el talón; su dirección sigue a la rodilla solo lo que permite ese límite (≈ ±9°). Después del impacto gira con la pelvis;
   - **cadera dentro de su rango pasivo: extensión ≤ 35°, abducción ≤ 55°** (Roaas y Andersson 1982), toda la animación;
   - rodilla derecha sin volver a flexionarse entre el fin del backswing y el impacto; raqueta y brazo con su cinemática.
2. **Raíz = pelvis**, como en la v0.6. La rodilla derecha apunta como en la FK, pero su frente no se separa más de 30° de la dirección
   del pie (torsión rodilla–pie, ilustrativa); el resto lo toma la rotación de la cadera, que ahora se mide (efectiva de la IK).
3. **Tronco (nuevo).** El «≈10° atrás» de Elliott 1989b es 2D en el plano sagital de la PISTA: se compara con el ángulo geométrico
   «inclinación sagital de pista» (z frente a Gm −9,7 ± 5,7). En el fin del backswing la flexión propia del tronco es un grado de
   libertad ilustrativo del optimizador (−20 a 30°). La inclinación lateral en el plano frontal de la pista no pasa de ±15°
   (ilustrativo) en ningún instante: en el backswing lo respeta el optimizador; en los demás cuadros clave se reduce la inclinación
   lateral propia del tronco si hace falta. Al impacto (4–6° adelante, sin DE, signo dudoso): siempre ámbar.
4. **Conjunto activo por estancia:**
   - ANS: Pedro 2022 (tren superior) + Elliott 1989b **grupo Gm** (rodillas, cadera tronco–muslo e inclinación sagital de pista).
     La tabla 2 de Martin 2020 se muestra en violeta (otro protocolo).
   - AOS y DOS: Pedro 2022 + Martin 2020/2021: rodilla y flexión de cadera máximas (tope = máximo + 1 DE), abducción máxima (tope
     blando) y, nuevo, **mínimos y rangos de la tabla 2 de Martin 2020** (flexión, abducción, rotación), todo en la **ventana de
     apoyo (inicio → impacto)**. Después del impacto, gris.
   - Empuñadura Elliott: hombro, codo y muñeca de Elliott 1989b Gm y línea de hombros al impacto, **solo en topspin y plano**.
     Elliott solo midió drives con topspin: en globo y slice sus filas pasan a violeta y no fijan la pose (el brazo queda libre).
5. **Estrechar** (abiertas): solo si la abducción máxima de cadera en la ventana de apoyo pasa de Martin + 2 DE, en pasos de 2 cm y
   como mucho hasta Choi − 1 DE (63 cm), o si las piernas no llegan. En las 96 combinaciones no hizo falta.
6. **Muñeca:** convención de Pedro 2022 (flexión +, extensión −). Con la empuñadura Elliott, etiqueta y z salen del «ángulo incluido
   3D (Elliott)» convertido: extensión = −(180 − incluido posterior) (Gm −33,3 ± 5,7 en el backswing, −21,9 ± 5,2 al impacto).
   Regla general: etiqueta y z salen siempre de la misma magnitud del conjunto activo.
7. **Objetivos sin DE (azul, nunca rojo):** pendiente de la raqueta, altura del impacto, paralelo −17 cm, pelvis hacia la red.
8. **Colores:** verde |z| ≤ 1 o dentro de un rango publicado · ámbar 1 < |z| ≤ 2, fuera de un rango publicado o signo dudoso ·
   rojo |z| > 2 (solo conjunto activo) · violeta = otro estudio o población · azul = sin DE · naranja = ajuste (aparte) · **gris** =
   ilustrativo, derivado o sin dato (talón y giro del pie, inclinación lateral, flexión propia del tronco, cadera después del
   impacto…): una línea por pose y no cuenta.

## Límites de la v0.7 (honestos)
Prueba de las 96 combinaciones: `node herramientas/prueba_v07.mjs todo` (resultado en `docs/prueba_v07_resultado.txt`); sondas
cuadro a cuadro en `docs/sondas_v07/`.
- **Recuento (comprobaciones):** físicos que fallan **0** · rojos **0** · ámbar con z **224** · ámbar con signo dudoso 96 (tronco al
  impacto) · ámbar fuera de rango 0 · ajustes 0 · violeta 712 · sin DE 272 · grises 640 (no cuentan) · verdes 648 (584 por z, 64
  dentro de rango). Filas de ángulos en sus cuadros clave: 0 rojos · 64 ámbar con z · 96 ámbar signo dudoso · 1206 violeta · 456 sin
  DE · 1410 verdes. Pendiente alcanzada en las 96.
- **Sondas (96 combinaciones):** abducción de cadera máx. en toda la animación 46,3° (DOS; Roaas ≤ 55) · extensión máx. 21,0° (ANS
  paralelo; Roaas ≤ 35) · tobillo derecho ≤ 3,0 cm (justo en el límite: el pie gira hasta ahí) · ancho tobillo–tobillo 72,6–91,4 cm
  (91 cm = ANS paralelo, pie izquierdo 17 cm adelantado), variación dentro de una combinación ≤ 2,4 cm · inclinación sagital de pista
  en el backswing −8,7 a −8,0° · lateral máx. |15,0|° (en el límite) · pelvis a ≥ 2,0 cm del borde de la base.
- **ANS** (topspin, cruzado, Pedro): rodilla derecha 54,8° (z +0,03) y 46,5° (z +0,11); cadera tronco–muslo 52,7° (z −0,28; v0.6
  32,5°, z −2,12) y 19,5° (z −0,63); rodillas izquierdas z +0,16 / +0,03; sagital de pista −8,8° (z +0,15). Para eso la flexión propia
  del tronco sube a 15°, justo en el límite lateral (−14,7°).
- **AOS:** abducción máx. 26,8° (z +1,25; v0.6 +2,87). Ámbar: flexión mín. 22,6° (11 ± 8, z +1,46), abducción mín. 15,8° (6 ± 5,
  z +1,97), rotación externa mín. −1,7° (−19 ± 15, z +1,15). Ancho 79,2 cm (Choi z +0,44).
- **DOS:** abducción máx. 46,3° (z +1,76; v0.6 +2,96). Ámbar: rango de abducción 30,6° (z +1,10), rotación externa mín. −1,0° (z +1,34).
- **Dirección del pie:** «pie girado hacia la red» (25–55°), no «abierto». Lo elige un barrido, no un dato.
- **El tobillo y la lateral del tronco quedan justo en sus límites ilustrativos** (3 cm, 15°): son los que hacen el trabajo.
- **Tronco al impacto:** la inclinación sagital de pista sale 10,3° (Pedro) o 3,3° (Elliott), dentro de la ventana ilustrativa
  1,3–11,3°; siempre ámbar por el signo dudoso.
- **Distancia lateral bola–pie en AOS: 173 cm**, fuera del rango observado de Caprioli 2025 (78,8–160,6; v0.6 158 cm). Es insignia
  violeta; no se corrigió.
- **Velocidad pico de la cadera derecha 1,0–2,2 m/s** (ANS paralelo la más alta). Landlinger 2010a 1,4–1,5.

## Anatomía realista: qué funciona y qué falta
- **Funciona:** huesos, músculos y órganos reales que siguen al golpe. Cada pieza va pegada de forma rígida a su segmento
  (pelvis, tórax, cabeza, brazo, antebrazo, mano, muslo, pierna y pie, de cada lado) y se escala al largo del segmento.
  Los músculos con dato EMG se colorean según la fase, y el resto queda en rojo tenue.
- **Falta (v1 semiarticulada):** no hay deformación en las articulaciones, así que los músculos que cruzan una articulación
  (pectoral, dorsal, glúteo) se ven separados o atravesados cuando el brazo o la cadera se mueven mucho. Tampoco hay
  pronación real del radio sobre el cúbito, porque el antebrazo gira entero. Haría falta *skinning* con pesos por hueso, por ejemplo
  con Z-Anatomy en Blender.
- **No están en BodyParts3D 4.0:** pulmones (solo tráquea y bronquios), hígado completo (solo el lóbulo caudado), dorsal ancho, recto
  abdominal y piel. Esos músculos siguen como cápsulas en la capa del maniquí.
- Licencia: BodyParts3D © DBCLS, CC BY-SA 2.1 JP (ver `LICENCIAS.md`).

## Arquitectura
```
 tabla de Biomecánica (v1.6, 99 filas, DOI) ──► herramientas/generar_datos.py ──► datos/golpes/*.json (bio3d-golpe/1)
 BodyParts3D (OBJ) ─────────────────────► herramientas/preparar_anatomia.py ► datos/anatomia/anatomia_datos.js
 captura MediaPipe (bio3d-captura/1) ──────────────────────────────────────┐
                                                                            ▼
   ┌───────────── navegador (index.html, file://) ─────────────────────────────────────────────┐
   │ golpe.js: variantes + interpolación PCHIP + restricciones ─► esqueleto.js: cinemática     │
   │      │                                                          directa → 33 landmarks MP │
   │      ▼                                                                       │           │
   │ escena.js (maniquí, pista, raqueta, bola) · capas.js (músculos, estela, fuerzas, ángulos) │
   │ anatomia.js (huesos/músculos/órganos reales) · captura.js · angulos.js · main.js (UI)    │
   └────────────────────────────────────────────────────────────────────────────────────────────┘
```

```mermaid
flowchart LR
  T[angulos_referencia.json<br/>v1.6 · 99 filas con DOI] --> GD[generar_datos.py]
  GD --> GJ[datos/golpes/*.json<br/>bio3d-golpe/1]
  B[BodyParts3D OBJ<br/>CC BY-SA 2.1 JP] --> PA[preparar_anatomia.py] --> AD[anatomia_datos.js]
  GJ --> C[construir.mjs<br/>esbuild] --> APP[app.bundle.js + datos_embebidos.js]
  subgraph Navegador
    APP --> G[golpe.js<br/>variantes, PCHIP, restricciones]
    G --> K[esqueleto.js<br/>cinemática → 33 landmarks]
    K --> E[escena.js<br/>maniquí, raqueta, bola]
    K --> L[capas.js<br/>músculos, estela, fuerzas, ángulos]
    AD --> A[anatomia.js<br/>anatomía semiarticulada]
    K --> A
    CAP[bio3d-captura/1<br/>MediaPipe] --> CP[captura.js] --> CMP[Comparar: angulos.js]
    K --> CMP
  end
```

v0.8 suma: `jugador.js` (personaje Quaternius CC0 movido con los marcos de segmento de `anatomia.js`, dedos cerrados sobre el
mango), `video.js` (panel de video local sincronizado), `fantasma.js` + `diferencias.js` (comparar con la opción anterior y medir
cuánto cambia el movimiento). Datos: `datos/jugador/jugador_datos.js` (de `herramientas/preparar_jugador.mjs`) y `datos/video/`.

Formatos reutilizables:
- `docs/FORMATO_GOLPES.md`: cada golpe o deporte en un JSON (revés, volea, remate, fútbol, béisbol).
- `docs/FORMATO_CAPTURA.md`: cómo debe exportar el analizador de cámara las poses reales para compararlas.

## Regenerar y probar (para desarrollo)
```bash
cd /workspace/proyectos/biomecanica_3d
npm install                                   # three + esbuild (solo para reconstruir)
python3 herramientas/generar_datos.py         # golpe desde la tabla
node herramientas/generar_captura_ejemplo.mjs # captura sintética de ejemplo
/workspace/venv_anatomia/bin/python herramientas/preparar_anatomia.py   # anatomía (requiere numpy + fast-simplification y los OBJ)
node herramientas/construir.mjs               # app.bundle.js + datos_embebidos.js
python3 herramientas/probar.py capturas       # prueba con Chrome sin pantalla: errores de consola + capturas
node herramientas/prueba_v07.mjs todo         # 96 combinaciones: físicos cuadro a cuadro, sondas y recuentos separados
node herramientas/sonda_v07.mjs abierta_ataque > sonda.csv   # cadera, tobillo, ancho, tronco, base, cuadro a cuadro
node herramientas/prueba_variantes.mjs        # v0.8: cuánto cambia el movimiento al cambiar cada selector
python3 herramientas/prueba_video.py video.webm   # v0.8: panel de video (input file, impacto, sincronía)
python3 herramientas/captura_comparacion.py salida.png "título" "t=-0.035&vista=lateral&capas=maniqui,raqueta" "A|efecto=topspin" "B|efecto=plano"
python3 herramientas/captura_agarre.py        # v0.8: agarre de cerca y raqueta
node herramientas/preparar_jugador.mjs        # v0.8: regenera datos/jugador/jugador_datos.js desde los .glb
node herramientas/elegir_apertura_pie.mjs     # barrido de la dirección del pie derecho por estancia (se copia a mano a generar_datos.py)
```
Parámetros de URL útiles: `index.html?t=0&vista=lateral&efecto=slice&estancia=abierta_defensiva&tab=angulos&capas=maniqui,huesos,raqueta&foco=pendiente` (`foco` desplaza las comprobaciones hasta esa fila).

## Siguiente paso
1. Que Martín pruebe la v0.8: jugador vestido, video, fantasma al cambiar selectores, raqueta y agarre.
2. Que Biomecánica revise: la dirección del pie (hacia la red, no abierta), la torsión rodilla–pie de 30°, los mínimos de abducción
   y flexión de Martin en AOS (z +1,5 a +2,0), el tronco al impacto (10,3° con Pedro) y la distancia lateral de 173 cm en AOS.
3. Agregar al analizador `tenis_vision` el botón «Exportar golpe para el simulador 3D» (formato `bio3d-captura/1`) y cargar una derecha real de Martín.
4. Revés a dos manos como segundo JSON, y *skinning* real de la anatomía (Z-Anatomy).


## Jugador vestido (v0.8)
- Marca **Capas → Jugador vestido**. Puede ir solo (desmarca «Maniquí») o con el maniquí y la anatomía a la vez.
- Personaje: «Casual Character» (camiseta, cabeza y zapatillas) + pantalón corto del «Beach Character», los dos del *Ultimate
  Modular Men Pack* de **Quaternius**, licencia **CC0 1.0** (dominio público). Se cambiaron los colores a ropa de tenis. Fuentes
  y detalles en [LICENCIAS.md](LICENCIAS.md). `herramientas/preparar_jugador.mjs` regenera `datos/jugador/jugador_datos.js` a
  partir de los `.glb` originales (`datos/jugador/original/`).
- **Cómo se mueve:** cada hueso del personaje se pone con el marco del segmento del simulador (los mismos marcos que usa la
  anatomía realista: pelvis, tórax, cabeza, brazo, antebrazo, mano, muslo, pierna y pie). No tiene animaciones ni IK propias: es
  el MISMO golpe. El abdomen y el tronco reparten el giro pelvis → tórax (30 % y 65 %). Los dedos de la mano derecha se cierran
  sobre el mango con un ángulo fijo (estético: el simulador no tiene dedos).
- **Límites:** es un personaje estilizado (low-poly), no un escaneo de un tenista. Las proporciones son las del modelo,
  escaladas a 1,78 m; por eso la piel puede quedar algo corrida respecto al maniquí en codos y rodillas. El agarre de la raqueta
  es aproximado. La raqueta es la del simulador.

## Video (v0.8)
1. Marca **Capas → Video (local o ejemplo)**.
2. «Cargar video…» abre un archivo de tu equipo (MP4 H.264 o WebM). El archivo se abre solo en el navegador, no se copia ni se sube.
3. Con los controles del video busca el cuadro del impacto y pulsa **«Marcar impacto = este cuadro»**. Desde ahí el video lo
   mueve la línea de tiempo: tiempo de video = impacto + t × escala.
4. **Escala** = segundos de video por segundo real: 1 si el video va a velocidad real, 2–8 si está en cámara lenta (p. ej. 4 para
   un video de 120 cuadros/s reproducido a 30). **Espejo** sirve para comparar a un zurdo o una cámara del otro lado.
5. Para buscar otro impacto, desmarca «Sincronizar» (vuelven los controles del video).

**Clip de ejemplo:** 7 s sin audio de «EVD-tenis-003» (golpe de derecha y revés) de la Escuela Virtual de Deportes –
COLDEPORTES, CC BY-SA 2.5 Colombia, https://commons.wikimedia.org/wiki/File:EVD-tenis-003.ogv. El impacto (4,0 s) y la escala
(3, cámara lenta) se estimaron **a ojo** mirando los cuadros: son un punto de partida, ajústalos. Es un alumno en entrenamiento,
no un profesional ni un partido; sirve para ver la sincronía, no como referencia de técnica. No se incluyeron partidos ni clips de
YouTube ni de transmisiones: si quieres ver a un profesional, abre tu propio archivo.

Prueba automática del panel: `python3 herramientas/prueba_video.py <video>` (carga por el input file, marca el impacto y
comprueba pausa, cuadro a cuadro, salto de fase, escala y play).


## Qué cambia cada selector (diagnóstico v0.8)
Martín vio que al cambiar Efecto, Dirección o Estancia «el personaje hace siempre lo mismo». Medido con
`node herramientas/prueba_variantes.mjs` (resultado en `docs/prueba_variantes_v08.txt`):

| Selector | Qué cambia en el cuerpo | Por qué |
|---|---|---|
| **Dirección** (cruzado ↔ paralelo) | En **AOS y DOS: nada (0,0 cm)**; solo la dirección de la bola (10° → 0°, ilustrativo). En **ANS**: la marca del pie izquierdo se adelanta 17 cm y el cuerpo se mueve hasta 22 cm. | Elliott 1989b solo midió el paralelo en estancia neutra. Ahora la opción lo dice: «Paralelo (en esta estancia solo cambia la bola)». |
| **Efecto** (topspin, plano, globo, slice) | Piernas y tronco casi iguales (0,1–1,9 cm de media). Brazo y raqueta: hasta 26–39 cm en la muñeca y 34–69 cm en la raqueta, **pero concentrado en los últimos 35 ms antes del impacto** (a 0,25× son 0,14 s en pantalla). El slice y el globo cambian además el hombro en backswing/terminación (ilustrativo). | La literatura citada solo da, por efecto, la pendiente de la raqueta al impacto (Reid 2013: ≈20/40/70°; Elliott y Marsh 1989: −19,5°) y la cara; no hay datos de piernas ni tronco por efecto, así que no se inventan. |
| **Estancia** | Sí cambia mucho: 16–23 cm de media, hasta 62 cm (pies, rodillas, cadera, pelvis). | Marcas de los pies y conjuntos de referencia de cada estancia (Martin 2020, Choi…). Sin referencia al lado es difícil notarlo. |
| **Empuñadura / fuente del codo** | Brazo: hasta 7–31 cm en la muñeca; raqueta hasta 87 cm al impacto. | Codo y muñeca de cada fuente (Pedro 2022, Elliott 1989b; Reid 2013 para Eastern/Western). |

**Qué causaba el «siempre lo mismo»:** no era un fallo de recálculo (los selectores sí reconstruyen el golpe). En la combinación que
probaba Martín (AOS + cruzado) la Dirección no cambia nada del cuerpo por diseño, y el Efecto solo cambia brazo y raqueta en los
35 ms antes del impacto, sin nada con qué comparar en pantalla. **Arreglo:** (1) capa «Comparar con la opción anterior» (activa
por defecto): al cambiar un selector, la combinación anterior queda en naranja translúcido, con su raqueta y la trayectoria de su
raqueta (celeste = la de ahora); (2) aviso «Qué cambió» con la diferencia medida (media y máximo, articulación y fase), la
pendiente antes/después y el porqué con la fuente, y un botón «Ver dónde cambia más» que lleva al cuadro de mayor diferencia;
(3) las opciones que no cambian el cuerpo en la estancia actual lo dicen en el menú. No se añadieron diferencias sin dato.
Capturas lado a lado: `capturas/v08_10` (efecto), `v08_11` (estancia), `v08_12` (dirección); fantasma: `v08_15`–`v08_17`.

## Raqueta y agarre (v0.8)
- **Raqueta:** 68,5 cm de largo; cabeza ovalada de ~630 cm² por dentro (≈98 in²), perfil de 2,3 cm; cordaje 16×19; garganta
  abierta de dos brazos con puente; mango octogonal (grip 4 3/8", ~11 cm de perímetro) con cinta, espiral y tapón. Son medidas
  típicas de fabricante, no datos de la tabla.
- **Agarre:** el eje del mango pasa 3 cm hacia la palma (antes pasaba por el centro de la mano y la atravesaba), a 35° de la mano
  hacia el pulgar, con la culata 8 cm por debajo (ilustrativo, igual que antes). El jugador vestido cierra los dedos sobre el
  mango (ángulos calculados para que las falanges queden sobre el grip sin atravesarlo); el maniquí tiene un puño alrededor del mango.
  Con esto las 96 combinaciones dan exactamente lo mismo que v0.7 (comprobado).
- **Límite honesto — empuñadura:** la relación mano–cara es la misma en todas las opciones (palma paralela al cordaje, como un
  Eastern). La cara sale de Elliott y Marsh 1989 y la pronación de Pedro 2022; girar la mano a otro bisel (semi-western, western)
  obligaría a cambiar una de las dos sin dato. Las opciones Eastern/Western cambian el codo (Reid 2013), no la mano en el mango.
  No hay opción «semi-western» en el simulador.
- Capturas: `capturas/v08_13_agarre_de_cerca.png` y `capturas/v08_14_raqueta.png` (`python3 herramientas/captura_agarre.py`).


## Otros golpes (v0.9)

Arriba, el selector **Golpe** cambia entre el drive (por defecto), el **revés a dos manos**, el **revés a una mano**
(liftado/plano y cortado a bola baja o alta) y el **saque plano** (sin salto). Todos funcionan con las tres capas (maniquí,
anatomía y jugador vestido), la raqueta, el panel de vídeo local, el fantasma y «Qué cambió». Bajo la fase hay un aviso
ámbar con lo que tiene fuente y lo que es *aproximado, sin fuente*. También por URL: `index.html?golpe=tenis_saque&t=0`.

| Golpe | Con fuente | Aproximado (ámbar) |
|---|---|---|
| Revés a dos manos | hombros y caderas al fin del backswing e impacto (derivado); punto de impacto (punto de medida supuesto) — Reid y Elliott 2002 vía Genevois 2015 | brazos, piernas, tiempos, cara y pendiente de la raqueta |
| Revés a una mano | hombros/caderas, codo, muñeca, duración del swing, punto de impacto, pendiente del paralelo liftado; cortado: tronco, rodilla, hombro 3D, cara, altura de bola, trayectoria — Reid y Elliott 2002, Elliott 1989, Elliott y Christmass 1993/1995, Blackwell y Cole 1994, Wang 1998 | flexión/abducción/rotación del hombro, caderas del cortado, preparación y terminación |
| Saque | brazo en la MER y al contacto, rodilla delantera, inclinación (interpretada), tiempo de la MER, velocidad de la bola, EMG por fase — Fleisig 2003, Kovacs y Ellenbecker 2011, Reid 2008 | giro de tronco y pelvis, lanzamiento, carga, terminación; **no hay salto** |
| Volea, smash | — | no activados (sin datos suficientes) |

Detalle fila a fila, con DOI/PMID/URL: `docs/fuentes.md`. Motor: `src/golpe_generico.js` (el del drive, `src/golpe.js`, no cambió).

Límites honestos de la v0.9:
- El saque no tiene salto ni desplazamiento: la rodilla del contacto (24°) se aplica con el pie apoyado.
- En el revés a una mano liftado la bola queda a 9–11 cm del punto de impacto publicado (con el codo y la muñeca publicados
  el brazo no llega exactamente; se muestra en las comprobaciones). En el cortado la altura de la bola y el hombro 3D quedan
  cerca, pero las distancias delante/al lado son ilustrativas.
- Las distancias del impacto de Reid y Elliott 2002 no dicen desde dónde se miden: el simulador usa el centro de la pelvis.
- «Inclinación del tronco 48°» del saque se aplica a la línea de hombros (definición interpretada).
- Las velocidades de giro del tronco del modelo no coinciden con los picos de Fleisig (otra definición, violeta): en el saque,
  pico de giro de hombros ≈480 °/s a −42 ms frente a 870 °/s a −58 ms; caderas ≈285 frente a 440 °/s. El tronco del saque
  es ilustrativo y no se fuerza para igualar la cifra.
- Revés a dos manos: velocidad media de la pelvis ≈330 °/s frente a 538 ± 195 °/s (Akutagawa y Kojima 2005, otro estudio).
  Sale del giro publicado (≈36°) en 0,11 s ilustrativos; no hay duración medida del swing para acortarlo.
- La velocidad de la raqueta sale de interpolar cuadros clave: hace su pico unos 10–20 ms antes del contacto y frena en él
  (saque ≈10 m/s al contacto frente a 38–47 m/s reales; cortado ≈10–12 frente a ≈20 m/s). No sirve como medida.
- Corrección de la v0.9 (motor de los golpes nuevos): un grado de libertad que faltaba en un cuadro clave se arrastraba del
  anterior, y el tronco quedaba quieto desde la MER o el fin del backswing y luego giraba de golpe (de ahí los ≈1800 °/s del
  primer borrador). Ahora la curva se arma solo con los cuadros que tienen el dato. El drive no usa este motor.
- En el revés a dos manos los brazos son ilustrativos; en el cortado, «Paralelo» solo cambia la bola.
- Un ajuste numérico elige el hombro de la raqueta; puede añadir «cuadros auxiliares» (no visibles) para que la mano izquierda
  llegue al mango o la raqueta no atraviese el cuerpo.

Pruebas: `node herramientas/prueba_golpes_v09.mjs` (todas las combinaciones, 0 fallos físicos) y
`python3 herramientas/captura_golpes_v09.py` y `herramientas/captura_saque_fases_v09.py` (capturas en `capturas/v0.9/`;
en el zip van en JPG). Huella del drive: `node herramientas/huella_drive.mjs` → `docs/huella_drive_v09.txt`, idéntica a la v0.8.


## Desde video (v1.0)

### Cómo usarlo en Windows (paso a paso)
1. **Una sola vez: instala Python** desde https://www.python.org/downloads/ y marca «Add python.exe to PATH» al instalar.
2. Descomprime `biomecanica_3d_v1.0.zip` en una carpeta normal (por ejemplo Documentos). No lo abras desde dentro del zip.
3. Doble clic en **`iniciar_windows.bat`**. La primera vez pregunta si instala **yt-dlp** (el programa que baja los videos de
   los enlaces): responde **S**. Se abre una ventana negra (el servidor local) y Chrome/Edge con `desde_video.html`.
   **No cierres la ventana negra** mientras lo uses; al cerrarla se borran los videos bajados.
4. **1 · Video**: pega el enlace de YouTube o Instagram y pulsa **Bajar** (o **Archivo local…** con un video tuyo, o
   **Clip de ejemplo**). Si Instagram no deja bajarlo, sale un mensaje: guarda el video en tu equipo y usa «Archivo local…».
5. **2 · Tramo y detección**: lleva el video al inicio del golpe y pulsa «aquí» en *Inicio*; igual con *Fin* (tramos cortos, de
   3 a 10 s, van más rápido). Elige **desde dónde filmó la cámara** (atrás del jugador, delante/desde la red, lado derecho o
   izquierdo) y marca *zurdo* si aplica. Pulsa **Detectar pose y replicar** y espera la barra.
6. **3 · Reproducción**: play/pausa, cuadro a cuadro, velocidad (0,1× a 1×), repetir el tramo. Los botones de **golpes
   candidatos** (picos de velocidad de la muñeca) fijan el tramo alrededor de cada golpe.
7. **Capas / Vista 3D**: maniquí, anatomía, jugador vestido, raqueta, puntos detectados (naranja), esqueleto sobre el video;
   vistas lateral, frontal, atrás, tres cuartos y superior (con el ratón: arrastrar rota, rueda acerca). Si el modelo mira hacia el lado equivocado, cambia «Cámara» o usa el giro fino.
8. **Calidad**: % de cuadros con pose y cuánto se separa el modelo de los puntos detectados. **Exportar** guarda la captura en
   JSON (`bio3d-captura/1`).

### YouTube en la página web (sin servidor)
En https://mrturizo.github.io/biomecanica-3d/ no existe el servidor ni yt-dlp. En el computador:

1. Pega el enlace y pulsa **Abrir en otra pestaña**. Dale a play en YouTube.
2. Vuelve a la app y pulsa **Compartir pestaña**. En el cuadro del navegador elige la pestaña del video (no esta).
3. Arrastra el recuadro amarillo hasta que cubra solo el video (las esquinas cambian el tamaño; «Recorte completo» lo deja entero).
4. En el paso 2 elige desde dónde se ve al jugador. **Iniciar captura**, deja pasar el golpe y pulsa **Detener**.

Mientras grabas, MediaPipe marca la pose en vivo. Al detener, el recorte queda como clip en el navegador (no se sube a ningún
lado) y el modelo 3D repite ese movimiento, igual que con un archivo. **Bajar** usa yt-dlp si abriste la app con
`iniciar_windows.bat` o `iniciar_mac_linux.sh`, o el servicio de YouTube de tenis-vision si pegaste su URL en el panel
(túnel `trycloudflare.com`, `localhost` o `127.0.0.1`). La captura de pestaña sigue al lado, en el mismo paso 1.
**Archivo local…** sigue aparte.

En el celular el navegador casi nunca deja compartir la pestaña. La página lo detecta y explica la alternativa: graba el golpe
con la grabación de pantalla (en Android, la del sistema; en el iPhone, el Centro de control) o guarda el video, y súbelo con
**Archivo local…** desde la galería. Si Android sí ofrece compartir pantalla, también puedes probar el botón; si falla, queda
el mismo camino del archivo.

### Sin el servidor
Sin Python también funciona con doble clic en `desde_video.html`, pero solo con **archivo local** o el clip de ejemplo (sin
enlaces ni captura de pestaña) y el detector se baja de internet (CDN). En Mac/Linux: `iniciar_mac_linux.sh`.

### Qué es y qué no es
- La pose sale de **MediaPipe Pose Landmarker (full)** sobre el video, con una sola cámara. **Es aproximada**: la profundidad y
  los giros hacia la cámara son poco fiables, las partes tapadas se rellenan interpolando, el detector a veces confunde la
  pierna o el brazo de un lado con el otro.
- **La raqueta no se detecta**: el modelo la lleva en la mano con el agarre ilustrativo del simulador.
- El modelo **no se desplaza por la pista** y los pies se apoyan en el suelo en cada cuadro: **un salto no se ve** (saque con
  salto, remate). Si el jugador sale del cuadro (piernas cortadas, primer plano), esas partes son inventadas por el detector.
- Los ángulos que muestra la página **no son medidas** de laboratorio ni salen de las fuentes del simulador.
- Uso personal: respeta los términos de YouTube/Instagram y los derechos del autor; no publiques el video ni el resultado sin
  permiso. La app no usa tu cuenta ni tus cookies.

### Qué se probó (box Linux, Chrome sin pantalla, GPU por software)
Detalles en `docs/prueba_desde_video_v10_*.json` y `docs/prueba_retarget_v10.txt`.
- **YouTube** «Dimitrov Slow Motion Forehand» (Find Your Game, 20 s, 480p), tramo 6–15 s, cámara «delante»: bajada OK;
  pose en 271/271 cuadros en 190 s; dirección de los segmentos: mediana 2,6°, p90 11,2°; posición: mediana 10,2 cm (sobre todo
  porque MediaPipe da hombros y caderas más anchos que el modelo); 0 errores de consola.
- **Instagram**: un reel público (primer plano de una derecha desde atrás, 360×640) se bajó sin sesión; tramo 6–10,5 s: pose
  en 132/136 cuadros, mediana 3,2°, p90 22,8°, y aviso de que las piernas (fuera del cuadro) son adivinadas; una publicación inexistente da el mensaje claro en español. Instagram puede
  pedir sesión en otros casos (no se probó con cuenta, a propósito).
- **Archivo local** con el clip CC de Coldeportes, 2,4–5,6 s, cámara a su derecha: 96/96 cuadros, mediana 2,8°, p90 12,6°,
  posición 8,4 cm (`docs/prueba_desde_video_v10_clip_cc.json`; capturas `capturas/v1.0/clip_cc_*.jpg`).
- **Exportar → Comparar**: la captura exportada desde «Desde video» se carga en la pestaña Comparar de `index.html` y muestra
  los 13 ángulos de la captura (`docs/prueba_exportar_v10.txt`).
- Ida y vuelta con poses del propio modelo (drive, revés a dos manos, saque × 3 cámaras × zurdo): mediana < 1 cm.
- **No probado**: Windows real (el .bat se escribió y revisó pero no se ejecutó en Windows), GPU real, Instagram con cuenta.
  En el box la detección va a ~1–2 cuadros/s (GPU por software); en un PC con GPU debería ir más rápido (no medido).

### Enlaces cuando no está el servidor local

El servicio corre en el PC, publicado con un túnel de Cloudflare cuya URL cambia en cada arranque. `iniciar.bat` de tenis-vision abre esta página con `?api=https://….trycloudflare.com`. Esa dirección se guarda en el navegador y sale de la barra. El token no va en la dirección: se escribe en el campo del panel; si aun así llega `?token=`, se guarda y se borra igual.

Solo se aceptan `https://<subdominio>.trycloudflare.com`, `http://localhost` y `http://127.0.0.1`, con cualquier puerto. Otra dirección se rechaza y no se guarda.

`src/youtube_panel.js` decide de dónde bajar el enlace, en este orden:

1. `/api/health` en el mismo sitio (4 s). Si responde `{"ok": true}`, el video se pide ahí.
2. Si la página la abrió `servidor.py`, el servidor local de siempre: `GET api/estado` y, al bajar, `GET api/descargar?url=` y `GET api/trabajo?id=`.
3. La URL guardada (la de `?api=` o la pegada en el panel). La espera es de 8 s.
4. Si no hay servicio, el aviso lo dice y sigue valiendo «Archivo local».

`YOUTUBE_API_REMOTA` queda vacía: no hace falta una URL fija. `window.BIO3D_YOUTUBE` sigue siendo opcional y pasa por el mismo filtro.

Si `GET /api/youtube/{job_id}` responde 404, el trabajo se perdió. El cliente lo reenvía solo, como máximo 2 veces, y después explica el fallo. Un 503 —servicio apagado o cuota del día agotada— se muestra tal cual y sugiere «Archivo local», sin probar otro backend.

El token es opcional: si `tokenHeader` es `Authorization` y el valor no trae esquema, se envía `Bearer …`.

Prueba del cliente: `npm test` (incluye `tests/youtube_cliente.test.mjs` y `tests/multiangulo.test.mjs`).

Para desarrollo: `node herramientas/construir.mjs` (genera también `video.bundle.js`), `node herramientas/prueba_retarget_v10.mjs`,
`python3 herramientas/prueba_desde_video_v10.py enlace URL INI FIN CAMARA NOMBRE` (o `archivo RUTA …`, `instagram URL`),
`python3 herramientas/prueba_captura_pestana.py` (YouTube en la web: pestaña simulada, Chrome headless),
`python3 herramientas/prueba_exportar_v10.py`. URL útil: `desde_video.html?ejemplo=1&ini=2.4&fin=5.6&camara=lateral_derecha&detectar=1`.
