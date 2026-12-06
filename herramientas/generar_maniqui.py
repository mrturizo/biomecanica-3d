# Genera el maniquí del fútbol a partir de la malla base de MakeHuman (activos CC0).
# Salida: datos/futbol/maniqui.glb, con skinning del rig por defecto y un atributo _ropa.
# Se ejecuta con Blender sin interfaz:
#   blender --background --python herramientas/generar_maniqui.py
#
# Los archivos de MakeHuman no se versionan. Se leen de MH_DIR (por defecto /tmp/mh).

import json
import math
import os
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Vector

MH = os.environ.get("MH_DIR", "/tmp/mh")
SALIDA = os.environ.get("MH_SALIDA", os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "datos", "futbol", "maniqui.glb"))
LARGO_PIERNA = 0.86  # muslo + pierna del esqueleto analítico (Winter, estatura 1,78)

OBJETIVOS = [
    ("caucasian-male-young.target", 1.0),
    ("universal-male-young-maxmuscle-minweight.target", 1.0),
    ("torso-muscle-pectoral-incr.target", 0.62),
    ("torso-muscle-dorsi-incr.target", 0.45),
    ("stomach-tone-incr.target", 1.0),
    ("l-upperarm-shoulder-muscle-incr.target", 0.85),
    ("r-upperarm-shoulder-muscle-incr.target", 0.85),
    ("l-upperarm-muscle-incr.target", 0.55),
    ("r-upperarm-muscle-incr.target", 0.55),
    ("l-lowerarm-muscle-incr.target", 0.4),
    ("r-lowerarm-muscle-incr.target", 0.4),
    ("l-upperleg-muscle-incr.target", 0.8),
    ("r-upperleg-muscle-incr.target", 0.8),
    ("l-lowerleg-muscle-incr.target", 0.85),
    ("r-lowerleg-muscle-incr.target", 0.85),
    ("measure-waist-circ-decr.target", 0.42),
    ("measure-shoulder-dist-incr.target", 0.22),
    ("measure-thigh-circ-incr.target", 0.35),
    ("measure-calf-circ-incr.target", 0.48),
]


def cargar_obj(path):
    verts = []
    caras = []
    en_cuerpo = False
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            if line.startswith("v "):
                x, y, z = (float(t) for t in line.split()[1:4])
                verts.append((x, y, z))
            elif line.startswith("g "):
                en_cuerpo = line.split()[1] == "body"
            elif line.startswith("f ") and en_cuerpo:
                cara = []
                for tok in line.split()[1:]:
                    cara.append(int(tok.split("/")[0]) - 1)
                caras.append(cara)
    return np.array(verts, dtype=np.float64), caras


def aplicar_objetivo(verts, path, peso):
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            if not line or line[0] in "#\n":
                continue
            p = line.split()
            if len(p) < 4 or not p[0].lstrip("-").isdigit():
                continue
            i = int(p[0])
            if i < 0 or i >= len(verts):
                continue
            verts[i, 0] += float(p[1]) * peso
            verts[i, 1] += float(p[2]) * peso
            verts[i, 2] += float(p[3]) * peso


def centro(verts, indices):
    pts = verts[np.array(indices, dtype=np.int64)]
    return pts.mean(axis=0)


def normalizar(v):
    n = float(np.linalg.norm(v))
    if n < 1e-10:
        return np.zeros(3)
    return v / n


def eje_x_hueso(cabeza, cola, normal):
    direccion = normalizar(cola - cabeza)
    normal = normalizar(normal)
    z_eje = normalizar(np.cross(normal, direccion))
    if np.linalg.norm(z_eje) < 1e-8:
        return None
    return normalizar(np.cross(direccion, z_eje))


def suavizar_rostro(verts, caras, cuello_y):
    """Sustituye ojos, nariz y boca por un cascarón. Conserva cráneo y orejas.

    Devuelve los índices del rostro para soldar después la cavidad de la boca.
    """
    n = 13380
    vecinos = [set() for _ in range(n)]
    for cara in caras:
        k = len(cara)
        for a in range(k):
            i = cara[a]
            j = cara[(a + 1) % k]
            if i < n and j < n:
                vecinos[i].add(j)
                vecinos[j].add(i)
    cabeza = [i for i in range(n) if verts[i, 1] > cuello_y + 0.02]
    if len(cabeza) < 50:
        return []
    c = verts[cabeza].mean(axis=0)
    rel = verts[cabeza] - c
    rx = float(np.percentile(np.abs(rel[:, 0]), 90))
    ry = float(np.percentile(np.abs(rel[:, 1]), 92))
    atras = float(np.percentile(rel[:, 2], 8))
    nariz = float(np.percentile(rel[:, 2], 99))
    # El cascarón queda delante del centro, más corto que la nariz original.
    rz = max(0.25, (nariz - atras) * 0.34)
    print(f"rostro rx={rx:.3f} ry={ry:.3f} rz={rz:.3f} profundidad={nariz - atras:.3f}")
    frente = []
    for i in cabeza:
        x, y, z = verts[i] - c
        if abs(x) > rx * 0.62:
            continue
        if y < -ry * 0.05:
            continue
        if z < atras + (nariz - atras) * 0.28:
            continue
        t = 1.0 - (x / max(rx, 1e-4)) ** 2 - (y / max(ry, 1e-4)) ** 2
        if t <= 0.04:
            continue
        destino = rz * math.sqrt(t) * 0.9
        verts[i, 2] = c[2] + z * 0.12 + destino * 0.88
        frente.append(i)
    for _ in range(8):
        nuevo = verts.copy()
        for i in frente:
            nb = list(vecinos[i])
            if len(nb) < 2:
                continue
            nuevo[i] = verts[i] * 0.4 + verts[nb].mean(axis=0) * 0.6
        verts[:] = nuevo
    return frente


def suavizar_ingle(verts, caras, pubis):
    n = 13380
    vecinos = [set() for _ in range(n)]
    for cara in caras:
        k = len(cara)
        for a in range(k):
            i = cara[a]
            j = cara[(a + 1) % k]
            if i < n and j < n:
                vecinos[i].add(j)
                vecinos[j].add(i)
    zona = []
    for i in range(n):
        d = verts[i] - pubis
        if abs(d[0]) < 0.055 and abs(d[1]) < 0.07 and -0.02 < d[2] < 0.09:
            zona.append(i)
    for _ in range(12):
        nuevo = verts.copy()
        for i in zona:
            nb = list(vecinos[i])
            if len(nb) < 2:
                continue
            m = verts[nb].mean(axis=0)
            nuevo[i] = verts[i] * 0.35 + m * 0.65
            # Empuja el relieve hacia el cuerpo para que el maniquí no tenga sexo anatómico.
            nuevo[i, 2] = min(nuevo[i, 2], pubis[2] + 0.012)
        verts[:] = nuevo


def mh_a_blender(p):
    # MakeHuman: X izquierda del personaje, Y arriba, Z adelante.
    # Blender: Z arriba. El exportador glTF pasa a Y arriba y +Z adelante.
    return (float(p[0]), float(-p[2]), float(p[1]))


def dir_a_blender(d):
    return Vector((float(d[0]), float(-d[2]), float(d[1])))


def construir():
    print("cargando malla base")
    verts, caras = cargar_obj(os.path.join(MH, "base.obj"))
    for nombre, peso in OBJETIVOS:
        ruta = os.path.join(MH, "targets", nombre)
        print("objetivo", nombre, peso)
        aplicar_objetivo(verts, ruta, peso)

    esqueleto = json.load(open(os.path.join(MH, "default.mhskel"), encoding="utf-8"))
    pesos = json.load(open(os.path.join(MH, "default_weights.mhw"), encoding="utf-8"))
    juntas = {k: centro(verts, v) for k, v in esqueleto["joints"].items()}

    cuello = juntas["neck01____head"]
    rostro = suavizar_rostro(verts, caras, float(cuello[1]))
    cadera_l = juntas["upperleg01.L____head"]
    cadera_r = juntas["upperleg01.R____head"]
    pubis = (cadera_l + cadera_r) / 2.0
    pubis = pubis.copy()
    pubis[1] -= 0.045
    pubis[2] += 0.02
    suavizar_ingle(verts, caras, pubis)
    # Las juntas de los cubos auxiliares también se movieron con los objetivos de macro.
    juntas = {k: centro(verts, v) for k, v in esqueleto["joints"].items()}

    tobillo = juntas["foot.L____head"]
    cadera = juntas["upperleg01.L____head"]
    largo = abs(float(cadera[1] - tobillo[1]))
    escala = LARGO_PIERNA / largo
    ys = verts[:13380, 1] * escala
    suelo = float(ys.min())
    print(f"largo de pierna {largo:.3f} u  escala {escala:.5f}  altura {(ys.max()-suelo):.3f} m")
    verts *= escala
    for k in juntas:
        juntas[k] = juntas[k] * escala
        juntas[k][1] -= suelo
    verts[:, 1] -= suelo

    # --- escena de Blender ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    malla = bpy.data.meshes.new("cuerpo")
    coords = [mh_a_blender(v) for v in verts[:13380]]
    malla.from_pydata(coords, [], caras)
    malla.update()
    obj = bpy.data.objects.new("cuerpo", malla)
    bpy.context.collection.objects.link(obj)

    arm_data = bpy.data.armatures.new("armadura")
    arm = bpy.data.objects.new("armadura", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")

    huesos = esqueleto["bones"]
    planos = esqueleto["planes"]
    editados = {}
    for nombre, defin in huesos.items():
        h = juntas[defin["head"]]
        t = juntas[defin["tail"]]
        if np.linalg.norm(t - h) < 1e-5:
            t = h + np.array([0.0, 0.01, 0.0])
        eb = arm_data.edit_bones.new(nombre)
        eb.head = mh_a_blender(h)
        eb.tail = mh_a_blender(t)
        editados[nombre] = eb
    for nombre, defin in huesos.items():
        padre = defin.get("parent")
        if padre and padre in editados:
            editados[nombre].parent = editados[padre]
            editados[nombre].use_connect = False

    for nombre, defin in huesos.items():
        plano = defin.get("rotation_plane")
        if not isinstance(plano, str) or plano not in planos:
            continue
        nombres = planos[plano]
        if any(n not in juntas for n in nombres):
            continue
        p1, p2, p3 = (juntas[n] for n in nombres)
        pvec = normalizar(p2 - p1)
        yvec = normalizar(p3 - p2)
        normal = np.cross(yvec, pvec)
        x_mh = eje_x_hueso(juntas[defin["head"]], juntas[defin["tail"]], normal)
        if x_mh is None:
            continue
        objetivo = dir_a_blender(x_mh)
        if objetivo.length < 1e-8:
            continue
        eb = editados[nombre]
        mejor = -2.0
        mejor_roll = eb.roll
        for paso in range(72):
            eb.roll = paso * math.pi / 36.0
            d = eb.x_axis.dot(objetivo)
            if d > mejor:
                mejor = d
                mejor_roll = eb.roll
        eb.roll = mejor_roll

    bpy.ops.object.mode_set(mode="OBJECT")

    grupos = {}
    for nombre in huesos:
        grupos[nombre] = obj.vertex_groups.new(name=nombre)
    for nombre, lista in pesos["weights"].items():
        grupo = grupos.get(nombre)
        if grupo is None:
            continue
        for indice, w in lista:
            if indice < 13380 and w > 0:
                grupo.add([int(indice)], float(w), "REPLACE")

    # Suelda la cavidad de la boca contra el cascarón del rostro.
    if rostro:
        grupo_rostro = obj.vertex_groups.new(name="_rostro")
        grupo_rostro.add([int(i) for i in rostro], 1.0, "REPLACE")
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.vertex_group_set_active(group="_rostro")
        bpy.ops.object.vertex_group_select()
        bpy.ops.mesh.remove_doubles(threshold=0.0035)
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        print("vertices tras soldar el rostro", len(malla.vertices))
        indice_rostro = obj.vertex_groups.find("_rostro")
        if indice_rostro >= 0:
            obj.vertex_groups.remove(obj.vertex_groups[indice_rostro])

    # Cierra ojos, boca y narinas. Los vértices nuevos heredan el peso del borde.
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(malla)
    bm.verts.ensure_lookup_table()
    borde = [e for e in bm.edges if e.is_boundary]
    print("aristas de borde antes de cerrar", len(borde))
    if borde:
        bmesh.ops.holes_fill(bm, edges=borde, sides=0)
    bmesh.update_edit_mesh(malla)
    bpy.ops.object.mode_set(mode="OBJECT")
    # Reparte peso a los vértices sin grupo (el relleno).
    for _ in range(6):
        faltan = []
        for v in malla.vertices:
            if len(v.groups) == 0:
                faltan.append(v.index)
        if not faltan:
            break
        bm = bmesh.new()
        bm.from_mesh(malla)
        bm.verts.ensure_lookup_table()
        nuevos = {}
        for indice in faltan:
            acum = {}
            cuenta = 0
            for e in bm.verts[indice].link_edges:
                otro = e.other_vert(bm.verts[indice]).index
                for g in malla.vertices[otro].groups:
                    acum[g.group] = acum.get(g.group, 0.0) + g.weight
                    cuenta += 1
            if acum:
                total = sum(acum.values()) or 1.0
                nuevos[indice] = {k: val / total for k, val in acum.items()}
        bm.free()
        for indice, pesos_v in nuevos.items():
            for gi, w in pesos_v.items():
                obj.vertex_groups[gi].add([indice], w, "REPLACE")
        print("relleno con peso", len(nuevos), "siguen sin peso", len(faltan) - len(nuevos))

    mod = obj.modifiers.new("piel", "SUBSURF")
    mod.levels = 1
    mod.render_levels = 1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="piel")
    for poly in malla.polygons:
        poly.use_smooth = True
    print("vertices tras subdividir", len(malla.vertices), "caras", len(malla.polygons))

    # Atributo de zona de ropa: 0 piel, 1 camiseta, 2 short, 3 media, 4 guayo.
    nombres_grupo = [g.name for g in obj.vertex_groups]
    cabeza_z = mh_a_blender(juntas["neck01____head"])[2]
    cadera_z = mh_a_blender(juntas["upperleg01.L____head"])[2]
    rodilla_z = mh_a_blender(juntas["lowerleg01.L____head"])[2]
    tobillo_z = mh_a_blender(juntas["foot.L____head"])[2]
    hombro_z = mh_a_blender(juntas["upperarm01.L____head"])[2]
    codo_z = mh_a_blender(juntas["lowerarm01.L____head"])[2]
    # Short a medio muslo, media hasta la rodilla, manga solo en el deltoides.
    corte_short = rodilla_z + 0.50 * (cadera_z - rodilla_z)
    corte_manga = codo_z + 0.58 * (hombro_z - codo_z)
    cintura_z = cadera_z + 0.045

    def peso_de(vert, prefijos):
        total = 0.0
        for g in vert.groups:
            nombre = nombres_grupo[g.group]
            if nombre.startswith(prefijos):
                total += g.weight
        return total

    valores = np.zeros(len(malla.vertices), dtype=np.float32)
    for v in malla.vertices:
        z = v.co.z
        mano = peso_de(v, ("wrist", "metacarpal", "finger"))
        if mano > 0.34 or z > cabeza_z - 0.015:
            zona = 0.0
        elif z < tobillo_z + 0.018:
            zona = 4.0
        elif z < rodilla_z + 0.012:
            zona = 3.0
        elif z < corte_short:
            zona = 0.0
        elif peso_de(v, ("lowerarm",)) > 0.4 or (peso_de(v, ("upperarm",)) > 0.45 and z < corte_manga):
            zona = 0.0
        elif z < cintura_z:
            zona = 2.0
        elif z < cabeza_z:
            zona = 1.0
        else:
            zona = 0.0
        valores[v.index] = zona
    attr = malla.attributes.new("_ropa", "FLOAT", "POINT")
    attr.data.foreach_set("value", valores)
    print("zonas", {k: int((valores == k).sum()) for k in (0, 1, 2, 3, 4)})

    obj.parent = arm
    modificador = obj.modifiers.new("piel", "ARMATURE")
    modificador.object = arm

    mat = bpy.data.materials.new("plata")
    mat.use_nodes = True
    obj.data.materials.append(mat)

    for bloque in (obj, arm, malla, arm_data):
        bloque.use_fake_user = False

    os.makedirs(os.path.dirname(SALIDA), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=SALIDA,
        export_format="GLB",
        use_selection=False,
        export_apply=True,
        export_skins=True,
        export_animations=False,
        export_morph=False,
        export_yup=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_normals=True,
    )
    print("glb", SALIDA, os.path.getsize(SALIDA))

    if os.environ.get("MH_PREVIEW") == "1":
        previsualizar(obj, arm)


def previsualizar(obj, arm):
    ruta = os.environ.get("MH_PREVIEW_PNG", "/tmp/mh/preview.png")
    escena = bpy.context.scene
    escena.render.engine = "CYCLES"
    escena.cycles.device = "CPU"
    escena.cycles.samples = 16
    escena.render.resolution_x = 720
    escena.render.resolution_y = 960
    escena.render.filepath = ruta
    escena.view_settings.view_transform = "AgX"
    mundo = bpy.data.worlds.new("estudio")
    escena.world = mundo
    mundo.use_nodes = True
    fondo = mundo.node_tree.nodes["Background"]
    fondo.inputs[0].default_value = (0.55, 0.55, 0.58, 1)
    fondo.inputs[1].default_value = 0.8
    bsdf = obj.data.materials[0].node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.78, 0.79, 0.82, 1)
        bsdf.inputs["Metallic"].default_value = 0.86
        bsdf.inputs["Roughness"].default_value = 0.22
    cam_data = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.collection.objects.link(cam)
    escena.camera = cam
    cam_data.lens = 58
    luz = bpy.data.lights.new("key", "AREA")
    luz.energy = 350
    luz.size = 2.2
    luz_obj = bpy.data.objects.new("key", luz)
    bpy.context.collection.objects.link(luz_obj)
    luz_obj.location = (-1.4, -2.4, 2.2)
    relleno = bpy.data.lights.new("fill", "AREA")
    relleno.energy = 120
    relleno_obj = bpy.data.objects.new("fill", relleno)
    bpy.context.collection.objects.link(relleno_obj)
    relleno_obj.location = (1.6, -1.2, 1.4)

    def mirar(origen, destino):
        cam.location = Vector(origen)
        cam.rotation_euler = (Vector(destino) - cam.location).to_track_quat("-Z", "Y").to_euler()

    mirar((1.05, -3.05, 0.92), (0.0, 0.0, 0.9))
    bpy.ops.render.render(write_still=True)
    print("preview", ruta)
    escena.render.filepath = ruta.replace(".png", "_cabeza.png")
    mirar((0.28, -0.72, 1.58), (0.0, 0.0, 1.55))
    bpy.ops.render.render(write_still=True)
    print("preview cabeza", escena.render.filepath)


if __name__ == "__main__":
    construir()
