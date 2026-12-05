# Fuentes de los golpes nuevos (v0.9)

Generado desde `datos/referencias/tenis_*_refs.json` (no editar a mano: `python3 herramientas/generar_golpes_v09.py` y este bloque).
Regla: cada número con fuente sale de un artículo revisado por pares (o de una revisión de acceso abierto que lo cita, marcado «vía …»). Lo demás es **ilustrativo** (ámbar en la interfaz) o **derivado** (cuenta con números publicados, explicada). Las definiciones que no coinciden exactamente con las del modelo están marcadas **INTERPRETADA**.

La tabla del drive (`/workspace/biomecanica/deporte/tenis_drive/angulos_referencia.json`) no se modificó.

## Revés a dos manos

Estado: **parcial**. Revés a dos manos: tronco y caderas (fin del backswing y giro hasta el impacto) y punto de impacto con fuente (Reid y Elliott 2002, vía Genevois 2015). Brazos, piernas, tiempos de las fases, pendiente y cara de la raqueta: **aproximado, sin fuente** (ámbar).

### Referencias
- **reid_elliott2002** — Reid M, Elliott B. The one- and two-handed backhands in tennis. Sports Biomech. 2002;1(1):47-68. doi:10.1080/14763140208522786 · https://pubmed.ncbi.nlm.nih.gov/14658135/ _(acceso: resumen (PubMed) + tablas 1–2 citadas en Genevois 2015 + texto del artículo (duración del swing))_
- **genevois2015** — Genevois C, Reid M, Rogowski I, Crespo M. Performance factors related to the different tennis backhand groundstrokes: a review. J Sports Sci Med. 2015;14(1):194-202. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: texto completo (acceso abierto); copia local en docs/fuentes_v09/genevois2015_review.txt)_
- **stepien2011** — Stępień A, Bober T, Zawadzki J. The kinematics of trunk and upper extremities in one-handed and two-handed backhand stroke. J Hum Kinet. 2011;30:37-47. doi:10.2478/v10078-011-0071-4 · https://pmc.ncbi.nlm.nih.gov/articles/PMC3588639/ _(acceso: texto completo; valores de separación citados en Genevois 2015)_
- **akutagawa2005** — Akutagawa S, Kojima T. Trunk rotation torques through the hip joints during the one- and two-handed backhand tennis strokes. J Sports Sci. 2005;23(8):781-793. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: citado en Genevois 2015 (no leído directamente))_
- **fanchiang2013** — Fanchiang HC, Finch A, Ariel G. Effects of one and two handed tennis backhands hit with varied power levels on torso rotation. Proceedings XXXI ISBS, Taipei 2013. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: citado en Genevois 2015 (actas; no leído directamente))_
- **soucie2011** — Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for comparison studies. Haemophilia. 2011;17(3):500-507. doi:10.1111/j.1365-2516.2010.02399.x · https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html _(acceso: tabla de valores de referencia del CDC (hombres 20–44 años))_

### Filas usadas

| id | segmento | evento | variante | valor | fuente | definición / nota |
|---|---|---|---|---|---|---|
| r2_hombros_bs_cc | Línea de hombros | fin del backswing | revés a dos manos, cruzado, plano | 79.5 ± 11.5 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Reid y Elliott 2002, tabla 1, vía Genevois 2015 (tabla 1). 12 jugadores DH. |
| r2_hombros_bs_dl | Línea de hombros | fin del backswing | revés a dos manos, paralelo, plano | 87.2 ± 9.5 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Reid y Elliott 2002, tabla 1, vía Genevois 2015. |
| r2_caderas_bs_cc | Línea de caderas | fin del backswing | revés a dos manos, cruzado | 58.0 ± 8.8 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Reid y Elliott 2002, vía Genevois 2015 (tabla 1). |
| r2_caderas_bs_dl | Línea de caderas | fin del backswing | revés a dos manos, paralelo | 68.8 ± 10.8 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Reid y Elliott 2002, vía Genevois 2015 (tabla 1). |
| r2_rot_hombros_cc | Línea de hombros | fin del backswing → impacto | revés a dos manos, cruzado | ≈65,3 ° | reid_elliott2002 | Giro de la línea de hombros del fin del backswing al impacto. ≈65,3° (Genevois 2015, tabla 2: diferencia entre el fin del backswing y el impacto de Reid y Elliott 2002). |
| r2_rot_hombros_dl | Línea de hombros | fin del backswing → impacto | revés a dos manos, paralelo | ≈64 ° | reid_elliott2002 | Ídem. ≈64° (Genevois 2015, tabla 2). |
| r2_rot_caderas_cc | Línea de caderas | fin del backswing → impacto | revés a dos manos, cruzado | ≈36,1 ° | reid_elliott2002 | Giro de la línea de caderas del fin del backswing al impacto. ≈36,1° (Genevois 2015, tabla 2). |
| r2_rot_caderas_dl | Línea de caderas | fin del backswing → impacto | revés a dos manos, paralelo | ≈36,6 ° | reid_elliott2002 | Ídem. ≈36,6° (Genevois 2015, tabla 2). |
| r2_impacto_delante | Bola | impacto | revés a dos manos (media de los golpes) | 0.4 m | reid_elliott2002 | Distancia de la bola «por delante» al impacto (resumen de Reid y Elliott 2002). El resumen no dice desde qué punto se mide: el simulador la mide desde el centro de la pelvis (SUPUESTO; desde la punta del pie delantero el brazo derecho no llega con las dos manos en el mango).  |
| r2_impacto_lado | Bola | impacto | revés a dos manos (media de los golpes) | 0.7 m | reid_elliott2002 | Distancia lateral de la bola al cuerpo al impacto (resumen). El simulador la mide desde el centro de la pelvis (SUPUESTO; el resumen no da el punto).  |
| r2_acel_inicio | Raqueta | antes del impacto | revés a dos manos | 0.08 s | reid_elliott2002 | Comienzo de la aceleración horizontal de la raqueta hacia la bola, antes del impacto (resumen).  |
| r2_sep_impacto | Separación hombros–caderas | impacto | revés a dos manos, paralelo (laboratorio) | -6.4 ± 4.3 ° | stepien2011 | Ángulo de caderas − ángulo de hombros al impacto; negativo = los hombros ya pasaron a las caderas (Stępień 2011, tabla 3, vía Genevois 2015). En el simulador se mide como (hombros − caderas) con la convención de Reid y Elliott (+ = girado hacia el revés), que da el mismo signo. Otro estudio y población (entrenadores, bola de espuma): insignia violeta. |
| r2_vel_pelvis | Pelvis | swing hacia delante | revés a dos manos | 538.5 ± 194.8 °/s | akutagawa2005 | Velocidad angular MEDIA de la pelvis durante el swing hacia delante (Akutagawa y Kojima 2005, vía Genevois 2015). Otro estudio y otra definición del swing: insignia violeta. |
| r2_swing_akutagawa | Swing | swing hacia delante | revés a dos manos | 0.4 ± 0.1 s | akutagawa2005 | Duración del swing hacia delante (Akutagawa y Kojima 2005, vía Genevois 2015: «0,5 ± 0,1 y 0,4 ± 0,1 s», revés a una y dos manos). La revisión no define el comienzo del swing.  |

### Sin dato (ilustrativo)
- Brazos (hombro, codo, antebrazo, muñeca): ilustrativos; el hombro lo elige un ajuste para que la bola llegue al punto de impacto publicado.
- Mano izquierda: IK al mango (geometría ilustrativa).
- Piernas: la pelvis se reparte entre los pies y la rodilla se flexiona sin dato.
- Tiempos de la preparación, del backswing y de la terminación.
- Pendiente y cara de la raqueta al impacto.
- Altura del impacto (0,95 m).

## Revés a una mano (liftado/plano y cortado)

Estado: **parcial**. Revés a una mano: tronco y caderas, codo, muñeca, tiempos del swing, punto de impacto (liftado/plano: Reid y Elliott 2002; Elliott 1989) y, en el cortado, tronco, rodilla delantera, hombro, cara, altura de la bola y trayectoria de la raqueta (Elliott y Christmass 1993/1995) con fuente. Hombro (flexión/abducción/rotación), piernas, preparación y terminación: **aproximado, sin fuente** (ámbar). Varias definiciones son INTERPRETADAS (se indica en cada fila).

### Referencias
- **reid_elliott2002** — Reid M, Elliott B. The one- and two-handed backhands in tennis. Sports Biomech. 2002;1(1):47-68. doi:10.1080/14763140208522786 · https://pubmed.ncbi.nlm.nih.gov/14658135/ _(acceso: resumen (PubMed) + tablas 1–2 citadas en Genevois 2015 + texto del artículo (duración del swing))_
- **genevois2015** — Genevois C, Reid M, Rogowski I, Crespo M. Performance factors related to the different tennis backhand groundstrokes: a review. J Sports Sci Med. 2015;14(1):194-202. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: texto completo (acceso abierto); copia local en docs/fuentes_v09/genevois2015_review.txt)_
- **elliott1989_reves** — Elliott BC, Marsh AP, Overheu PR. The topspin backhand drive in tennis: a biomechanical analysis. J Hum Mov Stud. 1989;16(1):1-16. https://www.bisp-surf.de/Record/PU199311068200 _(acceso: resumen (sin DOI); alineación de hombros al fin del backswing citada en Genevois 2015, tabla 1)_
- **elliott_christmass1993** — Elliott B, Christmass M. The backspin backhand drive in tennis to balls of varying height. ISBS Conference Proceedings Archive, 11th International Symposium on Biomechanics in Sports (1993). https://ojs.ub.uni-konstanz.de/cpa/article/view/1737 _(acceso: resumen de actas (los valores numéricos salen de aquí))_
- **elliott_christmass1995** — Elliott B, Christmass M. A comparison of the high and low backspin backhand drives in tennis using different grips. J Sports Sci. 1995;13(2):141-151. doi:10.1080/02640419508732221 · https://doi.org/10.1080/02640419508732221 _(acceso: resumen (alturas de bola: 5,4 cm por debajo y 41,6 cm por encima de la cadera))_
- **blackwell_cole1994** — Blackwell JR, Cole KJ. Wrist kinematics differ in expert and novice tennis players performing the backhand stroke: implications for tennis elbow. J Biomech. 1994;27(5):509-516. doi:10.1016/0021-9290(94)90062-0 · https://pubmed.ncbi.nlm.nih.gov/8027087/ _(acceso: resumen)_
- **wang1998** — Wang LH, Wu H, Su F, Lo K. Kinematics of the upper limb and trunk in tennis players using single handed backhand strokes. Proceedings XVI ISBS, Konstanz 1998. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: citado en Genevois 2015 (actas; no leído directamente))_
- **stepien2011** — Stępień A, Bober T, Zawadzki J. The kinematics of trunk and upper extremities in one-handed and two-handed backhand stroke. J Hum Kinet. 2011;30:37-47. doi:10.2478/v10078-011-0071-4 · https://pmc.ncbi.nlm.nih.gov/articles/PMC3588639/ _(acceso: texto completo; valores de separación citados en Genevois 2015)_
- **akutagawa2005** — Akutagawa S, Kojima T. Trunk rotation torques through the hip joints during the one- and two-handed backhand tennis strokes. J Sports Sci. 2005;23(8):781-793. https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/ _(acceso: citado en Genevois 2015 (no leído directamente))_
- **soucie2011** — Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for comparison studies. Haemophilia. 2011;17(3):500-507. doi:10.1111/j.1365-2516.2010.02399.x · https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html _(acceso: tabla de valores de referencia del CDC (hombres 20–44 años))_

### Filas usadas

| id | segmento | evento | variante | valor | fuente | definición / nota |
|---|---|---|---|---|---|---|
| r1_hombros_bs_cc | Línea de hombros | fin del backswing | revés a una mano, cruzado | 117.2 ± 7.0 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Reid y Elliott 2002, tabla 1, vía Genevois 2015 (tabla 1). Reid y Elliott 2002 midieron golpes cruzados (AC) y paralelos (DL) de fondo, y paralelos liftados (TDL); el simulador usa AC/DL para la variante «liftado/plano». |
| r1_hombros_bs_dl | Línea de hombros | fin del backswing | revés a una mano, paralelo | 120.9 ± 6.8 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Ídem. |
| r1_caderas_bs_cc | Línea de caderas | fin del backswing | revés a una mano, cruzado | 90.1 ± 15.8 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Ídem. |
| r1_caderas_bs_dl | Línea de caderas | fin del backswing | revés a una mano, paralelo | 88.5 ± 9.4 ° | reid_elliott2002 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Ídem. |
| r1_rot_hombros_cc | Línea de hombros | fin del backswing → impacto | revés a una mano, cruzado | ≈51,4 ° | reid_elliott2002 | Giro de la línea de hombros del fin del backswing al impacto. ≈51,4° (Genevois 2015, tabla 2). |
| r1_rot_hombros_dl | Línea de hombros | fin del backswing → impacto | revés a una mano, paralelo | ≈50,3 ° | reid_elliott2002 | Ídem. ≈50,3° (Genevois 2015, tabla 2). |
| r1_rot_caderas_cc | Línea de caderas | fin del backswing → impacto | revés a una mano, cruzado | ≈35,9 ° | reid_elliott2002 | Giro de la línea de caderas del fin del backswing al impacto. ≈35,9° (Genevois 2015, tabla 2). |
| r1_rot_caderas_dl | Línea de caderas | fin del backswing → impacto | revés a una mano, paralelo | ≈30,1 ° | reid_elliott2002 | Ídem. ≈30,1° (Genevois 2015, tabla 2). |
| r1_swing_cc | Swing | fin del backswing → impacto | revés a una mano, cruzado | 0.13 s | reid_elliott2002 | Duración del swing hacia delante (Reid y Elliott 2002, texto).  |
| r1_swing_dl | Swing | fin del backswing → impacto | revés a una mano, paralelo | 0.14 s | reid_elliott2002 | Ídem.  |
| r1_swing_tdl | Swing | fin del backswing → impacto | revés a una mano, paralelo liftado | 0.17 s | reid_elliott2002 | Ídem (TDL).  |
| r1_pendiente_tdl | Raqueta | 0,005 s antes del impacto | revés a una mano, paralelo liftado | ≈44,6 ° | reid_elliott2002 | Pendiente de la trayectoria de la punta de la raqueta: atan(vertical 15,8 / horizontal ≈16 m/s) ≈ 44,6° (DERIVADO de las velocidades publicadas de la punta).  |
| r1_impacto_delante | Bola | impacto | revés a una mano (media) | 0.59 m | reid_elliott2002 | Distancia de la bola «por delante» (resumen). Punto de medida no dado: el simulador mide desde el centro de la pelvis (SUPUESTO).  |
| r1_impacto_lado | Bola | impacto | revés a una mano (media) | 0.75 m | reid_elliott2002 | Distancia lateral (resumen). Punto de medida SUPUESTO: centro de la pelvis.  |
| r1_sep_impacto | Separación hombros–caderas | impacto | revés a una mano, paralelo (laboratorio) | 9.2 ± 7.2 ° | stepien2011 | Caderas − hombros al impacto (Stępień 2011, vía Genevois 2015); en el simulador hombros − caderas con la convención de Reid y Elliott, mismo signo. Otro estudio: insignia violeta. |
| r1_hombros_imp_e89_ac | Línea de hombros | impacto | revés liftado a una mano, cruzado | 54.3 ° | elliott1989_reves | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Elliott, Marsh y Overheu 1989 (resumen). Otro estudio: comparación violeta. |
| r1_hombros_imp_e89_dl | Línea de hombros | impacto | revés liftado a una mano, paralelo | 64.1 ° | elliott1989_reves | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). Ídem. |
| r1_tronco_e89_ac | Tronco | impacto | revés liftado a una mano, cruzado | 77.9 ° | elliott1989_reves | Ángulo del tronco (resumen). INTERPRETADO como inclinación respecto a la horizontal (90° = vertical): inclinación hacia delante = 90 − 77,9 = 12,1°.  |
| r1_tronco_e89_dl | Tronco | impacto | revés liftado a una mano, paralelo | 76.8 ° | elliott1989_reves | Ídem: 90 − 76,8 = 13,2°.  |
| r1_cara_e89_ac | Raqueta | impacto | revés liftado a una mano, cruzado | 4.1 ° | elliott1989_reves | Inclinación de la raqueta (resumen). Signo INTERPRETADO: + = cara cerrada.  |
| r1_cara_e89_dl | Raqueta | impacto | revés liftado a una mano, paralelo | -5.1 ° | elliott1989_reves | Ídem.  |
| r1_codo_imp_top | Codo derecho | impacto | revés liftado a una mano | ≈16 ° | genevois2015 | Ángulo incluido ≈164° (brazo casi recto, sin bloquear) → flexión ≈16° (Genevois 2015, que cita Elliott 1989, Elliott y Christmass 1995 y Reid y Elliott 2002).  |
| r1_codo_imp_slice | Codo derecho | impacto | revés cortado a una mano | ≈10 ° | genevois2015 | Ángulo incluido ≈170° → flexión ≈10° (Genevois 2015).  |
| r1_codo_ext_wang | Codo derecho | swing hacia delante | revés a una mano | 35.3 ± 14.4 ° | wang1998 | Extensión del codo durante la aceleración (Wang 1998, vía Genevois 2015). El simulador pone el codo del fin del backswing en 16 + 35,3 = 51,3° (DERIVADO).  |
| r1_muneca_bc | Muñeca derecha | impacto | revés a una mano, expertos | ≈23 ° | blackwell_cole1994 | Muñeca extendida 0,41 rad ≈ 23° al impacto en expertos (Blackwell y Cole 1994, resumen).  |
| r1s_hombros_bs | Línea de hombros | fin del backswing | revés cortado a una mano | ≈130 ° | elliott_christmass1995 | Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw). ≈130° (Elliott y Christmass 1995, vía Genevois 2015, tabla 1). |
| r1s_tronco_bajo | Tronco | impacto | revés cortado, bola baja | 61 ° | elliott_christmass1993 | Ángulo del tronco (actas). INTERPRETADO respecto a la horizontal: inclinación hacia delante = 29°.  |
| r1s_tronco_alto | Tronco | impacto | revés cortado, bola alta | 67 ° | elliott_christmass1993 | Ídem: 23°.  |
| r1s_rodilla_bajo | Rodilla delantera | impacto | revés cortado, bola baja | 24 ° | elliott_christmass1993 | Ángulo incluido 156° → flexión 24°.  |
| r1s_rodilla_alto | Rodilla delantera | impacto | revés cortado, bola alta | 5 ° | elliott_christmass1993 | Ángulo incluido 175° → flexión 5°.  |
| r1s_hombros_bajo | Línea de hombros | impacto | revés cortado, bola baja | 90 ° | elliott_christmass1993 | Hombros perpendiculares a la red (actas) = 90° con la convención de Reid y Elliott.  |
| r1s_hombros_alto | Línea de hombros | impacto | revés cortado, bola alta | 110 ° | elliott_christmass1993 | 20° más allá de perpendicular (actas) = 110° (INTERPRETADO: más girado hacia el revés).  |
| r1s_hombro3d_bajo | Hombro derecho | impacto | revés cortado, bola baja | 54 ° | elliott_christmass1993 | Ángulo 3D del hombro (actas). INTERPRETADO como ángulo húmero–tronco sin proyectar (geom elev_humero_der).  |
| r1s_hombro3d_alto | Hombro derecho | impacto | revés cortado, bola alta | 60 ° | elliott_christmass1993 | Ídem.  |
| r1s_tray_bajo | Raqueta | llegada al impacto | revés cortado, bola baja | -25 ° | elliott_christmass1993 | Trayectoria de la raqueta hacia la bola (− = bajando).  |
| r1s_tray_alto | Raqueta | llegada al impacto | revés cortado, bola alta | 16 ° | elliott_christmass1993 | Ídem (+ = subiendo).  |
| r1s_cara_bajo | Raqueta | impacto | revés cortado, bola baja | -12 ° | elliott_christmass1993 | Cara a 78° de la horizontal → abierta ≈12° (− = abierta).  |
| r1s_cara_alto | Raqueta | impacto | revés cortado, bola alta | -7 ° | elliott_christmass1993 | Cara a 83° → abierta ≈7°.  |
| r1s_vel_bajo | Raqueta | impacto | revés cortado, bola baja | 20.6 m/s | elliott_christmass1993 | Velocidad de la raqueta.  |
| r1s_vel_alto | Raqueta | impacto | revés cortado, bola alta | 19.5 m/s | elliott_christmass1993 | Ídem.  |
| r1s_altura_bajo | Bola | impacto | revés cortado, bola baja | -0.054 m | elliott_christmass1995 | Bola 5,4 cm por debajo de la altura de la cadera (resumen).  |
| r1s_altura_alto | Bola | impacto | revés cortado, bola alta | 0.416 m | elliott_christmass1995 | Bola 41,6 cm por encima de la altura de la cadera (resumen).  |
| r1_vel_pelvis | Pelvis | swing hacia delante | revés a una mano | 280.7 ± 108.8 °/s | akutagawa2005 | Velocidad angular MEDIA de la pelvis en el swing (Akutagawa y Kojima 2005, vía Genevois 2015). Otro estudio: violeta.  |

### Sin dato (ilustrativo)
- Flexión, abducción y rotación del hombro: elegidas por un ajuste para llevar la bola al punto de impacto (ilustrativas).
- Caderas del cortado.
- Tiempos de la preparación y la terminación, y duración del swing del cortado.
- Altura del impacto en el liftado (0,95 m) y distancias del impacto en el cortado.
- Pendiente de la raqueta en el liftado cruzado.
- Mano izquierda (suelta del cuello de la raqueta: no se modela, queda colgando).

## Saque plano (sin salto)

Estado: **parcial**. Saque: brazo en la máxima rotación externa y al contacto, rodilla delantera, inclinación al contacto (definición interpretada), tiempos de la MER, velocidad de la bola y EMG por fase con fuente (Fleisig 2003; Kovacs y Ellenbecker 2011; Reid 2008). **El jugador no salta**. Giro del tronco y de la pelvis, lanzamiento de la bola, carga y terminación: **aproximado, sin fuente** (ámbar).

### Referencias
- **fleisig2003** — Fleisig G, Nicholls R, Elliott B, Escamilla R. Kinematics used by world class tennis players to produce high-velocity serves. Sports Biomech. 2003;2(1):51-64. https://pubmed.ncbi.nlm.nih.gov/14658245/ _(acceso: resumen + valores citados en Kovacs y Ellenbecker 2011)_
- **kovacs2011** — Kovacs M, Ellenbecker T. An 8-stage model for evaluating the tennis serve: implications for performance enhancement and injury prevention. Sports Health. 2011;3(6):504-513. https://pmc.ncbi.nlm.nih.gov/articles/PMC3445225/ _(acceso: texto completo (acceso abierto); copia local en docs/fuentes_v09/kovacs_ellenbecker2011.txt)_
- **reid2008** — Reid M, Elliott B, Alderson J. Lower-limb coordination and shoulder joint mechanics in the tennis serve. Med Sci Sports Exerc. 2008;40(2):308-315. doi:10.1249/mss.0b013e31815c6d61 · https://doi.org/10.1249/mss.0b013e31815c6d61 _(acceso: resumen + valores citados en Kovacs y Ellenbecker 2011)_
- **soucie2011** — Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for comparison studies. Haemophilia. 2011;17(3):500-507. doi:10.1111/j.1365-2516.2010.02399.x · https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html _(acceso: tabla de valores de referencia del CDC (hombres 20–44 años))_

### Filas usadas

| id | segmento | evento | variante | valor | fuente | definición / nota |
|---|---|---|---|---|---|---|
| s_mer_t | Hombro derecho | máxima rotación externa (MER) | saque | -0.09 ± 0.014 s | kovacs2011 | Tiempo de la MER antes del contacto (Kovacs y Ellenbecker 2011, que citan a Fleisig 2003).  |
| s_mer_abd | Hombro derecho | MER | saque | 101 ± 13 ° | kovacs2011 | Abducción del brazo en la MER.  |
| s_mer_hadd | Hombro derecho | MER | saque | 7 ± 13 ° | kovacs2011 | Aducción horizontal en la MER. INTERPRETADA en el modelo como flexión del hombro en el plano del brazo abducido.  |
| s_mer_er | Hombro derecho | MER | saque | 172 ± 12 ° | kovacs2011 | Rotación externa máxima (Fleisig 2003: 172°). En el modelo, rotación del hombro −172° (convención del modelo: −90° = antebrazo vertical hacia arriba con el brazo abducido y el codo flexionado; verificada numéricamente).  |
| s_mer_codo | Codo derecho | MER | saque | 104 ± 12 ° | kovacs2011 | Flexión del codo en la MER (Fleisig 2003: 104°).  |
| s_mer_muneca | Muñeca derecha | MER | saque | 66 ± 19 ° | kovacs2011 | Extensión de la muñeca en la MER.  |
| s_imp_codo | Codo derecho | contacto | saque | 20 ± 4 ° | kovacs2011 | Flexión del codo al contacto.  |
| s_imp_muneca | Muñeca derecha | contacto | saque | 15 ± 8 ° | kovacs2011 | Extensión de la muñeca al contacto según Kovacs y Ellenbecker 2011. OJO: el resumen de Fleisig 2003 dice «ligeramente flexionada»; el signo es dudoso.  |
| s_imp_rodilla | Rodilla izquierda (delantera) | contacto | saque | 24 ± 14 ° | kovacs2011 | Flexión de la rodilla delantera al contacto. En el simulador el jugador NO salta (los dos pies en el suelo): el valor se aplica con el pie apoyado.  |
| s_imp_tilt | Tronco | contacto | saque | 48 ± 7 ° | kovacs2011 | «Inclinación del tronco ≈48° sobre la horizontal» (Fleisig 2003, vía Kovacs 2011). DEFINICIÓN INTERPRETADA: el simulador la aplica a la línea de hombros (hombro derecho más alto) respecto a la horizontal (geom incl_hombros).  |
| s_imp_abd | Hombro derecho | contacto | saque | 101 ° | fleisig2003 | Brazo abducido ≈101° al contacto (Fleisig 2003, resumen; Kovacs 2011).  |
| s_carga_rodilla_fb | Rodilla izquierda (delantera) | carga → impulso | saque, pie atrás (foot-back) | 65.5 ± 12.6 ° | reid2008 | Rango de EXTENSIÓN de la rodilla delantera (Reid, Elliott y Alderson 2008, vía Kovacs 2011). El simulador pone la flexión de carga = rango (supone extensión casi completa al impulso): DERIVADO.  |
| s_carga_rodilla_fu | Rodilla izquierda (delantera) | carga → impulso | saque, pie adelante (foot-up) | 54.1 ± 11.7 ° | reid2008 | Ídem, foot-up.  |
| s_carga_rod_tras_fu | Rodilla derecha (trasera) | carga → impulso | saque, pie adelante (foot-up) | 59.4 ± 6.6 ° | reid2008 | Rango de extensión de la rodilla trasera (Reid 2008). Comparación.  |
| s_carga_rod_tras_fb | Rodilla derecha (trasera) | carga → impulso | saque, pie atrás (foot-back) | 44.8 ± 8.3 ° | reid2008 | Ídem, foot-back.  |
| s_carga_min | Rodilla delantera | carga | saque | > 15 ° | kovacs2011 | Recomendación: flexión de la rodilla delantera > 15° en la carga (Kovacs 2011). Umbral, no media.  |
| s_vel_torso | Tronco superior | aceleración | saque, hombres | 870 °/s | fleisig2003 | Pico de velocidad angular del tronco superior (Fleisig 2003, resumen). El modelo mide la velocidad de giro de la línea de hombros en el plano del suelo (otra definición): violeta.  |
| s_vel_pelvis | Pelvis | aceleración | saque, hombres | 440 °/s | fleisig2003 | Pico de velocidad angular de la pelvis (Fleisig 2003). Ídem: violeta.  |
| s_t_torso | Tronco superior | aceleración | saque, hombres | -58 ms | fleisig2003 | Instante del pico de velocidad del tronco superior respecto al impacto (hombres; mujeres −75 ms).  |
| s_vel_bola | Bola | salida | saque, hombres | 50.8 m/s | fleisig2003 | Velocidad de la bola (hombres; mujeres 41,5 m/s).  |
| s_vel_raqueta | Raqueta | contacto | saque, élite | ≈38–47 m/s | kovacs2011 | Velocidad de la raqueta ≈38–47 m/s en élite (Kovacs 2011). Rango sin media: gris.  |
| s_t_rodilla | Rodilla delantera | impulso | saque | -0.18 ± 0.065 s | kovacs2011 | Instante de la máxima velocidad de extensión de la rodilla delantera (800 ± 400 °/s).  |
| s_emg | Músculos | por fase | saque | ver nota %CVM | kovacs2011 | EMG en %CVM (Kovacs 2011): armado — supraespinoso 53, infraespinoso 41, subescapular 25, bíceps 39, serrato 70; aceleración — pectoral mayor 115, subescapular 113, dorsal ancho 57, serrato 74; desaceleración — manguito posterior 30–35, serrato 53. Niveles del simulador con regla DECLARADA: < 20 % baja; 20–35 baja-moderada; 35–50 moderada; 50–80 moderada-alta; ≥ 80 alta.  |

### Sin dato (ilustrativo)
- Salto: el jugador no despega (los dos pies en el suelo); la rodilla delantera del contacto se aplica con el pie apoyado.
- Giro del tronco y de la pelvis en todo el saque (solo hay picos de velocidad, de otra definición).
- Lanzamiento de la bola (tiempo, altura) y brazo izquierdo.
- Tiempos del inicio, la suelta y la carga.
- Punto de impacto (lo más alto que permiten la abducción de 101° y la inclinación de 48°).
- Marcas de los pies (las dos estancias).

## Pendientes (no activados)

- **Volea** y **smash**: en las fuentes leídas no hay cinemática articular con valores (ángulos, tiempos) suficientes para un golpe completo. No se activan; no hay estructura visual con números.
- Revés a dos manos: brazos sin datos numéricos (Reid y Elliott 2002 solo dicen «codo más flexionado y muñeca más extendida que en el de una mano»).

## Fuentes descartadas

- Página de academia.edu con «AI FAQ» y porcentajes sin fuente: ignorada (no se usó ningún número de ahí).
