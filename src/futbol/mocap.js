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
const APROX = new Set(["saque_banda", "cabezazo_defensivo", "cabezazo_ofensivo"]);

const LOCO_DE = {
  saque_banda: "Idle_Loop",
  cabezazo_defensivo: "Jog_Fwd_Loop",
  cabezazo_ofensivo: "Jog_Fwd_Loop",
};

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
    iteration: 6,
    maxAngle: 0.45,
  }));
  const ik = new CCDIKSolver(malla, iks);
  const porNombre = new Map(huesos.map((h) => [h.name, h]));
  const hueso = (nombre) => porNombre.get(nombre);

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
    if (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo") {
      const s = Math.sin(clamp((t + 0.12) / 0.34, 0, 1) * Math.PI);
      estado.raiz.y = t > -0.22 && t < 0.32 ? s * 0.16 : 0;
    } else {
      estado.raiz.y = 0;
    }
  }

  function gestoAprox(t) {
    const izq = hueso("DEF-upper_armL");
    const der = hueso("DEF-upper_armR");
    const anteL = hueso("DEF-forearmL");
    const anteR = hueso("DEF-forearmR");
    const cabeza = hueso("DEF-head");
    const cuello = hueso("DEF-neck");
    if (estado.id === "saque_banda") {
      const u = rampa(t, estado.t0, -0.04);
      const cabezaP = cabeza.getWorldPosition(new Vector3());
      apuntar(izq, new Vector3(-0.22, 0.9, 0.32), u);
      apuntar(der, new Vector3(0.22, 0.9, 0.32), u);
      gltf.scene.updateMatrixWorld(true);
      const punto = cabezaP.clone().add(new Vector3(0, 0.5, 0.16));
      const cL = anteL.getWorldPosition(new Vector3());
      const cR = anteR.getWorldPosition(new Vector3());
      apuntar(anteL, punto.clone().add(new Vector3(-0.07, 0, 0)).sub(cL), u);
      apuntar(anteR, punto.clone().add(new Vector3(0.07, 0, 0)).sub(cR), u);
      inclinar(hueso("DEF-spine003"), -0.18, u * 0.6);
      return;
    }
    if (estado.id !== "cabezazo_defensivo" && estado.id !== "cabezazo_ofensivo") return;
    const u = rampa(t, -0.28, -0.02);
    apuntar(izq, new Vector3(-1, 0.25, 0.15), u);
    apuntar(der, new Vector3(1, 0.25, 0.15), u);
    if (estado.id === "cabezazo_defensivo") {
      inclinar(cuello, 0.45, u);
      inclinar(cabeza, 0.35, u);
    } else {
      const arma = rampa(t, -0.28, -0.04);
      const golpe = rampa(t, -0.04, 0.08);
      inclinar(cuello, -0.4 * arma * (1 - golpe) + 0.55 * golpe, 1);
      inclinar(cabeza, -0.25 * arma * (1 - golpe) + 0.4 * golpe, 1);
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
    if (dist < 0.012) return;
    const tope = Math.min(dist, 0.1);
    objetivos[lado].position.set(pie.x + (dx / dist) * tope, pie.y, pie.z + (dz / dist) * tope);
    objetivos[lado].updateMatrixWorld(true);
    ik.updateOne(iks[lado === "L" ? 0 : 1]);
  }

  function clavar(t, u) {
    if (estado.raiz.y > 0.05) return;
    const enMarcha = Boolean(estado.modoCiclo) || u < 0.12;
    if (enMarcha) {
      const nombre = estado.modoCiclo || estado.loco;
      const vel = documento.loco[nombre] || 0;
      const T = estado.modoCiclo ? t : t - estado.t0;
      const muestra = sampleCache(nombre, T);
      if (!muestra) return;
      const cache = cacheLoco[nombre];
      const paso = cache.dur / (cache.muestras.length - 1);
      rig.updateMatrixWorld(true);
      for (const lado of ["L", "R"]) {
        if (muestra[lado].y > 0.18) continue;
        let retro = 0;
        let pin = muestra[lado];
        let local = muestra.local;
        for (let k = 0; k < 28; k++) {
          const prev = local - paso;
          if (prev < 0) break;
          const ant = sampleCache(nombre, prev);
          if (ant[lado].y > 0.205) break;
          local = prev;
          pin = ant[lado];
          retro += paso;
        }
        const pie = hueso("DEF-foot" + lado).getWorldPosition(new Vector3());
        const destino = new Vector3(pin.x + estado.raiz.x, pie.y, pin.z + estado.raiz.z - vel * retro);
        corregirPie(lado, destino, pie);
      }
      return;
    }
    if (u < 0.88 || !estado.golpe) return;
    const g = estado.golpe.g;
    let i = 0;
    while (i < g.t.length - 1 && g.t[i + 1] < t) i++;
    const vel = 0;
    void vel;
    gltf.scene.updateMatrixWorld(true);
    for (const [k, lado] of [[0, "L"], [1, "R"]]) {
      const y = g.pies[i][k * 3 + 1];
      if (y > 0.18) continue;
      let j = i;
      while (j > 0 && g.pies[j - 1][k * 3 + 1] <= 0.2) j--;
      const pie = hueso("DEF-foot" + lado).getWorldPosition(new Vector3());
      const destino = new Vector3(g.pies[j][k * 3] + estado.raiz.x, pie.y, g.pies[j][k * 3 + 2] + estado.raiz.z);
      corregirPie(lado, destino, pie);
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
    const antes = punta.clone();
    poseAbsoluta(0.04, true);
    gltf.scene.updateMatrixWorld(true);
    const despues = hueso(lado === "L" ? "DEF-toeL" : "DEF-toeR").getWorldPosition(new Vector3());
    const vel = despues.clone().sub(antes).multiplyScalar(1 / 0.04);
    if (vel.length() < 1) vel.set(0, 2.5, 8);
    vel.y = clamp(vel.y, 0.4, 6);
    estado.contactoBalon = {
      pos: new Vector3(punta.x, RADIO_BALON, punta.z + (lado === "L" ? -0.02 : 0.02)),
      vel,
    };
    poseAbsoluta(estado.t0 + guarda, true);
  }

  function poseAbsoluta(t, silencioso) {
    const T = t - estado.t0;
    estado.T = T;
    const u = estado.modoCiclo ? 0 : pesoDe(t);
    if (!silencioso) estado.fadeVivo = false;
    aplicarPesos(estado.modoCiclo ? 0 : u);
    if (estado.modoCiclo) accionesLoco[estado.modoCiclo].setEffectiveWeight(1);
    mixer.setTime(Math.max(0, T));
    gltf.scene.updateMatrixWorld(true);
    if (!estado.modoCiclo) gestoAprox(t);
    if (estado.modoCiclo) {
      const vel = documento.loco[estado.modoCiclo] || 0;
      estado.raiz.set(0, 0, vel * Math.max(0, T));
    } else {
      desplazar(t);
    }
    rig.position.copy(estado.raiz);
    rig.updateMatrixWorld(true);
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
    if (estado.id === "saque_banda") {
      gltf.scene.updateMatrixWorld(true);
      const a = hueso("DEF-handL").getWorldPosition(new Vector3());
      const b = hueso("DEF-handR").getWorldPosition(new Vector3());
      const manos = a.add(b).multiplyScalar(0.5);
      if (t < 0) {
        estado.balon.copy(manos);
        estado.velBalon.set(0, 1.2, 9);
      } else {
        estado.balon.set(manos.x, Math.max(RADIO_BALON, manos.y + 1.2 * t - 0.5 * G * t * t), manos.z + 9 * t);
        estado.velBalon.set(0, 1.2 - G * t, 9);
      }
      return;
    }
    if (estado.id === "cabezazo_defensivo" || estado.id === "cabezazo_ofensivo") {
      gltf.scene.updateMatrixWorld(true);
      const nodo = hueso("DEF-head");
      const cabeza = nodo.getWorldPosition(new Vector3());
      const q = new Quaternion();
      nodo.getWorldQuaternion(q);
      const arriba = new Vector3(0, 1, 0).applyQuaternion(q);
      const frente = new Vector3(0, 0, 1).applyQuaternion(q);
      const v = estado.id === "cabezazo_ofensivo" ? 8.3 : 5.2;
      const avance = t < 0 ? 0.45 + t * 1.4 : v * t;
      const altura = t < 0 ? 0 : 0.7 * t - 0.5 * G * t * t;
      estado.balon.copy(cabeza).addScaledVector(arriba, 0.14 + altura).addScaledVector(frente, 0.22 + avance);
      if (estado.balon.y < RADIO_BALON) estado.balon.y = RADIO_BALON;
      estado.velBalon.copy(frente).multiplyScalar(v);
      return;
    }
    const c = estado.contactoBalon;
    if (!c) return;
    if (t < 0) {
      estado.balon.copy(c.pos);
      estado.velBalon.copy(c.vel);
      return;
    }
    const y = c.pos.y + c.vel.y * t - 0.5 * G * t * t;
    estado.balon.set(c.pos.x + c.vel.x * t, Math.max(RADIO_BALON, y), c.pos.z + c.vel.z * t);
    estado.velBalon.set(c.vel.x, y <= RADIO_BALON ? 0 : c.vel.y - G * t, c.vel.z);
  }

  function cambiar(id, t0, t1) {
    estado.id = id;
    estado.t0 = t0;
    estado.t1 = t1;
    estado.modoCiclo = null;
    estado.fadeVivo = false;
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
      if (estado.modoCiclo) {
        estado.T += dt;
        poseAbsoluta(estado.t0 + estado.T, false);
        return estado.t0 + estado.T;
      }
      const t = estado.t0 + estado.T;
      const siguiente = t + dt;
      if (estado.golpe && !estado.fadeVivo && t < estado.blend1 && siguiente >= estado.blend0) {
        const dur = Math.max(0.08, estado.blend1 - Math.max(t, estado.blend0));
        estado.golpe.accion.play();
        accionesLoco[estado.loco].crossFadeTo(estado.golpe.accion, dur, false);
        estado.fadeVivo = true;
      }
      mixer.update(dt);
      estado.T += dt;
      const ahora = estado.t0 + estado.T;
      const u = pesoDe(ahora);
      gltf.scene.updateMatrixWorld(true);
      gestoAprox(ahora);
      desplazar(ahora);
      rig.position.copy(estado.raiz);
      rig.updateMatrixWorld(true);
      clavar(ahora, u);
      apoyarSuelo();
      balonEn(ahora);
      return ahora;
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
