// Reproduce la marcha del maniquí (clips del GLB) y los gestos horneados.
// La marcha y el golpe se cruzan con AnimationMixer.crossFadeTo.
// El pie de apoyo se clava en el suelo y, si aún resbala, un CCDIKSolver
// corrige solo esa pierna.
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  LoopOnce,
  LoopRepeat,
  Matrix4,
  Quaternion,
  QuaternionKeyframeTrack,
  Skeleton,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { CCDIKSolver } from "three/examples/jsm/animation/CCDIKSolver.js";
import documento from "../../datos/futbol/gestos.json" with { type: "json" };
import { RADIO_BALON } from "./motor.js";

const G = 9.81;
const R2D = 180 / Math.PI;
const APROX = new Set(["pase_interior", "saque_banda", "cabezazo_defensivo", "cabezazo_ofensivo"]);

const LOCO_DE = {
  pase_interior: "Jog_Fwd_Loop",
  saque_banda: "Idle_Loop",
  cabezazo_defensivo: "Jog_Fwd_Loop",
  cabezazo_ofensivo: "Jog_Fwd_Loop",
};

// Velocidades de salida del balón que se ve. No salen de la velocidad del pie
// de la toma: esa toma es lenta y el artículo pide otra cifra.
const SALIDA = {
  pase_interior: { v: 14, el: 0, rumbo: 0 },
  despeje: { v: 28, el: 24, rumbo: 0 },
  centro_natural: { v: 20, el: 16, rumbo: 30 },
  centro_cambiado: { v: 21, el: 14, rumbo: -18 },
  remate_al_arco: { v: 28, el: 8, rumbo: 0 },
  tiro_libre: { v: 27, el: 12, rumbo: 4 },
  tiro_penal: { v: 20, el: 6, rumbo: -3 },
  saque_banda: { v: 15, el: 30, rumbo: 0 },
  cabezazo_defensivo: { v: 4.92, el: 26, rumbo: 0 },
  cabezazo_ofensivo: { v: 8.3, el: 0, rumbo: 0 },
};

function velocidadDe(id) {
  const s = SALIDA[id] || { v: 20, el: 8, rumbo: 0 };
  const el = (s.el * Math.PI) / 180;
  const ru = (s.rumbo * Math.PI) / 180;
  const vh = s.v * Math.cos(el);
  return new Vector3(Math.sin(ru) * vh, s.v * Math.sin(el), Math.cos(ru) * vh);
}

function suave(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
function rampa(t, a, b) {
  if (b <= a) return t >= b ? 1 : 0;
  return suave((t - a) / (b - a));
}
function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

const _q = new Quaternion();
const _qp = new Quaternion();
const _v = new Vector3();
const _v2 = new Vector3();
const _eje = new Vector3();

function apuntar(bone, dirMundo, peso) {
  const hijo = bone.children.find((c) => c.isBone && !c.name.startsWith("IK_"));
  if (!hijo || peso < 0.001) return;
  const antes = bone.quaternion.clone();
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(_q);
  _eje.copy(hijo.position);
  if (_eje.lengthSq() < 1e-8) return;
  _eje.normalize().applyQuaternion(_q);
  const destino = dirMundo.clone().normalize();
  if (_eje.dot(destino) > 0.999) return;
  const delta = new Quaternion().setFromUnitVectors(_eje, destino);
  delta.multiply(_q);
  if (bone.parent) bone.parent.getWorldQuaternion(_qp);
  else _qp.identity();
  bone.quaternion.copy(_qp.invert().multiply(delta));
  bone.quaternion.copy(antes.slerp(bone.quaternion, peso));
  bone.updateWorldMatrix(true, false);
}

function orientarPie(bone, dir, peso) {
  if (peso < 0.001) return;
  const y = dir.clone().normalize();
  const abajo = new Vector3(0, -1, 0);
  const z = abajo.addScaledVector(y, -abajo.dot(y));
  if (z.lengthSq() < 1e-5) return;
  z.normalize();
  const x = new Vector3().crossVectors(y, z).normalize();
  z.crossVectors(x, y).normalize();
  const base = new Matrix4().makeBasis(x, y, z);
  const mundo = new Quaternion().setFromRotationMatrix(base);
  bone.updateWorldMatrix(true, false);
  if (bone.parent) bone.parent.getWorldQuaternion(_qp);
  else _qp.identity();
  const local = _qp.invert().multiply(mundo);
  bone.quaternion.slerp(local, peso);
  bone.updateWorldMatrix(true, false);
}

function mirarCabeza(cabeza, peso) {
  if (!cabeza || peso < 0.001) return;
  cabeza.updateWorldMatrix(true, false);
  cabeza.getWorldQuaternion(_q);
  const frente = new Vector3(0, 0, 1).applyQuaternion(_q);
  const destino = new Vector3(0, 0.02, 1).normalize();
  if (frente.dot(destino) > 0.999) return;
  const delta = new Quaternion().setFromUnitVectors(frente.normalize(), destino);
  const mundo = delta.multiply(_q);
  if (cabeza.parent) cabeza.parent.getWorldQuaternion(_qp);
  else _qp.identity();
  cabeza.quaternion.slerp(_qp.invert().multiply(mundo), peso);
  cabeza.updateWorldMatrix(true, false);
}

function inclinar(bone, rad, peso) {
  if (Math.abs(peso) < 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(_q);
  const tilt = new Quaternion().setFromAxisAngle(_eje.set(1, 0, 0), rad * peso);
  tilt.multiply(_q);
  if (bone.parent) bone.parent.getWorldQuaternion(_qp);
  else _qp.identity();
  bone.quaternion.copy(_qp.invert().multiply(tilt));
  bone.updateWorldMatrix(true, false);
}

function anguloHuesos(origen, medio, fin) {
  const a = _v.copy(medio).sub(origen);
  const b = _v2.copy(fin).sub(medio);
  const la = a.length();
  const lb = b.length();
  if (la < 1e-6 || lb < 1e-6) return 0;
  return Math.acos(clamp(a.dot(b) / (la * lb), -1, 1)) * R2D;
}

export function crearReproductor(gltf, rig) {
  rig.add(gltf.scene);
  const mallas = [];
  gltf.scene.traverse((o) => {
    if (o.isSkinnedMesh) mallas.push(o);
  });
  const malla = mallas[0];
  const base = malla.skeleton;
  const huesos = base.bones.slice();
  const inversas = base.boneInverses.map((m) => m.clone());
  const anclas = new Group();
  const objetivos = {};
  for (const lado of ["L", "R"]) {
    const hueso = new Bone();
    hueso.name = "IK_" + lado;
    anclas.add(hueso);
    huesos.push(hueso);
    const inv = new Matrix4();
    inversas.push(inv);
    objetivos[lado] = hueso;
  }
  const esqueleto = new Skeleton(huesos, inversas);
  for (const m of mallas) m.bind(esqueleto, m.bindMatrix);

  const indice = (nombre) => huesos.findIndex((h) => h.name === nombre);
  const iks = ["L", "R"].map((lado) => ({
    target: indice("IK_" + lado),
    effector: indice("DEF-foot" + lado),
    links: [
      { index: indice("DEF-shin" + lado) },
      { index: indice("DEF-thigh" + lado) },
    ],
    iteration: 14,
    maxAngle: 0.7,
  }));
  const ik = new CCDIKSolver(malla, iks);
  const porNombre = new Map(huesos.map((h) => [h.name, h]));
  const hueso = (nombre) => porNombre.get(nombre);
  gltf.scene.updateMatrixWorld(true);
  const suelaReposo = {
    L: hueso("DEF-footL").getWorldQuaternion(new Quaternion()),
    R: hueso("DEF-footR").getWorldQuaternion(new Quaternion()),
  };

  function plantarSuela(lado) {
    const pie = hueso("DEF-foot" + lado);
    pie.updateWorldMatrix(true, false);
    if (pie.parent) pie.parent.getWorldQuaternion(_qp);
    else _qp.identity();
    pie.quaternion.copy(_qp.invert().multiply(suelaReposo[lado]));
    pie.updateWorldMatrix(true, true);
  }

  const mixer = new AnimationMixer(gltf.scene);
  const accionesLoco = {};
  for (const nombre of Object.keys(documento.loco)) {
    const clip = gltf.animations.find((a) => a.name === nombre);
    if (!clip) continue;
    const accion = mixer.clipAction(clip);
    accion.setLoop(LoopRepeat, Infinity);
    accion.enabled = true;
    accion.setEffectiveWeight(0);
    accion.play();
    accionesLoco[nombre] = accion;
  }

  const cacheLoco = {};
  function muestrearLoco(nombre) {
    const accion = accionesLoco[nombre];
    const dur = accion.getClip().duration;
    const n = 72;
    const muestras = [];
    for (const otra of Object.values(accionesLoco)) otra.setEffectiveWeight(otra === accion ? 1 : 0);
    for (let i = 0; i <= n; i++) {
      mixer.setTime((dur * i) / n);
      gltf.scene.updateMatrixWorld(true);
      const punto = (nom) => hueso(nom).getWorldPosition(new Vector3());
      muestras.push({ t: (dur * i) / n, L: punto("DEF-footL"), R: punto("DEF-footR") });
    }
    cacheLoco[nombre] = { dur, muestras };
  }
  for (const nombre of Object.keys(accionesLoco)) muestrearLoco(nombre);

  const clipsGolpe = new Map();
  function clipDe(id, t0) {
    const clave = id + "@" + t0.toFixed(3);
    if (clipsGolpe.has(clave)) return clipsGolpe.get(clave);
    const g = documento.gestos[id];
    const utiles = [];
    for (let i = 0; i < g.t.length; i++) if (g.t[i] >= t0 - 1e-3) utiles.push(i);
    const times = utiles.map((i) => g.t[i] - t0);
    const tracks = [];
    const nb = documento.huesos.length;
    for (let b = 0; b < nb; b++) {
      const values = new Float32Array(utiles.length * 4);
      for (let k = 0; k < utiles.length; k++) values.set(g.q[utiles[k]].slice(b * 4, b * 4 + 4), k * 4);
      tracks.push(new QuaternionKeyframeTrack(documento.huesos[b] + ".quaternion", times, values));
    }
    const pos = new Float32Array(utiles.length * 3);
    for (let k = 0; k < utiles.length; k++) pos.set(g.p[utiles[k]], k * 3);
    tracks.push(new VectorKeyframeTrack("DEF-hips.position", times, pos));
    const clip = new AnimationClip(id, times[times.length - 1] || 0.1, tracks);
    const accion = mixer.clipAction(clip);
    accion.setLoop(LoopOnce, 1);
    accion.clampWhenFinished = true;
    accion.enabled = true;
    accion.setEffectiveWeight(0);
    accion.play();
    clipsGolpe.set(clave, { accion, g, utiles });
    return clipsGolpe.get(clave);
  }

  const estado = {
    id: "remate_al_arco",
    t0: -0.9,
    t1: 0.26,
    T: 0,
    loco: "Sprint_Loop",
    golpe: null,
    blend0: -0.62,
    blend1: -0.3,
    fadeVivo: false,
    raiz: new Vector3(),
    balon: new Vector3(0, RADIO_BALON, 0.45),
    velBalon: new Vector3(),
    contactoBalon: null,
    modoCiclo: null,
    anclaL: null,
    anclaR: null,
    plantaPase: null,
    sitioPase: null,
  };

  function pesoDe(t) {
    if (!estado.golpe) return 0;
    return rampa(t, estado.blend0, estado.blend1);
  }

  function aplicarPesos(u) {
    for (const [nombre, accion] of Object.entries(accionesLoco)) {
      accion.setEffectiveWeight(nombre === estado.loco ? 1 - u : 0);
    }
    if (estado.golpe) estado.golpe.accion.setEffectiveWeight(u);
  }

  function desplazar(t) {
    const vel = documento.loco[estado.loco] || 0;
    const tCorte = estado.golpe ? estado.blend0 : 1e9;
    const recorrido = Math.max(0, Math.min(t, tCorte) - estado.t0);
    estado.raiz.set(0, 0, vel * recorrido);
    if (estado.id === "pase_interior") {
      const corte = -0.36;
      estado.raiz.set(0, 0, vel * Math.max(0, Math.min(t, corte) - estado.t0));
      estado.raiz.y = 0;
      return;
    }
    if (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo") {
      const salto = saltoDe(estado.id);
      estado.raiz.z = vel * Math.max(0, Math.min(t, salto.despegue) - estado.t0);
      const aire = t > salto.despegue && t < salto.cae;
      const u = clamp((t - salto.despegue) / (salto.cae - salto.despegue), 0, 1);
      estado.raiz.y = aire ? Math.sin(u * Math.PI) * 0.50 : 0;
    } else {
      estado.raiz.y = 0;
    }
  }

  function saltoDe(id) {
    if (id === "cabezazo_ofensivo") return { despegue: -0.26, cae: 0.26 };
    return { despegue: -0.22, cae: 0.26 };
  }

  function llevarPie(lado, destino) {
    objetivos[lado].position.copy(destino);
    objetivos[lado].updateMatrixWorld(true);
    ik.updateOne(iks[lado === "L" ? 0 : 1]);
  }

  function rodillaAlFrente(lado) {
    const muslo = hueso(lado === "L" ? "DEF-thighL" : "DEF-thighR");
    const cad = muslo.getWorldPosition(new Vector3());
    const tob = hueso(lado === "L" ? "DEF-footL" : "DEF-footR").getWorldPosition(new Vector3());
    const meta = cad.clone().lerp(tob, 0.5);
    meta.z += 0.18;
    meta.x += lado === "L" ? 0.04 : -0.04;
    apuntar(muslo, meta.sub(cad), 0.9);
    muslo.updateWorldMatrix(true, true);
  }

  function sitioDelPase() {
    if (estado.sitioPase) return estado.sitioPase;
    const vel = documento.loco.Jog_Fwd_Loop || 0;
    const z = vel * Math.max(0, -0.40 - estado.t0);
    estado.sitioPase = {
      // Punto de mira fijo. El balón visible se apoya después en la cara interna,
      // sin mover este punto: si se reescribiera, el pie perseguiría un blanco cada vez más lejos.
      balon: new Vector3(-0.02, RADIO_BALON, z + 0.42),
      planta: new Vector3(0.18, 0.10, z + 0.34),
    };
    return estado.sitioPase;
  }

  function abducirMusloDerecho(peso) {
    if (peso < 0.01) return;
    const muslo = hueso("DEF-thighR");
    muslo.updateWorldMatrix(true, false);
    muslo.getWorldQuaternion(_q);
    const giro = new Quaternion().setFromAxisAngle(_eje.set(0, 0, 1), 0.46 * peso);
    const mundo = giro.multiply(_q);
    if (muslo.parent) muslo.parent.getWorldQuaternion(_qp);
    else _qp.identity();
    muslo.quaternion.copy(_qp.invert().multiply(mundo));
    muslo.updateWorldMatrix(true, true);
  }

  function balonEnElInterior() {
    const tob = hueso("DEF-footR").getWorldPosition(new Vector3());
    const punta = hueso("DEF-toeR").getWorldPosition(new Vector3());
    const fwd = punta.clone().sub(tob);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(-1, 0, 0);
    fwd.normalize();
    const medial = new Vector3(-fwd.z, 0, fwd.x);
    if (medial.z < 0) medial.negate();
    const medio = tob.clone().lerp(punta, 0.40);
    const bal = medio.addScaledVector(medial, 0.002 + RADIO_BALON);
    bal.y = RADIO_BALON;
    return bal;
  }

  function sacarRodillaDerecha(peso) {
    if (peso < 0.01) return;
    const muslo = hueso("DEF-thighR");
    const meta = 0.20 * peso;
    for (let i = 0; i < 12; i++) {
      muslo.updateWorldMatrix(true, true);
      const cad = muslo.getWorldPosition(new Vector3());
      const rod = hueso("DEF-shinR").getWorldPosition(new Vector3());
      if (cad.x - rod.x >= meta) break;
      const probar = (signo) => {
        muslo.getWorldQuaternion(_q);
        const giro = new Quaternion().setFromAxisAngle(_eje.set(0, 0, 1), signo * 0.08);
        const mundo = giro.multiply(_q);
        if (muslo.parent) muslo.parent.getWorldQuaternion(_qp);
        else _qp.identity();
        const guardado = muslo.quaternion.clone();
        muslo.quaternion.copy(_qp.clone().invert().multiply(mundo));
        muslo.updateWorldMatrix(true, true);
        const x = hueso("DEF-shinR").getWorldPosition(new Vector3()).x;
        muslo.quaternion.copy(guardado);
        muslo.updateWorldMatrix(true, true);
        return x;
      };
      const signo = probar(-1) < probar(1) ? -1 : 1;
      muslo.getWorldQuaternion(_q);
      const giro = new Quaternion().setFromAxisAngle(_eje.set(0, 0, 1), signo * 0.08);
      const mundo = giro.multiply(_q);
      if (muslo.parent) muslo.parent.getWorldQuaternion(_qp);
      else _qp.identity();
      muslo.quaternion.copy(_qp.invert().multiply(mundo));
      muslo.updateWorldMatrix(true, true);
    }
  }

  function abrirCaderaDerecha(peso) {
    if (peso < 0.01) return;
    const muslo = hueso("DEF-thighR");
    const cadera = hueso("DEF-thighR").getWorldPosition(new Vector3());
    const rodilla = hueso("DEF-shinR").getWorldPosition(new Vector3());
    const tobillo = hueso("DEF-footR").getWorldPosition(new Vector3());
    const eje = tobillo.clone().sub(cadera);
    if (eje.lengthSq() < 1e-6) return;
    eje.normalize();
    muslo.updateWorldMatrix(true, false);
    muslo.getWorldQuaternion(_q);
    const giro = new Quaternion().setFromAxisAngle(eje, -0.55 * peso);
    const mundo = giro.multiply(_q);
    if (muslo.parent) muslo.parent.getWorldQuaternion(_qp);
    else _qp.identity();
    muslo.quaternion.copy(_qp.invert().multiply(mundo));
    muslo.updateWorldMatrix(true, true);
    const ahora = hueso("DEF-shinR").getWorldPosition(new Vector3());
    if (ahora.x > rodilla.x - 0.01) {
      const otra = new Quaternion().setFromAxisAngle(eje, 0.55 * peso);
      muslo.getWorldQuaternion(_q);
      const mundo2 = otra.multiply(_q);
      muslo.parent.getWorldQuaternion(_qp);
      muslo.quaternion.copy(_qp.invert().multiply(mundo2));
      muslo.updateWorldMatrix(true, true);
    }
  }

  function paseInterior(t) {
    const u = rampa(t, -0.50, -0.36);
    if (u < 0.01) return;
    const sitio = sitioDelPase();
    const b = sitio.balon;
    gltf.scene.updateMatrixWorld(true);

    const carga = rampa(t, -0.46, -0.26) * (1 - rampa(t, 0.16, 0.26));
    const cadera = hueso("DEF-hips");
    cadera.position.x += 0.05 * carga;
    cadera.position.y -= 0.05 * carga;
    cadera.updateWorldMatrix(true, true);

    llevarPie("L", sitio.planta);
    orientarPie(hueso("DEF-footL"), new Vector3(0.03, -0.02, 1), u);

    const atras = rampa(t, -0.42, -0.18);
    const golpe = rampa(t, -0.18, 0);
    const sigue = rampa(t, 0, 0.14);
    const vuelve = rampa(t, 0.14, 0.26);
    const abierto = clamp(Math.max(atras, golpe, sigue * (1 - vuelve)), 0, 1);

    // Tobillo detrás y un poco al lado del balón: el mediopié interno llega al balón.
    // El pase es raso: el tobillo de golpeo se queda a la altura del apoyo.
    const listo = new Vector3(b.x + 0.05, 0.104, b.z - 0.10);
    const atrasPie = new Vector3(b.x + 0.02, 0.118, b.z - 0.28);
    const contacto = new Vector3(b.x + 0.06, 0.102, b.z - 0.048);
    const salida = new Vector3(b.x + 0.02, 0.102, b.z + 0.03);
    const apoyo = new Vector3(sitio.planta.x - 0.16, 0.10, sitio.planta.z + 0.16);
    const clavarGolpeo = (destino) => {
      for (let i = 0; i < 8; i++) {
        llevarPie("R", destino);
        const ahora = hueso("DEF-footR").getWorldPosition(new Vector3());
        if (ahora.distanceTo(destino) < 0.01) break;
      }
    };
    const pie = new Vector3();
    if (t < -0.18) pie.copy(listo).lerp(atrasPie, atras);
    else if (t < 0) pie.copy(atrasPie).lerp(contacto, golpe);
    else if (t < 0.14) pie.copy(contacto).lerp(salida, sigue);
    else pie.copy(salida).lerp(apoyo, vuelve);

    abrirCaderaDerecha(abierto * u);
    abducirMusloDerecho(0.42 * abierto * u);
    clavarGolpeo(pie);
    abrirCaderaDerecha(0.28 * abierto * u);
    clavarGolpeo(pie);
    llevarPie("L", sitio.planta);
    gltf.scene.updateMatrixWorld(true);

    const mira = new Vector3(-0.97, 0.10, 0.08).lerp(new Vector3(0.02, -0.03, 1), vuelve);
    orientarPie(hueso("DEF-footR"), mira, u);
    orientarPie(hueso("DEF-footL"), new Vector3(0.03, -0.02, 1), u);
    if (t < 0.16) {
      pie.y = Math.min(pie.y, 0.104);
      // La IK gira la espinilla y se lleva la orientación del pie. El borde interno
      // se presenta después del último clavado, sin otra pasada de IK.
      sacarRodillaDerecha(abierto * u);
      clavarGolpeo(pie);
      sacarRodillaDerecha(0.55 * abierto * u);
      clavarGolpeo(pie);
      sacarRodillaDerecha(0.40 * abierto * u);
      clavarGolpeo(new Vector3(pie.x, 0.102, pie.z));
      orientarPie(hueso("DEF-footR"), mira, u);
    }
    if (vuelve > 0.35) {
      // Al apoyar, el pie vuelve mirando al frente, sin torsión hacia dentro.
      const plantaR = apoyo.clone().lerp(new Vector3(sitio.planta.x - 0.20, 0.10, sitio.planta.z + 0.02), vuelve);
      clavarGolpeo(plantaR);
      sacarRodillaDerecha(0.20 * (1 - vuelve));
      clavarGolpeo(plantaR);
      orientarPie(hueso("DEF-footR"), new Vector3(0.02, -0.02, 1), vuelve);
    }
    llevarPie("L", sitio.planta);
    orientarPie(hueso("DEF-footL"), new Vector3(0.03, -0.02, 1), u);

    const brazo = Math.max(atras, golpe) * u;
    apuntar(hueso("DEF-upper_armL"), new Vector3(0.85, -0.15, 0.15), brazo);
    apuntar(hueso("DEF-upper_armR"), new Vector3(-0.75, -0.2, -0.1), brazo);
    inclinar(hueso("DEF-spine002"), 0.10 * golpe * u, 1);
    inclinar(hueso("DEF-spine003"), 0.08 * golpe * u, 1);
  }

  function llevarMano(lado, destino, peso) {
    if (peso < 0.01) return;
    const brazo = hueso(lado === "L" ? "DEF-upper_armL" : "DEF-upper_armR");
    const ante = hueso(lado === "L" ? "DEF-forearmL" : "DEF-forearmR");
    const mano = hueso(lado === "L" ? "DEF-handL" : "DEF-handR");
    const signo = lado === "L" ? 1 : -1;
    // IK de dos huesos: el codo queda abierto y arriba, y la mano llega al balón
    // sin plegar el brazo contra la cabeza.
    for (let i = 0; i < 8; i++) {
      brazo.updateWorldMatrix(true, true);
      const hombro = brazo.getWorldPosition(new Vector3());
      const codo = ante.getWorldPosition(new Vector3());
      const muneca = mano.getWorldPosition(new Vector3());
      if (muneca.distanceTo(destino) < 0.018) break;
      const lu = Math.max(0.05, hombro.distanceTo(codo));
      const lf = Math.max(0.05, codo.distanceTo(muneca));
      const hacia = destino.clone().sub(hombro);
      let d = hacia.length();
      if (d < 1e-4) break;
      const dir = hacia.multiplyScalar(1 / d);
      d = clamp(d, Math.abs(lu - lf) + 0.02, lu + lf - 0.012);
      const polo = new Vector3(signo * 0.72, 0.62, -0.28);
      polo.addScaledVector(dir, -polo.dot(dir));
      if (polo.lengthSq() < 1e-6) polo.set(signo, 0.25, 0);
      polo.normalize();
      const cosA = clamp((lu * lu + d * d - lf * lf) / (2 * lu * d), -1, 1);
      const senA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const codoMeta = hombro.clone().addScaledVector(dir, lu * cosA).addScaledVector(polo, lu * senA);
      apuntar(brazo, codoMeta.sub(hombro), peso);
      ante.updateWorldMatrix(true, true);
      apuntar(ante, destino.clone().sub(ante.getWorldPosition(new Vector3())), peso);
    }
  }

  function gestoAprox(t) {
    const izq = hueso("DEF-upper_armL");
    const der = hueso("DEF-upper_armR");
    const anteL = hueso("DEF-forearmL");
    const anteR = hueso("DEF-forearmR");
    const cabeza = hueso("DEF-head");
    const cuello = hueso("DEF-neck");
    if (estado.id === "pase_interior") {
      paseInterior(t);
      return;
    }
    if (estado.id === "saque_banda") {
      const atras = rampa(t, estado.t0, -0.24);
      const suelta = rampa(t, -0.20, 0.02);
      const sigue = rampa(t, 0.02, 0.22);
      const arco = atras * (1 - suelta);
      inclinar(hueso("DEF-spine001"), -0.34 * arco + 0.10 * suelta, 1);
      inclinar(hueso("DEF-spine002"), -0.40 * arco + 0.16 * suelta, 1);
      inclinar(hueso("DEF-spine003"), -0.32 * arco + 0.20 * suelta, 1);
      inclinar(cuello, -0.12 * arco + 0.10 * suelta, 1);
      inclinar(cabeza, -0.06 * arco + 0.05 * suelta, 1);
      gltf.scene.updateMatrixWorld(true);
      const cabezaP = cabeza.getWorldPosition(new Vector3());
      // Saque legal: el balón queda detrás de la cabeza, fuera del cráneo,
      // y las manos lo sujetan con los codos flexionados.
      const atrasBalon = cabezaP.clone().add(new Vector3(0, 0.28, -0.40));
      const encima = cabezaP.clone().add(new Vector3(0, 0.40, -0.04));
      const sueltaBalon = cabezaP.clone().add(new Vector3(0, 0.12, 0.36));
      const finBalon = cabezaP.clone().add(new Vector3(0, 0.04, 0.52));
      // El balón rodea la cabeza por arriba: no atraviesa el cráneo al salir.
      const centro = suelta < 0.55
        ? atrasBalon.clone().lerp(encima, suelta / 0.55)
        : encima.clone().lerp(sueltaBalon, (suelta - 0.55) / 0.45);
      centro.lerp(finBalon, sigue);
      const peso = Math.max(atras, suelta, 0.62);
      llevarMano("L", centro.clone().add(new Vector3(0.11, -0.01, 0.0)), peso);
      llevarMano("R", centro.clone().add(new Vector3(-0.11, -0.01, 0.0)), peso);
      plantarSuela("L");
      plantarSuela("R");
      return;
    }
    if (estado.id !== "cabezazo_defensivo" && estado.id !== "cabezazo_ofensivo") return;
    const salto = saltoDe(estado.id);
    const arma = rampa(t, salto.despegue, -0.03);
    const golpe = rampa(t, -0.05, 0.04);
    const suelta = 1 - rampa(t, 0.06, 0.20);
    const cae = rampa(t, 0.08, salto.cae + 0.06);
    const abre = Math.max(arma, golpe) * (1 - cae * 0.4);
    apuntar(izq, new Vector3(1, 0.05, 0.08), abre);
    apuntar(der, new Vector3(-1, 0.05, 0.08), abre);
    apuntar(anteL, new Vector3(0.7, -0.35, 0.15), abre);
    apuntar(anteR, new Vector3(-0.7, -0.35, 0.15), abre);
    // Antes del ápice el tronco se arquea atrás. En el contacto el cuello
    // y el tronco se flexionan y la frente, no la cara, sale al balón.
    const arco = arma * (1 - golpe) * suelta;
    const latigo = golpe * suelta;
    // El trote deja el tronco adelante. El arco del cabezazo tiene que
    // vencer esa inclinación y llevar el pecho atrás antes del latigazo.
    inclinar(hueso("DEF-spine001"), -0.36 * arco + 0.08 * latigo, 1);
    inclinar(hueso("DEF-spine002"), -0.46 * arco + 0.14 * latigo, 1);
    inclinar(hueso("DEF-spine003"), -0.40 * arco + 0.16 * latigo, 1);
    inclinar(cuello, -0.26 * arco + 0.20 * latigo, 1);
    inclinar(cabeza, -0.16 * arco + 0.18 * latigo, 1);
    mirarCabeza(cabeza, latigo * 0.55);
    if (latigo > 0.15) inclinar(cabeza, 0.10 * latigo, 1);
    gltf.scene.updateMatrixWorld(true);
    if (t > salto.despegue && t < salto.cae) {
      const fase = clamp((t - salto.despegue) / (salto.cae - salto.despegue), 0, 1);
      const hips = hueso("DEF-hips").getWorldPosition(new Vector3());
      // Salto de cabezazo: los pies se despegan y las rodillas se flexionan
      // sin recoger las piernas hasta una sentadilla.
      const alto = 0.10 + estado.raiz.y + 0.10 * Math.sin(fase * Math.PI);
      const pieL = new Vector3(hips.x + 0.14, alto, hips.z + 0.12);
      const pieR = new Vector3(hips.x - 0.14, alto, hips.z + 0.10);
      for (let i = 0; i < 4; i++) {
        rodillaAlFrente("L");
        rodillaAlFrente("R");
        llevarPie("L", pieL);
        llevarPie("R", pieR);
      }
      orientarPie(hueso("DEF-footL"), new Vector3(0.04, -0.28, 1), 0.85);
      orientarPie(hueso("DEF-footR"), new Vector3(-0.04, -0.28, 1), 0.85);
    }
    if (t >= salto.cae - 0.02) {
      const baja = rampa(t, salto.cae - 0.02, salto.cae + 0.10);
      const cadera = hueso("DEF-hips");
      cadera.updateWorldMatrix(true, false);
      const bajo = cadera.getWorldPosition(new Vector3());
      bajo.y -= 0.22 * baja;
      if (cadera.parent) cadera.parent.worldToLocal(bajo);
      cadera.position.copy(bajo);
      cadera.updateWorldMatrix(true, true);
      const hips = cadera.getWorldPosition(new Vector3());
      const pieL = new Vector3(hips.x + 0.16, 0.10, hips.z + 0.16);
      const pieR = new Vector3(hips.x - 0.16, 0.10, hips.z + 0.14);
      for (let i = 0; i < 5; i++) {
        rodillaAlFrente("L");
        rodillaAlFrente("R");
        llevarPie("L", pieL);
        llevarPie("R", pieR);
      }
      orientarPie(hueso("DEF-footL"), new Vector3(0.03, -0.04, 1), 1);
      orientarPie(hueso("DEF-footR"), new Vector3(-0.03, -0.04, 1), 1);
    }
  }

  function sampleCache(nombre, tiempo) {
    const cache = cacheLoco[nombre];
    if (!cache) return null;
    const dur = cache.dur;
    const local = ((tiempo % dur) + dur) % dur;
    const muestras = cache.muestras;
    const paso = dur / (muestras.length - 1);
    const i = Math.min(muestras.length - 2, Math.floor(local / paso));
    const f = (local - muestras[i].t) / Math.max(1e-6, muestras[i + 1].t - muestras[i].t);
    const mix = (a, b) => a.clone().lerp(b, f);
    return {
      L: mix(muestras[i].L, muestras[i + 1].L),
      R: mix(muestras[i].R, muestras[i + 1].R),
      local,
      dur,
    };
  }

  function corregirPie(lado, destino, pie) {
    const dx = destino.x - pie.x;
    const dz = destino.z - pie.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.003) return;
    objetivos[lado].position.set(destino.x, pie.y, destino.z);
    objetivos[lado].updateMatrixWorld(true);
    ik.updateOne(iks[lado === "L" ? 0 : 1]);
  }

  function clavar(t, u) {
    if (estado.raiz.y > 0.05) {
      estado.anclaL = null;
      estado.anclaR = null;
      return;
    }
    if (!estado.modoCiclo && estado.id === "pase_interior" && t > -0.42) return;
    if (!estado.modoCiclo && (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo") && t > saltoDe(estado.id).despegue) return;
    if (!estado.modoCiclo && estado.id === "saque_banda") {
      rig.updateMatrixWorld(true);
      for (const lado of ["L", "R"]) {
        const pie = hueso("DEF-foot" + lado).getWorldPosition(new Vector3());
        const clave = lado === "L" ? "anclaL" : "anclaR";
        if (!estado[clave]) estado[clave] = pie.clone();
        corregirPie(lado, estado[clave], pie);
      }
      plantarSuela("L");
      plantarSuela("R");
      return;
    }
    const enMarcha = Boolean(estado.modoCiclo) || u < 0.55 || !estado.golpe;
    if (!enMarcha) return;
    const nombre = estado.modoCiclo || estado.loco;
    const vel = documento.loco[nombre] || 0;
    const T = estado.modoCiclo ? t : t - estado.t0;
    const muestra = sampleCache(nombre, T);
    if (!muestra) return;
    const cache = cacheLoco[nombre];
    const paso = cache.dur / (cache.muestras.length - 1);
    rig.updateMatrixWorld(true);
    const apoyos = [];
    for (const lado of ["L", "R"]) {
      if (muestra[lado].y > 0.198) continue;
      const n = cache.muestras.length - 1;
      let idx = Math.min(n - 1, Math.floor(muestra.local / paso));
      let guardia = 0;
      while (guardia < n) {
        const prev = idx === 0 ? n - 1 : idx - 1;
        if (cache.muestras[prev][lado].y > 0.205) break;
        idx = prev;
        guardia += 1;
      }
      const inicio = cache.muestras[idx];
      const pin = inicio[lado];
      let retro = muestra.local - inicio.t;
      if (retro < 0) retro += cache.dur;
      apoyos.push({ lado, pin, retro, y: muestra[lado].y });
    }
    apoyos.sort((a, b) => a.y - b.y);
    for (const apoyo of apoyos) {
      const pie = hueso("DEF-foot" + apoyo.lado).getWorldPosition(new Vector3());
      const destino = new Vector3(apoyo.pin.x + estado.raiz.x, pie.y, apoyo.pin.z + estado.raiz.z - vel * apoyo.retro);
      corregirPie(apoyo.lado, destino, pie);
    }
    if (apoyos.length) {
      const apoyo = apoyos[0];
      const ahora = hueso("DEF-foot" + apoyo.lado).getWorldPosition(new Vector3());
      const destino = new Vector3(apoyo.pin.x + estado.raiz.x, ahora.y, apoyo.pin.z + estado.raiz.z - vel * apoyo.retro);
      const ex = destino.x - ahora.x;
      const ez = destino.z - ahora.z;
      if (Math.hypot(ex, ez) > 0.001 && Math.hypot(ex, ez) < 0.12) {
        estado.raiz.x += ex;
        estado.raiz.z += ez;
        rig.position.copy(estado.raiz);
        rig.updateMatrixWorld(true);
      }
    }
  }

  function velocidadPie(t) {
    const g = estado.golpe && estado.golpe.g;
    if (!g) return estado.velBalon.length();
    const k = g.golpeo === "L" ? 0 : 1;
    let i = 0;
    while (i < g.t.length - 2 && g.t[i + 1] < t) i += 1;
    const dt = g.t[i + 1] - g.t[i] || 1 / 30;
    const a = g.pies[i];
    const b = g.pies[i + 1];
    return Math.hypot(b[k * 3] - a[k * 3], b[k * 3 + 1] - a[k * 3 + 1], b[k * 3 + 2] - a[k * 3 + 2]) / dt;
  }

  function prepararContacto() {
    if (!estado.golpe) {
      estado.contactoBalon = null;
      return;
    }
    const guarda = estado.T;
    poseAbsoluta(0, true);
    gltf.scene.updateMatrixWorld(true);
    const lado = estado.golpe.g.golpeo;
    const punta = hueso(lado === "L" ? "DEF-toeL" : "DEF-toeR").getWorldPosition(new Vector3());
    estado.contactoBalon = {
      pos: new Vector3(punta.x, RADIO_BALON, punta.z),
      vel: velocidadDe(estado.id),
    };
    poseAbsoluta(estado.t0 + guarda, true);
  }

  function poseAbsoluta(t, silencioso) {
    const T = t - estado.t0;
    estado.T = T;
    const u = estado.modoCiclo ? 0 : pesoDe(t);
    if (!silencioso) estado.fadeVivo = false;
    const quieto = !estado.modoCiclo && (
      estado.id === "saque_banda" || (estado.id === "pase_interior" && t >= -0.40)
    );
    if (quieto) {
      for (const [nombre, accion] of Object.entries(accionesLoco)) {
        accion.setEffectiveWeight(nombre === "Idle_Loop" ? 1 : 0);
      }
      if (estado.golpe) estado.golpe.accion.setEffectiveWeight(0);
    } else {
      aplicarPesos(estado.modoCiclo ? 0 : u);
    }
    if (estado.modoCiclo) accionesLoco[estado.modoCiclo].setEffectiveWeight(1);
    let tiempoClip = Math.max(0, T);
    if (quieto) tiempoClip = 0.2;
    if (!estado.modoCiclo && (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo")) {
      const corte = saltoDe(estado.id).despegue;
      if (t > corte) tiempoClip = Math.max(0, corte - estado.t0);
    }
    mixer.setTime(tiempoClip + 1e-4);
    mixer.setTime(tiempoClip);
    gltf.scene.updateMatrixWorld(true);
    if (estado.modoCiclo) {
      const vel = documento.loco[estado.modoCiclo] || 0;
      estado.raiz.set(0, 0, vel * Math.max(0, T));
    } else {
      desplazar(t);
    }
    rig.position.copy(estado.raiz);
    rig.updateMatrixWorld(true);
    if (!estado.modoCiclo) gestoAprox(t);
    clavar(t, estado.modoCiclo ? 0 : u);
    apoyarSuelo();
    if (!silencioso) balonEn(t);
  }

  function apoyarSuelo() {
    if (estado.raiz.y > 0.04) return;
    const yL = hueso("DEF-footL").getWorldPosition(new Vector3()).y;
    const yR = hueso("DEF-footR").getWorldPosition(new Vector3()).y;
    const bajo = Math.min(yL, yR);
    if (bajo < 0.1) {
      estado.raiz.y += 0.1 - bajo;
      rig.position.copy(estado.raiz);
      rig.updateMatrixWorld(true);
    }
  }

  function balonEn(t) {
    if (estado.modoCiclo) {
      estado.balon.set(estado.raiz.x, RADIO_BALON, estado.raiz.z + 1.7);
      estado.velBalon.set(0, 0, 0);
      return;
    }
    if (estado.id === "pase_interior") {
      if (!estado.contactoBalon) {
        const guarda = estado.T;
        poseAbsoluta(0, true);
        gltf.scene.updateMatrixWorld(true);
        estado.contactoBalon = {
          pos: balonEnElInterior(),
          vel: velocidadDe("pase_interior"),
        };
        poseAbsoluta(estado.t0 + guarda, true);
      }
      const c = estado.contactoBalon;
      if (t < 0) {
        estado.balon.copy(c.pos);
        estado.velBalon.set(0, 0, 0);
        return;
      }
      const y = c.pos.y + c.vel.y * t - 0.5 * G * t * t;
      estado.balon.set(c.pos.x + c.vel.x * t, Math.max(RADIO_BALON, y), c.pos.z + c.vel.z * t);
      estado.velBalon.copy(c.vel);
      return;
    }
    if (estado.id === "saque_banda") {
      gltf.scene.updateMatrixWorld(true);
      const a = hueso("DEF-handL").getWorldPosition(new Vector3());
      const b = hueso("DEF-handR").getWorldPosition(new Vector3());
      const manos = a.add(b).multiplyScalar(0.5);
      const vel = velocidadDe("saque_banda");
      const cabezaP = hueso("DEF-head").getWorldPosition(new Vector3());
      const atras = rampa(t, estado.t0, -0.24);
      const suelta = rampa(t, -0.20, 0.02);
      const sigue = rampa(t, 0.02, 0.22);
      const agarre = manos.clone();
      agarre.y += 0.01;
      if (t < 0) {
        estado.balon.copy(agarre);
        estado.velBalon.set(0, 0, 0);
        estado.contactoBalon = null;
        return;
      }
      if (!estado.contactoBalon) estado.contactoBalon = { pos: agarre, vel };
      const c = estado.contactoBalon;
      const y = c.pos.y + c.vel.y * t - 0.5 * G * t * t;
      estado.balon.set(c.pos.x + c.vel.x * t, Math.max(RADIO_BALON, y), c.pos.z + c.vel.z * t);
      estado.velBalon.set(c.vel.x, c.vel.y - G * t, c.vel.z);
      return;
    }
    if (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo") {
      const vel = velocidadDe(estado.id);
      if (!estado.contactoBalon) {
        const guarda = estado.T;
        poseAbsoluta(0, true);
        gltf.scene.updateMatrixWorld(true);
        const cabezaHueso = hueso("DEF-head");
        const cabeza = cabezaHueso.getWorldPosition(new Vector3());
        const qCabeza = cabezaHueso.getWorldQuaternion(new Quaternion());
        const frente = new Vector3(0, 0, 1).applyQuaternion(qCabeza);
        const arriba = new Vector3(0, 1, 0).applyQuaternion(qCabeza);
        frente.y = Math.max(-0.02, frente.y);
        frente.normalize();
        arriba.normalize();
        // El hueso queda en el centro del cráneo. La frente está arriba y
        // adelante: el balón se apoya fuera de esa superficie, no en la cara.
        const pos = cabeza.clone()
          .addScaledVector(frente, 0.046 + RADIO_BALON)
          .addScaledVector(arriba, 0.132);
        estado.contactoBalon = { pos, vel };
        poseAbsoluta(estado.t0 + guarda, true);
      }
      const c = estado.contactoBalon;
      if (t < 0) {
        const tau = -t;
        estado.balon.set(c.pos.x, c.pos.y + 0.42 * tau, c.pos.z + 3.6 * tau);
        estado.velBalon.set(0, 0, 0);
        return;
      }
      const y = c.pos.y + c.vel.y * t - 0.5 * G * t * t;
      estado.balon.set(c.pos.x + c.vel.x * t, Math.max(RADIO_BALON, y), c.pos.z + c.vel.z * t);
      estado.velBalon.set(c.vel.x, c.vel.y - G * t, c.vel.z);
      return;
    }
    const c = estado.contactoBalon;
    if (!c) return;
    if (t < 0) {
      estado.balon.copy(c.pos);
      estado.velBalon.set(0, 0, 0);
      return;
    }
    const y = c.pos.y + c.vel.y * t - 0.5 * G * t * t;
    estado.balon.set(c.pos.x + c.vel.x * t, Math.max(RADIO_BALON, y), c.pos.z + c.vel.z * t);
    const vy = c.vel.y - G * t;
    const yaCayo = t > 0.02 && y <= RADIO_BALON && vy < 0;
    estado.velBalon.set(c.vel.x, yaCayo ? 0 : vy, c.vel.z);
  }

  function cambiar(id, t0, t1) {
    estado.id = id;
    estado.t0 = t0;
    estado.t1 = t1;
    estado.modoCiclo = null;
    estado.fadeVivo = false;
    estado.anclaL = null;
    estado.anclaR = null;
    estado.plantaPase = null;
    estado.sitioPase = null;
    estado.contactoBalon = null;
    estado.loco = (documento.gestos[id] && documento.gestos[id].loco) || LOCO_DE[id] || "Jog_Fwd_Loop";
    if (estado.golpe) estado.golpe.accion.setEffectiveWeight(0);
    estado.golpe = documento.gestos[id] ? clipDe(id, t0) : null;
    const margen = Math.min(0.34, Math.max(0.18, (0 - t0) * 0.45));
    estado.blend0 = t0 + Math.min(0.32, Math.max(0.16, (0 - t0) * 0.34));
    estado.blend1 = Math.min(-0.08, estado.blend0 + margen);
    if (estado.golpe) prepararContacto();
    else estado.contactoBalon = null;
  }

  function poseEn(t) {
    poseAbsoluta(t, false);
  }

  function punto(nombre) {
    const mapa = {
      cadera_der: "DEF-thighR", rodilla_der: "DEF-shinR", tobillo_der: "DEF-footR", pie_der: "DEF-toeR",
      cadera_izq: "DEF-thighL", rodilla_izq: "DEF-shinL", tobillo_izq: "DEF-footL", pie_izq: "DEF-toeL",
      hombro_der: "DEF-shoulderR", codo_der: "DEF-forearmR", muneca_der: "DEF-handR",
      hombro_izq: "DEF-shoulderL", codo_izq: "DEF-forearmL", muneca_izq: "DEF-handL",
      cuello: "DEF-neck", centro_cabeza: "DEF-head", nariz: "DEF-head",
      centro_pelvis: "DEF-hips", pecho: "DEF-spine003",
    };
    if (nombre === "balon") return estado.balon.clone();
    const nom = mapa[nombre];
    if (!nom || !hueso(nom)) return hueso("DEF-hips").getWorldPosition(new Vector3());
    return hueso(nom).getWorldPosition(new Vector3());
  }

  function medir() {
    gltf.scene.updateMatrixWorld(true);
    const P = (n) => punto(n);
    const caderaD = P("cadera_der");
    const rodillaD = P("rodilla_der");
    const tobilloD = P("tobillo_der");
    const pieD = P("pie_der");
    const caderaI = P("cadera_izq");
    const rodillaI = P("rodilla_izq");
    const tobilloI = P("tobillo_izq");
    const pieI = P("pie_izq");
    const pelvis = P("centro_pelvis");
    const pecho = P("pecho");
    const cuello = P("cuello");
    const cabeza = P("centro_cabeza");
    const hombroD = P("hombro_der");
    const codoD = P("codo_der");
    const munecaD = P("muneca_der");
    const golpeo = (estado.golpe && estado.golpe.g.golpeo) || (estado.id.startsWith("centro") ? "L" : "R");
    const rodGolpe = golpeo === "L" ? anguloHuesos(caderaI, rodillaI, tobilloI) : anguloHuesos(caderaD, rodillaD, tobilloD);
    const rodApoyo = golpeo === "L" ? anguloHuesos(caderaD, rodillaD, tobilloD) : anguloHuesos(caderaI, rodillaI, tobilloI);
    const caderaGolpe = golpeo === "L" ? anguloHuesos(pecho, caderaI, rodillaI) : anguloHuesos(pecho, caderaD, rodillaD);
    const muslo = (golpeo === "L" ? rodillaI : rodillaD).clone().sub(golpeo === "L" ? caderaI : caderaD);
    const abduccion = Math.atan2(muslo.x, Math.hypot(muslo.y, muslo.z)) * R2D;
    const tronco = cuello.clone().sub(pelvis);
    const inclinacion = Math.atan2(tronco.z, tronco.y) * R2D - 6;
    const hombros = P("hombro_der").clone().sub(P("hombro_izq"));
    const caderas = caderaD.clone().sub(caderaI);
    const sep = (Math.atan2(hombros.x, hombros.z) - Math.atan2(caderas.x, caderas.z)) * R2D;
    const cervical = 180 - anguloHuesos(pelvis, cuello, cabeza);
    const apoyo = golpeo === "L" ? pieD : pieI;
    const lateral = Math.abs(estado.balon.x - apoyo.x) * 100;
    const vel = estado.velBalon.length();
    const salida = Math.atan2(estado.velBalon.y, Math.hypot(estado.velBalon.x, estado.velBalon.z)) * R2D;
    const pie = golpeo === "L" ? pieI : pieD;
    const tob = golpeo === "L" ? tobilloI : tobilloD;
    return {
      rodilla_golpeo: rodGolpe,
      rodilla_apoyo: rodApoyo,
      cadera_golpeo: caderaGolpe,
      abduccion: Math.abs(abduccion),
      tronco: inclinacion,
      separacion: sep,
      pie_apoyo: lateral,
      velocidad_pie: velocidadPie(estado.t0 + estado.T),
      velocidad_balon: vel,
      angulo_salida: salida,
      cabeza: anguloHuesos(pecho, cuello, cabeza),
      cervical,
      codo: anguloHuesos(hombroD, codoD, munecaD),
      tobillo: anguloHuesos(golpeo === "L" ? rodillaI : rodillaD, tob, pie),
    };
  }

  const curvas = new Map();
  function curva(metId, id, t0, t1) {
    const clave = id + ":" + metId + ":" + t0.toFixed(2);
    if (curvas.has(clave)) return curvas.get(clave);
    const guarda = { id: estado.id, t: estado.t0 + estado.T, t0: estado.t0, t1: estado.t1 };
    if (estado.id !== id) cambiar(id, t0, t1);
    const n = 48;
    const vals = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n;
      poseAbsoluta(t, true);
      const m = medir();
      vals.push(m[metId]);
    }
    poseAbsoluta(guarda.t, false);
    if (guarda.id !== id) cambiar(guarda.id, guarda.t0, guarda.t1);
    curvas.set(clave, vals);
    return vals;
  }

  cambiar("remate_al_arco", -0.9, 0.26);
  poseAbsoluta(0, false);

  return {
    anclas,
    escena: gltf.scene,
    raiz: estado.raiz,
    balon: estado.balon,
    poner(id, t, t0, t1) {
      estado.modoCiclo = null;
      if (id !== estado.id || Math.abs(t0 - estado.t0) > 1e-6) cambiar(id, t0, t1);
      poseEn(t);
    },
    avanzar(dt) {
      estado.T += dt;
      poseAbsoluta(estado.t0 + estado.T, false);
      return estado.t0 + estado.T;
    },
    ciclo(nombre, t) {
      if (!accionesLoco[nombre]) return;
      estado.modoCiclo = nombre;
      estado.loco = nombre;
      estado.golpe && estado.golpe.accion.setEffectiveWeight(0);
      estado.t0 = 0;
      poseAbsoluta(t, false);
    },
    medir,
    punto,
    mundo(nombre) {
      const h = hueso(nombre);
      return h ? h.getWorldPosition(new Vector3()) : new Vector3();
    },
    curva,
    aproximado: () => APROX.has(estado.id),
    origen() {
      if (estado.modoCiclo) return "Quaternius " + estado.modoCiclo;
      if (estado.id === "pase_interior") return "armado, no hay pase de borde interno en CMU";
      if (APROX.has(estado.id)) return "aproximado, sobre la marcha capturada";
      const g = documento.gestos[estado.id];
      return g ? g.fuente + (g.espejo ? ", espejado" : "") : "";
    },
    huesos: () => huesos.filter((h) => h.isBone && !h.name.startsWith("IK_")),
  };
}

export function esAproximado(id) {
  return APROX.has(id);
}
