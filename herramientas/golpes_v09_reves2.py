# ---------------- Revés a dos manos (diestro) ----------------
R2 = [
 fila('r2_hombros_bs_cc', 'Línea de hombros', 'fin del backswing', 'revés a dos manos, cruzado, plano', 79.5, 11.5, 'reid_elliott2002', ALIN, 'Reid y Elliott 2002, tabla 1, vía Genevois 2015 (tabla 1). 12 jugadores DH.'),
 fila('r2_hombros_bs_dl', 'Línea de hombros', 'fin del backswing', 'revés a dos manos, paralelo, plano', 87.2, 9.5, 'reid_elliott2002', ALIN, 'Reid y Elliott 2002, tabla 1, vía Genevois 2015.'),
 fila('r2_caderas_bs_cc', 'Línea de caderas', 'fin del backswing', 'revés a dos manos, cruzado', 58.0, 8.8, 'reid_elliott2002', ALIN, 'Reid y Elliott 2002, vía Genevois 2015 (tabla 1).'),
 fila('r2_caderas_bs_dl', 'Línea de caderas', 'fin del backswing', 'revés a dos manos, paralelo', 68.8, 10.8, 'reid_elliott2002', ALIN, 'Reid y Elliott 2002, vía Genevois 2015 (tabla 1).'),
 fila('r2_rot_hombros_cc', 'Línea de hombros', 'fin del backswing → impacto', 'revés a dos manos, cruzado', 65.3, None, 'reid_elliott2002', 'Giro de la línea de hombros del fin del backswing al impacto.', '≈65,3° (Genevois 2015, tabla 2: diferencia entre el fin del backswing y el impacto de Reid y Elliott 2002).', valor='≈65,3'),
 fila('r2_rot_hombros_dl', 'Línea de hombros', 'fin del backswing → impacto', 'revés a dos manos, paralelo', 64.0, None, 'reid_elliott2002', 'Ídem.', '≈64° (Genevois 2015, tabla 2).', valor='≈64'),
 fila('r2_rot_caderas_cc', 'Línea de caderas', 'fin del backswing → impacto', 'revés a dos manos, cruzado', 36.1, None, 'reid_elliott2002', 'Giro de la línea de caderas del fin del backswing al impacto.', '≈36,1° (Genevois 2015, tabla 2).', valor='≈36,1'),
 fila('r2_rot_caderas_dl', 'Línea de caderas', 'fin del backswing → impacto', 'revés a dos manos, paralelo', 36.6, None, 'reid_elliott2002', 'Ídem.', '≈36,6° (Genevois 2015, tabla 2).', valor='≈36,6'),
 fila('r2_impacto_delante', 'Bola', 'impacto', 'revés a dos manos (media de los golpes)', 0.40, None, 'reid_elliott2002', 'Distancia de la bola «por delante» al impacto (resumen de Reid y Elliott 2002). El resumen no dice desde qué punto se mide: el simulador la mide desde el centro de la pelvis (SUPUESTO; desde la punta del pie delantero el brazo derecho no llega con las dos manos en el mango).', unidades='m'),
 fila('r2_impacto_lado', 'Bola', 'impacto', 'revés a dos manos (media de los golpes)', 0.70, None, 'reid_elliott2002', 'Distancia lateral de la bola al cuerpo al impacto (resumen). El simulador la mide desde el centro de la pelvis (SUPUESTO; el resumen no da el punto).', unidades='m'),
 fila('r2_acel_inicio', 'Raqueta', 'antes del impacto', 'revés a dos manos', 0.08, None, 'reid_elliott2002', 'Comienzo de la aceleración horizontal de la raqueta hacia la bola, antes del impacto (resumen).', unidades='s'),
 fila('r2_sep_impacto', 'Separación hombros–caderas', 'impacto', 'revés a dos manos, paralelo (laboratorio)', -6.4, 4.3, 'stepien2011', 'Ángulo de caderas − ángulo de hombros al impacto; negativo = los hombros ya pasaron a las caderas (Stępień 2011, tabla 3, vía Genevois 2015). En el simulador se mide como (hombros − caderas) con la convención de Reid y Elliott (+ = girado hacia el revés), que da el mismo signo.', 'Otro estudio y población (entrenadores, bola de espuma): insignia violeta.', poblacion='10 entrenadores, laboratorio'),
 fila('r2_vel_pelvis', 'Pelvis', 'swing hacia delante', 'revés a dos manos', 538.5, 194.8, 'akutagawa2005', 'Velocidad angular MEDIA de la pelvis durante el swing hacia delante (Akutagawa y Kojima 2005, vía Genevois 2015).', 'Otro estudio y otra definición del swing: insignia violeta.', unidades='°/s', poblacion='14 universitarios varones, laboratorio'),
 fila('r2_swing_akutagawa', 'Swing', 'swing hacia delante', 'revés a dos manos', 0.4, 0.1, 'akutagawa2005', 'Duración del swing hacia delante (Akutagawa y Kojima 2005, vía Genevois 2015: «0,5 ± 0,1 y 0,4 ± 0,1 s», revés a una y dos manos). La revisión no define el comienzo del swing.', unidades='s', poblacion='14 universitarios varones, laboratorio'),
]
refs = tabla(R2, ['reid_elliott2002', 'genevois2015', 'stepien2011', 'akutagawa2005', 'fanchiang2013', 'soucie2011'], 'Revés a dos manos (diestro)')
guardar('datos/referencias/tenis_reves_dos_manos_refs.json', refs)

def kf(id, nombre, t, pose, raiz=None, nota_tiempo=None):
  k = {'id': id, 'nombre': nombre, 't': t, 'pose': pose}
  if raiz: k['raiz'] = raiz
  if nota_tiempo: k['nota_tiempo'] = nota_tiempo
  return k
TBS2 = -0.11
KF2 = [
 kf('inicio', 'Posición de espera', -0.75, {'pelvis_yaw': [0, IL], 'tronco_yaw': [0, IL], 'tronco_flex': [10, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL], 'cadera_der_flex': [10, IL], 'cadera_der_abd': [0, IL], 'cadera_der_rot': [0, IL],
    'hombro_der_flex': [25, IL], 'hombro_der_abd': [10, IL], 'hombro_der_rot': [20, IL], 'codo_der_flex': [70, IL], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [20, IL], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL], 'talon_der': [0, IL]},
    {'w': [0.5, IL], 'rodilla': 'izq', 'flex': [30, IL, 'rodillas flexionadas en la espera (sin dato)']}),
 kf('giro_unidad', 'Giro de unidad', -0.45, {'pelvis_yaw': [40, IL], 'tronco_yaw': [55, IL], 'tronco_flex': [10, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL], 'codo_der_flex': [60, IL], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [25, IL], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL], 'talon_der': [0, IL]},
    {'w': [0.6, IL], 'rodilla': 'izq', 'flex': [35, IL]}),
 kf('fin_backswing', 'Fin del backswing', TBS2, {'pelvis_yaw': [58.0, 'r2_caderas_bs_cc'], 'tronco_yaw': [79.5, 'r2_hombros_bs_cc'], 'tronco_flex': [12, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL],
    'codo_der_flex': [45, IL], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [30, IL], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL], 'talon_der': [0, IL]},
    {'w': [0.62, IL, 'peso sobre el pie trasero (izquierdo), sin dato'], 'rodilla': 'izq', 'flex': [40, IL]},
    'Tiempo ILUSTRATIVO: Reid y Elliott 2002 miden 0,13–0,14 s de swing hacia delante en el revés a una mano y dicen que el de dos manos es significativamente distinto (más corto según Akutagawa y Kojima 2005, vía Genevois 2015); el valor del revés a dos manos no está en las fuentes leídas. La aceleración horizontal de la raqueta empieza 0,08 s antes del impacto (Reid y Elliott 2002).'),
 kf('pre_impacto', 'Pre-impacto', -0.035, {'codo_der_flex': [35, IL], 'muneca_der_ext': [30, IL], 'talon_der': [0, IL]}),
 kf('impacto', 'Impacto', 0.0, {'pelvis_yaw': [21.9, DER, 'caderas al fin del backswing (58,0) − giro hasta el impacto (≈36,1) = 21,9° (Reid y Elliott 2002 vía Genevois 2015)'], 'tronco_yaw': [14.2, DER, 'hombros al fin del backswing (79,5) − giro hasta el impacto (≈65,3) = 14,2° (Reid y Elliott 2002 vía Genevois 2015)'],
    'tronco_flex': [10, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL], 'codo_der_flex': [30, IL, 'más flexionado que en el revés a una mano (≈16°) según Reid y Elliott 2002 (vía Genevois 2015), sin valor'], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [30, IL, 'más extendida que en el revés a una mano según Reid y Elliott 2002 (vía Genevois 2015), sin valor'], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL, 'cara vertical (sin dato)'], 'talon_der': [0, IL]},
    {'w': [0.42, IL, 'el peso pasa al pie delantero (derecho), sin dato'], 'rodilla': 'der', 'flex': [30, IL]}),
 kf('terminacion_media', 'Terminación (mitad)', 0.15, {'pelvis_yaw': [-15, IL], 'tronco_yaw': [-35, IL], 'tronco_flex': [8, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL], 'codo_der_flex': [70, IL], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [20, IL], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL], 'talon_der': [0, IL]},
    {'w': [0.35, IL], 'rodilla': 'der', 'flex': [28, IL]}),
 kf('fin_terminacion', 'Fin de la terminación', 0.40, {'pelvis_yaw': [-30, IL], 'tronco_yaw': [-60, IL], 'tronco_flex': [6, IL], 'tronco_incl': [0, IL], 'pelvis_tilt': [5, IL], 'codo_der_flex': [95, IL], 'antebrazo_pron': [0, IL], 'muneca_der_ext': [15, IL], 'muneca_der_desv': [0, IL], 'raqueta_cara': [0, IL], 'talon_der': [0, IL]},
    {'w': [0.32, IL], 'rodilla': 'der', 'flex': [25, IL]}),
]
PIES_REVES = {'der': [[0.05, 0, 0.40], IL, 'pie delantero (derecho) adelantado hacia la red: estancia neutra de revés, sin dato'], 'izq': [[0.30, 0, -0.24], IL, 'pie trasero (izquierdo), sin dato']}
def punto(zf, xf, y, nota_y='altura ilustrativa (sin dato)'):
  return {'z': {'desde': 'pie_der', 'm': zf}, 'x': {'desde': 'pie_der', 'm': xf}, 'y': {'desde': 'suelo', 'm': y}}
DOFS_BRAZO = ['hombro_der_flex', 'hombro_der_abd', 'hombro_der_rot', 'codo_der_flex', 'antebrazo_pron', 'muneca_der_desv']
OBJ2 = [
 {'kf': 'inicio', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [0.58, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [0.05, IL]}, 'y': {'desde': 'suelo', 'm': [1.0, IL]}}, 'eje': [[0, 0.5, 0.85], IL], 'texto': 'raqueta delante del cuerpo, ilustrativo'},
 {'kf': 'giro_unidad', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [0.05, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [0.50, IL]}, 'y': {'desde': 'suelo', 'm': [1.15, IL]}}, 'eje': [[0.3, 0.7, -0.6], IL], 'texto': 'raqueta al lado izquierdo, ilustrativo'},
 {'kf': 'fin_backswing', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [-0.40, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [0.55, IL]}, 'y': {'desde': 'suelo', 'm': [1.05, IL]}}, 'eje': [[0.2, 0.55, -0.8], IL], 'texto': 'raqueta atrás, ilustrativo'},
 {'kf': 'pre_impacto', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [0.0, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [0.80, IL]}, 'y': {'desde': 'suelo', 'm': [0.85, IL]}}, 'texto': 'raqueta llegando a la bola desde abajo, ilustrativo'},
 {'kf': 'impacto', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [0.40, 'r2_impacto_delante']}, 'x': {'desde': 'centro_pelvis', 'm': [0.70, 'r2_impacto_lado']}, 'y': {'desde': 'suelo', 'm': [0.95, IL]}}, 'normal': [[0, 0, 1], IL], 'peso_normal': 0.3, 'fila_punto': 'r2_impacto_delante', 'texto': 'punto de impacto de Reid y Elliott 2002 (0,40 m delante y 0,70 m al lado; punto de medida SUPUESTO: el centro de la pelvis); altura ilustrativa 0,95 m'},
 {'kf': 'terminacion_media', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [0.49, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [-0.59, IL]}, 'y': {'desde': 'suelo', 'm': [1.46, IL]}}, 'texto': 'raqueta hacia el hombro derecho, ilustrativo'},
 {'kf': 'fin_terminacion', 'punto': {'z': {'desde': 'centro_pelvis', 'm': [-0.13, IL]}, 'x': {'desde': 'centro_pelvis', 'm': [-0.60, IL]}, 'y': {'desde': 'suelo', 'm': [1.68, IL]}}, 'eje': [[-0.2, -0.3, -0.9], IL], 'texto': 'raqueta sobre el hombro derecho, ilustrativo'},
]
def angulos_reves(pref, fil_bs_h, fil_bs_c, extra=[]):
  return [
   {'id': 'hombros_linea', 'en_3d': True, 'nombre': 'Línea de hombros vs. línea de fondo', 'dof': 'tronco_yaw', 'geom': 'yaw_hombros', 'articulacion': 'hombro_izq', 'conv': '0° = paralela a la línea de fondo; + = girada hacia el lado del revés (Reid y Elliott 2002)',
    'refs': [{'evento': 'fin_backswing', 'fila': fil_bs_h[0], 'si': {'direccion': ['cruzado']}}, {'evento': 'fin_backswing', 'fila': fil_bs_h[1], 'si': {'direccion': ['paralelo']}}]},
   {'id': 'pelvis_linea', 'en_3d': True, 'nombre': 'Línea de caderas vs. línea de fondo', 'dof': 'pelvis_yaw', 'geom': 'yaw_caderas', 'articulacion': 'cadera_izq', 'conv': 'misma convención que los hombros',
    'refs': [{'evento': 'fin_backswing', 'fila': fil_bs_c[0], 'si': {'direccion': ['cruzado']}}, {'evento': 'fin_backswing', 'fila': fil_bs_c[1], 'si': {'direccion': ['paralelo']}}]},
   {'id': 'separacion', 'en_3d': False, 'nombre': 'Separación hombros–caderas', 'dof': '@geom', 'geom': 'separacion', 'signo_modelo': -1, 'articulacion': 'cuello', 'dof_origen': 'tronco_yaw', 'conv': 'hombros − caderas (+ = hombros más girados hacia el revés)', 'refs': []},
   {'id': 'codo_flex', 'en_3d': True, 'nombre': 'Flexión de codo derecho', 'dof': 'codo_der_flex', 'geom': 'flex_codo_der', 'articulacion': 'codo_der', 'conv': 'flexión = 180° − ángulo incluido', 'refs': extra},
   {'id': 'muneca_ext', 'en_3d': False, 'nombre': 'Extensión de muñeca derecha', 'dof': 'muneca_der_ext', 'articulacion': 'muneca_der', 'conv': 'extensión (dorsiflexión) positiva', 'refs': []},
   {'id': 'rodilla_der', 'en_3d': True, 'nombre': 'Flexión de rodilla derecha (delantera)', 'dof': '@geom', 'geom': 'flex_rodilla_der', 'dof_origen': '@ik', 'articulacion': 'rodilla_der', 'conv': 'IK hacia el pie (resultado de la altura de la pelvis)', 'refs': []},
   {'id': 'rodilla_izq', 'en_3d': True, 'nombre': 'Flexión de rodilla izquierda (trasera)', 'dof': '@geom', 'geom': 'flex_rodilla_izq', 'dof_origen': '@ik', 'articulacion': 'rodilla_izq', 'conv': 'IK hacia el pie', 'refs': []},
   {'id': 'hombro_flex', 'en_3d': False, 'nombre': 'Flexión de hombro derecho', 'dof': 'hombro_der_flex', 'articulacion': 'hombro_der', 'conv': 'flexión positiva (la elige el ajuste del brazo hacia el objetivo de raqueta)', 'refs': []},
   {'id': 'hombro_abd', 'en_3d': False, 'nombre': 'Abducción de hombro derecho', 'dof': 'hombro_der_abd', 'articulacion': 'hombro_der', 'conv': 'abducción positiva, aducción (brazo cruzado) negativa', 'refs': []},
   {'id': 'trayectoria_raqueta', 'en_3d': True, 'nombre': 'Pendiente de la raqueta al llegar al impacto', 'dof': '@trayectoria', 'articulacion': 'raqueta', 'conv': 'ángulo de la velocidad de la cabeza respecto a la horizontal (+ = subiendo)', 'refs': []},
   {'id': 'cara_raqueta', 'en_3d': False, 'nombre': 'Inclinación de la cara de la raqueta', 'dof': 'raqueta_cara', 'articulacion': 'raqueta', 'conv': '+ cerrada / − abierta', 'refs': []},
  ]
ANG2 = angulos_reves('r2', ['r2_hombros_bs_cc', 'r2_hombros_bs_dl'], ['r2_caderas_bs_cc', 'r2_caderas_bs_dl'])
ANG2.insert(4, {'id': 'codo_izq', 'en_3d': True, 'nombre': 'Flexión de codo izquierdo (mano de arriba)', 'dof': '@geom', 'geom': 'flex_codo_izq', 'dof_origen': '@ik', 'articulacion': 'codo_izq', 'conv': 'IK: la mano izquierda va al mango (sin dato)', 'refs': []})
COMP_R2 = [
 {'id': 'hombros_bs', 'nombre': 'Línea de hombros, fin del backswing', 'medida': 'geom', 'geom': 'yaw_hombros', 'kf': 'fin_backswing', 'fila': 'r2_hombros_bs_cc', 'si': {'direccion': ['cruzado']}, 'texto': 'Reid y Elliott 2002 (vía Genevois 2015)'},
 {'id': 'hombros_bs', 'nombre': 'Línea de hombros, fin del backswing', 'medida': 'geom', 'geom': 'yaw_hombros', 'kf': 'fin_backswing', 'fila': 'r2_hombros_bs_dl', 'si': {'direccion': ['paralelo']}, 'texto': 'Reid y Elliott 2002 (vía Genevois 2015)'},
 {'id': 'caderas_bs', 'nombre': 'Línea de caderas, fin del backswing', 'medida': 'geom', 'geom': 'yaw_caderas', 'kf': 'fin_backswing', 'fila': 'r2_caderas_bs_cc', 'si': {'direccion': ['cruzado']}, 'texto': 'Reid y Elliott 2002 (vía Genevois 2015)'},
 {'id': 'caderas_bs', 'nombre': 'Línea de caderas, fin del backswing', 'medida': 'geom', 'geom': 'yaw_caderas', 'kf': 'fin_backswing', 'fila': 'r2_caderas_bs_dl', 'si': {'direccion': ['paralelo']}, 'texto': 'Reid y Elliott 2002 (vía Genevois 2015)'},
 {'id': 'sep_imp', 'nombre': 'Separación hombros − caderas al impacto', 'medida': 'geom', 'geom': 'separacion', 'signo_modelo': -1, 'kf': 'impacto', 'fila': 'r2_sep_impacto', 'comparacion': True, 'texto': 'Stępień 2011 (vía Genevois 2015): otro estudio, laboratorio y bola de espuma'},
 {'id': 'imp_delante', 'nombre': 'Bola delante del centro de la pelvis, al impacto', 'medida': 'punto', 'eje': 'z', 'desde': 'centro_pelvis', 'kf': 'impacto', 'fila': 'r2_impacto_delante', 'u': 'm', 'texto': 'Reid y Elliott 2002 (resumen); punto de medida SUPUESTO'},
 {'id': 'imp_lado', 'nombre': 'Bola al lado del centro de la pelvis, al impacto', 'medida': 'punto', 'eje': 'x', 'desde': 'centro_pelvis', 'kf': 'impacto', 'fila': 'r2_impacto_lado', 'u': 'm', 'texto': 'Reid y Elliott 2002 (resumen); punto de medida SUPUESTO'},
 {'id': 'vel_pelvis', 'nombre': 'Velocidad angular media de la pelvis (fin del backswing → impacto)', 'medida': 'vel_ang_media', 'geom': 'yaw_caderas', 'desde': 'fin_backswing', 'hasta': 'impacto', 'fila': 'r2_vel_pelvis', 'u': '°/s', 'comparacion': True, 'texto': 'Akutagawa y Kojima 2005 (vía Genevois 2015) miden en otro estudio y con otra definición del swing; el modelo usa el giro de Reid y Elliott (≈36°) en 0,11 s ilustrativos. No se acorta el swing para igualar la cifra: ninguna fuente leída da la duración del swing hacia delante del revés a dos manos, y forzarla sería inventar cinemática'},
]
GOLPE2 = {
 'formato': 'bio3d-golpe/1', 'id': 'tenis_reves_dos_manos', 'motor': 'generico', 'deporte': 'tenis', 'nombre': 'Revés a dos manos · jugador diestro', 'lado': 'diestro',
 'estado_fuentes': 'parcial', 'aviso_golpe': 'Revés a dos manos: tronco y caderas (fin del backswing y giro hasta el impacto) y punto de impacto con fuente (Reid y Elliott 2002, vía Genevois 2015). Brazos, piernas, tiempos de las fases, pendiente y cara de la raqueta: <b>aproximado, sin fuente</b> (ámbar).',
 'unidades': {'angulo': 'grados', 'tiempo': 's respecto al impacto'}, 'convenciones': {'alineacion': ALIN},
 'tabla_referencia': 'datos/referencias/tenis_reves_dos_manos_refs.json', 't_inicio': -0.75, 't_fin': 0.40,
 'fases': fases([
   ('preparacion', 'Preparación', -0.75, -0.45, '#4fc3f7', 'inicio', 0, 'Esperas con las rodillas flexionadas. Al leer que la bola viene a tu izquierda, giras hombros y caderas juntos hacia el lado del revés con las dos manos en el mango.', ORG_PREP),
   ('backswing', 'Backswing', -0.45, TBS2, '#81c784', 'fin_backswing', 0, 'Los hombros giran más que las caderas (Reid y Elliott 2002: ≈80° frente a ≈58° en el cruzado) y la raqueta va atrás. El pie derecho se adelanta hacia la red.', ORG_PREP),
   ('swing', 'Swing hacia delante', TBS2, -0.004, '#ffb74d', 'pre_impacto', 1, 'Primero giran las caderas y después los hombros; en el revés a dos manos el giro del tronco aporta más que en el de una mano (Genevois 2015). La raqueta acelera en los últimos 0,08 s (Reid y Elliott 2002).', ORG_SWING),
   ('impacto', 'Impacto', -0.004, 0.004, '#e57373', 'impacto', 1, 'La bola se golpea más cerca del cuerpo que en el revés a una mano (≈0,40 m por delante frente a ≈0,59 m; Reid y Elliott 2002), con los hombros casi paralelos a la red.', ORG_SWING),
   ('terminacion', 'Terminación', 0.004, 0.40, '#ba68c8', 'fin_terminacion', 2, 'Los brazos siguen la bola y la raqueta termina sobre el hombro derecho (ilustrativo).', ORG_FIN)]),
 'keyframes': KF2,
 'variantes': {'direccion': [
   {'id': 'cruzado', 'nombre': 'Cruzado', 'por_defecto': True, 'bola_dir_grados': [-12, IL], 'nota': 'Reid y Elliott 2002, golpes planos cruzados (AC).'},
   {'id': 'paralelo', 'nombre': 'Paralelo', 'bola_dir_grados': [2, IL], 'nota': 'Reid y Elliott 2002, golpes planos paralelos (DL).',
    'poses': {'fin_backswing': {'tronco_yaw': [87.2, 'r2_hombros_bs_dl'], 'pelvis_yaw': [68.8, 'r2_caderas_bs_dl']},
              'impacto': {'tronco_yaw': [23.2, DER, 'hombros al fin del backswing (87,2) − giro hasta el impacto (≈64) = 23,2° (Reid y Elliott 2002 vía Genevois 2015)'], 'pelvis_yaw': [32.2, DER, 'caderas al fin del backswing (68,8) − giro hasta el impacto (≈36,6) = 32,2° (Reid y Elliott 2002 vía Genevois 2015)']}}}]},
 'por_que': {'direccion': 'Reid y Elliott 2002 (vía Genevois 2015) dan, para el cruzado y el paralelo, la línea de hombros y de caderas al fin del backswing y cuánto giran hasta el impacto: en el paralelo el tronco va ≈8° más girado atrás y llega ≈9° menos abierto al impacto. El punto de impacto es el mismo (el resumen da la media) y los brazos son ilustrativos.'},
 'pies': PIES_REVES, 'pie_der_yaw': [35, IL, 'pie delantero apuntando entre la red y el lado izquierdo, sin dato'],
 'apoyo': {'margen_base_m': 0.02, 'torsion_rodilla_pie_max': 45},
 'calibracion_modelo': {'angulo_mango': 5, 'nota': 'Mismo agarre ilustrativo que el drive (mango a 5° de la mano) para que la mano del jugador vestido cierre igual.'},
 'cara_dorso': True, 'dos_manos': {'sobreMango': 0.09, 'anguloMango': 5},
 'objetivos_raqueta': OBJ2,
 'restricciones': [],
 'comprobaciones': COMP_R2,
 'bola': {'tipo': 'bote', 'velocidad': [24, IL], 'salida_grados': [8, IL], 'bote_dx': [0.5, IL]},
 'musculos': {'niveles_texto': MUSC_NIVELES, 'nota': 'Sin EMG del revés a dos manos con niveles por fase en las fuentes leídas. Stępień 2012 (vía Genevois 2015) solo dice que deltoides anterior y posterior, pectoral mayor, braquiorradial, bíceps y tríceps se activan más en los dos brazos que en el revés a una mano (comparación relativa, sin niveles).',
   'lista': [{'id': m, 'nombre': n, 'fuente': 'sin dato', 'niveles': [None, None, None]} for m, n in [('pectoral_mayor', 'Pectoral mayor'), ('biceps', 'Bíceps braquial'), ('triceps', 'Tríceps braquial'), ('oblicuo_externo', 'Oblicuos'), ('erector_espinal', 'Erectores de la columna')]]},
 'cadena_cinetica': {'fuente': 'Reid y Elliott 2002 (resumen); Stępień 2011 y Akutagawa y Kojima 2005 vía Genevois 2015', 'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/',
   'picos_velocidad_lineal': [], 'eventos': [{'nombre': 'Comienza la aceleración horizontal de la raqueta (Reid y Elliott 2002)', 'valor': '0,08 s antes del impacto', 't_ms': -80}],
   'contribuciones': {'fuente': 'Sin porcentajes por segmento en las fuentes leídas: el revés a dos manos depende más del giro del tronco que el de una mano (Genevois 2015, cualitativo).', 'items': []},
   'nota_forma': 'Orden descrito: caderas → hombros → brazos (en parte) → mano y raqueta (Reid y Elliott 2002). En el revés a dos manos los puntos del lado no dominante alcanzan su velocidad máxima justo antes o en el impacto (Stępień 2011).',
   'brillos': [['raqueta', -2]]},
 'fuerzas': {'frs_fuente': 'Sin dato de fuerzas del suelo para el revés en las fuentes leídas', 'conversion': '—', 'nota': 'No se dibuja ninguna fuerza.'},
 'angulos': ANG2,
 'poblaciones': {}, 'sin_dato': ['Brazos (hombro, codo, antebrazo, muñeca): ilustrativos; el hombro lo elige un ajuste para que la bola llegue al punto de impacto publicado.', 'Mano izquierda: IK al mango (geometría ilustrativa).', 'Piernas: la pelvis se reparte entre los pies y la rodilla se flexiona sin dato.', 'Tiempos de la preparación, del backswing y de la terminación.', 'Pendiente y cara de la raqueta al impacto.', 'Altura del impacto (0,95 m).'],
}
for o in OBJ2: o.setdefault('dofs', DOFS_BRAZO)
guardar('datos/golpes/tenis_reves_dos_manos.json', GOLPE2)
