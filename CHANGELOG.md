# Cambios

## Marcha y carrera · curvas articulares en los tres planos

Página `marcha.html` (`src/marcha/` → `marcha.bundle.js`). No entra en el JSON del tenis ni reconstruye `app.bundle.js`. La huella md5 de las 96 combinaciones del drive sigue igual. Demostración con curvas de referencia (Winter / Perry; Novacheck) y modo desde video local con MediaPipe vendorizado. Prueba: `tests/marcha.test.mjs`.

## Fútbol · simulador de diez gestos, aparte del drive

Página `futbol.html` (`src/futbol/` → `futbol.bundle.js`). No entra en el JSON del tenis y no reconstruye `app.bundle.js` ni `video.bundle.js`. La huella md5 de las 96 combinaciones del drive sigue siendo la de `docs/huella_drive_v10.txt`.

Maniquí de plata sobre lienzo negro, uniforme, rayos X, mitad esqueleto, métricas con la fase congelada y la cámara en medio segundo, fantasma de la línea base y video local sincronizado. Los números y lo que quedó aproximado están en `docs/fuentes_futbol.md`. Prueba: `node herramientas/prueba_futbol.mjs`.

## v1.0 · 06-12-2026 — YouTube en la versión web, sin servidor: captura de pestaña

En GitHub Pages no hay `servidor.py` ni yt-dlp, así que un enlace de YouTube no se podía analizar. Ahora, en el computador:

1. Pegas el enlace y **Abrir en otra pestaña** (un iframe de YouTube no sirve: es de otro origen y el canvas quedaría manchado, y capturar esta misma pestaña se espeja con la vista previa).
2. **Compartir pestaña** (`getDisplayMedia`) y eliges la del video.
3. Arrastras el recuadro hasta dejar solo la imagen.
4. **Iniciar captura** / **Detener**: MediaPipe lee los cuadros en vivo y `MediaRecorder` guarda el recorte en el navegador. Al soltar, los tiempos de la pose se ajustan al largo del clip (el detector frena el hilo y la grabación queda más corta que el reloj de pared) y el modelo repite el movimiento como con un archivo local.

Nada se sube a un servidor. Con el servidor local, **Bajar** (yt-dlp) y el archivo local siguen igual. En el celular, si el navegador no puede compartir la pantalla, la página lo dice y pide subir el video desde la galería (en Android, grabarlo antes con la grabación de pantalla del sistema). Prueba: `python3 herramientas/prueba_captura_pestana.py` (Chrome headless, pestaña simulada con `--auto-select-tab-capture-source-by-title`). La huella del drive no cambia.

## v1.0 · 04-12-2026 — modo «Desde video»: el modelo repite el movimiento de un video (YouTube, Instagram o archivo)
Pedido de Martín: «me gustaria que le pudiese añadir enlaces de videos de youtube o instagram para que haga que el modelo haga el
movimiento que se detecta en el video». La v0.9 no cambia: `index.html` sigue igual (solo un enlace nuevo «🎥 Desde video» en la
cabecera), la huella md5 de las 96 combinaciones del drive es idéntica a la v0.8 (`docs/huella_drive_v10.txt`) y
`prueba_golpes_v09.mjs` sigue en OK.

1. **Página nueva `desde_video.html`** (`src/desde_video.js` → `video.bundle.js`): pegar un enlace de YouTube o Instagram
   («Bajar»), abrir un archivo del computador («Archivo local…») o el clip de ejemplo CC. Elegir tramo (inicio/fin, botones «aquí»),
   cuadros por segundo, desde dónde filmó la cámara (atrás, delante, lado derecho/izquierdo + giro fino) y si el jugador es zurdo.
   «Detectar pose y replicar» corre MediaPipe Pose Landmarker (full) cuadro a cuadro en el navegador (GPU, o CPU si no hay).
2. **Video y modelo lado a lado y sincronizados**: el video manda el reloj; play/pausa, cuadro a cuadro, velocidad 0,1×–1×,
   repetir el tramo, barra de tiempo. Esqueleto 2D dibujado sobre el video y puntos 3D detectados (naranja) sobre el modelo.
   Capas: maniquí, anatomía BodyParts3D, jugador vestido, raqueta (sigue a la mano, con el agarre ilustrativo). Vistas 3D centradas
   en el cuerpo. Botones con los golpes candidatos (picos de velocidad de la muñeca derecha respecto a la cadera) que fijan el tramo.
3. **Retargeting** (`src/retarget.js`): ejes MediaPipe → simulador, relleno de puntos con visibilidad < 0,3, suavizado gaussiano
   (deslizador), escala al modelo (mediana de muslos, piernas, brazos y antebrazos), inversa analítica por cuadro a los grados de
   libertad del esqueleto (pelvis, tronco, brazos con rotación, mano, caderas, rodillas por polo de rodilla, pies y talón, cabeza),
   desenvolver ángulos y cinemática directa. `src/esqueleto.js` acepta `poloDer`/`poloIzq` (solo si se pasan; el drive no cambia).
4. **Calidad a la vista**: % de cuadros con pose, error angular de dirección de los segmentos (mediana y p90) y error de
   posición; aclaración de que eso mide el ajuste a MediaPipe, no la exactitud frente a la realidad. Aviso fijo ámbar: pose
   aproximada de una sola cámara, raqueta no detectada, sin desplazamiento por la pista, pies apoyados en cada cuadro.
   Si un punto nunca se ve con claridad en el tramo (por ejemplo las piernas fuera del cuadro en un primer plano), se usa lo que
   adivina MediaPipe y se avisa en rojo qué partes son adivinadas (antes el tramo fallaba sin avisar).
5. **Exportar** la captura en el formato `bio3d-captura/1` (`docs/FORMATO_CAPTURA.md`), con `t_impacto` ESTIMADO (pico de
   velocidad de la muñeca); se puede cargar en la pestaña Comparar de `index.html` (`herramientas/prueba_exportar_v10.py`).
6. **Servidor local** `servidor.py` (adaptado del de `tenis_vision` v0.2) + `iniciar_windows.bat` / `iniciar_mac_linux.sh`:
   baja los enlaces con yt-dlp a una carpeta temporal que se borra al cerrarlo; soporta rangos HTTP (206) para que Chrome pueda
   saltar dentro del video (sin eso todos los cuadros salían iguales); mensaje claro en español si Instagram pide sesión o la
   publicación es privada; arreglado un fallo del registro con respuestas 404.
7. **MediaPipe local** (`vendor/tasks-vision/` 1.2.3 y `modelos/pose_landmarker_full.task`, Apache 2.0, copiados de tenis_vision):
   funciona sin internet con el servidor; con doble clic (file://) usa el CDN.
8. Pruebas nuevas: `herramientas/prueba_retarget_v10.mjs` (ida y vuelta con poses del propio modelo, 3 golpes × 3 cámaras × zurdo)
   y `herramientas/prueba_desde_video_v10.py` (navegador real: enlace, archivo o Instagram; capturas y JSON en `docs/`).

## v0.9 · 01-12-2026 — otros golpes: revés a dos manos, revés a una mano (liftado y cortado) y saque
Pedido de Martín: «trabaja en los simuladores 3d ya para otros golpeos y no solo el de derecha (drive)».
El drive no cambia: huella md5 de sus 96 combinaciones idéntica a la v0.8 (`herramientas/huella_drive.mjs`).

1. **Selector «Golpe»** con 4 golpes (el drive sigue por defecto). Cada golpe funciona con maniquí, anatomía BodyParts3D,
   jugador vestido, raqueta y agarre, panel de vídeo local, fantasma naranja y «Qué cambió». Parámetro de URL `golpe=`.
   Aviso fijo bajo la fase (`#avisoGolpe`) con lo que tiene fuente y lo que es **aproximado, sin fuente**.
2. **Motor genérico** `src/golpe_generico.js` (`motor: "generico"` en el JSON). `golpe.js` del drive no se tocó. Pasos: pies
   fijos → ángulos geométricos publicados → pelvis (reparto entre los pies ilustrativo + altura que da la flexión de rodilla del
   cuadro, con fuente si la hay; talón trasero levantado en el cortado, ilustrativo) → brazo de la raqueta por ajuste hacia el
   objetivo de raqueta (punto de impacto publicado o ilustrativo), sin mover los DOF con fuente, con continuidad entre cuadros y
   sin penetración → pendiente de la raqueta (si hay dato) → cuadros auxiliares de física si hace falta → comprobaciones.
   Comprobaciones físicas: piernas y pies, base de apoyo, suelo, penetración (raqueta y antebrazos vs tronco, pelvis, cabeza,
   muslos), codos y rodillas (Soucie 2011), cadera (Roaas), torsión rodilla–pie, mano izquierda en el mango (dos manos) y
   «sin saltos de la raqueta» (≤ 70 m/s, tope ilustrativo).
3. **Revés a dos manos** (`datos/golpes/tenis_reves_dos_manos.json`): cruzado/paralelo. Hombros y caderas al fin del backswing
   (Reid y Elliott 2002, vía Genevois 2015) y al impacto (derivado: backswing − giro publicado); punto de impacto 0,40 m delante y
   0,70 m al lado (punto de medida SUPUESTO: centro de la pelvis). Mano izquierda en el mango por IK (`src/esqueleto.js`,
   `manoIzqEnMango`), dedos de las dos manos cerrados en el jugador vestido. Brazos ilustrativos.
4. **Revés a una mano** (`tenis_reves_una_mano.json`): liftado/plano (Reid y Elliott 2002; Elliott 1989) y cortado a bola baja
   y alta (Elliott y Christmass 1993/1995) × cruzado/paralelo. Codo ≈16°/≈10°, muñeca ≈23° (Blackwell y Cole 1994), duración del
   swing 0,13/0,14 s, pendiente ≈44,6° en el paralelo liftado (derivada), cortado: tronco, rodilla delantera, hombro 3D, cara,
   altura de la bola y trayectoria −25°/+16°. En el cortado, «Paralelo» no cambia el cuerpo (la fuente no lo separó): se avisa.
5. **Saque plano sin salto** (`tenis_saque.json`): foot-back/foot-up (Reid, Elliott y Alderson 2008). MER a −0,090 s con
   abducción 101°, ER 172°, codo 104°, muñeca 66° (Fleisig 2003 vía Kovacs 2011); al contacto codo 20°, muñeca 15° (signo dudoso),
   rodilla delantera 24°, hombros 48° (definición INTERPRETADA); bola lanzada por la mano izquierda y salida a 50,8 m/s; EMG por
   fase (%CVM de Kovacs 2011) con regla de niveles declarada; brillos de la cadena con los tiempos publicados.
6. **Volea y smash: no activados** (no hay datos suficientes en las fuentes leídas).
7. Interfaz: `marcarOpcionesSinEfecto` también con `solo_si`; «Qué cambió» usa el `por_que` de cada golpe; panel de fuentes
   propio para los golpes nuevos; brillos de la cadena por golpe; vistas `frontal_alto` y `lateral_alto`; supraespinoso e
   infraespinoso en la capa de músculos simplificados (sin malla en BodyParts3D).
8. Pruebas: `herramientas/prueba_golpes_v09.mjs` → `docs/prueba_golpes_v09.txt` (10 combinaciones, 0 fallos físicos);
   `herramientas/captura_golpes_v09.py` → `capturas/v0.9/` y `docs/prueba_navegador_v09.txt`. Fuentes: `docs/fuentes.md`.
   Generador de datos: `herramientas/generar_golpes_v09.py` (+ `golpes_v09_*.py`).
   Corrección en `GolpeGenerico.prepararCurvas`: un grado de libertad ausente en un cuadro clave ya no se arrastra del
   anterior (congelaba el tronco y luego lo hacía girar a ≈1800 °/s); la curva PCHIP usa solo los cuadros con dato. Violetas
   que quedan: saque, hombros ≈480 vs 870 °/s (−42 vs −58 ms) y caderas ≈285 vs 440 °/s; revés a dos manos, pelvis ≈330 vs
   538 °/s. No se fuerzan (cinemática ilustrativa, otra definición). Capturas extra del saque en la MER y tiras de fases:
   `herramientas/captura_saque_fases_v09.py`.
   Huella del drive guardada en `docs/huella_drive_v09.txt` (TOTAL igual a la v0.8). En el zip, las capturas de `capturas/v0.9/`
   van en JPG (calidad 88) para no pasar de 25 MB; los PNG originales quedan en la carpeta de trabajo.

## v0.8 · 30-11-2026 — jugador vestido y panel de video
Pedido de Martín: ver, además del maniquí y la anatomía realista, un tenista con su ropa, y videos de golpes reales.
La biomecánica no cambia (mismo `angulos_referencia.json` v1.6 sin modificar; las 96 combinaciones dan lo mismo que v0.7).

1. **Capa «Jugador vestido»** (`src/jugador.js`, `datos/jugador/jugador_datos.js` ~2 MB, carga bajo demanda con `<script>` para file://).
   - Modelo: Quaternius, *Ultimate Modular Men Pack*, «Casual Character» + pantalón del «Beach Character», CC0 1.0 (Poly Pizza).
     Mismo esqueleto de 62 huesos; el pantalón se re-enlaza a los huesos del primero. Colores: camiseta blanca, short azul marino
     con franjas blancas, zapatillas blancas.
   - Retargeting rígido por segmento con los marcos de `anatomia.js` (`marcos`/`base` ahora exportados): T-pose del modelo →
     marco actual de cada segmento del simulador, escala uniforme a 1,78 m. Columna: Abdomen 30 % y Torso 65 % del giro
     pelvis → tórax. Dedos de la mano derecha cerrados sobre el mango (fijo, estético).
   - `herramientas/preparar_jugador.mjs` (gltf-transform: quita animaciones y piezas que no se usan) genera el archivo de datos.
2. **Panel/capa «Video»** (`src/video.js`): input file local (URL de objeto), «Marcar impacto = este cuadro», escala (cámara
   lenta), espejo, tamaño y opacidad. Sincronía con play/pausa (playbackRate = velocidad × escala), cuadro a cuadro, barra y
   saltos de fase. Clip de ejemplo CC BY-SA 2.5 CO (Coldeportes, Wikimedia Commons), recortado a 7 s y sin audio (176 KB).
   Se descartó un clip CC BY 2.0 de un partido de torneo (Amelia Island, 2008) porque el pedido excluye partidos.
3. Pruebas: `herramientas/probar.py` espera la carga del jugador y del video; nueva `herramientas/prueba_video.py`.
4. **Bug «cambio Efecto/Dirección/Estancia y el movimiento es el mismo»** (feedback de Martín con AOS + cruzado).
   - Diagnóstico (`herramientas/prueba_variantes.mjs` → `docs/prueba_variantes_v08.txt`): los selectores SÍ reconstruyen el golpe.
     Dirección en AOS/DOS: 0,0 cm (Elliott 1989b solo midió ANS; solo cambia la bola). Efecto: cuerpo 0,1–1,9 cm de media; brazo y
     raqueta hasta 26–39 / 34–69 cm, pero solo en los 35 ms antes del impacto (pendiente de Reid 2013 / Elliott y Marsh 1989).
     Estancia: 16–23 cm de media (sí cambia). Empuñadura: brazo y raqueta.
   - Arreglo sin inventar datos: capa «Comparar con la opción anterior» (fantasma naranja con raqueta y trayectoria de la raqueta,
     `src/fantasma.js`), aviso «Qué cambió» con la diferencia medida y el porqué (`src/diferencias.js`), botón «Ver dónde cambia más»,
     opciones marcadas «(en esta estancia solo cambia la bola)». Al cambiar un selector se crea un Golpe nuevo y el anterior queda de fantasma.
   - Parámetro de URL `comparar=grupo:valor`. Capturas lado a lado `v08_10`–`v08_12` (`herramientas/captura_comparacion.py`).
5. **Raqueta realista y agarre** (`src/escena.js`, `src/esqueleto.js`, `src/jugador.js`): raqueta de 68,5 cm con cabeza ovalada
   extruida, cordaje 16×19, garganta abierta, mango octogonal con cinta y tapón. El eje del mango va 3 cm hacia la palma
   (`DIM.raqueta.palma`); puño del maniquí; dedos del jugador vestido cerrados sobre el mango por búsqueda geométrica
   (`Jugador.resolverAgarre`). La prueba de las 96 combinaciones da idéntico a v0.7. La relación mano–cara no cambia con la
   empuñadura (límite declarado en README y en Fuentes).
6. Capturas `capturas/v08_*`; las de v0.7 pasan a `capturas/v0.7/`. Pruebas: `docs/prueba_v08_resultado.txt` (96 combinaciones),
   `docs/prueba_variantes_v08.txt`, `docs/prueba_video_v08.txt`.

## v0.7 · 30-11-2026 — sexta revisión de Biomecánica aplicada
Fuente: `revision_simulador_3d_2026-11-30.md`, «6.ª revisión», y la tabla v1.6 (99 filas), recargada sin modificarla.

1. **Cadera de Elliott en el backswing del ANS (v0.6: 32,5°, z −2,12 → v0.7: 52,7°, z −0,28).**
   - Ángulo geométrico nuevo `incl_sagital_pista` (vector caderas→hombros en el plano vertical de la dirección del golpe) con z
     frente a Elliott 1989b Gm −9,7 ± 5,7 en el fin del backswing; y `incl_lateral_pista` (plano frontal de la pista).
   - `tronco_flex` del fin del backswing pasa a ser un grado de libertad ILUSTRATIVO del optimizador (rejilla −20…30°, afinada).
   - Inclinación lateral de la pista ≤ ±15° (ilustrativo) en toda la animación: en el backswing dentro del optimizador; en los
     demás cuadros clave, `Golpe.limitarLateralTronco()` reduce `tronco_incl` en pasos de 0,5° si hace falta.
   - Al impacto: siempre ámbar («signo dudoso»), ventana ilustrativa 1,3–11,3°.
2. **Abducción de cadera de Martin (AOS z +2,87 → +1,25; DOS +2,96 → +1,76).**
   - El pie derecho ya no barre el suelo: del inicio al impacto gira sobre la bola levantando el talón y su dirección sigue a la
     rodilla solo lo que deja el tobillo ≤ 3 cm (ilustrativo); después del impacto gira con la pelvis. Ancho casi constante
     (≤ 2,4 cm de variación; v0.6 hasta 105 cm).
   - Rodilla derecha: polo de la IK = frente de la FK con la torsión rodilla–pie limitada a 30° (ilustrativo, corregido de forma
     iterativa); rotación efectiva de la cadera medida (`M.efectivo.cadera_der_rot`).
   - Dirección del pie por estancia (`apertura_pie`, ilustrativa) elegida con `herramientas/elegir_apertura_pie.mjs`: ANS 30°,
     AOS 25°, DOS 55° hacia la red. Abrir el pie EMPEORA las z de Martin; se dice así.
   - Estrechar: solo si la abducción máx. pasa de Martin + 2 DE (hasta Choi − 1 DE, 63 cm) o si las piernas no llegan. No hizo falta.
   - Físicas nuevas: tobillo derecho ≤ 3 cm (inicio → impacto) y Roaas y Andersson 1982 (extensión ≤ 35°, abducción ≤ 55°).
   - Tabla 2 de Martin 2020 (máximos, mínimos y rangos de flexión, abducción y rotación) en la ventana de apoyo: con z en AOS/DOS,
     violeta en ANS; cadera después del impacto en gris. Los máximos de Martin se comparan ahora con la ventana de apoyo.
3. **Filas del brazo de Elliott:** solo topspin y plano (`solo_efecto` en refs y restricciones, `poses_solo_efecto` en la variante).
   En globo y slice pasan a violeta y no fijan la pose: la pendiente llega en las 96 combinaciones (v0.6: 8 no llegaban).
4. **Talón:** el giro/barrido del talón no tiene fuente → gris, con el desplazamiento del tobillo.
5. **Ancho AOS:** resuelto por el punto 2 (79,2 cm, Choi z +0,44, violeta).
6. **Muñeca:** convención de Pedro 2022 (flexión +, extensión −; `signo_modelo`). Con Elliott, «ángulo incluido 3D (Elliott)»
   convertido (−33,3 ± 5,7 / −21,9 ± 5,2). Etiqueta y z salen siempre de la misma magnitud (`usar_geom` + `geom_signo` se muestran
   en todos los instantes).

**Herramientas:** `herramientas/prueba_v07.mjs` (recuento separado con físicos y ámbar de signo dudoso, sondas por combinación) →
`docs/prueba_v07_resultado.txt`; `herramientas/sonda_v07.mjs` → `docs/sondas_v07/`; `herramientas/elegir_apertura_pie.mjs` →
`docs/apertura_pie_v07.txt`. Capturas v0.6 en `capturas/v0.6/`; nuevas `capturas/v07_*`.

**Resultado (96 combinaciones):** físicos 0 · rojos 0 · ámbar con z 224 · ámbar signo dudoso 96 · ajustes 0 · violeta 712 · sin DE
272 · grises 640 · verdes 648.

**Lo que no queda bien (ver README, «Límites de la v0.7»):** tobillo (3 cm) y lateral del tronco (15°) quedan justo en sus límites
ilustrativos; la flexión propia del tronco del ANS sube a 15°; mínimos de Martin en AOS en ámbar (abducción mín. z +1,97); distancia
lateral bola–pie en AOS 173 cm (fuera del rango observado de Caprioli); la dirección del pie y la torsión de 30° son ilustrativas.

## v0.6 · 30-11-2026 — quinta revisión de Biomecánica aplicada
Fuente: `revision_simulador_3d_2026-11-30.md`, «Quinta revisión (v0.5)», sondas de `revision_v05/` y la tabla v1.5 (80 filas), sin
modificarla.

**Errores de la v0.5 corregidos (los encontró Biomecánica con sondas; el panel no los veía):**
- La pelvis salía de la base de apoyo en el ANS (x +0,26 con los pies entre −0,43 y −0,03) y barría 0,55 m; la cadera derecha
  llegaba a ≈9,6 m/s. Causa: el FK anclado al tobillo derecho con ángulos interpolados, y los cuadros intermedios ajustados con la
  raíz libre. Ahora la raíz es la pelvis (posición optimizada dentro de la base) y la pierna derecha se resuelve por IK.
- Bache de la rodilla derecha (52 → 81 → 46°) y caída de la pelvis (0,80 → 0,50 m): ahora la rodilla se extiende de forma monótona
  (re-flexión máxima 0,001°) y la pelvis sigue una curva suave.
- Rodilla de las abiertas por encima del máximo de Martin en la animación (AOS 83°, DOS 92°): ahora se compara el máximo de toda la
  animación y nunca pasa de máximo + 1 DE (AOS 69,9°, DOS 85,5°).

**Cambios:**
- Físicas nuevas, cuadro a cuadro: pelvis dentro de la base (margen 2 cm, ilustrativo), las dos piernas llegan, rodilla derecha
  monótona del backswing al impacto.
- `esqueleto.js`: modo raíz (`opts.raiz`) con IK de la pierna derecha y ángulos efectivos (`M.efectivo`), exceso de alcance de las
  dos piernas, antepié izquierdo ilustrativo (`opts.antepieIzq`) y DOF nuevo `muneca_der_desv` (+ radial; signo comprobado).
- `golpe.js`: optimizador Σz² sobre la posición de la pelvis (rejilla dentro de la base) con talón; límites ±1 DE y, si no hay
  solución, compromiso por mínimos cuadrados con la z real; tabla de la raíz a 240 Hz (`raizEn`); `estado()` devuelve los ángulos
  efectivos de la pierna derecha. Se quitaron `ajustarIntermedios` y el codo móvil.
- Abiertas: rodilla y flexión de cadera de Martin hasta +1 DE (topes duros sobre toda la animación); abducción máxima de cadera de
  Martin como fila nueva (tope blando); rodilla al impacto verde dentro del rango publicado y ámbar fuera; estrechar solo hasta
  2 DE de Choi (≈22 cm, naranja, con su z), luego antepié y luego más (marcado). En las 96 combinaciones no hizo falta.
- Empuñadura Elliott: hombro (tronco–brazo), codo y muñeca de Elliott 1989b Gm con sus DE (tabla v1.5) en el fin del backswing y en
  el impacto; el hombro se ajusta con la abducción y, si no basta, con la flexión. Pedro 2022 pasa a violeta en las filas del brazo.
  Se quitaron `CODO_E89_GM` y `extras_sin_de`.
- Pendiente de la raqueta: solo DOF sin dato (pronación y desviación radial del pre-impacto; si no basta, abducción de hombro del
  pre-impacto). El codo queda en la media de su fila.
- Estados: gris (ilustrativo, derivado o sin dato; una línea por pose, no cuenta) y naranja (ajuste por alcance, aparte); ámbar solo
  para 1 < |z| ≤ 2 o fuera de un rango publicado.
- Pelvis: velocidad pico de la cadera derecha (violeta: Landlinger 2010a, Pedro 2026) y pelvis que no retrocede (azul). Se quitó el
  avance 0,05–0,16 m.
- Prueba `herramientas/prueba_v06.mjs` y sonda `herramientas/sonda_v06.mjs`; resultados en `docs/prueba_v06_resultado.txt` y
  `docs/sondas_v06/`. Capturas v0.5 en `capturas/v0.5/`; nuevas `capturas/v06_*`.

**Lo que no queda bien (ver README, «Límites de la v0.6»):** cadera tronco–muslo de Elliott en el backswing del ANS z −2,1 (rojo);
abducción máxima de cadera de Martin en AOS z +2,9 y DOS z +3,0 (rojo); pendiente no alcanzada en 8 combinaciones con empuñadura
Elliott (globo y slice).

## v0.5 · 30-11-2026 — cuarta revisión de Biomecánica aplicada
Fuente: `revision_simulador_3d_2026-11-30.md`, «Cuarta revisión (v0.4)», y la tabla v1.4 (77 filas), sin modificarla.

1. **Conjunto activo por estancia.**
   - ANS: Pedro 2022 (tren superior) + Elliott 1989b **grupo Gm** (piernas y cadera). Las celdas «Gm · Gs» se leen de la tabla y
     se toma solo Gm, sin mezclar grupos.
   - AOS/DOS: Pedro 2022 + Martin 2020/2021 de esa estancia. Pedro 2022 pasa a ser activo también en DOS.
   - El JSON trae `estancia.conjunto_activo.objetivos`.
2. **Optimizador Σz²** (`Golpe.resolverApoyo`).
   - Elige rodilla derecha, cadera derecha y talón en el fin del backswing y en el impacto, con cada fila dentro de ±1 DE.
   - Minimiza Σz² (incluida la z de la rodilla izquierda de la IK) y cumple las físicas: cadera izquierda a ≤ 0,855 m de su marca
     del fin del backswing al impacto.
   - Solo si no llega, estrecha la estancia: búsqueda gruesa de 5 cm y fina de 1 cm.
   - Se quitaron las restricciones duras `angulo_geom` de la cadera de Elliott y el tope ilustrativo de +15° de las abiertas.
3. **Duras = solo físicas** (`comprobarFisicas`): pie derecho con los metatarsianos fijos, pie izquierdo en su marca, sin
   atravesar el suelo, y raqueta y brazo con su cinemática.
   - Corrección: el pie derecho giraba sobre la marca del tobillo y la punta se arrastraba hasta 196 mm. Ahora gira sobre la bola
     del pie, con el pivote fijo (`pies.pivDer`, `M.pivoteDer`).
4. **Abiertas.**
   - Rodilla derecha máxima de Martin 2021: 70 ± 6 (AOS, tope 76°) y 86 ± 7 (DOS, tope 93°).
   - Cadera de Martin 2020: 58 ± 9 (tope 67°) y 68 ± 8 (tope 76°).
   - Impacto: ámbar entre el mínimo y el máximo del apoyo.
   - Aviso en el panel: «Martin usa carrera previa y bola fija: no se compara con Elliott».
5. **Western:** se quitó el límite de +51 cm. La altura queda como objetivo ≥ +6 cm (sin DE) y el +51 como insignia de comparación.
6. **Pendiente de la raqueta = objetivo sin DE.**
   - Si el brazo del pre-impacto no basta, el codo al impacto se mueve dentro de ±1 DE: 34,4–48,2° con Elliott Gm y
     66,3 ± 18,9° con Pedro.
   - Insignia: «≈70° en Takahashi 1996, sin DE; empuñadura y codo no informados» (igual para ≈20° y ≈40°).
7. **Empuñadura Elliott = tren superior de Elliott Gm.**
   - Codo 41,3 ± 6,9° (2,42 ± 0,12 rad, DE de la 4.ª revisión) y línea de hombros al impacto −6,9 ± 4,0°.
   - Filas de brazo de Pedro en violeta. Hombro (47,6°) y muñeca (21,9°) de Elliott Gm, como insignias sin DE.
8. **Colores por z**, solo con filas del mismo estudio y grupo:
   - verde |z| ≤ 1, ámbar 1 < |z| ≤ 2, rojo |z| > 2.
   - Violeta = otro estudio o población; azul = sin DE.
   - El panel muestra valor, media ± DE y z; las etiquetas 3D también muestran z.
   - La abducción de hombro al impacto del DOS (ilustrativa, bajada para el bolsillo) se compara con Pedro como insignia violeta.
9. **Fallo visual corregido:** las etiquetas 3D de «Ángulos en vivo» recibían la clase `comp`, que chocaba con la tabla `.comp`
   (`width:100%`) y dibujaba bandas oscuras en el slice defensivo. Las clases nuevas son `z-verde`, `z-ambar`, `z-rojo`, `violeta`
   y `sinde`, y la tabla pasa a `.tabla-comp`.
10. **Prueba y entrega.**
    - Nueva prueba `herramientas/prueba_v05.mjs` (cuenta por separado rojos, ámbar, violeta y sin DE); resultado en
      `docs/prueba_v05_resultado.txt`.
    - Parámetro de URL `foco=<id>`.
    - Capturas `capturas/v05_*.png`; las de la v0.4 pasan a `capturas/v0.4/`.
11. **Resultado de las 96 combinaciones.**
    - Comprobaciones: 0 rojos, 688 ámbar, 256 violeta, 320 sin DE.
    - Filas de ángulos: 0 rojos, 904 violeta, 648 sin DE.
    - Físicas: 0 fallos. Pendiente no alcanzada: 18 (Elliott en topspin y globo; Eastern en globo).

## v0.4 · 30-11-2026 — tercera revisión de Biomecánica aplicada
Fuente: `revision_simulador_3d_2026-11-30.md`, «Tercera revisión (v0.3)», y la tabla v1.3 (75 filas), sin modificarla.

1. **Neutra (ANS):** pie izquierdo DELANTE del derecho (pies alineados en perpendicular a la red, Caprioli 2025), desfase lateral 15 cm
   (0–15 ilustrativo): marca (−0,10; 0,12) m. Antes estaba 0,45 m al lado (semiabierta).
2. **Sin arrastre:** se quitó el DOF `pelvis_avance` (trasladaba todo el cuerpo con el pie derecho). La punta del pie derecho queda
   fija; el talón sube 3–8° (ilustrativo). El avance de la pelvis se mide y se compara con 0,05–0,16 m en ámbar.
3. **Duras:** Pedro 2022 (tronco, pelvis, separación, brazo), pendiente y cara, y físicas (pie plantado, sin arrastre, sin flotar,
   comprobado cada 0,02 s del fin del backswing al impacto). Rodilla y cadera de Elliott 1989b solo en ANS (`solo_estancia`).
4. **Abiertas:** pies paralelos a la línea de fondo a 74,2 cm (objetivo blando, Choi y Kim 2005). Cadera del fin del backswing con
   Martin 2020 de la estancia (58° AOS, 68° DOS). Si la pierna no llega: primero bajar la pelvis (rodilla derecha, tope ilustrativo
   +15°), después estrechar («ajuste por alcance: X cm», ámbar). Rodilla izquierda: «sin dato verificado».
5. **Lateral:** insignia «comparación con aficionados (Caprioli 2025)» con Δ, nunca rojo. Abierta: 128,7 ± 18,8 cm y rango observado 78,8–160,6.
6. **Ancho:** solo comparación (Choi y Kim 2005, solo resumen); se quitó el «≥63 cm» de la neutra; la etiqueta dice tobillo–tobillo.
7. **Altura:** Pedro y Western +6 a +51 cm con rojo; codo de Elliott «≈ altura de cadera, condición del protocolo, sin DE» e Eastern
   −4 cm (sin DE ni n) como insignias; defensivo ±10 cm ilustrativo (ámbar).
8. **Punto delante del pie:** se juzga solo en ANS; en las abiertas, ámbar.
9. **Regla de población:** cada comprobación lleva su población; rojo solo con la misma población/protocolo y DE o rango publicados;
   si no, insignia con Δ; lo ilustrativo nunca en rojo. También en la pestaña Ángulos (Elliott fuera de ANS y Pedro 2022 en el slice
   y el defensivo = comparación; tronco ±5° ilustrativo = ámbar). La prueba cuenta rojos y comparaciones por separado.
10. **Perillas en su media:** abducción 25°, rotación 1°, tronco −10°, inclinación lateral 8° (ámbar, sin dato).
11. **Errores corregidos:** el TypeError de `golpe.js:168` desaparece con el nuevo solver (no hay bucle `dx` ni mínimo de 15 cm); se
    eliminó `cache_talon_pelvis` (no incluía las marcas de los pies): el apoyo se resuelve al vuelo en ~40 ms.
- Cuadros intermedios ilustrativos (swing medio, pre-impacto): su cadera y rodilla derechas se ajustan para que el pie izquierdo siga plantado.
- Nueva vista «Pies». Nuevo módulo `src/angulos_vivo.js` (cálculo de ángulos sin DOM, lo usan la interfaz y la prueba).
- Nueva prueba `herramientas/prueba_v04.mjs` (reemplaza a `prueba_v03.mjs`); resultado en `docs/prueba_v04_resultado.txt`.
- Resultado: 52 rojos y 192 comparaciones en las 96 combinaciones; la ANS no queda en verde sin arrastre (ver README, «Límites de la v0.4»).
- Capturas nuevas `capturas/v04_*.png`; las de la v0.3 pasan a `capturas/v0.3/`.


## v0.3 · 30-11-2026 — segunda revisión de Biomecánica aplicada
Fuente: `revision_simulador_3d_2026-11-30.md`, sección «Revisión v0.2 (segunda vuelta)», y la tabla v1.2 (75 filas), sin modificarla.

1. **Jerarquía de restricciones.** Duras: hombros, separación y pelvis (Pedro 2022), rodilla y cadera derechas (Elliott 1989b),
   brazo, pendiente y cara de la raqueta. Blandas (tolerancia = DE): rodilla izquierda, inclinación del tronco, punto delante del
   pie, distancia lateral, altura, ancho de la estancia, abducción de cadera. Calculadas (solo se muestran): avance de la pelvis y
   talón derecho. Orden: duras → pies por el ancho → talón + pelvis hasta la rodilla izquierda → comprobación de blandas. Ningún pie
   se mueve solo por una blanda (solo hay corrimiento lateral si la pierna izquierda no llega al suelo). Semáforo verde/ámbar/rojo por
   tolerancia en el panel «Comprobaciones» (plegable) y en la pestaña Ángulos.
2. **Rodilla izquierda** 44 ± 15° (backswing) y 30 ± 9° (≤39°, impacto). Nuevo DOF **talón derecho** (3–8°, pivote en los
   metatarsianos; dirección: Seeley 2011 doi:10.1080/14763141.2011.629305, Choi y Kim 2005 doi:10.5103/kjsb.2005.15.3.161; grados ilustrativos).
3. Nuevo DOF **avance de la pelvis** 0,05–0,16 m hacia la red entre el backswing y el impacto, ámbar «derivado» (Landlinger 2010a
   PMC3761808; Pedro 2026 Fig. 3 doi:10.3390/s26072244). El pie derecho se arrastra con el cuerpo.
4. **Pie izquierdo:** se deshizo el corrimiento lateral de ≈45 cm; solo queda el retroceso necesario (10 cm en neutra). Ancho abierta
   74,2 ± 11,2 cm (Choi y Kim 2005); neutra «sin dato verificado», ≥63 cm ilustrativo.
5. **Punto delante del pie** (blanda): ventana −0,32 a +0,26 m; +0,26 = aproximación (Elliott & Marsh 1989); Caprioli 2024
   (doi:10.5220/0013073100003828) −0,09 ± 0,23 m en drives parados de aficionados. Se mide desde la punta del pie izquierdo.
6. **Paralelo:** se quitó el 0,09 m; solo la diferencia relativa (+17 cm respecto al pie, +14 cm respecto al hombro, Elliott 1989b,
   ±5 cm ilustrativo). El +14 cm respecto al hombro no se modela.
7. **Altura del impacto:** el +28 cm ya no es referencia. Ventana +6 a +51 cm (Pedro / ataque); Eastern ≈ −4 ± 10 (ilustrativo);
   codo de Elliott ≈ altura de cadera (±10, ilustrativo).
8. **Distancia lateral:** banda 79,3–120,3 cm (Caprioli 2025) × 1,78/1,73 en neutra.
9. **Tronco** +5 ± 5°, sigue en ámbar. 10. **Abducción de cadera** 4,5°: sin cambio.
- Slice defensivo: rodilla izquierda «sin dato verificado»; altura en ventana ilustrativa −10 a +10 cm (antes +37; ahora ≈1 cm,
  ajustando la abducción ilustrativa del hombro y sin romper la pendiente dura: −17,8° vs −19,5°).
- El cálculo de talón y pelvis se precalcula al construir (`cache_talon_pelvis`). Nueva prueba numérica `herramientas/prueba_v03.mjs`.
- Lo que queda en rojo o ámbar: ver README, «Límites de la v0.3».
- Capturas nuevas `capturas/v03_*.png`; las de la v0.2 pasan a `capturas/v0.2/`.


## v0.2 · 30-11-2026 — revisión de Biomecánica aplicada
Fuente: `/workspace/biomecanica/deporte/tenis_drive/revision_simulador_3d_2026-11-30.md` y la tabla v1.1 (70 filas), sin modificarla.

1. **Pelvis al impacto** +2,8° abierta: se mantiene (convención de Pedro 2022). Nueva fila «Línea de caderas» en el panel y el rango de
   la línea de hombros al impacto: 7–9° cerrados (Elliott 1989b) → +8,5° inside-out → +19,3° cruzado (Pedro 2022). Nota vieja de «fig01 ≈36°» quitada.
2. **Rodilla derecha** 50→56,5° (fin del backswing) y 40→46,2° (impacto), con fuente (Elliott 1989b); rango 20–47° al impacto.
3. **Rodilla izquierda**: objetivos ≈44°/≈30° (Elliott 1989b) para colocar el pie izquierdo; el panel muestra objetivo vs. modelo.
4. **Cadera derecha tronco–muslo** 56° / 28° (Elliott 1989b): la flexión de cadera del modelo se ajusta sola (restricción `angulo_geom`).
   El panel ya no compara con el 53° de Martin 2020; ese máximo en el apoyo queda como referencia aparte, sin juicio.
5. **Cadera derecha al impacto**: abducción 15→4,5° (≈0–9°) y rotación externa 5→12° (Pedro 2026, confianza baja-media).
6. **Inclinación del tronco** 18/22° → −10° (atrás) / +5° (adelante) (Elliott 1989b), en ámbar.
7. **Punto de impacto**: se mueve solo la marca del pie izquierdo → 0,26 m delante del pie (antes 0,02 m). Nueva variante
   **Dirección** (cruzado / paralelo): el paralelo va 17 cm más atrás (solo en topspin; otros efectos «sin dato»).
8. **Distancia lateral** 84,7 ± 16,4 cm (neutra) y 128,7 ± 18,8 cm (abierta), solo aficionados; élite «sin dato».
9. **Altura +28 cm**: la referencia no cambia (el modelo ahora da ≈+42 cm, ver README «Límites»).
10. **Slice defensivo en abierta**: punto de impacto «sin dato verificado».
11. **Ámbar**: tobillo (nueva fila, derivada por IK), rodilla en preparación/terminación, tren superior del defensivo, sidespin,
    bola pesada. La terminación usa **«elevación del húmero» ≈90°** (nueva fila; antes se mostraba como flexión de hombro).
12. **Músculos**: aviso «sin EMG propio del slice ni del defensivo»; en la terminación, resumen de los músculos en gris (sin dato).
    Codo al impacto con dos fuentes (≈40° Elliott 1989b / 66,3° Pedro 2022), y la opción «Codo según Elliott 1989b» en Empuñadura.
    Los deltoides anterior y posterior (opcional) no se añadieron.
- Las referencias del panel muestran el DOI; filas «Otra fuente» para Elliott 1989b, Pedro 2026 y Martin 2021.
- «Dentro/fuera de media ± DE» solo se juzga en el cuadro clave de la referencia.
- Formato: `restricciones` (angulo_geom), `objetivos_ik`, variante `direccion`, y en `angulos`: `extras`, `rango_texto`, `rango`,
  `fila_por_estancia`, `dof: "@geom" | "@ninguno"`. Documentado en `docs/FORMATO_GOLPES.md`.
- Capturas nuevas `capturas/v02_*.png`; las de la v0.1 pasan a `capturas/v0.1/`.

## v0.1 · 29-11-2026
Primera versión: maniquí, anatomía BodyParts3D, línea de tiempo, capas, variantes de efecto/estancia/empuñadura y comparación con capturas de MediaPipe.
