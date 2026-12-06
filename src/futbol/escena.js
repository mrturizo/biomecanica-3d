// Cuerpo del fútbol: malla con piel (MakeHuman, CC0), rig del mismo esqueleto
// que mueve la animación, y luz de estudio. La pose analítica no cambia.
import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BufferGeometry, CanvasTexture,
  CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  DataTexture, EquirectangularReflectionMapping, Float32BufferAttribute, Group, HalfFloatType,
  LatheGeometry, LineBasicMaterial, LinearFilter, LinearSRGBColorSpace, LineSegments, Matrix4,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap,
  PerspectiveCamera, Plane, PMREMGenerator, Quaternion, RepeatWrapping, Scene, Skeleton,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import bytesCuerpo from "../../datos/futbol/maniqui.glb";
import bytesHdr from "../../datos/futbol/studio_small_08_1k.hdr";
import { RADIO_BALON } from "./motor.js";

const ROJO = 0xff3b30;
const Y = new Vector3(0, 1, 0);

export const VISTAS = {
  lateral: { az: -78, el: 10, dist: 5.1 },
  frontal: { az: 14, el: 8, dist: 5.3 },
  cenital: { az: -24, el: 68, dist: 4.6 },
  oblicua: { az: -50, el: 16, dist: 5.2 },
};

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

function mapaPliegues() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d");
  const img = g.createImageData(128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const f = Math.sin((y / 256) * Math.PI * 14) * 0.55 + Math.sin((x / 128) * Math.PI * 3 + y * 0.02) * 0.2;
      const i = (y * 128 + x) * 4;
      img.data[i] = 128 + f * 40;
      img.data[i + 1] = 128 + Math.cos((y / 256) * Math.PI * 14) * 70;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  return tex;
}

function instalarPiel(mat, textura, uCapa) {
  mat.customProgramCacheKey = () => "piel-futbol-1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCapa = uCapa;
    shader.uniforms.tPliegue = { value: textura };
    shader.vertexShader = "attribute float _ropa;\nvarying float vRopa;\nvarying vec3 vTela;\nuniform float uCapa;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
vRopa = _ropa;
vTela = position;
if (uCapa > 0.5 && uCapa < 1.5 && _ropa > 0.5) {
  float infl = _ropa > 3.5 ? 0.016 : (_ropa > 2.5 ? 0.005 : 0.007);
  transformed += objectNormal * infl;
}`);
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>`);
    shader.fragmentShader = "varying float vRopa;\nvarying vec3 vTela;\nuniform float uCapa;\nuniform sampler2D tPliegue;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
if (uCapa > 0.5 && uCapa < 1.5 && vRopa > 0.5) {
  metalnessFactor = 0.02;
  roughnessFactor = vRopa > 3.5 ? 0.42 : 0.78;
}
if (uCapa > 1.5) {
  metalnessFactor = 0.0;
  roughnessFactor = 0.05;
}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
if (uCapa > 0.5 && uCapa < 1.5) {
  if (vRopa > 3.5) diffuseColor.rgb = vec3(0.07, 0.075, 0.09);
  else if (vRopa > 2.5) diffuseColor.rgb = vec3(0.13, 0.31, 0.86);
  else if (vRopa > 1.5) diffuseColor.rgb = vec3(0.93, 0.93, 0.91);
  else if (vRopa > 0.5) diffuseColor.rgb = vec3(0.15, 0.36, 0.92);
}
if (uCapa > 1.5) diffuseColor.rgb = vec3(0.82, 0.86, 0.9);`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
if (uCapa > 0.5 && uCapa < 1.5 && vRopa > 0.5 && vRopa < 3.5) {
  vec3 pl = texture2D(tPliegue, vTela.xy * vec2(1.6, 2.4)).xyz * 2.0 - 1.0;
  normal = normalize(normal + pl.x * 0.28 * vec3(1.0, 0.0, 0.0) + pl.y * 0.4 * vec3(0.0, 1.0, 0.0));
}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
if (uCapa > 1.5) {
  float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.15);
  gl_FragColor.a = mix(0.035, 0.58, fres);
}`);
    mat.userData.shader = shader;
  };
}

function perfilHueso() {
  const pts = [
    new Vector2(0.0, 0.0), new Vector2(0.05, 0.05), new Vector2(0.03, 0.16),
    new Vector2(0.022, 0.5), new Vector2(0.028, 0.82), new Vector2(0.048, 0.94), new Vector2(0.0, 1.0),
  ];
  return new LatheGeometry(pts, 12);
}

export function crearEscena(contenedor) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x070707, 1);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  contenedor.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x070707);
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

  scene.add(new AmbientLight(0xffffff, 0.08));
  const key = new DirectionalLight(0xfff5ee, 1.7);
  key.position.set(-2.6, 5.4, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -3.2;
  key.shadow.camera.right = 3.2;
  key.shadow.camera.top = 3.2;
  key.shadow.camera.bottom = -3.2;
  key.shadow.bias = -0.00035;
  key.shadow.radius = 2.5;
  scene.add(key);
  const rim = new DirectionalLight(0xd7e4ff, 2.4);
  rim.position.set(0.4, 2.4, -4.2);
  scene.add(rim);
  const fill = new DirectionalLight(0x8ea0c8, 0.35);
  fill.position.set(3.2, 1.6, 1.2);
  scene.add(fill);

  const suelo = new Mesh(new CircleGeometry(14, 64), new MeshStandardMaterial({ color: 0x050505, roughness: 1, metalness: 0 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  scene.add(suelo);
  scene.add(rejilla());
  const sombra = new Mesh(new CircleGeometry(0.46, 32), new MeshBasicMaterial({
    map: texturaSombra(), transparent: true, depthWrite: false, opacity: 0.9,
  }));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.006;
  scene.add(sombra);

  const planoCorte = new Plane(new Vector3(1, 0, 0), 0);
  const textura = mapaPliegues();
  const matCuerpo = new MeshPhysicalMaterial({
    color: 0xc5c8ce, metalness: 0.82, roughness: 0.34,
    clearcoat: 0.4, clearcoatRoughness: 0.32, envMapIntensity: 0.85,
  });
  const uCapa = { value: 0 };
  instalarPiel(matCuerpo, textura, uCapa);

  const matHueso = new MeshStandardMaterial({ color: 0xe7e2d8, roughness: 0.46, metalness: 0.04 });
  const matRojo = new MeshStandardMaterial({ color: ROJO, emissive: ROJO, emissiveIntensity: 3.2, roughness: 0.35 });
  const matHalo = new MeshBasicMaterial({
    color: ROJO, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false,
  });
  const matSegmento = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.55, transparent: true, opacity: 0.42,
    roughness: 0.3, depthWrite: false,
  });
  const matCinta = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.4, transparent: true, opacity: 0.55,
    side: DoubleSide, depthWrite: false, roughness: 0.25,
  });
  const matFant = new MeshBasicMaterial({ color: 0x8d8d8d, transparent: true, opacity: 0.28, depthWrite: false });

  const rig = new Group();
  scene.add(rig);
  const rigFantasma = new Group();
  rigFantasma.visible = false;
  scene.add(rigFantasma);

  const junta = new Mesh(new SphereGeometry(0.034, 24, 18), matRojo);
  junta.visible = false;
  scene.add(junta);
  const halo = new Mesh(new SphereGeometry(0.075, 20, 14), matHalo);
  halo.visible = false;
  scene.add(halo);
  const segmentos = [0, 1, 2].map(() => {
    const m = new Mesh(new CylinderGeometry(0.02, 0.02, 1, 16, 1, false), matSegmento);
    m.visible = false;
    scene.add(m);
    return m;
  });
  const arco = new Mesh(new BufferGeometry(), matCinta);
  arco.visible = false;
  arco.frustumCulled = false;
  scene.add(arco);

  const balon = new Mesh(new SphereGeometry(RADIO_BALON, 40, 28), new MeshPhysicalMaterial({
    color: 0xf4f1ea, metalness: 0.04, roughness: 0.48, clearcoat: 0.3,
  }));
  pintarBalon(balon);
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
  const huesosVol = [];
  const estado = {
    capa: "maniqui",
    fantasma: null,
    metrica: null,
    cam: { az: -48, el: 14, dist: 5.1, look: new Vector3(0, 1.0, 0.05) },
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
  gtao.blendIntensity = 0.55;
  composer.addPass(gtao);
  const bloom = new UnrealBloomPass(new Vector2(640, 360), 0.28, 0.35, 2.4);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function capaUniforme() {
    const x = estado.capa === "rayosx";
    const kit = estado.capa === "uniforme";
    uCapa.value = x ? 2 : kit ? 1 : 0;
    matCuerpo.transparent = x;
    matCuerpo.depthWrite = !x;
    matCuerpo.side = x ? DoubleSide : 0;
    matCuerpo.clippingPlanes = estado.capa === "mitad" ? [planoCorte] : [];
    matCuerpo.needsUpdate = true;
    for (const h of huesosVol) h.visible = x || estado.capa === "mitad";
    for (const t of tacos) t.visible = kit;
  }

  const tacos = [];

  function alCargar(gltf) {
    piel = null;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !piel) piel = o; });
    if (!piel) return;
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
    crearVolumen();
    crearTacos();
    cargado = true;
    if (ultima) posar(piel, porNombre, rig, ultima);
    capaUniforme();
  }

  function montarFantasma(gltf) {
    const clon = gltf.scene.clone(true);
    let malla = null;
    const huesosClon = {};
    clon.traverse((o) => {
      if (o.isSkinnedMesh && !malla) malla = o;
      if (o.isBone) huesosClon[o.name] = o;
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

  function distanciaHuesos(a, b) {
    if (!porNombre[a] || !porNombre[b]) return 0.08;
    const pa = porNombre[a].getWorldPosition(new Vector3());
    return pa.distanceTo(porNombre[b].getWorldPosition(new Vector3()));
  }

  function crearVolumen() {
    const geo = perfilHueso();
    const largos = [
      ["upperleg01L", "lowerleg01L", 0.52], ["upperleg01R", "lowerleg01R", 0.52],
      ["lowerleg01L", "footL", 0.4], ["lowerleg01R", "footR", 0.4],
      ["upperarm01L", "lowerarm01L", 0.36], ["upperarm01R", "lowerarm01R", 0.36],
      ["lowerarm01L", "wristL", 0.3], ["lowerarm01R", "wristR", 0.3],
      ["clavicleL", "upperarm01L", 0.34], ["clavicleR", "upperarm01R", 0.34],
      ["footL", "toe1-1L", 0.26], ["footR", "toe1-1R", 0.26],
    ];
    for (const [nombre, hasta, grosor] of largos) {
      const bone = porNombre[nombre];
      if (!bone) continue;
      const m = new Mesh(geo, matHueso);
      const L = Math.max(0.05, distanciaHuesos(nombre, hasta));
      m.scale.set(grosor, L * 0.92, grosor);
      m.position.y = L * 0.04;
      m.castShadow = false;
      m.visible = false;
      m.frustumCulled = false;
      bone.add(m);
      huesosVol.push(m);
    }
    for (const nombre of ["spine05", "spine04", "spine03", "spine02", "spine01"]) {
      const bone = porNombre[nombre];
      if (!bone) continue;
      const m = new Mesh(geo, matHueso);
      const L = Math.max(0.04, meta[nombre].largo);
      m.scale.set(0.62, L * 0.85, 0.5);
      bone.add(m);
      m.visible = false;
      huesosVol.push(m);
    }
    const craneo = new Mesh(new SphereGeometry(0.072, 24, 18), matHueso);
    craneo.scale.set(0.94, 1.08, 1.02);
    craneo.position.y = 0.045;
    if (porNombre.head) { porNombre.head.add(craneo); huesosVol.push(craneo); }
    const pelvis = new Mesh(new SphereGeometry(0.08, 20, 14), matHueso);
    pelvis.scale.set(1.45, 0.58, 1.05);
    if (porNombre.spine05) { porNombre.spine05.add(pelvis); huesosVol.push(pelvis); }
    for (const nombre of ["spine02", "spine03"]) {
      const bone = porNombre[nombre];
      if (!bone) continue;
      for (let i = 0; i < 3; i++) {
        const costilla = new Mesh(new TorusGeometry(0.086 - i * 0.008, 0.006, 6, 18, Math.PI * 1.2), matHueso);
        costilla.rotation.x = Math.PI / 2;
        costilla.rotation.z = Math.PI * 0.32;
        costilla.position.y = meta[nombre].largo * (0.25 + i * 0.22);
        bone.add(costilla);
        costilla.visible = false;
        huesosVol.push(costilla);
      }
    }
  }

  function ejeLocalAbajo(bone) {
    bone.updateWorldMatrix(true, true);
    const abajo = new Vector3(0, -1, 0).applyQuaternion(bone.getWorldQuaternion(new Quaternion()).invert());
    const ejes = [
      new Vector3(1, 0, 0), new Vector3(-1, 0, 0),
      new Vector3(0, 1, 0), new Vector3(0, -1, 0),
      new Vector3(0, 0, 1), new Vector3(0, 0, -1),
    ];
    return ejes.reduce((mejor, eje) => (eje.dot(abajo) > mejor.dot(abajo) ? eje : mejor));
  }

  function crearTacos() {
    const matTaco = new MeshStandardMaterial({ color: 0x141418, roughness: 0.55 });
    for (const nombre of ["footL", "footR"]) {
      const bone = porNombre[nombre];
      if (!bone) continue;
      const abajo = ejeLocalAbajo(bone);
      const adelante = new Vector3(0, 1, 0).addScaledVector(abajo, -abajo.y);
      if (adelante.lengthSq() < 1e-6) adelante.set(1, 0, 0);
      adelante.normalize();
      const lado = new Vector3().crossVectors(adelante, abajo).normalize();
      const base = abajo.clone().multiplyScalar((meta[nombre].alturaSuela || 0.08) * 0.92);
      const suela = new Mesh(new CylinderGeometry(0.034, 0.04, 0.01, 10), matTaco);
      suela.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), abajo);
      suela.position.copy(base);
      bone.add(suela);
      tacos.push(suela);
      for (let i = 0; i < 6; i++) {
        const taco = new Mesh(new CylinderGeometry(0.005, 0.007, 0.011, 6), matTaco);
        taco.quaternion.copy(suela.quaternion);
        const u = (i % 3) - 1;
        const v = Math.floor(i / 3) === 0 ? 0.55 : -0.15;
        taco.position.copy(base).addScaledVector(lado, u * 0.018).addScaledVector(adelante, v * 0.07).addScaledVector(abajo, 0.008);
        bone.add(taco);
        tacos.push(taco);
      }
    }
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
    const pelvis = porNombre.spine05 ? porNombre.spine05.getWorldPosition(new Vector3()) : s.P.centro_pelvis;
    // El lado de la cámara es el derecho del jugador (−X). Se recorta el otro lado.
    const n = new Vector3(-1, 0, 0).applyQuaternion(s.qP);
    if (pelvis) planoCorte.set(n, -n.dot(pelvis));
    const pieL = porNombre["footL"] ? porNombre["footL"].getWorldPosition(new Vector3()) : null;
    const pieR = porNombre["footR"] ? porNombre["footR"].getWorldPosition(_m) : null;
    const apoyo = pieL && pieR ? (pieR.y < pieL.y ? pieR : pieL) : pieL || pieR;
    if (apoyo) sombra.position.set(apoyo.x, 0.006, apoyo.z);
    dibujarMedida(s);
  }

  function dibujarMedida(s) {
    junta.visible = false;
    halo.visible = false;
    for (const m of segmentos) m.visible = false;
    arco.visible = false;
    const met = estado.metrica;
    if (!met) return;
    const centro = puntoMalla(s, met.articulacion, porNombre);
    if (centro && met.articulacion !== "balon") {
      junta.visible = true;
      halo.visible = true;
      junta.position.copy(centro);
      halo.position.copy(centro);
    }
    if (!met.segmento) return;
    const pts = met.segmento.map((nombre) => puntoMalla(s, nombre, porNombre)).filter(Boolean);
    for (let i = 0; i < pts.length - 1 && i < segmentos.length; i++) {
      colocar(segmentos[i], pts[i], pts[i + 1], 0.022);
      segmentos[i].visible = true;
    }
    if (pts.length >= 3) {
      const curva = puntosArco(pts[0], pts[1], pts[2], 0.18);
      if (curva) {
        arco.geometry.dispose();
        arco.geometry = cintaArco(curva, 0.016);
        arco.visible = true;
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

  function mirar(vista, objetivo, ms = 500) {
    const v = VISTAS[vista] || VISTAS.oblicua;
    estado.anim = {
      t0: performance.now(), ms,
      desde: { az: estado.cam.az, el: estado.cam.el, dist: estado.cam.dist, look: estado.cam.look.clone() },
      hacia: { az: v.az, el: v.el, dist: v.dist * 0.94, look: (objetivo || new Vector3(0, 0.95, 0.1)).clone() },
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
    composer.render();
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
    setMetrica(met) { estado.metrica = met; },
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
  const pts = [];
  const n = 40;
  const s = 14;
  for (let i = -n; i <= n; i++) {
    const p = (i * s) / n;
    pts.push(-s, 0.004, p, s, 0.004, p, p, 0.004, -s, p, 0.004, s);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
  return new LineSegments(geo, new LineBasicMaterial({ color: 0x2a2a2a, transparent: true, opacity: 0.8 }));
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

function pintarBalon(mesh) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#1a1a1a";
  [[48, 36], [128, 30], [208, 44], [86, 92], [168, 96]].forEach(([x, y]) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const px = x + Math.cos(a) * 12;
      const py = y + Math.sin(a) * 12;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    g.fill();
  });
  const tex = new CanvasTexture(c);
  mesh.material.map = tex;
  mesh.material.needsUpdate = true;
}
