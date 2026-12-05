# v0.9: genera las tablas de referencia y los JSON de los golpes nuevos (revés a dos manos, revés a una mano, saque).
# Cada número con fuente lleva su fila de referencia (cita + DOI/PMID/URL). Lo que no tiene dato va como "ilustrativo";
# lo calculado a partir de valores publicados, como "derivado" con la cuenta en la nota. Uso: python3 herramientas/generar_golpes_v09.py
import json, os
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
IL = 'ilustrativo'; DER = 'derivado'

FUENTES = {
 'reid_elliott2002': {'cita': 'Reid M, Elliott B. The one- and two-handed backhands in tennis. Sports Biomech. 2002;1(1):47-68.', 'doi': '10.1080/14763140208522786', 'pmid': '14658135',
   'url': 'https://pubmed.ncbi.nlm.nih.gov/14658135/', 'muestra': '18 universitarios varones (6 revés a una mano, 12 a dos manos), 2 cámaras 200 Hz, en pista', 'acceso': 'resumen (PubMed) + tablas 1–2 citadas en Genevois 2015 + texto del artículo (duración del swing)'},
 'genevois2015': {'cita': 'Genevois C, Reid M, Rogowski I, Crespo M. Performance factors related to the different tennis backhand groundstrokes: a review. J Sports Sci Med. 2015;14(1):194-202.', 'pmid': '25729308', 'pmcid': 'PMC4306773',
   'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/', 'acceso': 'texto completo (acceso abierto); copia local en docs/fuentes_v09/genevois2015_review.txt'},
 'elliott1989_reves': {'cita': 'Elliott BC, Marsh AP, Overheu PR. The topspin backhand drive in tennis: a biomechanical analysis. J Hum Mov Stud. 1989;16(1):1-16.', 'url': 'https://www.bisp-surf.de/Record/PU199311068200',
   'muestra': '8 jugadores de élite, cine 3D 200 fps', 'acceso': 'resumen (sin DOI); alineación de hombros al fin del backswing citada en Genevois 2015, tabla 1'},
 'elliott_christmass1993': {'cita': 'Elliott B, Christmass M. The backspin backhand drive in tennis to balls of varying height. ISBS Conference Proceedings Archive, 11th International Symposium on Biomechanics in Sports (1993).',
   'url': 'https://ojs.ub.uni-konstanz.de/cpa/article/view/1737', 'muestra': '13 jugadores de alto rendimiento, cine 3D 200 fps', 'acceso': 'resumen de actas (los valores numéricos salen de aquí)'},
 'elliott_christmass1995': {'cita': 'Elliott B, Christmass M. A comparison of the high and low backspin backhand drives in tennis using different grips. J Sports Sci. 1995;13(2):141-151.', 'doi': '10.1080/02640419508732221',
   'url': 'https://doi.org/10.1080/02640419508732221', 'acceso': 'resumen (alturas de bola: 5,4 cm por debajo y 41,6 cm por encima de la cadera)'},
 'blackwell_cole1994': {'cita': 'Blackwell JR, Cole KJ. Wrist kinematics differ in expert and novice tennis players performing the backhand stroke: implications for tennis elbow. J Biomech. 1994;27(5):509-516.', 'doi': '10.1016/0021-9290(94)90062-0', 'pmid': '8027087',
   'url': 'https://pubmed.ncbi.nlm.nih.gov/8027087/', 'muestra': '8 expertos y 8 novatos', 'acceso': 'resumen'},
 'akutagawa2005': {'cita': 'Akutagawa S, Kojima T. Trunk rotation torques through the hip joints during the one- and two-handed backhand tennis strokes. J Sports Sci. 2005;23(8):781-793.', 'acceso': 'citado en Genevois 2015 (no leído directamente)', 'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/'},
 'stepien2011': {'cita': 'Stępień A, Bober T, Zawadzki J. The kinematics of trunk and upper extremities in one-handed and two-handed backhand stroke. J Hum Kinet. 2011;30:37-47.', 'doi': '10.2478/v10078-011-0071-4', 'pmcid': 'PMC3588639',
   'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3588639/', 'muestra': '10 entrenadores, laboratorio, bola de espuma, 120 Hz', 'acceso': 'texto completo; valores de separación citados en Genevois 2015'},
 'wang1998': {'cita': 'Wang LH, Wu H, Su F, Lo K. Kinematics of the upper limb and trunk in tennis players using single handed backhand strokes. Proceedings XVI ISBS, Konstanz 1998.', 'acceso': 'citado en Genevois 2015 (actas; no leído directamente)', 'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/'},
 'fanchiang2013': {'cita': 'Fanchiang HC, Finch A, Ariel G. Effects of one and two handed tennis backhands hit with varied power levels on torso rotation. Proceedings XXXI ISBS, Taipei 2013.', 'acceso': 'citado en Genevois 2015 (actas; no leído directamente)', 'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4306773/'},
 'fleisig2003': {'cita': 'Fleisig G, Nicholls R, Elliott B, Escamilla R. Kinematics used by world class tennis players to produce high-velocity serves. Sports Biomech. 2003;2(1):51-64.', 'pmid': '14658245',
   'url': 'https://pubmed.ncbi.nlm.nih.gov/14658245/', 'muestra': '20 jugadores en los Juegos Olímpicos de Sídney 2000, 2 cámaras 200 Hz, digitalización manual', 'acceso': 'resumen + valores citados en Kovacs y Ellenbecker 2011'},
 'kovacs2011': {'cita': 'Kovacs M, Ellenbecker T. An 8-stage model for evaluating the tennis serve: implications for performance enhancement and injury prevention. Sports Health. 2011;3(6):504-513.', 'pmcid': 'PMC3445225',
   'url': 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3445225/', 'acceso': 'texto completo (acceso abierto); copia local en docs/fuentes_v09/kovacs_ellenbecker2011.txt'},
 'reid2008': {'cita': 'Reid M, Elliott B, Alderson J. Lower-limb coordination and shoulder joint mechanics in the tennis serve. Med Sci Sports Exerc. 2008;40(2):308-315.', 'doi': '10.1249/mss.0b013e31815c6d61',
   'url': 'https://doi.org/10.1249/mss.0b013e31815c6d61', 'acceso': 'resumen + valores citados en Kovacs y Ellenbecker 2011'},
 'ryu1988': {'cita': 'Ryu KN, McCormick J, Jobe FW, Moynes DR, Antonelli DJ. An electromyographic analysis of shoulder function in tennis players. Am J Sports Med. 1988;16(5):481-485.', 'doi': '10.1177/036354658801600509', 'acceso': 'citado en Kovacs 2011 y Genevois 2015', 'url': 'https://doi.org/10.1177/036354658801600509'},
 'soucie2011': {'cita': 'Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for comparison studies. Haemophilia. 2011;17(3):500-507.', 'doi': '10.1111/j.1365-2516.2010.02399.x', 'pmid': '21070485',
   'url': 'https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html', 'acceso': 'tabla de valores de referencia del CDC (hombres 20–44 años)'},
}
def url(f):
  F = FUENTES[f]; return 'https://doi.org/' + F['doi'] if F.get('doi') else F['url']
def fila(id, art, evento, variante, media, de, fuente, definicion, notas='', unidades='°', poblacion=None, conv=None, valor=None):
  return id, {'id': id, 'articulacion': art, 'fase_evento': evento, 'variante': variante, 'valor': valor or (f"{media}" + (f" ± {de}" if de is not None else '')), 'media': media, 'de': de,
    'unidades': unidades, 'definicion': definicion, 'convencion_signo': conv, 'poblacion': poblacion or FUENTES[fuente].get('muestra', ''), 'fuente': fuente, 'doi_pmid_url': url(fuente), 'notas': notas}
def tabla(filas, fuentes, titulo):
  return {'meta': {'version': '0.9', 'titulo': titulo, 'advertencias': ['Valores de la literatura citada; los marcados «vía Genevois 2015» o «vía Kovacs 2011» se tomaron de esas revisiones de acceso abierto, no del artículo original.', 'Lo que no está en esta tabla es ilustrativo (ámbar en la interfaz).']},
    'fuentes': {k: {**FUENTES[k], 'id': k, **({'doi_url': 'https://doi.org/' + FUENTES[k]['doi']} if FUENTES[k].get('doi') else {})} for k in fuentes}, 'filas': dict(filas)}

ALIN = 'Ángulo de la línea hombro–hombro (o cadera–cadera) con la línea de fondo, proyectado en el suelo: 0° = paralela, 90° = perpendicular (Reid y Elliott 2002; Genevois 2015, fig. 2). En el simulador, + = girado hacia el lado del revés (tronco_yaw / pelvis_yaw).'
MUSC_NIVELES = {'1': 'baja', '1.5': 'baja-moderada', '2': 'moderada', '2.5': 'moderada-alta', '3': 'alta', '-1': 'sin EMG (inferido)', 'null': 'sin dato'}
ORG_PREP = ['Ojos y corteza visual: leen la dirección, la velocidad y el efecto de la bola.', 'Sistema vestibular (oído interno) y cerebelo: mantienen el equilibrio mientras giras.', 'Corteza motora y ganglios basales: eligen y preparan el patrón del golpe.']
ORG_SWING = ['Médula espinal y nervios periféricos: disparan los músculos en secuencia, de las piernas a la mano.', 'Músculos y tendones: almacenan energía elástica en el estiramiento previo y la devuelven.', 'Corazón y pulmones: sostienen el esfuerzo (golpe corto, sobre todo anaeróbico).']
ORG_FIN = ['Cerebelo: frena el brazo y la raqueta de forma controlada.', 'Músculos posteriores del hombro y del tronco: desaceleran (trabajo excéntrico).', 'Sistema vestibular: recupera el equilibrio para el siguiente golpe.']
def fases(lst):
  out = []
  for (id, nombre, t0, t1, color, kf, col, exp, org) in lst:
    out.append({'id': id, 'nombre': nombre, 't0': t0, 't1': t1, 'color': color, 'kf': kf, 'col_musculos': col, 'explicacion': exp, 'organos': org})
  return out
def guardar(nombre, obj):
  with open(nombre, 'w', encoding='utf-8') as f: json.dump(obj, f, ensure_ascii=False, indent=1)
  print('escrito', nombre)

exec(open('herramientas/golpes_v09_reves2.py', encoding='utf-8').read())
exec(open('herramientas/golpes_v09_reves1.py', encoding='utf-8').read())
exec(open('herramientas/golpes_v09_saque.py', encoding='utf-8').read())
