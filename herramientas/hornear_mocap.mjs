// Hornea los gestos de fútbol: retarget mundo-delta de los BVH de CMU
// (conversión cgspeed) al maniquí Quaternius UAL Standard.
// El esqueleto del GLB de Godot usa nombres DEF-* (no los de Unreal).
// El delta es el que ya estaba verificado: pies 0,10–0,60 m, cabeza 1,43–1,57 m,
// rodilla 4–94° en 10_01. No usa SkeletonUtils.retargetClip.
import fs from "fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BVHLoader } from "three/examples/jsm/loaders/BVHLoader.js";

const GLB = new URL("../assets/modelos/UAL1_Standard.glb", import.meta.url);
const BVH_DIR = new URL("../datos/futbol/cmu/", import.meta.url);
const SALIDA = new URL("../datos/futbol/gestos.json", import.meta.url);

const MAPA = [
  ["DEF-hips", "Hips"],
  ["DEF-spine001", "LowerBack"],
  ["DEF-spine002", "Spine"],
  ["DEF-spine003", "Spine1"],
  ["DEF-neck", "Neck"],
  ["DEF-head", "Head"],
  ["DEF-shoulderL", "LeftShoulder"],
  ["DEF-upper_armL", "LeftArm"],
  ["DEF-forearmL", "LeftForeArm"],
  ["DEF-handL", "LeftHand"],
  ["DEF-shoulderR", "RightShoulder"],
  ["DEF-upper_armR", "RightArm"],
  ["DEF-forearmR", "RightForeArm"],
  ["DEF-handR", "RightHand"],
  ["DEF-thighL", "LeftUpLeg"],
  ["DEF-shinL", "LeftLeg"],
  ["DEF-footL", "LeftFoot"],
  ["DEF-toeL", "LeftToeBase"],
  ["DEF-thighR", "RightUpLeg"],
  ["DEF-shinR", "RightLeg"],
  ["DEF-footR", "RightFoot"],
  ["DEF-toeR", "RightToeBase"],
];
const HUESOS = MAPA.map(([t]) => t);
const ESCALA = 0.0543;
const FPS = 30;

const GESTOS = [
  { id: "pase_interior", archivo: "10_04", contacto: 1.82, espejo: false, loco: "Jog_Fwd_Loop", golpeo: "R" },
  { id: "despeje", archivo: "10_06", contacto: 3.42, espejo: false, loco: "Sprint_Loop", golpeo: "R" },
  { id: "centro_natural", archivo: "10_05", contacto: 2.52, espejo: true, loco: "Jog_Fwd_Loop", golpeo: "L" },
  { id: "centro_cambiado", archivo: "10_03", contacto: 1.15, espejo: true, loco: "Sprint_Loop", golpeo: "L" },
  { id: "remate_al_arco", archivo: "11_01", contacto: 3.38, espejo: false, loco: "Sprint_Loop", golpeo: "R" },
  { id: "tiro_libre", archivo: "10_01", contacto: 4.98, espejo: false, loco: "Jog_Fwd_Loop", golpeo: "R" },
  { id: "tiro_penal", archivo: "10_02", contacto: 2.95, espejo: false, loco: "Jog_Fwd_Loop", golpeo: "R" },
];

function espejoCuat(q, modo, out) {
  const x = q.x;
  const y = q.y;
  const z = q.z;
  const w = q.w;
  if (modo === 0) return out.set(-x, y, z, w);
  if (modo === 1) return out.set(x, -y, -z, w);
  if (modo === 2) return out.set(-x, y, z, -w);
  return out.set(x, -y, -z, -w);
}

function elegirEspejo() {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, -0.7, 0.25));
  const v = new THREE.Vector3(0.3, 0.8, 0.5).applyQuaternion(q);
  const entrada = new THREE.Vector3(-0.3, 0.8, 0.5);
  const espera = new THREE.Vector3(-v.x, v.y, v.z);
  const tmp = new THREE.Quaternion();
  const got = new THREE.Vector3();
  let mejor = 0;
  let peor = Infinity;
  for (let modo = 0; modo < 4; modo++) {
    espejoCuat(q, modo, tmp);
    got.copy(entrada).applyQuaternion(tmp);
    const e = got.distanceTo(espera);
    if (e < peor) {
      peor = e;
      mejor = modo;
    }
  }
  if (peor > 1e-4) throw new Error("no hay un espejo de cuaternión válido, error " + peor);
  console.log("espejo cuaternión modo", mejor, "error", peor.toExponential(1));
  return mejor;
}

const buf = fs.readFileSync(GLB);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(ab, "", res, rej));
const escena = gltf.scene;
const porNombre = new Map();
escena.traverse((o) => {
  if (o.isBone) porNombre.set(o.name, o);
});
const pelvis = porNombre.get("DEF-hips");
const reposoPos = pelvis.position.clone();
escena.traverse((o) => {
  if (o.isSkinnedMesh) o.skeleton.pose();
});
escena.updateMatrixWorld(true);
const tRest = new Map();
for (const nombre of HUESOS) {
  const q = new THREE.Quaternion();
  porNombre.get(nombre).updateWorldMatrix(true, false);
  porNombre.get(nombre).getWorldQuaternion(q);
  tRest.set(nombre, q);
}
const reposoLocal = new Map();
for (const nombre of HUESOS) reposoLocal.set(nombre, porNombre.get(nombre).quaternion.clone());

const modoEspejo = elegirEspejo();
const qA = new THREE.Quaternion();
const qD = new THREE.Quaternion();
const qW = new THREE.Quaternion();
const qP = new THREE.Quaternion();
const qTmp = new THREE.Quaternion();
const v = new THREE.Vector3();

function cargarBvh(archivo) {
  const texto = fs.readFileSync(new URL(archivo + ".bvh", BVH_DIR), "utf8");
  const bvh = new BVHLoader().parse(texto);
  const srcRoot = bvh.skeleton.bones[0];
  new THREE.Group().add(srcRoot);
  const srcBy = new Map(bvh.skeleton.bones.map((b) => [b.name, b]));
  const mixer = new THREE.AnimationMixer(srcRoot);
  mixer.clipAction(bvh.clip).play();
  mixer.setTime(0);
  srcRoot.updateWorldMatrix(true, true);
  const sRest = new Map();
  for (const [, s] of MAPA) {
    const q = new THREE.Quaternion();
    srcBy.get(s).getWorldQuaternion(q);
    sRest.set(s, q);
  }
  const hips0 = new THREE.Vector3();
  srcBy.get("Hips").getWorldPosition(hips0);
  return { srcRoot, srcBy, mixer, sRest, hips0, dur: bvh.clip.duration };
}

const cacheBvh = new Map();
function bvhDe(archivo) {
  if (!cacheBvh.has(archivo)) cacheBvh.set(archivo, cargarBvh(archivo));
  return cacheBvh.get(archivo);
}

function aplicar(st, t, espejo) {
  st.mixer.setTime(t);
  st.srcRoot.updateWorldMatrix(true, true);
  const hv = new THREE.Vector3();
  st.srcBy.get("Hips").getWorldPosition(hv);
  const d = hv.clone().sub(st.hips0).multiplyScalar(ESCALA);
  if (espejo) d.x = -d.x;
  pelvis.position.set(reposoPos.x + d.x, reposoPos.y - d.z, reposoPos.z + d.y);
  pelvis.updateWorldMatrix(true, false);

  const mundoSrc = new Map();
  for (const [, s] of MAPA) {
    const q = new THREE.Quaternion();
    st.srcBy.get(s).getWorldQuaternion(q);
    mundoSrc.set(s, q);
  }
  const descanso = new Map();
  for (const [, s] of MAPA) descanso.set(s, st.sRest.get(s).clone());
  if (espejo) {
    const pares = [
      ["LeftShoulder", "RightShoulder"], ["LeftArm", "RightArm"], ["LeftForeArm", "RightForeArm"], ["LeftHand", "RightHand"],
      ["LeftUpLeg", "RightUpLeg"], ["LeftLeg", "RightLeg"], ["LeftFoot", "RightFoot"], ["LeftToeBase", "RightToeBase"],
    ];
    const ya = new Set();
    for (const [a, b] of pares) {
      const qa = mundoSrc.get(a).clone();
      const qb = mundoSrc.get(b).clone();
      espejoCuat(qb, modoEspejo, qTmp);
      mundoSrc.set(a, qTmp.clone());
      espejoCuat(qa, modoEspejo, qTmp);
      mundoSrc.set(b, qTmp.clone());
      const ra = descanso.get(a).clone();
      const rb = descanso.get(b).clone();
      espejoCuat(rb, modoEspejo, qTmp);
      descanso.set(a, qTmp.clone());
      espejoCuat(ra, modoEspejo, qTmp);
      descanso.set(b, qTmp.clone());
      ya.add(a);
      ya.add(b);
    }
    for (const [, s] of MAPA) {
      if (ya.has(s)) continue;
      espejoCuat(mundoSrc.get(s), modoEspejo, mundoSrc.get(s));
      espejoCuat(descanso.get(s), modoEspejo, descanso.get(s));
    }
  }

  for (const [tn, sn] of MAPA) {
    const bone = porNombre.get(tn);
    qA.copy(mundoSrc.get(sn));
    qD.copy(qA).multiply(descanso.get(sn).clone().invert());
    qW.copy(qD).multiply(tRest.get(tn));
    const padre = bone.parent;
    if (padre && padre.isBone) padre.getWorldQuaternion(qP);
    else qP.identity();
    bone.quaternion.copy(qP.clone().invert().multiply(qW));
    bone.updateWorldMatrix(true, false);
  }
  escena.updateMatrixWorld(true);
}

function flexRodilla(lado) {
  const cadera = porNombre.get("DEF-thigh" + lado).getWorldPosition(new THREE.Vector3());
  const rodilla = porNombre.get("DEF-shin" + lado).getWorldPosition(new THREE.Vector3());
  const tobillo = porNombre.get("DEF-foot" + lado).getWorldPosition(new THREE.Vector3());
  const a = rodilla.clone().sub(cadera).normalize();
  const b = tobillo.clone().sub(rodilla).normalize();
  return Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) * 180 / Math.PI;
}

function suavizar(frames) {
  const n = frames.length;
  const m = HUESOS.length;
  for (let b = 0; b < m; b++) {
    for (let i = 1; i < n; i++) {
      const prev = frames[i - 1].q[b];
      const cur = frames[i].q[b];
      if (prev.dot(cur) < 0) cur.set(-cur.x, -cur.y, -cur.z, -cur.w);
      frames[i].q[b] = prev.clone().slerp(cur, 0.72);
    }
    for (let i = n - 2; i >= 0; i--) {
      const nxt = frames[i + 1].q[b];
      const cur = frames[i].q[b];
      if (cur.dot(nxt) < 0) nxt.set(-nxt.x, -nxt.y, -nxt.z, -nxt.w);
      frames[i].q[b] = cur.clone().slerp(nxt, 0.18);
    }
  }
}

function redondear(n) {
  return Math.round(n * 10000) / 10000;
}

function hornear(def) {
  const st = bvhDe(def.archivo);
  const tA = Math.max(0.22, def.contacto - 0.85);
  const tB = Math.min(st.dur - 0.16, def.contacto + 0.5);
  const frames = [];
  for (let t = tA; t <= tB + 1e-6; t += 1 / FPS) {
    aplicar(st, t, def.espejo);
    const q = HUESOS.map((nombre) => porNombre.get(nombre).quaternion.clone());
    const p = pelvis.position.clone();
    const fl = porNombre.get("DEF-footL").getWorldPosition(new THREE.Vector3());
    const fr = porNombre.get("DEF-footR").getWorldPosition(new THREE.Vector3());
    const cabeza = porNombre.get("DEF-head").getWorldPosition(new THREE.Vector3());
    frames.push({
      t: t - def.contacto,
      q,
      p,
      fl,
      fr,
      cabezaY: cabeza.y,
      kl: flexRodilla("L"),
      kr: flexRodilla("R"),
    });
  }
  suavizar(frames);
  const p0 = frames[0].p.clone();
  for (const f of frames) {
    f.p.sub(p0);
    f.p.x += reposoPos.x;
    f.p.y += reposoPos.y;
    f.p.z += reposoPos.z;
  }
  // El suavizado cambia los cuaterniones: se vuelven a medir con la pose guardada.
  const pies = [];
  const rodillas = [];
  const cabezas = [];
  for (const f of frames) {
    for (let i = 0; i < HUESOS.length; i++) porNombre.get(HUESOS[i]).quaternion.copy(f.q[i]);
    pelvis.position.copy(f.p);
    escena.updateMatrixWorld(true);
    const fl = porNombre.get("DEF-footL").getWorldPosition(new THREE.Vector3());
    const fr = porNombre.get("DEF-footR").getWorldPosition(new THREE.Vector3());
    const cabeza = porNombre.get("DEF-head").getWorldPosition(new THREE.Vector3());
    f.fl = fl;
    f.fr = fr;
    pies.push([fl.y, fr.y]);
    rodillas.push(flexRodilla("L"), flexRodilla("R"));
    cabezas.push(cabeza.y);
    f.pies = [fl.x, fl.y, fl.z, fr.x, fr.y, fr.z].map(redondear);
  }
  const ys = pies.flat();
  const info = {
    rodilla: [Math.min(...rodillas), Math.max(...rodillas)].map((n) => +n.toFixed(1)),
    pieY: [Math.min(...ys), Math.max(...ys)].map((n) => +n.toFixed(3)),
    cabezaY: [Math.min(...cabezas), Math.max(...cabezas)].map((n) => +n.toFixed(3)),
  };
  console.log(def.id, def.archivo, def.espejo ? "espejo" : "directo", "frames", frames.length, JSON.stringify(info));
  return {
    id: def.id,
    fuente: "CMU " + def.archivo,
    espejo: def.espejo,
    loco: def.loco,
    golpeo: def.golpeo,
    aprox: false,
    medida: info,
    t: frames.map((f) => redondear(f.t)),
    q: frames.map((f) => f.q.flatMap((c) => [c.x, c.y, c.z, c.w].map(redondear))),
    p: frames.map((f) => [f.p.x, f.p.y, f.p.z].map(redondear)),
    pies: frames.map((f) => f.pies),
  };
}

// Comprobación del espejo: el pie izquierdo espejado cae donde estaba el derecho, con x negada.
{
  const st = bvhDe("11_01");
  aplicar(st, 3.38, false);
  const der = porNombre.get("DEF-footR").getWorldPosition(new THREE.Vector3());
  aplicar(st, 3.38, true);
  const izq = porNombre.get("DEF-footL").getWorldPosition(new THREE.Vector3());
  const err = Math.hypot(izq.x + der.x, izq.y - der.y, izq.z - der.z);
  console.log("espejo pies error m", err.toFixed(4), "der", der.toArray().map((n) => +n.toFixed(3)), "izq", izq.toArray().map((n) => +n.toFixed(3)));
  if (err > 0.05) throw new Error("el espejo no intercambia los pies");
}

const gestos = {};
for (const def of GESTOS) gestos[def.id] = hornear(def);

const doc = {
  huesos: HUESOS,
  reposoPelvis: reposoPos.toArray().map(redondear),
  loco: { Walk_Loop: 0.9, Jog_Fwd_Loop: 5.4, Sprint_Loop: 3.5, Idle_Loop: 0 },
  gestos,
};
fs.writeFileSync(SALIDA, JSON.stringify(doc));
console.log("escrito", SALIDA.pathname, (fs.statSync(SALIDA).size / 1024).toFixed(0), "KB");
