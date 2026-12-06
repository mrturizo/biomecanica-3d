// Maniquí del fútbol: plata satinada, uniforme, rayos X y mitad recortada.
// La geometría sale de los puntos de la muestra (los mismos nombres que MediaPipe).
import {
  ACESFilmicToneMapping, AmbientLight, BufferGeometry, CanvasTexture,
  CatmullRomCurve3, CircleGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
  Float32BufferAttribute, Group, HemisphereLight, Line, LineBasicMaterial, LineSegments,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera,
  Plane, PMREMGenerator, Quaternion, Scene, SphereGeometry, TubeGeometry, Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RADIO_BALON } from "./motor.js";

const Y = new Vector3(0, 1, 0);
const ROJO = 0xff3b30;

const HUESOS = [
  ["centro_pelvis", "cintura", 0.105, "short"],
  ["cintura", "pecho", 0.125, "torso"],
  ["pecho", "cuello", 0.055, "torso"],
  ["cuello", "hombro_der", 0.04, "torso"],
  ["cuello", "hombro_izq", 0.04, "torso"],
  ["hombro_der", "codo_der", 0.042, "piel"],
  ["codo_der", "muneca_der", 0.034, "piel"],
  ["hombro_izq", "codo_izq", 0.042, "piel"],
  ["codo_izq", "muneca_izq", 0.034, "piel"],
  ["cadera_der", "rodilla_der", 0.058, "piel"],
  ["rodilla_der", "tobillo_der", 0.046, "media"],
  ["cadera_izq", "rodilla_izq", 0.058, "piel"],
  ["rodilla_izq", "tobillo_izq", 0.046, "media"],
  ["tobillo_der", "pie_der", 0.03, "piel"],
  ["tobillo_izq", "pie_izq", 0.03, "piel"],
];
const JUNTAS = ["cadera_der", "cadera_izq", "rodilla_der", "rodilla_izq", "tobillo_der", "tobillo_izq", "hombro_der", "hombro_izq", "codo_der", "codo_izq", "muneca_der", "muneca_izq", "cuello"];

export const VISTAS = {
  lateral: { az: -78, el: 10, dist: 5.1 },
  frontal: { az: 14, el: 8, dist: 5.3 },
  cenital: { az: -24, el: 68, dist: 4.6 },
  oblicua: { az: -50, el: 16, dist: 5.2 },
};

function suave(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
function lerpAng(a, b, u) {
  const d = ((b - a + 540) % 360) - 180;
  return a + d * u;
}
function material(color, clip) {
  return new MeshPhysicalMaterial({
    color, metalness: 0.78, roughness: 0.28, clearcoat: 0.35, clearcoatRoughness: 0.4,
    side: DoubleSide, clippingPlanes: [clip], clipShadows: true,
  });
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
function punto(s, nombre) {
  return nombre === "balon" ? s.balon : s.P[nombre];
}

export function crearEscena(contenedor) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x101010, 1);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  contenedor.appendChild(renderer.domElement);

  const scene = new Scene();
  const camara = new PerspectiveCamera(32, 1, 0.08, 80);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new HemisphereLight(0xffffff, 0x1a1a1a, 0.45));
  scene.add(new AmbientLight(0xffffff, 0.25));
  const key = new DirectionalLight(0xfff4e8, 3.2);
  key.position.set(-3.2, 6.5, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 18;
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new DirectionalLight(0xc9d4ff, 1.15);
  fill.position.set(4, 2.2, -2);
  scene.add(fill);
  const rim = new DirectionalLight(0xffffff, 1.4);
  rim.position.set(0.5, 3, -4);
  scene.add(rim);

  const suelo = new Mesh(new CircleGeometry(16, 64), new MeshStandardMaterial({ color: 0x0c0c0c, roughness: 1, metalness: 0 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  scene.add(suelo);
  scene.add(rejilla());

  const planoCorte = new Plane(new Vector3(1, 0, 0), 0);
  const mats = {
    piel: material(0xd5d7dc, planoCorte),
    torso: material(0xd5d7dc, planoCorte),
    short: material(0xd5d7dc, planoCorte),
    media: material(0xd5d7dc, planoCorte),
  };
  const matHueso = new MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.4, metalness: 0.04 });
  const matRojo = new MeshStandardMaterial({ color: ROJO, emissive: ROJO, emissiveIntensity: 0.7, roughness: 0.32 });
  const matJunta = new MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.3, metalness: 0.12 });
  const matCinta = new MeshStandardMaterial({ color: ROJO, transparent: true, opacity: 0.1, side: DoubleSide, depthWrite: false });

  const cuerpo = new Group();
  const huesos = HUESOS.map((h) => {
    const mesh = new Mesh(new CylinderGeometry(1, 1, 1, 24, 1, false), mats[h[3]]);
    mesh.castShadow = true;
    cuerpo.add(mesh);
    return mesh;
  });
  const cabeza = new Mesh(new SphereGeometry(0.105, 32, 24), mats.piel);
  cabeza.scale.set(0.92, 1.08, 0.96);
  cabeza.castShadow = true;
  cuerpo.add(cabeza);
  const juntas = JUNTAS.map(() => {
    const m = new Mesh(new SphereGeometry(1, 18, 14), matJunta);
    m.castShadow = true;
    cuerpo.add(m);
    return m;
  });
  scene.add(cuerpo);

  const esqueleto = new Group();
  const huesosX = HUESOS.map(() => {
    const mesh = new Mesh(new CylinderGeometry(1, 1, 1, 8, 1, true), matHueso);
    esqueleto.add(mesh);
    return mesh;
  });
  const cabezaX = new Mesh(new SphereGeometry(0.04, 16, 12), matHueso);
  esqueleto.add(cabezaX);
  esqueleto.visible = false;
  scene.add(esqueleto);

  const matFant = new MeshBasicMaterial({ color: 0x8a8a8a, transparent: true, opacity: 0.33, depthWrite: false });
  const fantasma = new Group();
  const huesosF = HUESOS.map(() => {
    const mesh = new Mesh(new CylinderGeometry(1, 1, 1, 10, 1, true), matFant);
    fantasma.add(mesh);
    return mesh;
  });
  const cabezaF = new Mesh(new SphereGeometry(0.1, 16, 12), matFant);
  fantasma.add(cabezaF);
  fantasma.visible = false;
  scene.add(fantasma);

  const medida = new Group();
  scene.add(medida);
  const geoArco = new BufferGeometry();
  const arco = new Line(geoArco, new LineBasicMaterial({ color: ROJO }));
  scene.add(arco);
  arco.visible = false;
  const planoMov = new Mesh(new BufferGeometry(), matCinta);
  scene.add(planoMov);
  planoMov.visible = false;

  const balon = new Mesh(new SphereGeometry(RADIO_BALON, 32, 24), material(0xffffff, planoCorte));
  balon.material.clippingPlanes = [];
  balon.castShadow = true;
  pintarBalon(balon);
  scene.add(balon);
  const balonF = new Mesh(new SphereGeometry(RADIO_BALON, 16, 12), matFant);
  balonF.visible = false;
  scene.add(balonF);

  let cintaPie = null;
  let cintaBalon = null;
  const estado = {
    capa: "maniqui",
    fantasma: null,
    metrica: null,
    cam: { az: -48, el: 14, dist: 5.1, look: new Vector3(0, 1.0, 0.05) },
    anim: null,
  };

  function aplicarCapa() {
    const kit = estado.capa === "uniforme" || estado.capa === "mitad";
    const x = estado.capa === "rayosx";
    const mitad = estado.capa === "mitad";
    const colores = { piel: 0xd5d7dc, torso: kit ? 0x2f6dff : 0xd5d7dc, short: kit ? 0xf4f4f2 : 0xd5d7dc, media: kit ? 0x2f6dff : 0xd5d7dc };
    for (const k of Object.keys(mats)) {
      mats[k].color.setHex(colores[k]);
      mats[k].opacity = x ? 0.07 : 1;
      mats[k].transparent = x;
      mats[k].metalness = kit && k !== "piel" ? 0.06 : 0.78;
      mats[k].roughness = kit && k !== "piel" ? 0.55 : 0.28;
      mats[k].clippingPlanes = mitad ? [planoCorte] : [];
    }
    cabeza.material = mats.piel;
    esqueleto.visible = x || mitad;
  }

  function ponerCuerpo(grupo, cabezaMesh, s, radioDe) {
    const P = s.P;
    HUESOS.forEach((h, i) => {
      const a = P[h[0]];
      const b = P[h[1]];
      if (!a || !b) { grupo[i].visible = false; return; }
      colocar(grupo[i], a, b, radioDe(h));
    });
    if (P.centro_cabeza && cabezaMesh) {
      cabezaMesh.visible = true;
      cabezaMesh.position.copy(P.centro_cabeza);
    }
  }

  function actualizar(s) {
    if (!s) return;
    ponerCuerpo(huesos, cabeza, s, (h) => h[2]);
    cabeza.visible = estado.capa !== "rayosx";
    ponerCuerpo(huesosX, cabezaX, s, () => 0.011);
    JUNTAS.forEach((nombre, i) => {
      const p = s.P[nombre];
      const m = juntas[i];
      if (!p) { m.visible = false; return; }
      m.visible = true;
      m.position.copy(p);
      const activa = estado.metrica && estado.metrica.articulacion === nombre;
      m.material = activa ? matRojo : matJunta;
      m.scale.setScalar(activa ? 0.046 : 0.026);
    });
    if (s.balon) balon.position.copy(s.balon);
    const n = new Vector3(1, 0, 0).applyQuaternion(s.qP);
    planoCorte.set(n, -n.dot(s.P.centro_pelvis));
    dibujarMedida(s);
    if (estado.fantasma) {
      fantasma.visible = true;
      balonF.visible = !!estado.fantasma.balon;
      ponerCuerpo(huesosF, cabezaF, estado.fantasma, (h) => h[2] * 0.96);
      if (estado.fantasma.balon) balonF.position.copy(estado.fantasma.balon);
    } else {
      fantasma.visible = false;
      balonF.visible = false;
    }
  }

  function dibujarMedida(s) {
    while (medida.children.length) medida.remove(medida.children[0]);
    arco.visible = false;
    planoMov.visible = false;
    const met = estado.metrica;
    if (!met || !met.segmento) return;
    const pts = met.segmento.map((nombre) => punto(s, nombre)).filter(Boolean);
    for (let i = 0; i < pts.length - 1; i++) {
      const mesh = new Mesh(new CylinderGeometry(1, 1, 1, 12, 1, true), matRojo);
      medida.add(mesh);
      colocar(mesh, pts[i], pts[i + 1], 0.02);
    }
    if (pts.length >= 3) {
      const curva = puntosArco(pts[0], pts[1], pts[2], 0.16);
      if (curva) {
        const pos = new Float32Array(curva.length * 3);
        curva.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; });
        arco.geometry.dispose();
        arco.geometry = new BufferGeometry();
        arco.geometry.setAttribute("position", new Float32BufferAttribute(pos, 3));
        arco.visible = true;
        const plano = planoDelMovimiento(pts[0], pts[1], pts[2]);
        if (plano) {
          planoMov.geometry.dispose();
          planoMov.geometry = plano;
          planoMov.visible = true;
        }
      }
    }
  }

  function setCintas(pie, delBalon) {
    if (cintaPie) { scene.remove(cintaPie); cintaPie.geometry.dispose(); }
    if (cintaBalon) { scene.remove(cintaBalon); cintaBalon.geometry.dispose(); }
    cintaPie = tubo(pie, 0.012, 0.42);
    cintaBalon = tubo(delBalon, 0.009, 0.2);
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
    estado.cam.dist = Math.max(1.35, Math.min(8, estado.cam.dist * (e.deltaY > 0 ? 1.06 : 0.94)));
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
    renderer.render(scene, camara);
  }

  function resize() {
    const w = contenedor.clientWidth || 800;
    const h = contenedor.clientHeight || 600;
    renderer.setSize(w, h, false);
    camara.aspect = w / Math.max(1, h);
    camara.updateProjectionMatrix();
  }

  aplicarCapa();
  resize();
  return {
    resize, frame, actualizar, mirar, setCintas,
    setCapa(capa) { estado.capa = capa; aplicarCapa(); },
    setMetrica(met) { estado.metrica = met; },
    setFantasma(s) { estado.fantasma = s; },
  };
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
  return new LineSegments(geo, new LineBasicMaterial({ color: 0x2e2e2e, transparent: true, opacity: 0.85 }));
}

function tubo(puntos, radio, opacidad) {
  if (!puntos || puntos.length < 4) return null;
  const curva = new CatmullRomCurve3(puntos);
  const geo = new TubeGeometry(curva, Math.min(64, puntos.length), radio, 5, false);
  const mat = new MeshStandardMaterial({ color: ROJO, transparent: true, opacity: opacidad, depthWrite: false, roughness: 0.4 });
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
  for (let i = 0; i <= 28; i++) {
    q.setFromAxisAngle(n, (ang * i) / 28);
    out.push(b.clone().add(v1.clone().applyQuaternion(q).multiplyScalar(radio)));
  }
  return out;
}

function planoDelMovimiento(a, b, c) {
  const u = a.clone().sub(b).normalize();
  const v2 = c.clone().sub(b).normalize();
  const n = new Vector3().crossVectors(u, v2);
  if (n.lengthSq() < 1e-8) return null;
  n.normalize();
  const w = new Vector3().crossVectors(n, u).normalize();
  const verts = [[-0.02, -0.22], [0.36, -0.22], [0.36, 0.22], [-0.02, 0.22]].map(([x, y]) => b.clone().addScaledVector(u, x).addScaledVector(w, y));
  const geo = new BufferGeometry().setFromPoints(verts);
  geo.setIndex([0, 1, 2, 0, 2, 3]);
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
  mesh.material.metalness = 0.05;
  mesh.material.roughness = 0.55;
  mesh.material.needsUpdate = true;
}
