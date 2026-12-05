"""Prepara la capa de anatomía realista a partir de BodyParts3D 4.0 (OBJ, reducción 99 %).
© The Database Center for Life Science (DBCLS), BodyParts3D, licencia CC BY-SA 2.1 Japón.
Entrada: /workspace/anatomia_src (zip oficiales descomprimidos). Salida: datos/anatomia/anatomia_datos.js + manifiesto.json.
Uso: /workspace/venv_anatomia/bin/python herramientas/preparar_anatomia.py"""
import os, re, json, base64, math
import numpy as np, fast_simplification as fs
SRC = "/workspace/anatomia_src"; BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "datos/anatomia")
idx = json.load(open(f"{SRC}/indice_isa.json")) + [dict(r, f="bp3d/partof_BP3D_4.0_obj_99/" + r["f"]) for r in json.load(open(f"{SRC}/indice.json"))]
por_nombre = {}
for r in idx: por_nombre.setdefault(r["name"], r)  # primero is-a

def lado(n):
    n = n.lower(); return "der" if re.search(r"\bright\b", n) else "izq" if re.search(r"\bleft\b", n) else None
EXCL = re.compile(r"artery|vein|nerve|branch|tributary|duct|ligament|tendon|sheath|bursa|plexus|sinus|cavity|valve|cusp|papillary|retinacul|fascia|aponeuros|vessel|lymph|ganglion|meniscus|capsule|disk|chorda|septum|trabecula", re.I)
# músculos con datos EMG de la página → id del simulador
MUSC = [("pectoral_mayor", r"pectoralis major"), ("subescapular", r"\bsubscapularis\b"), ("serrato_anterior", r"serratus anterior"),
        ("deltoides_medio", r"\bdeltoid$"), ("biceps", r"biceps brachii"), ("braquial", r"^(left|right) brachialis$"), ("triceps", r"triceps brachii"),
        ("extensores_muneca", r"extensor carpi"), ("flexor_radial_carpo", r"flexor carpi radialis"), ("erector_espinal", r"iliocostalis|longissimus (thoracis|lumborum)|spinalis thoracis"),
        ("oblicuo_externo", r"external oblique$"), ("gluteo_isquios", r"gluteus maximus|biceps femoris|semitendinosus|semimembranosus"),
        ("cuadriceps", r"rectus femoris|vastus"), ("triceps_sural", r"gastrocnemius|\bsoleus\b")]
OTROS_MUSC = r"trapezius|infraspinatus|supraspinatus|teres (major|minor)|gluteus medius|adductor (longus|magnus|brevis)$|tibialis anterior|sartorius|brachioradialis|pronator teres|internal oblique$|coracobrachialis|tensor fasciae latae|gracilis|extensor digitorum$|flexor digitorum superficialis|peroneus longus|fibularis longus|iliacus|psoas major|pectoralis minor|rhomboid|levator scapulae|sternocleidomastoid"
ORG = [("corazon", r"^wall of (left|right) atrium$|^wall of ventricle$"), ("vias_aereas", r"^trachea$|main bronchus|bronchial tree"),
       ("estomago", r"^stomach$"), ("bazo", r"^spleen$"), ("rinones", r"^(left|right) kidney$"), ("pancreas", r"^pancreas$"), ("esofago", r"^esophagus$"),
       ("intestino", r"^duodenum$|jejunum|ileum|colon$|^rectum$"), ("vejiga", r"^urinary bladder$"), ("diafragma", r"^diaphragm$"),
       ("higado_parcial", r"^caudate lobe of liver$"), ("cerebro", r"white matter of (left|right) cerebral hemisphere|^cerebellum$|gyrus$|lobule$|occipital lobe$")]
HUESO = re.compile(r"\b(bone|vertebra|rib|humerus|radius|ulna|femur|tibia|fibula|patella|scapula|clavicle|sacrum|coccyx|phalanx|metacarpal|metatarsal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|talus|calcaneus|navicular|cuboid|cuneiform|mandible|maxilla|manubrium|sternum|xiphoid|atlas|axis|hyoid|costal cartilage|vomer)\b", re.I)

def segmento(n, tipo, clave):
    l = n.lower(); s = lado(n)
    if tipo == "organo": return "cabeza" if clave == "cerebro" else "torax"
    if re.search(r"humerus|biceps brachii|brachialis|triceps|deltoid|coracobrachialis", l): return f"brazo_{s}"
    if re.search(r"radius|ulna|carpi|brachioradialis|pronator|extensor digitorum$|flexor digitorum superficialis", l): return f"antebrazo_{s}"
    if re.search(r"metacarpal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|finger|thumb|pollicis", l): return f"mano_{s}"
    if re.search(r"femur|patella|vastus|rectus femoris|biceps femoris|semiten|semimem|sartorius|adductor|gracilis", l): return f"muslo_{s}"
    if re.search(r"tibia|fibula|gastrocnemius|soleus|tibialis|peroneus|fibularis", l): return f"pierna_{s}"
    if re.search(r"talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|toe|hallux", l): return f"pie_{s}"
    if re.search(r"hip bone|sacrum|coccyx|gluteus|iliacus|tensor fasciae", l): return "pelvis"
    if re.search(r"lumbar vertebra", l): return "pelvis"
    if re.search(r"frontal bone|parietal|occipital bone|temporal bone|sphenoid|ethmoid|maxilla|mandible|zygomatic|nasal bone|lacrimal|palatine|vomer|inferior nasal concha|hyoid", l): return "cabeza"
    return "torax"

piezas = []
for n, r in por_nombre.items():
    if EXCL.search(n) and not re.search(r"wall of ventricle", n, re.I): continue
    tipo = clave = None
    for cid, rx in MUSC:
        if re.search(rx, n, re.I): tipo, clave = "musculo", cid; break
    if not tipo and re.search(OTROS_MUSC, n, re.I): tipo, clave = "musculo", "otro"
    if not tipo:
        for oid, rx in ORG:
            if re.search(rx, n, re.I): tipo, clave = "organo", oid; break
    if not tipo and HUESO.search(n) and not re.search(r"muscle|cartilage of|joint", n, re.I): tipo, clave = "hueso", "hueso"
    if not tipo: continue
    seg = segmento(n, tipo, clave)
    if seg.endswith("_None"): continue
    piezas.append(dict(nombre=n, tipo=tipo, clave=clave, seg=seg, f=os.path.join(SRC, r["f"])))

def leer_obj(f):
    V, F = [], []
    for l in open(f, errors="ignore"):
        if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("f "):
            ids = [int(x.split("/")[0]) - 1 for x in l.split()[1:]]
            for k in range(1, len(ids) - 1): F.append([ids[0], ids[k], ids[k + 1]])
    V = np.array(V, dtype=np.float64); V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1) / 1000.0  # BP3D (mm, Z arriba, −Y anterior) → bio3d (m, Y arriba, +Z anterior)
    return V, np.array(F, dtype=np.int64)

mallas = {}
for p in piezas: mallas[p["nombre"]] = leer_obj(p["f"])
def verts(n): return mallas[n][0]
def extremo(n, arriba=True, frac=0.06, filtro=None):
    V = verts(n); y = V[:, 1]; L = y.max() - y.min()
    m = y >= y.max() - frac * L if arriba else y <= y.min() + frac * L
    W = V[m]
    if filtro is not None: W = W[filtro(W)]
    return W.mean(0)
J = {}
for s, S in (("der", "Right"), ("izq", "Left")):
    J[f"hombro_{s}"] = extremo(f"{S} humerus", True, 0.06)
    J[f"codo_{s}"] = extremo(f"{S} humerus", False, 0.05)
    J[f"muneca_{s}"] = (extremo(f"{S} radius", False, 0.04) + extremo(f"{S} ulna", False, 0.04)) / 2
    J[f"indice_{s}"] = extremo(f"{S} third metacarpal bone", False, 0.1)
    fem = verts(f"{S} femur"); cx = fem[:, 0].mean()
    J[f"cadera_{s}"] = extremo(f"{S} femur", True, 0.08, (lambda W, cx=cx, s=s: (W[:, 0] > cx) if s == "der" else (W[:, 0] < cx)))
    J[f"rodilla_{s}"] = extremo(f"{S} femur", False, 0.05)
    J[f"tobillo_{s}"] = (extremo(f"{S} tibia", False, 0.03) + extremo(f"{S} fibula", False, 0.03)) / 2
    cal = verts(f"{S} calcaneus"); J[f"talon_{s}"] = cal[cal[:, 2].argmin()]
    mt = verts(f"{S} first metatarsal bone"); J[f"pie_{s}"] = mt[mt[:, 2].argmax()]
c7 = [p for p in piezas if p["nombre"].lower() == "seventh cervical vertebra"]
J["cuello"] = verts("Seventh cervical vertebra").mean(0) if c7 else (J["hombro_der"] + J["hombro_izq"]) / 2
J["centro_pelvis"] = (J["cadera_der"] + J["cadera_izq"]) / 2
cr = np.vstack([verts(n) for n in ["Frontal bone", "Occipital bone"] if n in mallas]); J["centro_cabeza"] = cr.mean(0)
ytop = max(v[0][:, 1].max() for v in mallas.values()); ybot = min(v[0][:, 1].min() for v in mallas.values())

# simplificación (quadric) y empaquetado por grupo (segmento, tipo, clave, lado)
OBJ = {"hueso": 0.45, "musculo": 0.55, "organo": 0.6}  # fracción de caras a quitar
grupos = {}
for p in piezas:
    V, F = mallas[p["nombre"]]
    if len(F) > 300:
        try: V, F = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=OBJ[p["tipo"]])
        except Exception: pass
    clave = (p["seg"], p["tipo"], p["clave"], lado(p["nombre"]) if p["tipo"] == "musculo" else None)
    g = grupos.setdefault(clave, dict(V=[], F=[], nombres=[], n=0))
    g["V"].append(np.asarray(V, dtype=np.float32)); g["F"].append(np.asarray(F, dtype=np.int64) + g["n"]); g["n"] += len(V); g["nombres"].append(p["nombre"])
salida = []; tot_v = tot_f = 0
for (seg, tipo, clave, ld), g in grupos.items():
    V = np.vstack(g["V"]); F = np.vstack(g["F"]); tot_v += len(V); tot_f += len(F)
    mn = V.min(0); mx = V.max(0); esc = np.maximum(mx - mn, 1e-6)
    Q = np.round((V - mn) / esc * 65535).astype(np.uint16)
    I = F.astype(np.uint16 if len(V) < 65536 else np.uint32)
    salida.append(dict(seg=seg, tipo=tipo, clave=clave, lado=ld, nombres=sorted(g["nombres"]), min=mn.round(5).tolist(), esc=esc.round(5).tolist(),
                       u32=bool(I.dtype == np.uint32), v=base64.b64encode(Q.tobytes()).decode(), i=base64.b64encode(I.tobytes()).decode(), nv=len(V), nf=len(F)))
licencia = "BodyParts3D, © The Database Center for Life Science (DBCLS), licencia CC BY-SA 2.1 Japón (https://creativecommons.org/licenses/by-sa/2.1/jp/deed.es). Mallas 4.0 con reducción de polígonos del 99 %, simplificadas otra vez y reordenadas por segmento. Fuente: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html"
datos = dict(formato="bio3d-anatomia/1", licencia=licencia, reposo={k: np.round(v, 4).tolist() for k, v in J.items()}, altura=round(ytop - ybot, 4), grupos=salida)
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, "anatomia_datos.js"), "w") as f: f.write("// GENERADO por herramientas/preparar_anatomia.py. " + licencia + "\nwindow.BIO3D_ANATOMIA = " + json.dumps(datos, separators=(",", ":")) + ";\n")
man = dict(formato="bio3d-anatomia/1", licencia=licencia, altura_modelo_m=datos["altura"], vertices=tot_v, triangulos=tot_f,
           grupos=[dict(seg=s["seg"], tipo=s["tipo"], clave=s["clave"], lado=s["lado"], nv=s["nv"], nf=s["nf"], piezas=s["nombres"]) for s in salida],
           faltan_en_bodyparts3d_4_0=["pulmones (solo árbol bronquial y tráquea)", "hígado completo (solo lóbulo caudado)", "dorsal ancho", "recto abdominal", "piel"])
json.dump(man, open(os.path.join(OUT, "manifiesto.json"), "w"), ensure_ascii=False, indent=1)
print(len(piezas), "piezas,", len(salida), "grupos,", tot_v, "vértices,", tot_f, "triángulos,", round(os.path.getsize(os.path.join(OUT, "anatomia_datos.js")) / 1e6, 1), "MB")
print({t: sum(1 for p in piezas if p["tipo"] == t) for t in ("hueso", "musculo", "organo")}, "altura", datos["altura"])
print({k: np.round(v, 3).tolist() for k, v in J.items()})
