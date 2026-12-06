// Cuerpo del fútbol: maniquí mate con piel (MakeHuman, CC0) y, en rayos X,
// un esqueleto de esferas y cilindros. La pose analítica no cambia.
import {
  AmbientLight, BufferGeometry, CanvasTexture,
  CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  Box3, DataTexture, EquirectangularReflectionMapping, Float32BufferAttribute, Group, HalfFloatType,
  LinearFilter, LinearSRGBColorSpace, Matrix4,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, ShadowMaterial,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShaderMaterial,
  Skeleton, SphereGeometry, TubeGeometry, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import bytesCuerpo from "../../datos/futbol/maniqui.glb";
import bytesHdr from "../../datos/futbol/studio_small_08_1k.hdr";
import { RADIO_BALON } from "./motor.js";

const ROJO = 0xff3b3b;
const Y = new Vector3(0, 1, 0);

export const VISTAS = {
  lateral: { az: -86, el: 8, dist: 4.15 },
  frontal: { az: 4, el: 6, dist: 4.25 },
  cenital: { az: 8, el: 80, dist: 3.7 },
  oblicua: { az: -50, el: 14, dist: 4.2 },
};

const ARTICULACIONES = [
  "centro_cabeza", "hombro_der", "hombro_izq", "codo_der", "codo_izq",
  "muneca_der", "muneca_izq", "cadera_der", "cadera_izq",
  "rodilla_der", "rodilla_izq", "tobillo_der", "tobillo_izq",
];
const PALOS = [
  ["centro_pelvis", "pecho"], ["pecho", "cuello"], ["cuello", "centro_cabeza"],
  ["cuello", "hombro_der"], ["cuello", "hombro_izq"],
  ["hombro_der", "codo_der"], ["codo_der", "muneca_der"],
  ["hombro_izq", "codo_izq"], ["codo_izq", "muneca_izq"],
  ["centro_pelvis", "cadera_der"], ["centro_pelvis", "cadera_izq"],
  ["cadera_der", "rodilla_der"], ["rodilla_der", "tobillo_der"],
  ["cadera_izq", "rodilla_izq"], ["rodilla_izq", "tobillo_izq"],
];

// Nombre del punto analítico → hueso de la malla (cabeza del hueso = la articulación).
const HUESO = {
  cadera_der: "upperleg01R", rodilla_der: "lowerleg01R", tobillo_der: "footR", pie_der: "toe1-1R",
  cadera_izq: "upperleg01L", rodilla_izq: "lowerleg01L", tobillo_izq: "footL", pie_izq: "toe1-1L",
  hombro_der: "upperarm01R", codo_der: "lowerarm01R", muneca_der: "wristR",
  hombro_izq: "upperarm01L", codo_izq: "lowerarm01L", muneca_izq: "wristL",
  cuello: "neck01", centro_cabeza: "head", nariz: "head", centro_pelvis: "spine05",
  pecho: "spine02", cintura: "spine04",
};

const CADENA = {
  L: {
    muslo: ["upperleg01L", "upperleg02L"],
    pierna: ["lowerleg01L", "lowerleg02L"],
    pie: "footL",
    clavicula: "clavicleL",
    brazo: ["upperarm01L", "upperarm02L"],
    ante: ["lowerarm01L", "lowerarm02L"],
  },
  R: {
    muslo: ["upperleg01R", "upperleg02R"],
    pierna: ["lowerleg01R", "lowerleg02R"],
    pie: "footR",
    clavicula: "clavicleR",
    brazo: ["upperarm01R", "upperarm02R"],
    ante: ["lowerarm01R", "lowerarm02R"],
  },
};

function bufferDe(bytes) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
function suave(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
function lerpAng(a, b, u) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * u;
}

const _q = new Quaternion();
const _p = new Quaternion();
const _tw = new Quaternion();
const _sw = new Quaternion();
const _mitad = new Quaternion();
const _m = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _polo = new Vector3();

function clasificarEje(eje) {
  const ax = Math.abs(eje.x);
  const ay = Math.abs(eje.y);
  const az = Math.abs(eje.z);
  if (ay >= ax && ay >= az) return { polo: "arriba", signoPolo: eje.y >= 0 ? 1 : -1 };
  if (az >= ax) return { polo: "frente", signoPolo: eje.z >= 0 ? 1 : -1 };
  return { polo: "lateral", signoPolo: eje.x >= 0 ? 1 : -1 };
}

function vectorPolo(metaH, refs) {
  const base = refs[metaH.polo] || refs.frente || refs.lateral || Y;
  return _polo.copy(base).multiplyScalar(metaH.signoPolo);
}

const _M = new Matrix4();
const previo = new WeakMap();

function orientarConBase(bone, x, y, z) {
  _M.makeBasis(x, y, z);
  _q.setFromRotationMatrix(_M);
  if (!bone.parent) {
    bone.quaternion.copy(_q);
    return;
  }
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_p);
  const destino = _p.invert().multiply(_q);
  const ant = previo.get(bone);
  if (ant ? ant.dot(destino) < 0 : bone.quaternion.dot(destino) < 0) {
    destino.x = -destino.x; destino.y = -destino.y; destino.z = -destino.z; destino.w = -destino.w;
  }
  bone.quaternion.copy(destino);
  if (!ant) previo.set(bone, new Quaternion());
  previo.get(bone).copy(destino);
}

function partirTorsion(a, b, meta) {
  if (!a || !meta[a.name]) return;
  const rest = meta[a.name].reposo;
  const delta = _q.copy(rest).invert().multiply(a.quaternion);
  _tw.set(0, delta.y, 0, delta.w);
  if (_tw.lengthSq() < 1e-8) return;
  _tw.normalize();
  _sw.copy(delta).multiply(_p.copy(_tw).invert());
  _mitad.identity().slerp(_tw, 0.5);
  a.quaternion.copy(rest).multiply(_sw).multiply(_mitad);
  if (b && meta[b.name]) b.quaternion.copy(meta[b.name].reposo).multiply(_mitad);
}

function polosDe(dirArriba, dirAbajo, frenteRespaldo) {
  const proximal = dirArriba;
  let eje = _b.crossVectors(proximal, dirAbajo);
  let frente;
  if (eje.lengthSq() < 1e-8) frente = frenteRespaldo.clone();
  else {
    eje.normalize();
    frente = new Vector3().crossVectors(eje, proximal).normalize();
  }
  const lateral = new Vector3().crossVectors(frente, proximal);
  if (lateral.lengthSq() < 1e-8) lateral.copy(frenteRespaldo).cross(proximal);
  lateral.normalize();
  const arriba = new Vector3().crossVectors(lateral, proximal).normalize();
  return { frente, lateral, arriba };
}

function instalarVidrio(mat, uVidrio) {
  mat.customProgramCacheKey = () => "vidrio-futbol-3";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVidrio = uVidrio;
    shader.fragmentShader = "uniform float uVidrio;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
if (uVidrio > 0.5) {
  float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
  float fres = pow(1.0 - ndv, 1.65);
  gl_FragColor.a = mix(0.15, 0.72, fres);
  gl_FragColor.rgb *= mix(0.78, 1.12, fres);
}`);
    mat.userData.shader = shader;
  };
}

function huesoDominante(geo, i) {
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  let mejor = 0;
  let peso = -1;
  for (let k = 0; k < 4; k++) {
    const w = sw.getComponent(i, k);
    if (w > peso) { peso = w; mejor = si.getComponent(i, k); }
  }
  return mejor;
}

function suavizarMarcados(geo, marca, pasos, mezcla) {
  const index = geo.index;
  if (!index) return;
  const n = geo.attributes.position.count;
  const adj = Array.from({ length: n }, () => []);
  const ix = index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    const b = ix[i + 1];
    const c = ix[i + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }
  const src = geo.attributes.position.array;
  for (let paso = 0; paso < pasos; paso++) {
    const next = new Float32Array(src);
    for (let i = 0; i < n; i++) {
      if (!marca[i] || adj[i].length < 2) continue;
      let x = 0;
      let y = 0;
      let z = 0;
      for (const j of adj[i]) {
        x += src[j * 3];
        y += src[j * 3 + 1];
        z += src[j * 3 + 2];
      }
      const k = adj[i].length;
      next[i * 3] = src[i * 3] * (1 - mezcla) + (x / k) * mezcla;
      next[i * 3 + 1] = src[i * 3 + 1] * (1 - mezcla) + (y / k) * mezcla;
      next[i * 3 + 2] = src[i * 3 + 2] * (1 - mezcla) + (z / k) * mezcla;
    }
    src.set(next);
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

function marcaBanda(pos, y0, y1, xMax, frente) {
  const n = pos.count;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
  }
  const alto = maxY - minY || 1;
  const lo = minY + y0 * alto;
  const hi = minY + y1 * alto;
  const en = [];
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i);
    if (y < lo || y > hi || Math.abs(pos.getX(i)) > xMax) continue;
    en.push(i);
  }
  const marca = new Uint8Array(n);
  if (!en.length) return marca;
  const zs = en.map((i) => pos.getZ(i)).sort((a, b) => a - b);
  const corte = zs[Math.floor(zs.length * (frente ? 0.58 : 0))];
  for (const i of en) if (pos.getZ(i) >= corte) marca[i] = 1;
  return marca;
}

function colapsar(pos, origen, destino, factor) {
  let n = 0;
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < pos.count; i++) {
    if (!origen[i]) continue;
    n += 1;
    x += pos.getX(i);
    y += pos.getY(i);
    z += pos.getZ(i);
  }
  if (!n) return;
  x /= n;
  y /= n;
  z /= n;
  for (let i = 0; i < pos.count; i++) {
    if (!destino[i]) continue;
    pos.setXYZ(
      i,
      x + (pos.getX(i) - x) * factor,
      y + (pos.getY(i) - y) * factor,
      z + (pos.getZ(i) - z) * factor,
    );
  }
  pos.needsUpdate = true;
}

function encoger(pos, marca, factor) {
  let n = 0;
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < pos.count; i++) {
    if (!marca[i]) continue;
    n += 1;
    x += pos.getX(i);
    y += pos.getY(i);
    z += pos.getZ(i);
  }
  if (!n) return;
  x /= n;
  y /= n;
  z /= n;
  for (let i = 0; i < pos.count; i++) {
    if (!marca[i]) continue;
    pos.setXYZ(
      i,
      x + (pos.getX(i) - x) * factor,
      y + (pos.getY(i) - y) * factor,
      z + (pos.getZ(i) - z) * factor,
    );
  }
  pos.needsUpdate = true;
}

function quitarRasgos(geo, huesos) {
  const cruda = geo.attributes.position;
  if (!(cruda.array instanceof Float32Array)) {
    const n0 = cruda.count;
    const f = new Float32Array(n0 * 3);
    for (let i = 0; i < n0; i++) {
      f[i * 3] = cruda.getX(i);
      f[i * 3 + 1] = cruda.getY(i);
      f[i * 3 + 2] = cruda.getZ(i);
    }
    geo.setAttribute("position", new Float32BufferAttribute(f, 3));
  }
  const pos = geo.attributes.position;
  const n = pos.count;
  if (!geo.attributes.skinIndex) return;
  const lado = new Int8Array(huesos.length);
  huesos.forEach((b, i) => {
    if (/finger|metacarpal|thumb/i.test(b.name)) lado[i] = /L$/.test(b.name) ? 1 : 2;
  });
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) maxY = Math.max(maxY, pos.getY(i));
  const yCabeza = maxY - 0.22;
  const cara = new Uint8Array(n);
  const manoL = new Uint8Array(n);
  const manoR = new Uint8Array(n);
  const deCara = [];
  for (let i = 0; i < n; i++) {
    const cual = lado[huesoDominante(geo, i)] || 0;
    if (cual === 1) manoL[i] = 1;
    else if (cual === 2) manoR[i] = 1;
    if (pos.getY(i) > yCabeza && pos.getY(i) < maxY - 0.015 && Math.abs(pos.getX(i)) < 0.042) deCara.push(i);
  }
  if (deCara.length) {
    let zMed = 0;
    for (const i of deCara) zMed += pos.getZ(i);
    zMed /= deCara.length;
    for (const i of deCara) if (pos.getZ(i) > zMed - 0.01) cara[i] = 1;
    suavizarMarcados(geo, cara, 6, 0.45);
  }
  const pecho = marcaBanda(pos, 0.66, 0.8, 0.13, true);
  const ombligo = marcaBanda(pos, 0.55, 0.64, 0.045, true);
  const ingle = marcaBanda(pos, 0.45, 0.54, 0.07, false);
  encoger(pos, ingle, 0.62);
  suavizarMarcados(geo, pecho, 8, 0.65);
  suavizarMarcados(geo, ombligo, 8, 0.7);
  suavizarMarcados(geo, ingle, 10, 0.75);
}

export function crearEscena(contenedor) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x111111, 1);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  contenedor.appendChild(renderer.domElement);
  const css2d = new CSS2DRenderer();
  css2d.domElement.style.position = "absolute";
  css2d.domElement.style.inset = "0";
  css2d.domElement.style.pointerEvents = "none";
  contenedor.appendChild(css2d.domElement);

  const scene = new Scene();
  scene.background = new Color(0x111111);
  const camara = new PerspectiveCamera(32, 1, 0.05, 40);
  const pmrem = new PMREMGenerator(renderer);
  const texData = new RGBELoader().parse(bufferDe(bytesHdr));
  const hdr = new DataTexture(texData.data, texData.width, texData.height);
  hdr.type = texData.type;
  hdr.colorSpace = LinearSRGBColorSpace;
  hdr.minFilter = LinearFilter;
  hdr.magFilter = LinearFilter;
  hdr.generateMipmaps = false;
  hdr.flipY = true;
  hdr.mapping = EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  pmrem.dispose();

  scene.add(new AmbientLight(0xffffff, 0.42));
  const key = new DirectionalLight(0xffffff, 0.72);
  key.position.set(-2.6, 5.4, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -3.2;
  key.shadow.camera.right = 3.2;
  key.shadow.camera.top = 3.2;
  key.shadow.camera.bottom = -3.2;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 3.5;
  scene.add(key);
  const rim = new DirectionalLight(0xffffff, 0.22);
  rim.position.set(0.4, 2.4, -4.2);
  scene.add(rim);
  const fill = new DirectionalLight(0xffffff, 0.18);
  fill.position.set(3.2, 1.6, 1.2);
  scene.add(fill);

  const suelo = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.55 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  scene.add(suelo);
  scene.add(rejilla());
  const sombra = new Mesh(new CircleGeometry(0.55, 32), new MeshBasicMaterial({
    map: texturaSombra(), transparent: true, depthWrite: false, opacity: 0.85,
  }));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.006;
  scene.add(sombra);

  const matCuerpo = new MeshPhysicalMaterial({
    color: 0xe0e0e0, metalness: 0, roughness: 0.9,
    clearcoat: 0.05, clearcoatRoughness: 0.82, envMapIntensity: 0.1,
  });
  const uVidrio = { value: 0 };
  instalarVidrio(matCuerpo, uVidrio);
  const matZapato = new MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.78, metalness: 0 });
  const matHueso = new MeshBasicMaterial({ color: 0xf7f7f7, transparent: true, opacity: 1, depthWrite: true });
  const matRojo = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.18, roughness: 0.42,
    transparent: true, opacity: 1, depthWrite: true,
  });
  const matSegmento = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.12, roughness: 0.38,
    transparent: true, opacity: 0.96, depthWrite: true,
  });
  const matCinta = new MeshStandardMaterial({
    color: ROJO, transparent: true, opacity: 0.46,
    side: DoubleSide, depthWrite: false, roughness: 1, metalness: 0,
  });
  const matFant = new MeshBasicMaterial({ color: 0x8d8d8d, transparent: true, opacity: 0.28, depthWrite: false });

  const rig = new Group();
  scene.add(rig);
  const rigFantasma = new Group();
  rigFantasma.visible = false;
  scene.add(rigFantasma);

  const etiqDiv = document.createElement("div");
  etiqDiv.className = "etiq3d";
  etiqDiv.innerHTML = "<small></small><b></b><em></em>";
  const etiq = new CSS2DObject(etiqDiv);
  etiq.visible = false;
  scene.add(etiq);
  const ndcEtiqueta = new Vector3(-0.58, -0.52, 0.4);

  const junta = new Mesh(new SphereGeometry(0.034, 24, 18), matRojo);
  junta.visible = false;
  junta.renderOrder = 6;
  scene.add(junta);
  const segmentos = [0, 1, 2].map(() => {
    const m = new Mesh(new CylinderGeometry(1, 1, 1, 18, 1, false), matSegmento);
    m.visible = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  });
  const esqueleto = new Group();
  esqueleto.visible = false;
  scene.add(esqueleto);
  const esferas = ARTICULACIONES.map(() => {
    const m = new Mesh(new SphereGeometry(0.028, 18, 14), matHueso);
    m.visible = false;
    esqueleto.add(m);
    return m;
  });
  const palos = PALOS.map(() => {
    const m = new Mesh(new CylinderGeometry(1, 1, 1, 12, 1, false), matHueso);
    m.visible = false;
    esqueleto.add(m);
    return m;
  });
  const arco = new Mesh(new BufferGeometry(), matCinta);
  arco.visible = false;
  arco.frustumCulled = false;
  arco.renderOrder = 3;
  arco.material.depthTest = false;
  scene.add(arco);

  const balon = new Mesh(new SphereGeometry(RADIO_BALON, 40, 28), new MeshStandardMaterial({
    color: 0xe4e4e4, metalness: 0, roughness: 0.62,
  }));
  balon.castShadow = true;
  scene.add(balon);
  const balonF = new Mesh(new SphereGeometry(RADIO_BALON, 18, 12), matFant);
  balonF.visible = false;
  scene.add(balonF);

  let cintaPie = null;
  let cintaBalon = null;
  let cargado = false;
  let ultima = null;
  let piel = null;
  let pielF = null;
  let porNombre = {};
  let porNombreF = {};
  let meta = {};
  const prendas = [];
  const guayos = [];
  const zapatos = [];
  const estado = {
    capa: "maniqui",
    fantasma: null,
    metrica: null,
    etiqueta: { titulo: "", valor: "", fase: "" },
    arcoT: 0,
    cam: { az: -70, el: 8, dist: 4.15, look: new Vector3(0, 0.9, 0.08) },
    anim: null,
  };
  let fps = 0;
  let fpsN = 0;
  let fpsT = performance.now();

  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camara);
  composer.addPass(renderPass);
  const gtao = new GTAOPass(scene, camara, 480, 270, undefined, undefined, { samples: 4, rings: 2 });
  gtao.blendIntensity = 0.18;
  composer.addPass(gtao);
  composer.addPass(new OutputPass());

  function capaUniforme() {
    const vidrio = estado.capa === "rayosx";
    uVidrio.value = vidrio ? 1 : 0;
    matCuerpo.transparent = vidrio;
    matCuerpo.depthWrite = !vidrio;
    matCuerpo.opacity = 1;
    matCuerpo.roughness = vidrio ? 0.55 : 0.82;
    matCuerpo.envMapIntensity = vidrio ? 0.06 : 0.22;
    matCuerpo.clearcoat = vidrio ? 0 : 0.08;
    matCuerpo.needsUpdate = true;
    if (piel) {
      piel.visible = true;
      piel.renderOrder = vidrio ? 2 : 0;
    }
    for (const m of prendas) m.visible = false;
    for (const m of guayos) m.visible = false;
    for (const m of zapatos) m.visible = !vidrio;
  }

  function alCargar(gltf) {
    piel = null;
    prendas.length = 0;
    guayos.length = 0;
    gltf.scene.traverse((o) => {
      if (o.isSkinnedMesh && o.name === "cuerpo") piel = o;
      else if (o.isMesh) {
        o.visible = false;
        if (o.isSkinnedMesh) prendas.push(o);
        else guayos.push(o);
      }
    });
    if (!piel) return;
    quitarRasgos(piel.geometry, piel.skeleton.bones);
    piel.material = matCuerpo;
    piel.castShadow = true;
    piel.frustumCulled = false;
    rig.add(gltf.scene);
    piel.skeleton.bones.forEach((b) => { porNombre[b.name] = b; });
    rig.updateMatrixWorld(true);
    for (const b of piel.skeleton.bones) {
      const x = new Vector3(1, 0, 0).applyQuaternion(b.getWorldQuaternion(new Quaternion()));
      const clase = clasificarEje(x);
      const hijo = b.children.find((c) => c.isBone);
      meta[b.name] = { reposo: b.quaternion.clone(), ...clase, largo: hijo ? hijo.position.length() : 0.06 };
    }
    for (const n of ["footL", "footR"]) {
      if (porNombre[n]) meta[n].alturaSuela = porNombre[n].getWorldPosition(new Vector3()).y;
    }
    montarFantasma(gltf);
    ponerZapatos();
    cargado = true;
    if (ultima) posar(piel, porNombre, rig, ultima);
    capaUniforme();
  }

  function ponerZapatos() {
    for (const nombre of ["footL", "footR"]) {
      const h = porNombre[nombre];
      if (!h) continue;
      const hijo = h.children.find((c) => c.isBone);
      const off = hijo ? hijo.position.clone() : new Vector3(0, 0.16, 0);
      if (off.lengthSq() < 1e-6) off.set(0, 0.16, 0);
      const largo = Math.min(0.26, Math.max(0.14, off.length() * 1.2));
      const dir = off.normalize();
      const geo = new SphereGeometry(1, 18, 12);
      geo.scale(0.05, largo * 0.55, 0.034);
      geo.applyMatrix4(new Matrix4().makeRotationFromQuaternion(
        new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir),
      ));
      geo.translate(dir.x * largo * 0.32, dir.y * largo * 0.32, dir.z * largo * 0.32);
      const m = new Mesh(geo, matZapato);
      m.castShadow = true;
      m.name = "zapato";
      h.add(m);
      zapatos.push(m);
    }
  }

  function montarFantasma(gltf) {
    const clon = gltf.scene.clone(true);
    let malla = null;
    const huesosClon = {};
    clon.traverse((o) => {
      if (o.isSkinnedMesh && o.name === "cuerpo") malla = o;
      if (o.isBone) huesosClon[o.name] = o;
      if (o.isMesh && o.name !== "cuerpo") o.visible = false;
    });
    if (!malla) return;
    const orden = piel.skeleton.bones.map((b) => huesosClon[b.name]);
    const inverses = orden.every(Boolean)
      ? piel.skeleton.boneInverses.map((m) => m.clone())
      : undefined;
    malla.bind(new Skeleton(orden.filter(Boolean), inverses), malla.bindMatrix.clone());
    malla.material = matFant;
    malla.frustumCulled = false;
    malla.castShadow = false;
    rigFantasma.add(clon);
    pielF = malla;
    porNombreF = huesosClon;
  }

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.parse(bufferDe(bytesCuerpo), "", alCargar, (err) => {
    console.error(err);
  });

  function posar(malla, nombres, grupo, s) {
    if (!s || !malla) return;
    for (const nombre in nombres) {
      const b = nombres[nombre];
      if (meta[nombre]) b.quaternion.copy(meta[nombre].reposo);
    }
    const root = nombres.root;
    if (root && meta.root) root.quaternion.copy(s.qP).multiply(meta.root.reposo);
    const frentePelvis = new Vector3(0, 0, 1).applyQuaternion(s.qP);
    const lateralPelvis = new Vector3(1, 0, 0).applyQuaternion(s.qP);
    const arribaPelvis = new Vector3(0, 1, 0).applyQuaternion(s.qP);
    const tronco = (s.P.cuello && s.P.centro_pelvis) ? s.P.cuello.clone().sub(s.P.centro_pelvis) : arribaPelvis.clone();
    const refsTronco = { frente: frentePelvis, lateral: lateralPelvis, arriba: arribaPelvis };
    orientarConMeta(nombres.spine05, "spine05", tronco, refsTronco);
    const dirCuello = (s.P.centro_cabeza && s.P.cuello) ? s.P.centro_cabeza.clone().sub(s.P.cuello) : tronco;
    const cara = s.P.nariz && s.P.centro_cabeza ? s.P.nariz.clone().sub(s.P.centro_cabeza) : frentePelvis;
    orientarConMeta(nombres.neck01, "neck01", dirCuello, { frente: cara, lateral: lateralPelvis, arriba: arribaPelvis });
    posarLado(nombres, s, "izq", "L", frentePelvis);
    posarLado(nombres, s, "der", "R", frentePelvis);
    grupo.position.set(0, 0, 0);
    grupo.updateMatrixWorld(true);
    const apoyo = s.P.tobillo_izq && s.P.tobillo_der && s.P.tobillo_der.y < s.P.tobillo_izq.y ? "R" : "L";
    const bonePie = nombres["foot" + apoyo];
    const anal = s.P[apoyo === "R" ? "tobillo_der" : "tobillo_izq"];
    if (bonePie && anal) {
      const mundo = bonePie.getWorldPosition(new Vector3());
      grupo.position.copy(anal).sub(mundo);
      grupo.updateMatrixWorld(true);
      let bajo = 10;
      for (const n of ["footL", "footR"]) {
        const h = nombres[n];
        if (!h || !meta[n]) continue;
        bajo = Math.min(bajo, h.getWorldPosition(new Vector3()).y - (meta[n].alturaSuela || 0));
      }
      for (const n of ["toe1-1L", "toe1-1R"]) {
        if (nombres[n]) bajo = Math.min(bajo, nombres[n].getWorldPosition(new Vector3()).y - 0.01);
      }
      if (bajo < 0.012) grupo.position.y += 0.012 - bajo;
    }
  }

  function orientarConMeta(bone, nombre, dir, refs) {
    if (!bone || !meta[nombre] || !dir) return;
    const y = dir.clone().normalize();
    if (y.lengthSq() < 0.5) return;
    const x = vectorPolo(meta[nombre], refs);
    x.addScaledVector(y, -x.dot(y));
    if (x.lengthSq() < 1e-8) return;
    x.normalize();
    const z = new Vector3().crossVectors(x, y).normalize();
    orientarConBase(bone, x, y, z);
  }

  function posarLado(nombres, s, lado, sigla, frentePelvis) {
    const pre = lado === "der" ? "der" : "izq";
    const info = lado === "der" ? s.infoDer : s.infoIzq;
    const cadera = s.P["cadera_" + pre];
    const rodilla = s.P["rodilla_" + pre];
    const tobillo = s.P["tobillo_" + pre];
    const cadena = CADENA[sigla];
    if (cadera && rodilla && tobillo) {
      const muslo = rodilla.clone().sub(cadera);
      const pierna = tobillo.clone().sub(rodilla);
      const refs = polosDe(muslo, pierna, frentePelvis);
      orientarConMeta(nombres[cadena.muslo[0]], cadena.muslo[0], muslo, refs);
      orientarConMeta(nombres[cadena.pierna[0]], cadena.pierna[0], pierna, refs);
      partirTorsion(nombres[cadena.muslo[0]], nombres[cadena.muslo[1]], meta);
      partirTorsion(nombres[cadena.pierna[0]], nombres[cadena.pierna[1]], meta);
      if (info && info.dir) {
        orientarConMeta(nombres[cadena.pie], cadena.pie, info.dir, {
          frente: info.dir, lateral: info.medial || refs.lateral, arriba: info.dorsal || refs.arriba,
        });
      }
    }
    const hombro = s.P["hombro_" + pre];
    const codo = s.P["codo_" + pre];
    const muneca = s.P["muneca_" + pre];
    if (hombro && codo && muneca && s.P.cuello) {
      const brazo = codo.clone().sub(hombro);
      const ante = muneca.clone().sub(codo);
      const refs = polosDe(brazo, ante, frentePelvis);
      orientarConMeta(nombres[cadena.clavicula], cadena.clavicula, hombro.clone().sub(s.P.cuello), refs);
      orientarConMeta(nombres[cadena.brazo[0]], cadena.brazo[0], brazo, refs);
      orientarConMeta(nombres[cadena.ante[0]], cadena.ante[0], ante, refs);
      partirTorsion(nombres[cadena.brazo[0]], nombres[cadena.brazo[1]], meta);
      partirTorsion(nombres[cadena.ante[0]], nombres[cadena.ante[1]], meta);
    }
  }

  function puntoMalla(s, nombre, nombres) {
    if (nombre === "balon") return s.balon ? s.balon.clone() : null;
    const h = HUESO[nombre];
    if (h && nombres[h]) return nombres[h].getWorldPosition(new Vector3());
    return s.P[nombre] ? s.P[nombre].clone() : null;
  }

  function actualizar(s) {
    ultima = s;
    if (!cargado || !s) return;
    posar(piel, porNombre, rig, s);
    if (estado.fantasma && pielF) {
      rigFantasma.visible = true;
      posar(pielF, porNombreF, rigFantasma, estado.fantasma);
      balonF.visible = !!estado.fantasma.balon;
      if (estado.fantasma.balon) balonF.position.copy(estado.fantasma.balon);
    } else {
      rigFantasma.visible = false;
      balonF.visible = false;
    }
    if (s.balon) balon.position.copy(s.balon);
    if (!estado.anim && !estado.metrica && s.P.pecho) {
      estado.cam.look.set(s.P.pecho.x, 0.94, s.P.pecho.z);
    }
    const pieL = porNombre["footL"] ? porNombre["footL"].getWorldPosition(new Vector3()) : null;
    const pieR = porNombre["footR"] ? porNombre["footR"].getWorldPosition(_m) : null;
    const apoyo = pieL && pieR ? (pieR.y < pieL.y ? pieR : pieL) : pieL || pieR;
    if (apoyo) sombra.position.set(apoyo.x, 0.006, apoyo.z);
    dibujarEsqueleto(s);
    dibujarMedida(s);
  }

  function dibujarEsqueleto(s) {
    const on = estado.capa === "rayosx";
    const activa = estado.metrica ? estado.metrica.articulacion : null;
    const pares = new Set();
    const seg = estado.metrica && estado.metrica.segmento;
    if (seg) {
      for (let i = 0; i < seg.length - 1; i++) {
        pares.add(seg[i] + ">" + seg[i + 1]);
        pares.add(seg[i + 1] + ">" + seg[i]);
      }
    }
    ARTICULACIONES.forEach((nombre, i) => {
      const m = esferas[i];
      if (!on || nombre === activa) { m.visible = false; return; }
      const p = puntoMalla(s, nombre, porNombre);
      if (!p) { m.visible = false; return; }
      m.visible = true;
      m.position.copy(p);
    });
    PALOS.forEach((par, i) => {
      const m = palos[i];
      if (!on || pares.has(par[0] + ">" + par[1])) { m.visible = false; return; }
      const a = puntoMalla(s, par[0], porNombre);
      const b = puntoMalla(s, par[1], porNombre);
      if (!a || !b) { m.visible = false; return; }
      colocar(m, a, b, 0.016);
    });
  }

  function dibujarMedida(s) {
    junta.visible = false;
    for (const m of segmentos) m.visible = false;
    arco.visible = false;
    const met = estado.metrica;
    if (!met) {
      etiq.visible = false;
      return;
    }
    const centro = puntoMalla(s, met.articulacion, porNombre);
    if (centro && met.articulacion !== "balon") {
      junta.visible = true;
      junta.position.copy(centro);
    }
    etiqDiv.querySelector("small").textContent = estado.etiqueta.titulo || "";
    etiqDiv.querySelector("b").textContent = estado.etiqueta.valor || "";
    etiqDiv.querySelector("em").textContent = estado.etiqueta.fase || "";
    etiq.visible = !!(estado.etiqueta.titulo || estado.etiqueta.valor);
    if (!met.segmento) return;
    const pts = met.segmento.map((nombre) => puntoMalla(s, nombre, porNombre)).filter(Boolean);
    for (let i = 0; i < pts.length - 1 && i < segmentos.length; i++) {
      colocar(segmentos[i], pts[i], pts[i + 1], 0.02);
      segmentos[i].visible = true;
    }
    if (pts.length >= 3) {
      const curva = puntosArco(pts[0], pts[1], pts[2], 0.26);
      if (curva) {
        const u = Math.min(1, (performance.now() - estado.arcoT) / 500);
        const n = Math.max(2, Math.round((curva.length - 1) * u) + 1);
        arco.geometry.dispose();
        arco.geometry = sector(pts[1], curva.slice(0, n));
        arco.visible = n >= 2;
      }
    }
  }

  function setCintas(pie, delBalon) {
    if (cintaPie) { scene.remove(cintaPie); cintaPie.geometry.dispose(); }
    if (cintaBalon) { scene.remove(cintaBalon); cintaBalon.geometry.dispose(); }
    cintaPie = tubo(pie, 0.01, 0.38);
    cintaBalon = tubo(delBalon, 0.008, 0.18);
    if (cintaPie) scene.add(cintaPie);
    if (cintaBalon) scene.add(cintaBalon);
  }

  const orb = { on: false, x: 0, y: 0 };
  renderer.domElement.addEventListener("pointerdown", (e) => {
    orb.on = true; orb.x = e.clientX; orb.y = e.clientY; estado.anim = null;
  });
  window.addEventListener("pointerup", () => { orb.on = false; });
  window.addEventListener("pointermove", (e) => {
    if (!orb.on) return;
    estado.cam.az -= (e.clientX - orb.x) * 0.35;
    estado.cam.el = Math.max(-4, Math.min(84, estado.cam.el + (e.clientY - orb.y) * 0.28));
    orb.x = e.clientX; orb.y = e.clientY;
  });
  renderer.domElement.addEventListener("wheel", (e) => {
    e.preventDefault();
    estado.cam.dist = Math.max(1.2, Math.min(8, estado.cam.dist * (e.deltaY > 0 ? 1.06 : 0.94)));
    estado.anim = null;
  }, { passive: false });

  function mirar(vista, objetivo, ms = 1200) {
    const v = VISTAS[vista] || VISTAS.oblicua;
    const look = (objetivo || new Vector3(0, 0.9, 0.1)).clone();
    const dist = vista === "cenital" ? 3.65 : v.dist;
    estado.anim = {
      t0: performance.now(), ms,
      desde: { az: estado.cam.az, el: estado.cam.el, dist: estado.cam.dist, look: estado.cam.look.clone() },
      hacia: { az: v.az, el: v.el, dist, look },
    };
  }

  function frame(ahora) {
    if (estado.anim) {
      const u = suave((ahora - estado.anim.t0) / estado.anim.ms);
      const a = estado.anim.desde;
      const b = estado.anim.hacia;
      estado.cam.az = lerpAng(a.az, b.az, u);
      estado.cam.el = a.el + (b.el - a.el) * u;
      estado.cam.dist = a.dist + (b.dist - a.dist) * u;
      estado.cam.look.lerpVectors(a.look, b.look, u);
      if (u >= 1) estado.anim = null;
    }
    const el = estado.cam.el * Math.PI / 180;
    const az = estado.cam.az * Math.PI / 180;
    const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camara.position.copy(estado.cam.look).addScaledVector(dir, estado.cam.dist);
    camara.lookAt(estado.cam.look);
    camara.updateMatrixWorld();
    if (etiq.visible) {
      ndcEtiqueta.set(-0.58, -0.55, 0.42);
      etiq.position.copy(ndcEtiqueta.unproject(camara));
    }
    if (estado.metrica && ultima && performance.now() - estado.arcoT < 560) dibujarMedida(ultima);
    esqueleto.visible = false;
    composer.render();
    if (estado.capa === "rayosx") {
      esqueleto.visible = true;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(esqueleto, camara);
      renderer.autoClear = true;
    }
    css2d.render(scene, camara);
    fpsN += 1;
    if (ahora - fpsT > 500) {
      fps = Math.round((fpsN * 1000) / (ahora - fpsT));
      fpsN = 0;
      fpsT = ahora;
    }
  }

  function resize() {
    const w = contenedor.clientWidth || 800;
    const h = contenedor.clientHeight || 600;
    renderer.setSize(w, h, false);
    css2d.setSize(w, h);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    const pr = renderer.getPixelRatio();
    gtao.setSize(Math.max(160, Math.floor(w * pr * 0.5)), Math.max(120, Math.floor(h * pr * 0.5)));
    camara.aspect = w / Math.max(1, h);
    camara.updateProjectionMatrix();
  }

  resize();

  return {
    resize, frame, actualizar, mirar, setCintas,
    listo: () => cargado,
    fps: () => fps,
    setCapa(capa) { estado.capa = capa; capaUniforme(); },
    setCam(az, el, dist) {
      if (Number.isFinite(az)) estado.cam.az = az;
      if (Number.isFinite(el)) estado.cam.el = el;
      if (Number.isFinite(dist)) estado.cam.dist = dist;
      estado.anim = null;
    },
    setMetrica(met) { estado.metrica = met; estado.arcoT = performance.now(); },
    setEtiqueta(titulo, valor, fase) {
      estado.etiqueta.titulo = titulo || "";
      estado.etiqueta.valor = valor || "";
      estado.etiqueta.fase = fase || "";
    },
    setFantasma(s) { estado.fantasma = s; },
  };
}

function colocar(mesh, a, b, radio) {
  const d = b.clone().sub(a);
  const L = d.length();
  if (L < 1e-4) { mesh.visible = false; return; }
  mesh.visible = true;
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / L));
  mesh.scale.set(radio, L, radio);
}

function rejilla() {
  const geo = new PlaneGeometry(28, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec3 vW;
      void main() {
        vec2 p = vW.xz;
        vec2 g = abs(fract(p * 1.7) - 0.5);
        float line = 1.0 - smoothstep(0.0, 0.04, min(g.x, g.y));
        float fade = 1.0 - smoothstep(1.4, 6.8, length(p));
        float a = line * fade * 0.55;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vec3(0.62), a);
      }
    `,
  });
  const m = new Mesh(geo, mat);
  m.position.y = 0.003;
  return m;
}

function sector(centro, puntos) {
  const pos = [centro.x, centro.y, centro.z];
  for (const p of puntos) pos.push(p.x, p.y, p.z);
  const idx = [];
  for (let i = 1; i < puntos.length; i++) idx.push(0, i, i + 1);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function texturaSombra() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grd.addColorStop(0, "rgba(0,0,0,0.62)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

function tubo(puntos, radio, opacidad) {
  if (!puntos || puntos.length < 4) return null;
  const curva = new CatmullRomCurve3(puntos);
  const geo = new TubeGeometry(curva, Math.min(64, puntos.length), radio, 6, false);
  const mat = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.25, transparent: true,
    opacity: opacidad, depthWrite: false, roughness: 0.35,
  });
  return new Mesh(geo, mat);
}

function puntosArco(a, b, c, radio) {
  const v1 = a.clone().sub(b);
  const v2 = c.clone().sub(b);
  if (v1.lengthSq() < 1e-8 || v2.lengthSq() < 1e-8) return null;
  v1.normalize();
  v2.normalize();
  const n = new Vector3().crossVectors(v1, v2);
  if (n.lengthSq() < 1e-8) return null;
  n.normalize();
  const ang = v1.angleTo(v2);
  const q = new Quaternion();
  const out = [];
  for (let i = 0; i <= 32; i++) {
    q.setFromAxisAngle(n, (ang * i) / 32);
    out.push(b.clone().add(v1.clone().applyQuaternion(q).multiplyScalar(radio)));
  }
  return out;
}

function cintaArco(puntos, ancho) {
  const n = puntos.length;
  const pos = [];
  const idx = [];
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const prev = puntos[Math.max(0, i - 1)];
    const next = puntos[Math.min(n - 1, i + 1)];
    const tang = next.clone().sub(prev);
    if (tang.lengthSq() < 1e-10) tang.set(0, 0, 1);
    tang.normalize();
    const lado = new Vector3().crossVectors(tang, up);
    if (lado.lengthSq() < 1e-8) lado.set(1, 0, 0);
    lado.normalize().multiplyScalar(ancho);
    const a = puntos[i].clone().add(lado);
    const b = puntos[i].clone().sub(lado);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (let i = 0; i < n - 1; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

