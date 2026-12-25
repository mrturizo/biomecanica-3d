// Maniquí Quaternius (CC0) con marcha del propio GLB y gestos de CMU.
// Rayos X, esqueleto de esferas y cilindros, arcos rojos. La pose analítica
// de motor.js no se dibuja: sigue existiendo solo para las pruebas.
import {
  AmbientLight, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, Float32BufferAttribute, Group, HalfFloatType, LinearFilter, LinearSRGBColorSpace,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene,
  ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer, WebGLRenderTarget, DataTexture,
  EquirectangularReflectionMapping, CircleGeometry, ShadowMaterial,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { RADIO_BALON } from "./motor.js";
import { crearReproductor } from "./mocap.js";

const RUTA_CUERPO = "assets/modelos/UAL1_Standard.glb";
const RUTA_HDR = "datos/futbol/studio_small_08_1k.hdr";

const ROJO = 0xff3b3b;
const Y = new Vector3(0, 1, 0);

export const VISTAS = {
  lateral: { az: -86, el: 8, dist: 7.35 },
  frontal: { az: 4, el: 6, dist: 7.45 },
  cenital: { az: 8, el: 76, dist: 5.6 },
  oblicua: { az: -48, el: 12, dist: 7.3 },
};

const CADENA = [
  ["DEF-hips", "DEF-spine001"], ["DEF-spine001", "DEF-spine002"], ["DEF-spine002", "DEF-spine003"],
  ["DEF-spine003", "DEF-neck"], ["DEF-neck", "DEF-head"],
  ["DEF-spine003", "DEF-shoulderL"], ["DEF-shoulderL", "DEF-upper_armL"], ["DEF-upper_armL", "DEF-forearmL"], ["DEF-forearmL", "DEF-handL"],
  ["DEF-spine003", "DEF-shoulderR"], ["DEF-shoulderR", "DEF-upper_armR"], ["DEF-upper_armR", "DEF-forearmR"], ["DEF-forearmR", "DEF-handR"],
  ["DEF-hips", "DEF-thighL"], ["DEF-thighL", "DEF-shinL"], ["DEF-shinL", "DEF-footL"], ["DEF-footL", "DEF-toeL"],
  ["DEF-hips", "DEF-thighR"], ["DEF-thighR", "DEF-shinR"], ["DEF-shinR", "DEF-footR"], ["DEF-footR", "DEF-toeR"],
];
const ESFERAS = [
  "DEF-hips", "DEF-spine002", "DEF-spine003", "DEF-neck", "DEF-head",
  "DEF-shoulderL", "DEF-upper_armL", "DEF-forearmL", "DEF-handL",
  "DEF-shoulderR", "DEF-upper_armR", "DEF-forearmR", "DEF-handR",
  "DEF-thighL", "DEF-shinL", "DEF-footL", "DEF-toeL",
  "DEF-thighR", "DEF-shinR", "DEF-footR", "DEF-toeR",
];

function suave(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
function lerpAng(a, b, u) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * u;
}

function instalarVidrio(mat, uVidrio) {
  mat.customProgramCacheKey = () => "vidrio-futbol-5";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVidrio = uVidrio;
    shader.fragmentShader = "uniform float uVidrio;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
if (uVidrio > 0.5) {
  float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
  float fres = pow(1.0 - ndv, 1.55);
  gl_FragColor.a = mix(0.5, 0.84, fres);
  gl_FragColor.rgb *= mix(1.05, 1.28, fres);
}`);
    mat.userData.shader = shader;
  };
}

function dominante(geo, i) {
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  let mejor = 0;
  let peso = -1;
  const n = Math.min(4, si.itemSize);
  for (let k = 0; k < n; k++) {
    const w = sw.getComponent(i, k);
    if (w > peso) {
      peso = w;
      mejor = si.getComponent(i, k);
    }
  }
  return mejor;
}

function pintarBotas(geo, huesos) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const color = new Float32Array(n * 3);
  const pie = new Set();
  huesos.forEach((h, i) => {
    if (/^DEF-(foot|toe)/.test(h.name)) pie.add(i);
  });
  for (let i = 0; i < n; i++) {
    const bota = geo.attributes.skinIndex && pie.has(dominante(geo, i));
    const g = bota ? 0.58 : 1;
    color[i * 3] = g;
    color[i * 3 + 1] = g;
    color[i * 3 + 2] = bota ? 0.62 : 1;
  }
  geo.setAttribute("color", new Float32BufferAttribute(color, 3));
}

function colocar(mesh, a, b, radio) {
  const d = b.clone().sub(a);
  const L = d.length();
  if (L < 1e-4) {
    mesh.visible = false;
    return;
  }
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
    uniforms: { uCentro: { value: new Vector3() } },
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
      uniform vec3 uCentro;
      void main() {
        vec2 p = vW.xz;
        vec2 g = abs(fract(p * 1.15) - 0.5);
        float line = 1.0 - smoothstep(0.0, 0.034, min(g.x, g.y));
        float d = length(p - uCentro.xz);
        float fade = 1.0 - smoothstep(0.55, 3.15, d);
        fade *= fade;
        float a = line * fade * 0.10;
        gl_FragColor = vec4(vec3(0.20), a);
      }
    `,
  });
  const m = new Mesh(geo, mat);
  m.position.y = 0.003;
  return m;
}

function texturaSombra() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grd.addColorStop(0, "rgba(0,0,0,0.55)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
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

export function crearEscena(contenedor) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x313131, 1);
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
  scene.background = new Color(0x313131);
  const camara = new PerspectiveCamera(32, 1, 0.08, 80);
  const pmrem = new PMREMGenerator(renderer);
  fetch(RUTA_HDR).then((r) => {
    if (!r.ok) throw new Error("hdr " + r.status);
    return r.arrayBuffer();
  }).then((buf) => {
    const texData = new RGBELoader().parse(buf);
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
  }).catch((err) => console.error(err));

  scene.add(new AmbientLight(0xffffff, 0.46));
  const key = new DirectionalLight(0xffffff, 0.7);
  key.position.set(-2.4, 5.4, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 18;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 3.5;
  scene.add(key);
  scene.add(key.target);
  const rim = new DirectionalLight(0xffffff, 0.28);
  rim.position.set(0.6, 2.6, -4.2);
  scene.add(rim);
  const fill = new DirectionalLight(0xffffff, 0.22);
  fill.position.set(3.2, 1.8, 1.4);
  scene.add(fill);
  const cara = new DirectionalLight(0xffffff, 0.55);
  cara.position.set(0.4, 2.2, 4.2);
  scene.add(cara);

  const suelo = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.5 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  scene.add(suelo);
  const sueloRejilla = rejilla();
  scene.add(sueloRejilla);
  const sombra = new Mesh(new CircleGeometry(0.42, 32), new MeshBasicMaterial({
    map: texturaSombra(), transparent: true, depthWrite: false, opacity: 0.8,
  }));
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.006;
  scene.add(sombra);

  const uVidrio = { value: 0 };
  const matCuerpo = new MeshPhysicalMaterial({
    color: 0xbdbdbd, metalness: 0, roughness: 0.92,
    clearcoat: 0.04, clearcoatRoughness: 0.86, envMapIntensity: 0.1,
    vertexColors: true,
  });
  const matJuntas = new MeshPhysicalMaterial({
    color: 0x8e8e8e, metalness: 0, roughness: 0.88, envMapIntensity: 0.08,
    vertexColors: true,
  });
  instalarVidrio(matCuerpo, uVidrio);
  instalarVidrio(matJuntas, uVidrio);
  const matHueso = new MeshBasicMaterial({ color: 0xf4f4f4 });
  const matRojo = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.22, roughness: 0.4,
    depthTest: false,
  });
  const matCinta = new MeshStandardMaterial({
    color: ROJO, emissive: ROJO, emissiveIntensity: 0.15,
    transparent: true, opacity: 0.5, side: DoubleSide, depthWrite: false, depthTest: false,
  });

  const rig = new Group();
  scene.add(rig);

  const etiqDiv = document.createElement("div");
  etiqDiv.className = "etiq3d";
  etiqDiv.innerHTML = "<small></small><b></b><em></em>";
  const etiq = new CSS2DObject(etiqDiv);
  etiq.visible = false;
  scene.add(etiq);
  const ndcEtiqueta = new Vector3(-0.58, -0.55, 0.42);

  const junta = new Mesh(new SphereGeometry(0.04, 24, 16), matRojo);
  junta.visible = false;
  junta.renderOrder = 6;
  scene.add(junta);
  const segmentos = [0, 1, 2].map(() => {
    const m = new Mesh(new CylinderGeometry(1, 1, 1, 16), matRojo);
    m.visible = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  });
  const esqueleto = new Group();
  esqueleto.visible = false;
  scene.add(esqueleto);
  const esferas = ESFERAS.map((nombre) => {
    const r = nombre === "DEF-head" ? 0.072 : 0.034;
    const m = new Mesh(new SphereGeometry(r, 16, 12), matHueso);
    m.visible = false;
    m.userData.hueso = nombre;
    esqueleto.add(m);
    return m;
  });
  const palos = CADENA.map(() => {
    const m = new Mesh(new CylinderGeometry(1, 1, 1, 10), matHueso);
    m.visible = false;
    esqueleto.add(m);
    return m;
  });
  const arco = new Mesh(new BufferGeometry(), matCinta);
  arco.visible = false;
  arco.frustumCulled = false;
  arco.renderOrder = 4;
  scene.add(arco);

  const balon = new Mesh(new SphereGeometry(RADIO_BALON, 36, 24), new MeshStandardMaterial({
    color: 0x8c8c8c, roughness: 0.62, metalness: 0,
  }));
  balon.castShadow = true;
  scene.add(balon);

  let cargado = false;
  let repro = null;
  const estado = {
    capa: "maniqui",
    metrica: null,
    arcoT: 0,
    seguir: true,
    cam: { az: -68, el: 8, dist: 7.35, look: new Vector3(0, 0.92, 0.2) },
    anim: null,
  };
  let fps = 0;
  let fpsN = 0;
  let fpsT = performance.now();
  const focoCuerpo = new Vector3(0, 0.92, 0);

  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 0 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camara));
  const gtao = new GTAOPass(scene, camara, 480, 270, undefined, undefined, { samples: 4, rings: 2 });
  gtao.blendIntensity = 0.08;
  composer.addPass(gtao);
  composer.addPass(new OutputPass());

  function capaUniforme() {
    const vidrio = estado.capa === "rayosx";
    uVidrio.value = vidrio ? 1 : 0;
    for (const mat of [matCuerpo, matJuntas]) {
      mat.transparent = vidrio;
      mat.depthWrite = !vidrio;
      mat.opacity = 1;
      mat.needsUpdate = true;
    }
  }

  function mundoDe(nombre) {
    if (!repro) return new Vector3();
    return repro.mundo(nombre);
  }

  function alCargar(gltf) {
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const juntas = o.material && o.material.name === "M_Joints";
      if (o.geometry && o.skeleton) pintarBotas(o.geometry, o.skeleton.bones);
      o.material = juntas ? matJuntas : matCuerpo;
      o.castShadow = true;
      o.frustumCulled = false;
    });
    repro = crearReproductor(gltf, rig);
    scene.add(repro.anclas);
    cargado = true;
    capaUniforme();
  }

  const loader = new GLTFLoader();
  fetch(RUTA_CUERPO).then((r) => {
    if (!r.ok) throw new Error("glb " + r.status);
    return r.arrayBuffer();
  }).then((buf) => {
    loader.parse(buf, "", alCargar, (err) => console.error(err));
  }).catch((err) => {
    console.error(err);
    const aviso = document.createElement("p");
    aviso.textContent = "No se pudo cargar el maniquí. Abre futbol.html desde un servidor local, por ejemplo python3 -m http.server.";
    aviso.style.cssText = "position:absolute;left:16px;bottom:16px;color:#ddd;font:14px sans-serif";
    contenedor.appendChild(aviso);
  });

  function dibujarEsqueleto() {
    if (!repro) return;
    ESFERAS.forEach((nombre, i) => {
      const p = mundoDe(nombre);
      if (nombre === "DEF-head") p.y += 0.12;
      esferas[i].visible = true;
      esferas[i].position.copy(p);
    });
    CADENA.forEach((par, i) => {
      colocar(palos[i], mundoDe(par[0]), mundoDe(par[1]), 0.02);
    });
  }

  function dibujarMedida() {
    const met = estado.metrica;
    if (!met || !repro) {
      junta.visible = false;
      arco.visible = false;
      segmentos.forEach((m) => { m.visible = false; });
      return;
    }
    const nombres = met.segmento || [met.articulacion];
    const pts = nombres.map((n) => repro.punto(n));
    junta.visible = true;
    junta.position.copy(repro.punto(met.articulacion));
    segmentos.forEach((m, i) => {
      if (pts[i] && pts[i + 1]) colocar(m, pts[i], pts[i + 1], 0.018);
      else m.visible = false;
    });
    if (pts.length >= 3) {
      const v1 = pts[0].clone().sub(pts[1]);
      const v2 = pts[2].clone().sub(pts[1]);
      if (v1.lengthSq() > 1e-6 && v2.lengthSq() > 1e-6) {
        v1.normalize();
        v2.normalize();
        const n = new Vector3().crossVectors(v1, v2);
        if (n.lengthSq() > 1e-6) {
          n.normalize();
          const ang = v1.angleTo(v2);
          const u = Math.min(1, (performance.now() - estado.arcoT) / 500);
          const q = new Quaternion();
          const puntos = [];
          const pasos = 36;
          for (let i = 0; i <= pasos; i++) {
            q.setFromAxisAngle(n, (ang * suave(u) * i) / pasos);
            puntos.push(pts[1].clone().add(v1.clone().applyQuaternion(q).multiplyScalar(0.4)));
          }
          arco.geometry.dispose();
          arco.geometry = sector(pts[1], puntos);
          arco.visible = true;
          return;
        }
      }
    }
    arco.visible = false;
  }

  function sincronizar() {
    if (!repro) return;
    balon.position.copy(repro.balon);
    sombra.position.x = repro.raiz.x;
    sombra.position.z = repro.raiz.z;
    focoCuerpo.set(repro.raiz.x, 0.92 + repro.raiz.y * 0.28, repro.raiz.z + 0.15);
    sueloRejilla.position.x = repro.raiz.x;
    sueloRejilla.position.z = repro.raiz.z;
    sueloRejilla.material.uniforms.uCentro.value.set(repro.raiz.x, 0, repro.raiz.z);
    key.position.set(repro.raiz.x - 2.4, 5.4, repro.raiz.z + 2.8);
    key.target.position.set(repro.raiz.x, 0.9, repro.raiz.z);
    cara.position.set(repro.raiz.x + 0.4, 2.2, repro.raiz.z + 4.2);
    rim.position.set(repro.raiz.x + 0.6, 2.6, repro.raiz.z - 4.2);
  }

  let orb = null;
  renderer.domElement.addEventListener("pointerdown", (e) => {
    orb = { x: e.clientX, y: e.clientY };
    estado.anim = null;
  });
  window.addEventListener("pointerup", () => { orb = null; });
  window.addEventListener("pointermove", (e) => {
    if (!orb) return;
    estado.cam.az -= (e.clientX - orb.x) * 0.28;
    estado.cam.el = Math.max(-4, Math.min(84, estado.cam.el + (e.clientY - orb.y) * 0.22));
    orb.x = e.clientX;
    orb.y = e.clientY;
  });
  renderer.domElement.addEventListener("wheel", (e) => {
    e.preventDefault();
    estado.cam.dist = Math.max(2.4, Math.min(14, estado.cam.dist * (e.deltaY > 0 ? 1.06 : 0.94)));
    estado.anim = null;
  }, { passive: false });

  function mirar(vista, objetivo, ms = 1200) {
    const v = VISTAS[vista] || VISTAS.oblicua;
    const look = (objetivo || focoCuerpo.clone());
    const dist = vista === "cenital" ? VISTAS.cenital.dist : v.dist;
    estado.anim = {
      t0: performance.now(),
      ms,
      desde: { az: estado.cam.az, el: estado.cam.el, dist: estado.cam.dist, look: estado.cam.look.clone() },
      hacia: { az: v.az, el: v.el, dist, look },
    };
    estado.seguir = false;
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
    } else if (!estado.metrica) {
      estado.cam.look.copy(focoCuerpo);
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
    if (estado.metrica) dibujarMedida();
    else {
      junta.visible = false;
      arco.visible = false;
      segmentos.forEach((m) => { m.visible = false; });
    }
    esqueleto.visible = false;
    composer.render();
    if (estado.capa === "rayosx") {
      dibujarEsqueleto();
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
    resize, frame, mirar,
    listo: () => cargado,
    fps: () => fps,
    ponerTiempo(mov, t) {
      if (!repro) return;
      repro.poner(mov.id, t, mov.t0, mov.t1);
      sincronizar();
    },
    avanzar(mov, dt) {
      if (!repro) return 0;
      if (mov && mov.id) estado.gesto = mov.id;
      const t = repro.avanzar(dt);
      sincronizar();
      return t;
    },
    ciclo(nombre, t) {
      if (!repro) return;
      repro.ciclo(nombre, t);
      sincronizar();
      estado.metrica = null;
      estado.seguir = true;
    },
    medir(id) {
      if (!repro) return null;
      const m = repro.medir();
      const v = m[id];
      return Number.isFinite(v) ? v : null;
    },
    curva(id, mov) {
      if (!repro) return [];
      return repro.curva(id, mov.id, mov.t0, mov.t1);
    },
    foco(met) {
      if (!repro || !met) return focoCuerpo.clone();
      return repro.punto(met.articulacion);
    },
    punto(nombre) {
      if (!repro) return null;
      const p = nombre === "balon" ? repro.balon : repro.punto(nombre);
      return p ? { x: p.x, y: p.y, z: p.z } : null;
    },
    balon() {
      if (!repro) return null;
      return { x: repro.balon.x, y: repro.balon.y, z: repro.balon.z };
    },
    origen: () => (repro ? repro.origen() : ""),
    aproximado: () => (repro ? repro.aproximado() : false),
    setCapa(capa) { estado.capa = capa; capaUniforme(); },
    setCam(az, el, dist) {
      if (Number.isFinite(az)) estado.cam.az = az;
      if (Number.isFinite(el)) estado.cam.el = el;
      if (Number.isFinite(dist)) estado.cam.dist = dist;
      estado.anim = null;
    },
    setMetrica(met) {
      estado.metrica = met;
      estado.arcoT = performance.now();
      estado.seguir = !met;
    },
    setEtiqueta(titulo, valor, fase) {
      const s = etiqDiv.querySelector("small");
      const b = etiqDiv.querySelector("b");
      const e = etiqDiv.querySelector("em");
      s.textContent = titulo || "";
      b.textContent = valor || "";
      e.textContent = fase || "";
      etiq.visible = Boolean(titulo);
    },
    setCintas() {},
    setFantasma() {},
  };
}
