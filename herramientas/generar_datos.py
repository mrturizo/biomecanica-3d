"""Genera datos/golpes/tenis_drive.json y datos/referencias/tenis_drive_refs.json.
Todas las cifras con fuente se leen de la tabla de Biomecánica
(/workspace/biomecanica/deporte/tenis_drive/angulos_referencia.json); nada se teclea a mano
salvo lo marcado "ilustrativo". Uso: python3 herramientas/generar_datos.py"""
import json, os, re
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TABLA = "/workspace/biomecanica/deporte/tenis_drive/angulos_referencia.json"
FUENTES = "/workspace/biomecanica/deporte/tenis_drive/fuentes/fuentes.json"
tabla = json.load(open(TABLA, encoding="utf-8"))
filas = {f["id"]: f for f in tabla["filas"]}
fuentes = json.load(open(FUENTES, encoding="utf-8"))

def m(fid):
    v = filas[fid]["media"]
    assert v not in (None, "None"), fid
    return float(v)

def R(fid, signo=1, nota=None):
    """valor con fuente: [valor, id_fila, nota?]"""
    out = [round(signo * m(fid), 2), fid]
    if nota: out.append(nota)
    return out

def _num(x): return float(x.strip().replace(",", ".").replace("−", "-"))
def grupo(fid, i=0):
    """media ± DE del grupo i en una celda «a ± b · c ± d · …» (Elliott 1989b: 0 = Gm, 1 = Gs; Martin 2021: 0 ANS, 1 AOS, 2 DOS)."""
    parte = filas[fid]["valor"].split("·")[i]; a, b = parte.split("±"); return _num(a), _num(b)
GM = lambda fid: grupo(fid, 0)

# v0.7 (6.ª revisión): inclinación del tronco de Elliott 1989b en el plano sagital DE LA PISTA (fila tronco_inclinacion_e89, sin campos
# media/de: se leen del texto). Fin del backswing, Gm: «atrás 9,7» → −9,7; DE 0,10 rad ≈ 5,7° (nota de la fila).
def _tronco_e89():
    f = filas["tronco_inclinacion_e89"]; atras = _num(f["valor"].split("→")[0].replace("atrás", "").split("·")[0])
    de = _num(re.search(r"DE ≈ ([0-9]+,[0-9]+)°", f["notas"]).group(1)); return -atras, de
TRONCO_E89_BS = _tronco_e89()
# v0.7: límites anatómicos pasivos de Roaas y Andersson 1982 (máximo del rango observado): extensión ≤ 35°, abducción ≤ 55°
_ro = filas["cadera_rom_pasivo_roaas1982"]["valor"]
ROAAS = dict(ext_max=_num(re.search(r"extensión [^(]*\(0–([0-9]+)\)", _ro).group(1)), abd_max=_num(re.search(r"abducción [^(]*\([0-9]+–([0-9]+)\)", _ro).group(1)))

def martin_apoyo(s_, tag):
    """v0.7: tabla 2 de Martin 2020 (máximos, mínimos y rangos de la cadera derecha en el apoyo) para la estancia s_ (ans/aos/dos).
    Se comparan con el modelo en la ventana de apoyo (de inicio a impacto); después del impacto, gris."""
    L = [("flexion_max", "max", "cadera_der_flex", "Flexión de cadera · máx."), ("flexion_min", "min", "cadera_der_flex", "Flexión de cadera · mín."),
         ("rango_flexoext", "rango", "cadera_der_flex", "Flexo-extensión de cadera · rango"), ("abduccion_max", "max", "cadera_der_abd", "Abducción de cadera · máx."),
         ("abduccion_min", "min", "cadera_der_abd", "Abducción de cadera · mín."), ("rango_abd", "rango", "cadera_der_abd", "Ad-abducción de cadera · rango"),
         ("rot_externa_max", "max", "cadera_der_rot", "Rotación externa de cadera · máx."), ("rot_externa_min", "min", "cadera_der_rot", "Rotación externa de cadera · mín."),
         ("rango_rot", "rango", "cadera_der_rot", "Rotación de cadera · rango")]
    out = []
    for suf, tipo, clave, nom in L:
        fid = f"cadera_der_{suf}_{s_}"; f = filas[fid]
        out.append(dict(id=f"m20_{suf}", nombre=f"{nom} ({tag}, ventana de apoyo)", fila=fid, tipo=tipo, clave=clave, media=float(f["media"]), de=float(f["de"]), poblacion="martin2020"))
    return out
# v0.6: las DE de Elliott 1989b (tabla 1, Gm · Gs) vienen de la tabla v1.5; con la empuñadura «Elliott» se usa Gm en todas las filas.

def objetivos_abierta(tag, i, cad, abd):
    """Conjunto activo de AOS/DOS: Pedro 2022 + Martin 2020/2021 de esa estancia (4.ª revisión)."""
    mx = grupo("rodilla_flexion_max", i); mn = grupo("rodilla_der_flexion_min_martin2021", i); c = (m(cad), float(filas[cad]["de"]))
    return dict(nombre=f"Pedro 2022 (tren superior) + Martin 2020/2021 estancia {tag}", estudio_piernas="martin2021", grupo=tag,
      aviso="Martin 2020/2021 usan carrera previa y bola de espuma fija: no se comparan con Elliott 1989b (drive parado).",
      objetivos=[
       dict(id="rodD_max", nombre="Rodilla derecha · máx. en la ventana de apoyo", kf="fin_backswing", tipo="geom", geom="flex_rodilla_der", dof="rodilla_der_flex", media=mx[0], de=mx[1], tope=mx[0] + mx[1], max_animacion=True, fila="rodilla_flexion_max", poblacion="martin2021",
            nota=f"Martin 2021, tabla 2: máximo del apoyo {tag} {mx[0]:g} ± {mx[1]:g}°; se optimiza en el fin del backswing y se compara con el máximo de la ventana de apoyo (inicio → impacto); nunca por encima de media + 1 DE = {mx[0] + mx[1]:g}°"),
       dict(id="cad_max", nombre="Cadera derecha · flexión máx. en la ventana de apoyo", kf="fin_backswing", tipo="efectivo", clave="cadera_der_flex", dof="cadera_der_flex", media=c[0], de=c[1], tope=c[0] + c[1], max_animacion=True, fila=cad, poblacion="martin2020",
            nota=f"Martin 2020: flexión máxima de cadera {tag} {c[0]:g} ± {c[1]:g}°; nunca por encima de {c[0] + c[1]:g}°"),
       dict(id="cad_abd", nombre="Cadera derecha · abducción máx. en la ventana de apoyo", kf="fin_backswing", tipo="efectivo", clave="cadera_der_abd", dof="cadera_der_abd", media=m(abd), de=float(filas[abd]["de"]), tope=m(abd) + float(filas[abd]["de"]), tope_blando=True, max_animacion=True, fila=abd, poblacion="martin2020",
            nota=f"Martin 2020: abducción máxima de cadera {tag} {m(abd):g} ± {float(filas[abd]['de']):g}°; por encima de {m(abd) + float(filas[abd]['de']):g}° el optimizador lo penaliza (blando: no es tope duro)"),
       dict(id="rodD_imp", nombre="Rodilla derecha · impacto (entre mínimo y máximo del apoyo)", kf="impacto", tipo="geom", geom="flex_rodilla_der", dof="rodilla_der_flex", rango=[mn[0], mx[0]], limite=[mn[0], mx[0] + mx[1]], sin_de=True, fila="rodilla_der_flexion_min_martin2021", poblacion="martin2021",
            nota=f"Martin 2021 no da valor al impacto: verde dentro del rango publicado entre el mínimo ({mn[0]:g} ± {mn[1]:g}) y el máximo ({mx[0]:g} ± {mx[1]:g}) del apoyo, ámbar fuera; nunca por encima de {mx[0] + mx[1]:g}°"),
       dict(id="cad_imp", nombre="Cadera derecha · impacto (pelvis–muslo)", kf="impacto", tipo="efectivo", clave="cadera_der_flex", dof="cadera_der_flex", sin_de=True, poblacion=None,
            nota="sin dato verificado al impacto en las abiertas: resultado de la IK con la pelvis optimizada")])

I = lambda v, nota=None: [v, "ilustrativo"] + ([nota] if nota else [])
INV = "signo invertido para el modelo (en la tabla la abducción es negativa)"
EXT = "signo invertido para el modelo (en la tabla la extensión es negativa)"

# ---------------- keyframes base (drive de ataque cruzado, Pedro 2022) ----------------
kf = [
 dict(id="inicio", nombre="Posición de espera", t=-0.90, pose=dict(
   talon_der=I(0, "talón apoyado"),
   pelvis_yaw=I(-10), tronco_yaw=I(-10), tronco_flex=I(15), tronco_incl=I(0), pelvis_tilt=I(12),
   cadera_der_flex=I(30), cadera_der_abd=I(12), cadera_der_rot=I(0), rodilla_der_flex=I(35, "rodilla en preparación: ilustrativo (20–46°)"),
   hombro_der_flex=I(35), hombro_der_abd=I(15), hombro_der_rot=I(35), codo_der_flex=I(85), antebrazo_pron=I(20), muneca_der_ext=I(10),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(40), hombro_izq_abd=I(10), codo_izq_flex=I(85), raqueta_cara=I(0))),
 dict(id="giro_unidad", nombre="Giro de unidad (unit turn)", t=-0.60, pose=dict(
   talon_der=I(0, "talón apoyado"),
   pelvis_yaw=I(-55), tronco_yaw=I(-75), tronco_flex=I(15), tronco_incl=I(0), pelvis_tilt=I(15),
   cadera_der_flex=I(40), cadera_der_abd=I(18), cadera_der_rot=I(5), rodilla_der_flex=I(45, "rodilla en preparación: ilustrativo (20–46°)"),
   hombro_der_flex=I(15), hombro_der_abd=I(35), hombro_der_rot=I(-20), codo_der_flex=I(75), antebrazo_pron=I(55), muneca_der_ext=I(10),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(75), hombro_izq_abd=I(15), codo_izq_flex=I(30), raqueta_cara=I(0))),
 dict(id="fin_backswing", nombre="Fin del backswing", t=-0.24,
   nota_tiempo="t = −0,24 s: la alineación máxima de caderas y hombros ocurre ≈0,24 y ≈0,23 s antes del impacto (Landlinger 2010a, élite).",
   refs_tiempo=["cadera_alineacion_max_elite", "hombros_alineacion_max_elite"],
   pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=R("hombros_alineacion_fin_backswing_imu"),
   pelvis_yaw=[round(m("hombros_alineacion_fin_backswing_imu") + m("separacion_fin_backswing_imu"), 2), "derivado",
               "hombros (−92,2) + separación (22,1), Pedro 2022, misma convención"],
   tronco_flex=I(0, "v0.7: grado de libertad ilustrativo que elige el optimizador (6.ª revisión). El «≈10° atrás» de Elliott 1989b es la inclinación en el plano sagital de la PISTA (fila tronco_inclinacion_e89), no la flexión propia del tronco: se compara con el ángulo geométrico «inclinación sagital de pista»"), tronco_incl=I(8), pelvis_tilt=I(10),
   cadera_der_flex=I(56, "valor inicial; el optimizador Σz² lo elige (ángulo tronco–muslo de Elliott 1989b Gm en ANS)"), cadera_der_abd=R("cadera_der_abduccion_max_ans"), cadera_der_rot=R("cadera_der_rot_externa_max_ans"),
   rodilla_der_flex=[GM("rodilla_tras_bs_flexion_e89")[0], "rodilla_tras_bs_flexion_e89", "valor inicial: Elliott 1989b grupo Gm (54,5 ± 8,6); el optimizador Σz² lo mueve dentro de ±1 DE"],
   hombro_der_flex=R("hombro_flexion_fin_backswing"), hombro_der_abd=R("hombro_abduccion_fin_backswing", -1, INV),
   hombro_der_rot=R("hombro_rotacion_fin_backswing"), codo_der_flex=R("codo_flexion_fin_backswing"),
   antebrazo_pron=R("codo_pronacion_fin_backswing"), muneca_der_ext=R("muneca_flexext_fin_backswing", -1, EXT),
   muneca_der_desv=R("muneca_abduccion_fin_backswing"),
   hombro_izq_flex=I(85), hombro_izq_abd=I(10), codo_izq_flex=I(15), raqueta_cara=I(0))),
 dict(id="swing_medio", nombre="Aceleración (swing hacia delante)", t=-0.10, pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=I(-50), pelvis_yaw=I(-5), tronco_flex=I(-4), tronco_incl=I(10), pelvis_tilt=I(10),
   cadera_der_flex=I(42), cadera_der_abd=I(14), cadera_der_rot=I(8), rodilla_der_flex=I(52),
   hombro_der_flex=I(5), hombro_der_abd=I(30), hombro_der_rot=I(-50), codo_der_flex=I(75), antebrazo_pron=I(20), muneca_der_ext=I(30, "la extensión de muñeca es máxima ≈0,055 s antes del impacto (Landlinger 2010a); la magnitud aquí es ilustrativa"),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(60), hombro_izq_abd=I(25), codo_izq_flex=I(60), raqueta_cara=I(0))),
 dict(id="pre_impacto", nombre="Justo antes del impacto", t=-0.035, pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=I(0), pelvis_yaw=I(8), tronco_flex=I(3), tronco_incl=I(16), pelvis_tilt=I(10),
   cadera_der_flex=I(32), cadera_der_abd=I(7), cadera_der_rot=I(10), rodilla_der_flex=I(48),
   hombro_der_flex=I(42), hombro_der_abd=I(50), hombro_der_rot=I(-90), codo_der_flex=I(68), antebrazo_pron=I(35), muneca_der_ext=I(36),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(40), hombro_izq_abd=I(30), codo_izq_flex=I(80), raqueta_cara=I(0)),
   nota="La altura del brazo en este cuadro se ajusta sola para que la raqueta llegue al impacto con la pendiente publicada para cada efecto."),
 dict(id="impacto", nombre="Impacto", t=0.0, pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=R("hombros_alineacion_impacto_imu"),
   pelvis_yaw=[round(m("hombros_alineacion_impacto_imu") + m("separacion_impacto_imu"), 2), "derivado",
               "hombros (19,3) + separación (−16,5) con la misma convención del fin del backswing → pelvis ≈2,8°. (Pedro 2022, doi:10.3390/s22031283; dirección confirmada por Pedro 2026, doi:10.3390/s26072244). Revisado por Biomecánica el 30-11-2026"],
   tronco_flex=I(5, "4–6° hacia delante (Elliott 1989b, tronco_inclinacion_e89); el signo no es claro → ámbar"), tronco_incl=I(18), pelvis_tilt=I(10),
   cadera_der_flex=I(28, "valor inicial; el optimizador Σz² lo elige (ángulo tronco–muslo de Elliott 1989b Gm en ANS)"),
   cadera_der_abd=[4.5, "pedro2026_cadera_der_curvas", "punto medio de ≈0–9° (Pedro 2026, lectura de figura, confianza baja-media)"],
   cadera_der_rot=[12, "pedro2026_cadera_der_curvas", "≈12° de rotación externa (Pedro 2026, lectura de figura, confianza baja-media)"],
   rodilla_der_flex=[GM("rodilla_tras_imp_flexion_e89")[0], "rodilla_tras_imp_flexion_e89", "valor inicial: Elliott 1989b grupo Gm (45,4 ± 10,3); el optimizador Σz² lo mueve dentro de ±1 DE"],
   hombro_der_flex=R("hombro_flexion_impacto"), hombro_der_abd=R("hombro_abduccion_impacto", -1, INV),
   hombro_der_rot=R("hombro_rotacion_impacto"), codo_der_flex=R("codo_flexion_impacto"),
   antebrazo_pron=R("codo_pronacion_impacto"), muneca_der_ext=R("muneca_flexext_impacto", -1, EXT),
   muneca_der_desv=I(0, "sin dato verificado al impacto (Pedro 2022 solo da el fin del backswing)"),
   hombro_izq_flex=I(30), hombro_izq_abd=I(35), codo_izq_flex=I(90), raqueta_cara=I(0, "casi perpendicular a la pista (Reid 2013, cualitativo)"))),
 dict(id="terminacion_media", nombre="Terminación (desaceleración)", t=0.18, pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=I(60), pelvis_yaw=I(55), tronco_flex=I(12), tronco_incl=I(0), pelvis_tilt=I(10),
   cadera_der_flex=I(25), cadera_der_abd=I(8), cadera_der_rot=I(12), rodilla_der_flex=I(36, "rodilla en terminación: ilustrativo (20–46°)"),
   hombro_der_flex=I(95), hombro_der_abd=I(35), hombro_der_rot=I(-20), codo_der_flex=I(80), antebrazo_pron=I(60), muneca_der_ext=I(10),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(20), hombro_izq_abd=I(30), codo_izq_flex=I(100), raqueta_cara=I(0))),
 dict(id="fin_terminacion", nombre="Fin de la terminación", t=0.45, pose=dict(
   talon_der=I(0, "talón apoyado"),
   tronco_yaw=I(80, "sin dato verificado del tronco en la terminación"), pelvis_yaw=I(65), tronco_flex=I(10), tronco_incl=I(-4), pelvis_tilt=I(8),
   cadera_der_flex=I(20), cadera_der_abd=I(10), cadera_der_rot=I(15), rodilla_der_flex=I(30, "rodilla en terminación: ilustrativo (20–46°)"),
   hombro_der_flex=I(80), hombro_der_abd=I(45, "se ajusta solo para que la elevación del húmero sea ≈90° (Reid 2013, 3×90)"), hombro_der_rot=I(10),
   codo_der_flex=[90, "terminacion_3x90", "≈90° (Reid 2013, regla de los 3×90)"], antebrazo_pron=I(70), muneca_der_ext=I(0, "muñeca: 'variable' según Reid 2013"),
   muneca_der_desv=I(0),
   hombro_izq_flex=I(15), hombro_izq_abd=I(20), codo_izq_flex=I(110), raqueta_cara=I(0))),
]

fases = [
 dict(id="preparacion", nombre="Preparación", t0=-0.90, t1=-0.60, color="#4fc3f7", kf="inicio", col_musculos=0,
      explicacion="Estás en posición de espera, con las rodillas flexionadas y el peso en la parte delantera de los pies. Apenas lees que la bola viene a tu derecha, giras hombros y caderas juntos (el 'giro de unidad') y llevas la raqueta atrás con ayuda de la mano izquierda.",
      organos=["Ojos y corteza visual: leen la dirección, la velocidad y el efecto de la bola.",
               "Sistema vestibular (oído interno) y cerebelo: mantienen el equilibrio mientras giras.",
               "Corteza motora y ganglios basales: eligen y preparan el patrón del golpe."]),
 dict(id="backswing", nombre="Backswing", t0=-0.60, t1=-0.235, color="#81c784", kf="fin_backswing", col_musculos=0,
      explicacion="Terminas de girar: los hombros quedan casi perpendiculares a la línea de fondo y más girados que las caderas. Esa diferencia (separación hombros–pelvis) 'carga' el tronco como un resorte. La pierna derecha se flexiona y recibe el peso; el codo queda flexionado y el hombro en rotación externa.",
      organos=["Husos musculares de oblicuos, pectoral y hombro: detectan el estiramiento y preparan el ciclo estiramiento-acortamiento.",
               "Articulaciones de cadera y rodilla derechas: reciben la carga del apoyo.",
               "Cerebelo: ajusta el momento exacto de empezar el swing según la bola."]),
 dict(id="swing", nombre="Swing (aceleración)", t0=-0.235, t1=-0.02, color="#ffb74d", kf="swing_medio", col_musculos=1,
      explicacion="Empujas el suelo con la pierna derecha y la energía sube en cadena: primero la cadera, luego el tronco, el hombro, el codo, la muñeca y por último la raqueta, cada una un poco después de la anterior. La muñeca queda atrás (extendida) y la raqueta 'se retrasa' antes de soltarse hacia la bola.",
      organos=["Corazón y pulmones: sostienen esfuerzos explosivos repetidos durante el punto.",
               "Médula espinal y nervios periféricos: encadenan la activación de las piernas hasta el antebrazo en milisegundos.",
               "Tendones del hombro y del codo: almacenan y devuelven energía elástica."]),
 dict(id="impacto", nombre="Impacto", t0=-0.02, t1=0.03, color="#e57373", kf="impacto", col_musculos=1,
      explicacion="La raqueta golpea la bola delante del cuerpo, con los hombros casi paralelos a la red y el codo algo flexionado. La pendiente con la que llega la raqueta (de abajo hacia arriba en el topspin, de arriba hacia abajo en el slice) y la inclinación de la cara definen el efecto.",
      organos=["Músculos extensores de la muñeca y su tendón en el codo (epicóndilo lateral): absorben la vibración del choque.",
               "Ojos: la cabeza se queda quieta mirando el punto de impacto.",
               "Receptores de la mano: sienten el golpe y ajustan el agarre."]),
 dict(id="terminacion", nombre="Terminación", t0=0.03, t1=0.45, color="#ba68c8", kf="fin_terminacion", col_musculos=2,
      explicacion="La raqueta sigue su camino y rodea el cuerpo hasta el hombro contrario. Aquí los músculos frenan el brazo con suavidad: el húmero termina elevado ≈90° respecto al tronco y el codo flexionado ≈90° (heurística «3 × 90°» que cita Reid 2013; es elevación del húmero, no flexión de hombro). Una buena terminación protege el hombro y el codo.",
      organos=["Manguito rotador y músculos de la espalda: frenan el brazo (trabajo excéntrico).",
               "Sistema vestibular: recupera el equilibrio para volver a la posición de espera.",
               "Corazón: la frecuencia sube en los puntos largos; la recuperación entre puntos depende de tu forma física."]),
]

# músculos: síntesis cualitativa EMG de la página (fig05). niveles por [prep/backswing, aceleración, terminación]
# null = el estudio no informa esa fase; -1 = sin EMG, inferido de la cinemática.
musculos = [
 ("subescapular","Subescapular","Ryu 1988",[None,3,None]),("pectoral_mayor","Pectoral mayor","Ryu 1988; Rota 2014",[None,3,None]),
 ("serrato_anterior","Serrato anterior","Ryu 1988",[None,3,None]),("dorsal_ancho","Dorsal ancho","Rota 2012",[None,2.5,None]),
 ("deltoides_medio","Deltoides medio","Rota 2012",[None,2,None]),("biceps","Bíceps braquial","Ryu 1988; Morris 1989",[1,3,2]),
 ("braquial","Braquial","Morris 1989",[1,3,1]),("triceps","Tríceps braquial","Rota 2012",[None,2,None]),
 ("extensores_muneca","Extensores de muñeca","Morris 1989; Rota 2014",[1,3,1]),("flexor_radial_carpo","Flexor radial del carpo","Rota 2012; Rota 2014",[None,2,2]),
 ("erector_espinal","Erector espinal","Knudson & Blackwell 2000",[None,3,3]),("oblicuo_externo","Oblicuo externo","Knudson & Blackwell 2000; Rota 2012",[None,2,2]),
 ("recto_abdominal","Recto abdominal","Knudson & Blackwell 2000",[None,1.5,1.5]),
 ("gluteo_isquios","Glúteo mayor / isquiotibiales","inferido: Seeley 2011 (extensión de cadera)",[-1,-1,-1]),
 ("cuadriceps","Cuádriceps","inferido: Seeley 2011 (extensión de rodilla)",[-1,-1,-1]),
 ("triceps_sural","Tríceps sural (gemelos y sóleo)","inferido: Seeley 2011 (flexión plantar)",[-1,-1,-1]),
]
doi_musculos = "Ryu 1988 doi:10.1177/036354658801600509; Morris 1989 doi:10.1177/036354658901700215; Rota 2012 doi:10.1016/j.jelekin.2011.12.004; Rota 2014 doi:10.1016/j.jelekin.2013.10.007; Knudson & Blackwell 2000 doi:10.1055/s-2000-3776; Seeley 2011 doi:10.1080/14763141.2011.629305"

# cadena cinética (Landlinger 2010a, tablas 1-2, élite) — mismos valores que la figura 2 de la página
cadena = dict(fuente="Landlinger J et al. 2010, J Sports Sci Med 9(4):643-651 (PMC3761808), élite, media cruzado/paralelo",
  url="https://pmc.ncbi.nlm.nih.gov/articles/PMC3761808/",
  picos_velocidad_lineal=[
   dict(segmento="cadera", articulacion="cadera_der", valor=1.5, unidad="m/s", t_ms=-97),
   dict(segmento="hombro", articulacion="hombro_der", valor=3.0, unidad="m/s", t_ms=-45),
   dict(segmento="codo", articulacion="codo_der", valor=6.3, unidad="m/s", t_ms=-39),
   dict(segmento="muñeca", articulacion="muneca_der", valor=11.0, unidad="m/s", t_ms=-37),
   dict(segmento="raqueta (horizontal)", articulacion="raqueta", valor=33.1, unidad="m/s", t_ms=-2)],
  eventos=[
   dict(nombre="Pelvis: velocidad angular máxima", valor="540 °/s", t_ms=-75, de_ms=8),
   dict(nombre="Extensión de la pierna trasera", valor="−230 °/s", t_ms=-69, de_ms=36),
   dict(nombre="Tronco: velocidad angular máxima", valor="745 °/s", t_ms=-57, de_ms=4),
   dict(nombre="Muñeca: extensión máxima", valor="88,7 ± 10,2° (convención Landlinger)", t_ms=-55, de_ms=11),
   dict(nombre="Raqueta: velocidad horizontal máxima", valor="33,1 m/s", t_ms=-2, de_ms=0.5),
   dict(nombre="Rotación interna del hombro: pico (después del impacto)", valor="794 °/s", t_ms=24, de_ms=11),
   dict(nombre="Extensión de codo: pico (después del impacto)", valor="278 °/s", t_ms=35, de_ms=33),
   dict(nombre="Raqueta: velocidad vertical máxima", valor="18,7 m/s", t_ms=39, de_ms=6)],
  contribuciones=dict(fuente="Pedro B et al. 2022, Sensors 22:1283, tabla 2 (doi:10.3390/s22031283)",
   items=[("Flexión horizontal del brazo",48.1),("Extensión de codo",17.3),("Rotación interna del húmero",15.6),("Velocidad lineal del hombro",10.4),("Mano (flexión palmar + cubital)",10.6),("Pronación",-2.0)]),
  nota_forma="Los tiempos y valores de los picos son datos medios; la forma de la curva de activación en pantalla es ilustrativa (campana).")

# fuerza de reacción del suelo bajo el pie derecho (Martin 2020) por estancia, N/kg -> ×PC (÷9,81, conversión de la página)
frs = {"neutra_ataque": dict(vertical=25.4, lateral=12.0, anterior=7.1),
       "abierta_ataque": dict(vertical=28.4, lateral=15.8, anterior=7.0),
       "abierta_defensiva": dict(vertical=32.9, lateral=21.1, anterior=5.8)}

def kmod(**kw): return kw
variantes = dict(
 efecto=[
  dict(id="topspin", nombre="Topspin", por_defecto=True,
       restricciones=[dict(tipo="trayectoria_raqueta", objetivo=True, grados=m("raqueta_trayectoria_impacto_topspin"), ref="raqueta_trayectoria_impacto_topspin", insignia="≈40° en Reid 2013, sin DE; empuñadura y codo no informados")],
       poses={"impacto": dict(raqueta_cara=R("raqueta_cara_impacto_topspin", nota="cara cerrada (Elliott & Marsh 1989, golpe de aproximación)"))},
       bola=dict(salida_grados=I(12), efecto="liftado", rpm=I(2500)),
       punto_impacto=dict(ref="punto_impacto_delante_pie", m=0.26, min=-0.32, max=0.26, ref2=dict(fuente="caprioli2024", m=-0.0942, de=0.23, texto="−0,09 ± 0,23 m respecto a la punta del pie izquierdo en drives parados de aficionados (Caprioli 2024)"),
                         texto="ventana −0,32 a +0,26 m: de −0,09 − 0,23 (Caprioli 2024, drive parado de aficionados) a 0,26 m (Elliott y Marsh 1989, approach al paralelo en carrera)")),
  dict(id="plano", nombre="Plano",
       restricciones=[dict(tipo="trayectoria_raqueta", objetivo=True, grados=m("raqueta_trayectoria_impacto_plano"), ref="raqueta_trayectoria_impacto_plano", insignia="≈20° en Reid 2013, sin DE; empuñadura y codo no informados")],
       poses={"impacto": dict(raqueta_cara=I(0, "casi perpendicular a la pista (Reid 2013, cualitativo)"))},
       bola=dict(salida_grados=I(6), efecto="poco efecto", rpm=I(1000))),
  dict(id="globo", nombre="Globo con topspin",
       restricciones=[dict(tipo="trayectoria_raqueta", objetivo=True, grados=m("raqueta_trayectoria_impacto_globo_con_topspin"), ref="raqueta_trayectoria_impacto_globo_con_topspin", insignia="≈70° en Takahashi 1996 vía Reid 2013, sin DE; empuñadura y codo no informados")],
       poses={"impacto": dict(raqueta_cara=I(-10, "cara algo abierta: ilustrativo")), "terminacion_media": dict(hombro_der_flex=I(120))},
       bola=dict(salida_grados=I(35), efecto="liftado", rpm=I(2500))),
  dict(id="slice", nombre="Slice (cortado)",
       restricciones=[dict(tipo="trayectoria_raqueta", objetivo=True, grados=m("raqueta_trayectoria_slice_approach"), ref="raqueta_trayectoria_slice_approach", insignia="−19,5° en Elliott y Marsh 1989 (approach), sin DE")],
       poses={"impacto": dict(raqueta_cara=R("raqueta_cara_impacto_slice", -1, "cara abierta 6,3° (Elliott & Marsh 1989); en el modelo abierta = negativo")),
              "fin_backswing": dict(hombro_der_abd=I(70, "en el slice la raqueta se prepara alta: ilustrativo"), codo_der_flex=I(95), muneca_der_ext=I(5)),
              "swing_medio": dict(hombro_der_abd=I(70), hombro_der_rot=I(-60), muneca_der_ext=I(10)),
              "terminacion_media": dict(hombro_der_flex=I(70), hombro_der_abd=I(45)),
              "fin_terminacion": dict(hombro_der_flex=I(60, "terminación del slice: sin dato verificado"), codo_der_flex=I(40))},
       bola=dict(salida_grados=I(4), efecto="cortado", rpm=I(1500)), aviso="Sin EMG propio del slice: los niveles musculares son los del drive.",
       punto_impacto=dict(ref="punto_impacto_delante_pie", m=0.05, min=-0.32, max=0.26, nota="0,05 m delante del pie adelantado en el slice de aproximación (Elliott & Marsh 1989)",
                         texto="ventana −0,32 a +0,26 m (la del drive; sin dato propio del slice parado)")),
 ],
 estancia=[
  dict(id="neutra_ataque", nombre="De ataque · estancia neutra (ANS)", por_defecto=True,
       pies=dict(der=I([-0.25, 0, -0.50]), izq=I([-0.10, 0, 0.12], "pie izquierdo DELANTE del derecho (pies alineados en perpendicular a la red, como define la neutra Caprioli 2025); desfase lateral 15 cm, dentro de 0–15 cm ilustrativo (3.ª revisión de Biomecánica)")),
       poses={"fin_backswing": dict(cadera_der_abd=R("cadera_der_abduccion_max_ans"), cadera_der_rot=R("cadera_der_rot_externa_max_ans"))},
       conjunto_activo=dict(nombre="Pedro 2022 (tren superior) + Elliott 1989b grupo Gm (piernas y cadera)", estudio_piernas="elliott1989b", grupo="Gm",
         objetivos=[
          dict(id="rodD_bs", nombre="Rodilla derecha · fin del backswing", kf="fin_backswing", tipo="geom", geom="flex_rodilla_der", dof="rodilla_der_flex", media=GM("rodilla_tras_bs_flexion_e89")[0], de=GM("rodilla_tras_bs_flexion_e89")[1], fila="rodilla_tras_bs_flexion_e89", poblacion="elliott1989b_gm"),
          dict(id="rodD_imp", nombre="Rodilla derecha · impacto", kf="impacto", tipo="geom", geom="flex_rodilla_der", dof="rodilla_der_flex", media=GM("rodilla_tras_imp_flexion_e89")[0], de=GM("rodilla_tras_imp_flexion_e89")[1], fila="rodilla_tras_imp_flexion_e89", poblacion="elliott1989b_gm"),
          dict(id="cad_bs", nombre="Cadera derecha tronco–muslo · fin del backswing", kf="fin_backswing", tipo="geom", geom="flex_cadera_der", dof="cadera_der_flex", media=GM("cadera_der_tronco_muslo_bs_e89")[0], de=GM("cadera_der_tronco_muslo_bs_e89")[1], fila="cadera_der_tronco_muslo_bs_e89", poblacion="elliott1989b_gm"),
          dict(id="cad_imp", nombre="Cadera derecha tronco–muslo · impacto", kf="impacto", tipo="geom", geom="flex_cadera_der", dof="cadera_der_flex", media=GM("cadera_der_tronco_muslo_imp_e89")[0], de=GM("cadera_der_tronco_muslo_imp_e89")[1], fila="cadera_der_tronco_muslo_imp_e89", poblacion="elliott1989b_gm"),
          dict(id="rodI_bs", nombre="Rodilla izquierda · fin del backswing (IK)", kf="fin_backswing", tipo="geom", geom="flex_rodilla_izq", media=GM("rodilla_del_bs_flexion_e89")[0], de=GM("rodilla_del_bs_flexion_e89")[1], fila="rodilla_del_bs_flexion_e89", poblacion="elliott1989b_gm"),
          dict(id="rodI_imp", nombre="Rodilla izquierda · impacto (IK)", kf="impacto", tipo="geom", geom="flex_rodilla_izq", media=GM("rodilla_del_imp_flexion_e89")[0], de=GM("rodilla_del_imp_flexion_e89")[1], fila="rodilla_del_imp_flexion_e89", poblacion="elliott1989b_gm"),
          dict(id="trs_bs", nombre="Inclinación del tronco en el plano sagital de la pista · fin del backswing", kf="fin_backswing", tipo="geom", geom="incl_sagital_pista", media=TRONCO_E89_BS[0], de=TRONCO_E89_BS[1], fila="tronco_inclinacion_e89", poblacion="elliott1989b_gm",
               nota=f"Elliott 1989b Gm: {TRONCO_E89_BS[0]:g} ± {TRONCO_E89_BS[1]:g}° (2D en el plano sagital de la PISTA: vector caderas→hombros proyectado en el plano vertical de la dirección del golpe)")],
         comparacion_efecto=["slice"], texto_comparacion="Elliott 1989b es drive con topspin parado: en el slice sus filas guían la pose pero se muestran como insignia violeta (otro protocolo)."),
       martin_apoyo=martin_apoyo("ans", "ANS"),
       apertura_pie=I(30, "dirección ILUSTRATIVA del pie derecho: grados respecto a la dirección de la FK en el fin del backswing (+ = punta girada hacia la red, MENOS rotación externa de cadera). Elegida con herramientas/elegir_apertura_pie.mjs (barrido −10…60° cada 5°; resultado en docs/apertura_pie_v07.txt): mínimo Σz² de las 9 filas de Martin 2020 de esta estancia en la ventana de apoyo, variante por defecto (Σz² 7,1; en ANS las filas de Martin son solo comparación)"),
       frs=frs["neutra_ataque"],
       ancho=dict(sin_dato=True, texto="estancia neutra: sin dato verificado (se muestra solo el valor del modelo)"),
       lateral=dict(ref="impacto_distancia_lateral_banda_rendimiento", min=79.3, max=120.3, escala=round(1.78/1.73, 4), poblacion="caprioli2025", texto="banda de los golpes de mejor rendimiento en estancia NEUTRA, aficionados (79,3–120,3 cm × 1,78/1,73)"),
       altura=dict(objetivo_min=6, poblacion="reid2013", comparacion_max=51, poblacion_max="winter_martin", texto="≥ +6 cm (Semi-Western/Western, Elliott 1989 vía Reid 2013, sin DE): objetivo", texto_max="≈ +51 cm = hombro − trocánter (Winter 2009) en el protocolo de ataque de Martin 2020: aproximación de Biomecánica, no un máximo de Western → solo insignia", refs=["altura_impacto_eastern", "impacto_altura_protocolo_martin2020", "alturas_antropometricas_winter"])),
  dict(id="abierta_ataque", nombre="Abierto de ataque (AOS)",
       pies=dict(der=I([-0.38, 0, -0.30]), izq=I([round(-0.38 + m("ancho_estancia_abierta") / 100, 3), 0, -0.30], "pies paralelos a la línea de fondo, separados 74,2 cm (objetivo blando, Choi y Kim 2005)")),
       poses={"fin_backswing": dict(cadera_der_flex=R("cadera_der_flexion_max_aos", nota="valor inicial: flexión máxima de cadera en el apoyo AOS (Martin 2020); el optimizador Σz² la mueve dentro de ±1 DE"), cadera_der_abd=R("cadera_der_abduccion_max_aos"), cadera_der_rot=R("cadera_der_rot_externa_max_aos"), rodilla_der_flex=[grupo("rodilla_flexion_max", 1)[0], "rodilla_flexion_max", "valor inicial: máximo AOS de Martin 2021 (70 ± 6)"]),
                "impacto": dict(rodilla_der_flex=I(45, "sin dato al impacto (Martin 2021 solo da mínimo y máximo del apoyo): valor inicial ilustrativo"))},
       conjunto_activo=objetivos_abierta("AOS", 1, "cadera_der_flexion_max_aos", "cadera_der_abduccion_max_aos"),
       martin_apoyo=martin_apoyo("aos", "AOS"),
       apertura_pie=I(25, "dirección ILUSTRATIVA del pie derecho: grados respecto a la dirección de la FK en el fin del backswing (+ = punta girada hacia la red, MENOS rotación externa de cadera). Elegida con herramientas/elegir_apertura_pie.mjs (barrido −10…60° cada 5°; resultado en docs/apertura_pie_v07.txt): mínimo Σz² de las 9 filas de Martin 2020 de esta estancia en la ventana de apoyo, variante por defecto (Σz² 10,6)"),
       frs=frs["abierta_ataque"],
       ancho=dict(cm=m("ancho_estancia_abierta"), de=float(filas["ancho_estancia_abierta"]["de"]), ref="ancho_estancia_abierta", poblacion="choi2005", texto="estancia abierta 74,2 ± 11,2 cm (Choi y Kim 2005, solo resumen: sin n ni punto de medida)"),
       lateral=dict(ref="impacto_distancia_lateral", cm=128.7, de=18.8, observado=[78.8, 160.6], poblacion="caprioli2025", texto="estancia abierta 128,7 ± 18,8 cm, rango observado 78,8–160,6 cm, aficionados (Caprioli 2025)"),
       altura=dict(objetivo_min=6, poblacion="reid2013", comparacion_max=51, poblacion_max="winter_martin", texto="≥ +6 cm (Semi-Western/Western, Elliott 1989 vía Reid 2013, sin DE): objetivo", texto_max="≈ +51 cm = hombro − trocánter (Winter 2009) en el protocolo de ataque de Martin 2020: aproximación de Biomecánica, no un máximo de Western → solo insignia", refs=["altura_impacto_eastern", "impacto_altura_protocolo_martin2020", "alturas_antropometricas_winter"])),
  dict(id="abierta_defensiva", nombre="Defensivo · estancia abierta (DOS)",
       pies=dict(der=I([-0.55, 0, -0.25]), izq=I([round(-0.55 + m("ancho_estancia_abierta") / 100, 3), 0, -0.25], "pies paralelos a la línea de fondo, separados 74,2 cm (objetivo blando, Choi y Kim 2005; sin dato propio del defensivo)")),
       poses={"fin_backswing": dict(cadera_der_flex=R("cadera_der_flexion_max_dos", nota="valor inicial: flexión máxima de cadera en el apoyo DOS (Martin 2020); el optimizador Σz² la mueve dentro de ±1 DE"), cadera_der_abd=R("cadera_der_abduccion_max_dos"), cadera_der_rot=R("cadera_der_rot_externa_max_dos"),
                                    rodilla_der_flex=[grupo("rodilla_flexion_max", 2)[0], "rodilla_flexion_max", "valor inicial: máximo DOS de Martin 2021 (86 ± 7)"]),
              "impacto": dict(hombro_der_abd=I(42, "tren superior en el defensivo: sin dato verificado (tabla, fila defensivo_tren_superior)"), rodilla_der_flex=I(45, "sin dato al impacto (Martin 2021 solo da mínimo y máximo del apoyo): valor inicial ilustrativo"))},
       conjunto_activo=objetivos_abierta("DOS", 2, "cadera_der_flexion_max_dos", "cadera_der_abduccion_max_dos"),
       martin_apoyo=martin_apoyo("dos", "DOS"),
       apertura_pie=I(55, "dirección ILUSTRATIVA del pie derecho: grados respecto a la dirección de la FK en el fin del backswing (+ = punta girada hacia la red, MENOS rotación externa de cadera). Elegida con herramientas/elegir_apertura_pie.mjs (barrido −10…60° cada 5°; resultado en docs/apertura_pie_v07.txt): mínimo Σz² de las 9 filas de Martin 2020 de esta estancia en la ventana de apoyo, variante por defecto (Σz² 7,8)"),
       frs=frs["abierta_defensiva"],
       ancho=dict(cm=m("ancho_estancia_abierta"), de=float(filas["ancho_estancia_abierta"]["de"]), ref="ancho_estancia_abierta", poblacion="choi2005", texto="estancia abierta 74,2 ± 11,2 cm (Choi y Kim 2005, solo resumen; sin dato propio del defensivo)"),
       lateral=dict(ref="impacto_distancia_lateral", cm=128.7, de=18.8, observado=[78.8, 160.6], poblacion="caprioli2025", texto="estancia abierta 128,7 ± 18,8 cm, rango observado 78,8–160,6 cm, aficionados (Caprioli 2025)"),
       altura=dict(min=-10, max=10, ilustrativo=True, ajustar=dict(kf="impacto", dof="hombro_der_abd"), texto="defensivo: bola a la altura del bolsillo derecho (Martin 2020) → ventana ilustrativa −10 a +10 cm", refs=["impacto_altura_protocolo_martin2020"]),
       sin_objetivo_rodilla_izq=True, aviso="Tren superior del defensivo: sin dato verificado. Sin EMG propio del defensivo. Con fuente: abducción y rotación de cadera máximas en el apoyo y fuerza del suelo (Martin 2020)."),
 ],
 direccion=[
  dict(id="cruzado", nombre="Cruzado", por_defecto=True, pie_izq_dz=0.0, bola_dir_grados=I(10)),
  dict(id="paralelo", nombre="Paralelo", pie_izq_dz=0.17, solo_estancia=["neutra_ataque"], ref_extra="impacto_delante_pie_cruzado_vs_paralelo",
       nota="Paralelo: el impacto va 17 cm más atrás respecto al pie delantero que en el cruzado (Elliott 1989b; ±5 cm ilustrativo). En el modelo se logra adelantando 17 cm la marca del pie izquierdo; los +14 cm respecto al hombro no se modelan (mismos ángulos de Pedro 2022, que son del cruzado).",
       bola_dir_grados=I(0))],
 empunadura=[
  dict(id="pedro", nombre="Según Pedro 2022 (élite, IMU)", por_defecto=True, poses={}),
  dict(id="elliott89", nombre="Tren superior según Elliott 1989b (grupo Gm)",
       poses_solo_efecto=["topspin", "plano"], aviso_poses_solo_efecto="Elliott 1989b solo midió drives con topspin: en el globo y el slice sus filas del brazo se muestran en violeta (comparación) y no fijan la pose; el brazo queda libre para la pendiente de la raqueta (6.ª revisión).",
       poses={"fin_backswing": dict(codo_der_flex=[GM("e89_codo_bs")[0], "e89_codo_bs", "Elliott 1989b Gm: 58,0 ± 8,6° (180 − ángulo incluido)"],
                                    muneca_der_ext=[GM("e89_muneca_bs")[0], "e89_muneca_bs", "valor inicial: Elliott 1989b Gm 33,3 ± 5,7° (180 − incluido posterior); se ajusta para que el ángulo geométrico valga eso"]),
              "impacto": dict(codo_der_flex=[GM("e89_codo_impacto")[0], "e89_codo_impacto", "Elliott 1989b Gm: 41,3 ± 6,9° (2,42 ± 0,12 rad)"],
                              muneca_der_ext=[GM("e89_muneca_impacto")[0], "e89_muneca_impacto", "valor inicial: Elliott 1989b Gm 21,9 ± 5,2°; se ajusta para que el ángulo geométrico valga eso"],
                              tronco_yaw=[GM("hombros_alineacion_impacto_cine")[0], "hombros_alineacion_impacto_cine", "Elliott 1989b grupo Gm: −6,9 ± 4,0° (aún cerrados)"])},
       de_refs=dict(codo_der_flex=GM("e89_codo_impacto")[1], tronco_yaw=GM("hombros_alineacion_impacto_cine")[1]),
       tren_superior="elliott1989b_gm",
       nota_tronco="Elliott 1989b, tabla 2: alineación de hombros 1,78 ± 0,13 rad en el fin del backswing (convención no aclarada: no se usa) y 0,12 ± 0,07 rad al impacto (= −6,9 ± 4,0°, sí se usa); tronco 1,74 ± 0,10 / 1,68 ± 0,15 rad (referencia no explicada: solo nota)",
       altura=dict(objetivo_aprox=0, poblacion="elliott1989b", texto="≈ altura de la cadera: condición del protocolo de Elliott 1989b, sin DE → objetivo/insignia", refs=["e89_codo_impacto"])),
  dict(id="eastern", nombre="Eastern (codo más extendido)",
       poses={"impacto": dict(codo_der_flex=[round(180 - m("codo_angulo_incluido_impacto_eastern"), 1), "codo_angulo_incluido_impacto_eastern", "ángulo incluido ≈130° → flexión ≈50°"])},
       altura=dict(objetivo_aprox=-4, poblacion="reid2013", texto="Eastern −4 cm (Elliott 1989 vía Reid 2013, sin DE ni n) → objetivo/insignia", refs=["altura_impacto_eastern"])),
  dict(id="western", nombre="Western (codo más flexionado)",
       poses={"impacto": dict(codo_der_flex=[round(180 - m("codo_angulo_incluido_impacto_western"), 1), "codo_angulo_incluido_impacto_western", "ángulo incluido ≈100° → flexión ≈80°"])},
       altura=dict(objetivo_min=6, poblacion="reid2013", comparacion_max=51, poblacion_max="winter_martin", texto="≥ +6 cm (Semi-Western/Western, Elliott 1989 vía Reid 2013, sin DE): objetivo", texto_max="≈ +51 cm = hombro − trocánter (Winter 2009) en el protocolo de ataque de Martin 2020: aproximación de Biomecánica, no un máximo de Western → solo insignia", refs=["altura_impacto_eastern", "impacto_altura_protocolo_martin2020", "alturas_antropometricas_winter"])),
 ])

# ángulos que se muestran en vivo: dof del modelo + cálculo geométrico (para capturas) + referencias por evento
angulos = [
 dict(id="hombros_linea", en_3d=True, nombre="Línea de hombros vs. línea de fondo", dof="tronco_yaw", geom="yaw_hombros", articulacion="hombro_izq",
      refs=[dict(evento="fin_backswing", fila="hombros_alineacion_fin_backswing_imu"),
            dict(evento="impacto", fila="hombros_alineacion_impacto_cine", valor=GM("hombros_alineacion_impacto_cine")[0], de=GM("hombros_alineacion_impacto_cine")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], nota="Elliott 1989b grupo Gm (empuñadura Elliott = tren superior de Elliott Gm; solo drives con topspin: en globo y cortado, insignia violeta)"),
            dict(evento="impacto", fila="hombros_alineacion_impacto_imu", comp_si=dict(empunadura=["elliott89"]))],
      extras=["hombros_alineacion_impacto_cine"],
      rango_texto="Rango publicado al impacto: de 7–9° aún cerrados (Elliott 1989b, doi:10.1123/ijsb.5.3.350) a +8,5° inside-out y +19,3° cruzado (Pedro 2022, doi:10.3390/s22031283).",
      conv="0° = hombros paralelos a la línea de fondo (de frente a la red); negativo = girado hacia atrás (Pedro 2022)"),
 dict(id="separacion", en_3d=True, nombre="Separación hombros–pelvis", dof="separacion", geom="separacion", articulacion="cadera_izq",
      refs=[dict(evento="fin_backswing", fila="separacion_fin_backswing_imu"), dict(evento="impacto", fila="separacion_impacto_imu", comp_si=dict(empunadura=["elliott89"]))],
      conv="positivo = hombros más girados atrás que la pelvis (carga). Pelvis al impacto = 19,3 − 16,5 = 2,8° abierta (Pedro 2022). Rango general 20–30° (Takahashi vía Reid 2013)", extra=["separacion_fin_backswing_takahashi"]),
 dict(id="pelvis_linea", nombre="Línea de caderas (pelvis) vs. línea de fondo", dof="pelvis_yaw", geom=None, articulacion="cadera_izq",
      refs=[dict(evento="impacto", fila="pelvis_alineacion_impacto_derivada")], conv="misma convención que los hombros (Pedro 2022); +2,8° = ligeramente abierta"),
 dict(id="tronco_sag_pista", en_3d=True, nombre="Inclinación del tronco, plano sagital de la pista (+ hacia la red / − atrás)", dof="@geom", dof_origen="tronco_flex", geom="incl_sagital_pista", articulacion="cuello",
      refs=[dict(evento="fin_backswing", fila="tronco_inclinacion_e89", valor=TRONCO_E89_BS[0], de=TRONCO_E89_BS[1], grupo="Gm", solo_estancia=["neutra_ataque"], solo_efecto=["topspin", "plano", "globo"], nota="Elliott 1989b Gm, 2D en el plano sagital de la pista"),
            dict(evento="impacto", fila="tronco_inclinacion_e89", valor=6.3, rango=[1.3, 11.3], ilustrativa=True, signo_dudoso=True, nota="≈6° hacia delante (Gm), sin DE y con signo dudoso: ámbar (6.ª revisión); ±5° ilustrativo")],
      conv="vector punto medio de caderas → punto medio de hombros, proyectado en el plano vertical que contiene la dirección del golpe, desde la vertical (Elliott 1989b, 2D)"),
 dict(id="tronco_lat_pista", nombre="Inclinación lateral del tronco, plano frontal de la pista (+ hacia la izquierda)", dof="@geom", dof_origen="tronco_incl", geom="incl_lateral_pista", articulacion="cuello",
      refs=[], conv="sin dato verificado; límite ILUSTRATIVO ±15° en toda la animación (6.ª revisión, sin fuente): en el fin del backswing lo respeta el optimizador; en los demás cuadros clave se reduce la inclinación lateral propia del tronco si hace falta · gris"),
 dict(id="tronco_flex_propia", nombre="Flexión propia del tronco (DOF del modelo, ilustrativo)", dof="tronco_flex", geom=None, articulacion="cuello",
      refs=[], conv="flexión del tronco en su propio plano sagital: grado de libertad ilustrativo; en el fin del backswing lo elige el optimizador"),
 dict(id="cadera_der_flex", en_3d=True, nombre="Cadera derecha: ángulo tronco–muslo", dof="@geom", dof_origen="cadera_der_flex", geom="flex_cadera_der", articulacion="cadera_der",
      refs=[dict(evento="fin_backswing", fila="cadera_der_tronco_muslo_bs_e89", valor=GM("cadera_der_tronco_muslo_bs_e89")[0], de=GM("cadera_der_tronco_muslo_bs_e89")[1], grupo="Gm", solo_estancia=["neutra_ataque"], solo_efecto=["topspin", "plano", "globo"]),
            dict(evento="impacto", fila="cadera_der_tronco_muslo_imp_e89", valor=GM("cadera_der_tronco_muslo_imp_e89")[0], de=GM("cadera_der_tronco_muslo_imp_e89")[1], grupo="Gm", solo_estancia=["neutra_ataque"], solo_efecto=["topspin", "plano", "globo"])],
      conv="ángulo entre el muslo y la línea del tronco (Elliott 1989b, topspin parado, grupo Gm). En ANS lo elige el optimizador Σz² dentro de ±1 DE; en las abiertas Elliott no vale y solo se compara (insignia violeta)"),
 dict(id="cadera_der_max_apoyo", nombre="Flexión de cadera derecha, pelvis–muslo (máx. del apoyo, Martin 2020)", dof="cadera_der_flex", geom=None, articulacion="cadera_der",
      refs=[dict(evento="fin_backswing", fila_por_estancia=dict(neutra_ataque="cadera_der_flexion_max_ans", abierta_ataque="cadera_der_flexion_max_aos", abierta_defensiva="cadera_der_flexion_max_dos"), comp_si=dict(estancia=["neutra_ataque"]), max_animacion=True)],
      conv="flexión pelvis–muslo del modelo frente al máximo del apoyo de Martin 2020 (otra definición que el tronco–muslo de Elliott). En ANS: insignia violeta (otro estudio); en AOS y DOS es fila del conjunto activo (z, tope = media + 1 DE)"),
 dict(id="cadera_der_abd", nombre="Abducción de cadera derecha", dof="cadera_der_abd", geom=None, articulacion="cadera_der",
      refs=[dict(evento="fin_backswing", fila="@estancia:cadera_der_abd", comp_si=dict(estancia=["neutra_ataque"]), max_animacion=True), dict(evento="impacto", fila="pedro2026_cadera_der_curvas", valor=4.5, rango=[0, 9], nota="≈0–9° (lectura de figura, confianza baja-media)")],
      conv="abducción positiva (Martin 2020 máx. en el apoyo; Pedro 2026 al impacto)"),
 dict(id="cadera_der_rot", nombre="Rotación de cadera derecha (+ externa)", dof="cadera_der_rot", geom=None, articulacion="cadera_der",
      refs=[dict(evento="fin_backswing", fila="@estancia:cadera_der_rot", comp_si=dict(estancia=["neutra_ataque"])), dict(evento="impacto", fila="pedro2026_cadera_der_curvas", valor=12, rango=[9, 15], nota="≈12° externa (lectura de figura ±3°, confianza baja-media)")],
      conv="en el modelo externa = positivo; en Pedro 2026 externa = negativo (≈ −12°): signo convertido"),
 dict(id="rodilla_der", en_3d=True, nombre="Flexión de rodilla derecha", dof="rodilla_der_flex", geom="flex_rodilla_der", articulacion="rodilla_der",
      refs=[dict(evento="fin_backswing", fila="rodilla_tras_bs_flexion_e89", valor=GM("rodilla_tras_bs_flexion_e89")[0], de=GM("rodilla_tras_bs_flexion_e89")[1], grupo="Gm", si=dict(estancia=["neutra_ataque"]), solo_efecto=["topspin", "plano", "globo"]),
            dict(evento="impacto", fila="rodilla_tras_imp_flexion_e89", valor=GM("rodilla_tras_imp_flexion_e89")[0], de=GM("rodilla_tras_imp_flexion_e89")[1], grupo="Gm", si=dict(estancia=["neutra_ataque"]), solo_efecto=["topspin", "plano", "globo"]),
            dict(evento="fin_backswing", fila="rodilla_flexion_max", valor=grupo("rodilla_flexion_max", 1)[0], de=grupo("rodilla_flexion_max", 1)[1], grupo="AOS", si=dict(estancia=["abierta_ataque"]), max_animacion=True, nota="máximo del apoyo AOS (Martin 2021, tabla 2) frente al máximo de toda la animación"),
            dict(evento="fin_backswing", fila="rodilla_flexion_max", valor=grupo("rodilla_flexion_max", 2)[0], de=grupo("rodilla_flexion_max", 2)[1], grupo="DOS", si=dict(estancia=["abierta_defensiva"]), max_animacion=True, nota="máximo del apoyo DOS (Martin 2021, tabla 2) frente al máximo de toda la animación"),
            dict(evento="impacto", fila="rodilla_der_flexion_min_martin2021", valor=grupo("rodilla_der_flexion_min_martin2021", 1)[0], rango=[grupo("rodilla_der_flexion_min_martin2021", 1)[0], grupo("rodilla_flexion_max", 1)[0]], ilustrativa=True, si=dict(estancia=["abierta_ataque"]), nota="sin valor al impacto: entre el mínimo y el máximo del apoyo AOS (Martin 2021)"),
            dict(evento="impacto", fila="rodilla_der_flexion_min_martin2021", valor=grupo("rodilla_der_flexion_min_martin2021", 2)[0], rango=[grupo("rodilla_der_flexion_min_martin2021", 2)[0], grupo("rodilla_flexion_max", 2)[0]], ilustrativa=True, si=dict(estancia=["abierta_defensiva"]), nota="sin valor al impacto: entre el mínimo y el máximo del apoyo DOS (Martin 2021)")],
      extras=["pedro2026_rodilla_der_curva", "rodilla_flexion_max"],
      conv="flexión = 180° − ángulo incluido (Elliott 1989b). Rango al impacto 20–47°: ≈20° en alto rendimiento (Pedro 2026) a 47° (Elliott 1989b). En preparación y terminación: ilustrativo"),
 dict(id="rodilla_izq", nombre="Flexión de rodilla izquierda (objetivo de la IK)", dof="@geom", dof_origen="@ik", geom="flex_rodilla_izq", articulacion="rodilla_izq",
      refs=[dict(evento="fin_backswing", fila="rodilla_del_bs_flexion_e89", valor=GM("rodilla_del_bs_flexion_e89")[0], de=GM("rodilla_del_bs_flexion_e89")[1], grupo="Gm", solo_efecto=["topspin", "plano", "globo"], excluir=dict(estancia=["abierta_ataque", "abierta_defensiva"])),
            dict(evento="impacto", fila="rodilla_del_imp_flexion_e89", valor=GM("rodilla_del_imp_flexion_e89")[0], de=GM("rodilla_del_imp_flexion_e89")[1], grupo="Gm", solo_efecto=["topspin", "plano", "globo"], excluir=dict(estancia=["abierta_ataque", "abierta_defensiva"]))],
      conv="IK hacia la marca del pie izquierdo (fija). Su z (Elliott 1989b Gm) entra en el Σz² del optimizador, que mueve rodilla y cadera derechas y el talón, nunca el pie. ANS: z; slice: insignia violeta; AOS y DOS: sin dato verificado"),
 dict(id="tobillo_der", nombre="Tobillo derecho (dorsiflexión)", dof="@geom", origen_fijo="ilustrativo", geom="dorsiflex_tobillo_der", articulacion="tobillo_der",
      refs=[], conv="ÁMBAR: derivado por la IK con el pie apoyado en el suelo; sin dato verificado"),
 dict(id="hombro_flex", en_3d=True, nombre="Flexión de hombro derecho", dof="hombro_der_flex", geom="flex_hombro_der", articulacion="hombro_der",
      refs=[dict(evento="fin_backswing", fila="hombro_flexion_fin_backswing", comp_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="hombro_flexion_impacto", comp_si=dict(empunadura=["elliott89"]))],
      conv="flexión positiva (Pedro 2022)"),
 dict(id="elev_humero", nombre="Elevación del húmero (terminación, «3 × 90°»)", dof="@geom", dof_origen="hombro_der_abd", geom="elev_humero_der", articulacion="hombro_der",
      refs=[dict(evento="fin_terminacion", fila="terminacion_3x90", valor=90), dict(evento="fin_backswing", fila="e89_hombro_bs", valor=GM("e89_hombro_bs")[0], de=GM("e89_hombro_bs")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"]),
            dict(evento="impacto", fila="e89_hombro_impacto", valor=GM("e89_hombro_impacto")[0], de=GM("e89_hombro_impacto")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], comp_si=dict(estancia=["abierta_defensiva"]))],
      conv="ángulo entre el húmero y la línea del tronco (= «ángulo directo» tronco–brazo de Elliott 1989b). El «3 × 90°» de Reid 2013 es de abducción/elevación del húmero, no de flexión; heurística cualitativa sin media ± DE"),
 dict(id="hombro_abd", nombre="Abducción de hombro derecho", dof="hombro_der_abd", geom="abd_hombro_der", articulacion="hombro_der",
      refs=[dict(evento="fin_backswing", fila="hombro_abduccion_fin_backswing", signo=-1, comp_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="hombro_abduccion_impacto", signo=-1, comp_si=dict(empunadura=["elliott89"], estancia=["abierta_defensiva"]), nota_comp="en el defensivo la abducción al impacto es ilustrativa (se baja el brazo para la bola a la altura del bolsillo, Martin 2020): Pedro 2022 es de ataque → comparación")],
      conv="en el modelo abducción = positivo; en la tabla (Pedro 2022) es negativo: signo convertido"),
 dict(id="hombro_rot", nombre="Rotación de hombro (+interna / −externa)", dof="hombro_der_rot", geom=None, articulacion="hombro_der",
      refs=[dict(evento="fin_backswing", fila="hombro_rotacion_fin_backswing", comp_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="hombro_rotacion_impacto", comp_si=dict(empunadura=["elliott89"]))],
      conv="rotación axial: no se mide con una cámara 2D"),
 dict(id="codo_flex", en_3d=True, nombre="Flexión de codo derecho", dof="codo_der_flex", geom="flex_codo_der", articulacion="codo_der",
      refs=[dict(evento="fin_backswing", fila="codo_flexion_fin_backswing", no_si=dict(empunadura=["elliott89"])), dict(evento="fin_backswing", fila="e89_codo_bs", valor=GM("e89_codo_bs")[0], de=GM("e89_codo_bs")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], usar_geom="flex_codo_der"),
            dict(evento="impacto", fila="@empunadura:codo_der_flex", no_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="e89_codo_impacto", valor=GM("e89_codo_impacto")[0], de=GM("e89_codo_impacto")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], usar_geom="flex_codo_der"),
            dict(evento="fin_terminacion", fila="terminacion_3x90", valor=90)],
      extras=["codo_flexion_impacto", "codo_flexion_fin_backswing", "e89_codo_bs", "e89_codo_impacto"],
      rango_texto="Codo al impacto, dos fuentes: ≈40° (Elliott 1989b: 41,3 y 40,2; Pedro 2026 coincide, lectura de figura) frente a 66,3 ± 18,9° (Pedro 2022). Elige la fuente en «Empuñadura».",
      conv="flexión = 180° − ángulo incluido (hombro-codo-muñeca)"),
 dict(id="pronacion", nombre="Pronación del antebrazo", dof="antebrazo_pron", geom=None, articulacion="codo_der",
      refs=[dict(evento="fin_backswing", fila="codo_pronacion_fin_backswing", comp_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="codo_pronacion_impacto", comp_si=dict(empunadura=["elliott89"]))],
      conv="rotación axial: no se mide con una cámara 2D"),
 dict(id="muneca_ext", en_3d=True, nombre="Muñeca: flexión (+) / extensión (−)", dof="muneca_der_ext", signo_modelo=-1, geom="ext_muneca_der", articulacion="muneca_der",
      refs=[dict(evento="fin_backswing", fila="muneca_flexext_fin_backswing", no_si=dict(empunadura=["elliott89"])), dict(evento="impacto", fila="muneca_flexext_impacto", no_si=dict(empunadura=["elliott89"])),
            dict(evento="fin_backswing", fila="e89_muneca_bs", valor=-GM("e89_muneca_bs")[0], de=GM("e89_muneca_bs")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], usar_geom="ext_muneca_der", geom_signo=-1, etiqueta="ángulo incluido 3D (Elliott)", nota="Elliott 1989b Gm convertido a la convención de Pedro 2022: extensión = −(180 − ángulo incluido posterior); el ángulo incluido 3D mezcla extensión y desviación"),
            dict(evento="impacto", fila="e89_muneca_impacto", valor=-GM("e89_muneca_impacto")[0], de=GM("e89_muneca_impacto")[1], grupo="Gm", si=dict(empunadura=["elliott89"]), solo_efecto=["topspin", "plano"], usar_geom="ext_muneca_der", geom_signo=-1, etiqueta="ángulo incluido 3D (Elliott)", nota="Elliott 1989b Gm convertido a la convención de Pedro 2022: extensión = −(180 − ángulo incluido posterior)")],
      extras=["e89_muneca_bs", "e89_muneca_impacto"],
      conv="convención de Pedro 2022: flexión +, extensión − (v0.7, 6.ª revisión). Con la empuñadura Elliott la etiqueta y la z son las del ángulo incluido 3D convertido: −(180 − incluido posterior)"),
 dict(id="muneca_desv", nombre="Desviación de muñeca (+ radial / − cubital)", dof="muneca_der_desv", geom=None, articulacion="muneca_der",
      refs=[dict(evento="fin_backswing", fila="muneca_abduccion_fin_backswing", comp_si=dict(empunadura=["elliott89"]))],
      conv="abducción (desviación radial) positiva (Pedro 2022). Al impacto: sin dato verificado; en el pre-impacto (sin dato) puede moverse para la pendiente de la raqueta (tope ilustrativo ±20°)"),
 dict(id="trayectoria_raqueta", en_3d=True, nombre="Pendiente de la raqueta al llegar al impacto", dof="@trayectoria", geom=None, articulacion="raqueta",
      refs=[dict(evento="impacto", fila="@efecto:trayectoria")], conv="ángulo de la velocidad de la cabeza de la raqueta respecto a la horizontal, justo antes del impacto"),
 dict(id="cara_raqueta", nombre="Inclinación de la cara de la raqueta", dof="raqueta_cara", geom=None, articulacion="raqueta",
      refs=[dict(evento="impacto", fila="@efecto:cara")], conv="+ cerrada / − abierta"),
]

# v0.5 (4.ª revisión): rojo solo si |z| > 2 en una fila con DE del mismo estudio y grupo que el conjunto activo.
# v0.4 (3.ª revisión): una referencia solo da rojo si su población/protocolo coincide con el conjunto activo.
# Pedro 2022 = drive de ataque cruzado (élite): en el slice y en el defensivo se muestra como «comparación».
for a_ in angulos:
    for r_ in a_["refs"]:
        f_ = filas.get(r_.get("fila") or "", {})
        if f_.get("fuente") == "pedro2022":
            r_.setdefault("solo_efecto", ["topspin", "plano", "globo"])  # v0.5: Pedro 2022 es del conjunto activo en ANS, AOS y DOS

golpe = dict(
 formato="bio3d-golpe/1", id="tenis_drive_diestro", deporte="tenis", nombre="Drive (derecha) · jugador diestro",
 lado="derecho", unidades=dict(angulos="grados", tiempo="segundos respecto al impacto", longitudes="metros"),
 convenciones=dict(
   ejes="Y arriba; +Z hacia la red; la línea de fondo es el eje X; el jugador diestro tiene su derecha hacia −X cuando mira la red.",
   yaw="tronco_yaw y pelvis_yaw = alineación de la línea de hombros / caderas respecto a la línea de fondo, convención de Pedro 2022 (0° = paralela, de frente a la red; negativo = girado hacia atrás).",
   valores="Cada valor es [número, origen, nota?]. origen = id de fila de la tabla de referencia, 'ilustrativo' (sin dato verificado) o 'derivado'."),
 tabla_referencia="datos/referencias/tenis_drive_refs.json", t_inicio=-0.90, t_fin=0.45,
 fases=fases, keyframes=kf, variantes=variantes,
 musculos=dict(niveles_texto={"1":"baja","1.5":"baja-moderada","2":"moderada","2.5":"moderada-alta","3":"alta","-1":"sin EMG (inferido)","null":"sin dato"},
               nota="Niveles cualitativos tomados del texto de los estudios EMG (no son %CVM). " + doi_musculos,
               lista=[dict(id=a, nombre=b, fuente=c, niveles=d) for a, b, c, d in musculos]),
 cadena_cinetica=cadena,
 fuerzas=dict(frs_fuente="Martin C et al. 2020, Orthop J Sports Med 8(12):2325967120966297 (PMC7734511), pie derecho, golpe máximo a bola de espuma fija",
              doi="https://doi.org/10.1177/2325967120966297", conversion="× peso corporal = N/kg ÷ 9,81 (conversión de la página)",
              nota="Se conocen los picos, no la curva en el tiempo: la forma de la flecha en el tiempo es ilustrativa; la dirección del componente lateral (hacia la izquierda del jugador) es una suposición."),
 angulos=angulos,
 objetivos_ik=dict(rodilla_izq=dict(texto="Elliott 1989b grupo Gm: 41,9 ± 15,5° (fin del backswing) y 28,2 ± 9,2° (impacto); entra con su z en el Σz² del optimizador (no es tolerancia dura)",
   no_aplica=dict(estancia=["abierta_ataque", "abierta_defensiva"]), comparacion_efecto=["slice"],
   nota="Elliott 1989b es drive con topspin parado: z en ANS; en el slice, insignia violeta; en las abiertas, sin dato verificado.")),
 talon_pelvis=dict(talon_grados=[3, 8], pivote_m=0.18,
   texto_talon="Elevación del talón derecho girando sobre los metatarsianos (≈0,18 m delante del tobillo; la punta queda fija): dirección con fuente (flexión plantar antes del impacto: Seeley 2011, doi:10.1080/14763141.2011.629305; Choi y Kim 2005, doi:10.5103/kjsb.2005.15.3.161); los grados (3–8°) son ilustrativos. v0.7: del inicio al impacto el pie solo gira lo que deja el tobillo ≤ 3 cm (sin barrer el suelo); el giro del talón es ilustrativo (sin fuente).",
   texto_pelvis="v0.6: el avance 0,05–0,16 m se retiró (Biomecánica: salía de la velocidad del centro articular de la cadera, que incluye el giro de la pelvis). Queda: velocidad pico de la cadera derecha como insignia violeta (Landlinger 2010a 1,4–1,5 m/s; Pedro 2026 ≈0,5 m/s) y comprobación cualitativa de que la pelvis no retrocede respecto a la red.",
   refs=["cadera_vel_lineal_pico_landlinger", "cadera_vel_lineal_pedro2026"],
   reparto=dict(fin_backswing=0, swing_medio=0.45, pre_impacto=0.85, impacto=1, terminacion_media=1, fin_terminacion=1)),
 tronco_e89_bs=dict(media=TRONCO_E89_BS[0], de=TRONCO_E89_BS[1], fila="tronco_inclinacion_e89", poblacion="elliott1989b_gm", texto="inclinación del tronco en el plano sagital de la PISTA (2D) en el fin del backswing"),
 apoyo=dict(alcance_pierna_m=0.855, paso_estrechar_m=0.01, margen_base_m=0.02, limite_estrechar_m=round(float(filas["ancho_estancia_abierta"]["de"]) / 100, 3), antepie_m=0.03,
   tobillo_der_max_m=0.03, torsion_rodilla_pie_max=30, tronco_lateral_max=15, tronco_flex_rango=[-20, 30],
   roaas=dict(ext_max=ROAAS["ext_max"], abd_max=ROAAS["abd_max"], fila="cadera_rom_pasivo_roaas1982"),
   texto="Restricciones duras, solo físicas: centro de la pelvis dentro de la base de apoyo de los dos pies (margen ilustrativo 2 cm) en todos los cuadros; las dos piernas llegan a sus pies por IK; pie derecho plantado con la bola del pie fija; del inicio al impacto el tobillo derecho se mueve ≤ 3 cm en horizontal (ilustrativo, 6.ª revisión: el pie gira levantando el talón, no barre el suelo); pie izquierdo en su marca; sin flotar ni atravesar el suelo; rodilla derecha sin volver a flexionarse entre el backswing y el impacto; extensión de cadera ≤ 35° y abducción ≤ 55° (Roaas y Andersson 1982, máximos pasivos). El optimizador mueve la POSICIÓN de la pelvis y la flexión propia del tronco en el fin del backswing (ilustrativa, con la inclinación lateral de la pista ≤ ±15°, ilustrativo); las filas del conjunto activo con media ± DE se mueven hasta ±1 DE (Σz² mínimo). La rodilla derecha apunta como en la FK pero no se separa más de 30° de la dirección del pie (rotación tibial, ilustrativa); el resto lo toma la cadera. Estrechar la estancia (abiertas) solo si la abducción máxima pasa de Martin + 2 DE, como mucho hasta Choi − 1 DE (63 cm). Semiancho del pie 4,5 cm y margen 2 cm: ilustrativos."),
 poblaciones=dict(pedro2022="élite (Pedro 2022)", elliott1989b="alto rendimiento (Elliott 1989b)", elliott1989b_gm="alto rendimiento, grupo Gm (Elliott 1989b)", martin2021="avanzados (Martin 2021)", winter_martin="aproximación (Winter 2009 + protocolo de Martin 2020)", elliott_marsh1989="alto rendimiento (Elliott y Marsh 1989)", martin2020="avanzados (Martin 2020)",
   caprioli2025="aficionados (Caprioli 2025)", caprioli2024="aficionados (Caprioli 2024)", choi2005="resumen (Choi y Kim 2005)", reid2013="revisión (Reid 2013, cita a Elliott 1989)", pedro2026="alto rendimiento (Pedro 2026)", roaas1982="hombres sanos, goniometría pasiva (Roaas y Andersson 1982)"),
 restricciones=[
   dict(tipo="angulo_geom", kf="fin_terminacion", geom="elev_humero_der", dof="hombro_der_abd", grados=90, ref="terminacion_3x90"),
   # v0.6: tren superior de Elliott 1989b Gm (tabla 1, ángulos 2D): el DOF del modelo se ajusta para que el ángulo GEOMÉTRICO valga la media
   dict(tipo="angulo_geom", kf="fin_backswing", geom="elev_humero_der", dof="hombro_der_abd", grados=GM("e89_hombro_bs")[0], ref="e89_hombro_bs", dof2="hombro_der_flex", solo_empunadura=["elliott89"], solo_efecto=["topspin", "plano"]),
   dict(tipo="angulo_geom", kf="impacto", geom="elev_humero_der", dof="hombro_der_abd", grados=GM("e89_hombro_impacto")[0], ref="e89_hombro_impacto", dof2="hombro_der_flex", solo_empunadura=["elliott89"], solo_efecto=["topspin", "plano"]),
   dict(tipo="angulo_geom", kf="fin_backswing", geom="ext_muneca_der", dof="muneca_der_ext", grados=GM("e89_muneca_bs")[0], ref="e89_muneca_bs", solo_empunadura=["elliott89"], solo_efecto=["topspin", "plano"]),
   dict(tipo="angulo_geom", kf="impacto", geom="ext_muneca_der", dof="muneca_der_ext", grados=GM("e89_muneca_impacto")[0], ref="e89_muneca_impacto", solo_empunadura=["elliott89"], solo_efecto=["topspin", "plano"])],
 calibracion_modelo=dict(hombro_der_rot_offset=30, angulo_mango=5,
   nota="Calibración ILUSTRATIVA del maniquí: el cero de la rotación del húmero del modelo no coincide con el del modelo Visual3D de Pedro 2022, así que a la animación se le suman +30° de rotación externa→interna y el mango va a 5° de la mano, para que la raqueta quede en una posición plausible. Los paneles muestran siempre el valor publicado."),
 sin_dato=["Tobillo (derivado por IK con el pie apoyado)", "Rodilla en preparación y terminación (20–46°, ilustrativo)", "Inclinación del tronco: el signo de Elliott 1989b no es claro (ámbar)", "Ángulos de la terminación (salvo la elevación del húmero ≈90° y el codo ≈90° de Reid 2013, cualitativos)", "Punto de impacto del slice defensivo en estancia abierta", "Distancia lateral del impacto en élite (solo hay aficionados, Caprioli 2025)", "EMG propio del slice y del defensivo", "Topspin: Genevois 2020 solo da dirección (más rotación interna y pronación, menos aducción horizontal en la terminación)", "Tren superior en el drive defensivo", "Sidespin", "'Bola pesada' (heavy ball)", "Brazo izquierdo, cabeza y pies (todo ilustrativo)", "Salida y efecto de la bola (ilustrativos)"],
)

os.makedirs(os.path.join(BASE, "datos/golpes"), exist_ok=True)
json.dump(golpe, open(os.path.join(BASE, "datos/golpes/tenis_drive.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
refs = dict(meta=tabla["meta"], fuentes=fuentes, filas=filas)
json.dump(refs, open(os.path.join(BASE, "datos/referencias/tenis_drive_refs.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", len(kf), "keyframes,", len(filas), "filas de referencia")
