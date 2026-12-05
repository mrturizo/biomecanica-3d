// Escena Three.js: pista, luces de estudio, maniquí articulado tipo figura de madera, capas superpuestas.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { HUESOS, DIM } from "./esqueleto.js";

const Yv = new THREE.Vector3(0, 1, 0);
export const COLOR_CADENA = { piernas: "#4fc3f7", pelvis: "#ffd54f", tronco: "#81c784", hombro: "#ffb74d", codo: "#ba68c8", muneca: "#64b5f6", raqueta: "#4dd0e1", brazo_izq: "#90a4ae", cabeza: "#b0bec5" };

export class Escena {
  constructor(contenedor) {
    this.cont = contenedor;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    contenedor.appendChild(r.domElement);
    this.etq = new CSS2DRenderer(); this.etq.domElement.className = "capa-etiquetas"; contenedor.appendChild(this.etq.domElement);
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color("#0b1630"); s.fog = new THREE.Fog("#0b1630", 18, 45);
    this.camara = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
    this.controles = new OrbitControls(this.camara, this.etq.domElement); this.controles.enableDamping = true; this.controles.target.set(-0.2, 1.0, -0.1);
    this.controles.screenSpacePanning = true; this.controles.maxPolarAngle = Math.PI * 0.495; this.controles.minDistance = 0.6; this.controles.maxDistance = 30;
    this.luces(); this.pista();
    this.grupos = {};
    for (const n of ["maniqui", "huesos", "musculos", "fuerzas", "cadena", "estela", "trayectorias", "angulos", "raqueta", "bola", "captura"]) { const g = new THREE.Group(); g.name = n; s.add(g); this.grupos[n] = g; }
    this.crearManiqui(); this.crearHuesos(); this.crearRaqueta(); this.crearBola(); this.crearFuerzas();
    this.vista("lateral", false);
    new ResizeObserver(() => this.ajustar()).observe(contenedor); this.ajustar();
  }
  ajustar() { const w = this.cont.clientWidth, h = this.cont.clientHeight; this.renderer.setSize(w, h); this.etq.setSize(w, h); this.camara.aspect = w / Math.max(1, h); this.camara.updateProjectionMatrix(); }
  luces() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight("#cfe0ff", "#0d1a3a", 0.9));
    const k = new THREE.DirectionalLight("#ffffff", 2.4); k.position.set(-3.5, 7, -2.5); k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); k.shadow.bias = -0.0004; k.shadow.radius = 4; s.add(k);
    const f = new THREE.DirectionalLight("#bcd4ff", 0.7); f.position.set(4, 3, 5); s.add(f);
    const c = new THREE.DirectionalLight("#ffffff", 0.6); c.position.set(0, 4, -6); s.add(c);
  }
  pista() {
    const s = this.scene;
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: "#0f2350", roughness: 0.95 }));
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; s.add(suelo);
    const zFondo = 0.6, L = 23.77, A = 8.23, Ad = 10.97;
    const cancha = new THREE.Mesh(new THREE.PlaneGeometry(Ad + 1, L), new THREE.MeshStandardMaterial({ color: "#1c4fa0", roughness: 0.85 }));
    cancha.rotation.x = -Math.PI / 2; cancha.position.set(0, 0.002, zFondo + L / 2); cancha.receiveShadow = true; s.add(cancha);
    const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.35, roughness: 0.6 });
    const linea = (x1, z1, x2, z2, w = 0.05) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x2 - x1) || w, Math.abs(z2 - z1) || w), mat); m.rotation.x = -Math.PI / 2; m.position.set((x1 + x2) / 2, 0.004, (z1 + z2) / 2); m.receiveShadow = true; s.add(m); };
    linea(-Ad / 2, zFondo, Ad / 2, zFondo, 0.1); linea(-Ad / 2, zFondo + L, Ad / 2, zFondo + L, 0.1);
    for (const x of [-Ad / 2, Ad / 2, -A / 2, A / 2]) linea(x, zFondo, x, zFondo + L);
    linea(-A / 2, zFondo + 5.485, A / 2, zFondo + 5.485); linea(-A / 2, zFondo + L - 5.485, A / 2, zFondo + L - 5.485);
    linea(0, zFondo + 5.485, 0, zFondo + L - 5.485); linea(0, zFondo, 0, zFondo + 0.15);
    const red = new THREE.Mesh(new THREE.PlaneGeometry(Ad + 1.8, 0.95), new THREE.MeshStandardMaterial({ color: "#e8eefc", transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
    red.position.set(0, 0.475, zFondo + L / 2); s.add(red);
    const cinta = new THREE.Mesh(new THREE.BoxGeometry(Ad + 1.8, 0.06, 0.02), mat); cinta.position.set(0, 0.93, zFondo + L / 2); s.add(cinta);
    this.zFondo = zFondo;
  }

  // ---------- maniquí: segmentos con volumen + articulaciones esféricas visibles ----------
  crearManiqui() {
    const g = this.grupos.maniqui;
    this.matPiel = new THREE.MeshStandardMaterial({ color: "#f3efe8", roughness: 0.78, metalness: 0.0, transparent: true, opacity: 1 });
    this.matArt = new THREE.MeshStandardMaterial({ color: "#d9d3c7", roughness: 0.6, metalness: 0.05, transparent: true, opacity: 1 });
    const seg = (a, b, r1, r2) => { const geo = new THREE.CylinderGeometry(r2, r1, 1, 20, 1); const m = new THREE.Mesh(geo, this.matPiel); m.castShadow = true; m.receiveShadow = true; g.add(m); return { m, a, b }; };
    const art = (p, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), this.matArt); m.castShadow = true; g.add(m); return { m, p }; };
    this.segs = [
      seg("hombro_der", "codo_der", 0.048, 0.04), seg("codo_der", "muneca_der", 0.038, 0.028),
      seg("hombro_izq", "codo_izq", 0.048, 0.04), seg("codo_izq", "muneca_izq", 0.038, 0.028),
      seg("cadera_der", "rodilla_der", 0.075, 0.055), seg("rodilla_der", "tobillo_der", 0.052, 0.036),
      seg("cadera_izq", "rodilla_izq", 0.075, 0.055), seg("rodilla_izq", "tobillo_izq", 0.052, 0.036),
      seg("cuello", "centro_cabeza", 0.04, 0.035),
    ];
    this.arts = ["hombro_der", "codo_der", "muneca_der", "hombro_izq", "codo_izq", "muneca_izq", "cadera_der", "rodilla_der", "tobillo_der", "cadera_izq", "rodilla_izq", "tobillo_izq", "cuello"]
      .map((n) => art(n, { hombro_der: 0.055, hombro_izq: 0.055, codo_der: 0.042, codo_izq: 0.042, muneca_der: 0.032, muneca_izq: 0.032, cadera_der: 0.075, cadera_izq: 0.075, rodilla_der: 0.058, rodilla_izq: 0.058, tobillo_der: 0.04, tobillo_izq: 0.04, cuello: 0.045 }[n]));
    const malla = (geo) => { const m = new THREE.Mesh(geo, this.matPiel); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    this.torax = malla(new THREE.SphereGeometry(1, 28, 20)); this.abdomen = malla(new THREE.SphereGeometry(1, 24, 16)); this.pelvisM = malla(new THREE.SphereGeometry(1, 24, 16));
    this.cabeza = malla(new THREE.SphereGeometry(1, 28, 20));
    this.manos = [malla(new THREE.BoxGeometry(1, 1, 1)), malla(new THREE.BoxGeometry(1, 1, 1))];
    this.pies = [malla(new THREE.BoxGeometry(1, 1, 1)), malla(new THREE.BoxGeometry(1, 1, 1))];
  }
  crearHuesos() {
    const g = this.grupos.huesos; this.huesos = [];
    for (const [a, b, grupo] of HUESOS) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), new THREE.MeshBasicMaterial({ color: COLOR_CADENA[grupo], depthTest: false, transparent: true, opacity: 0.95 }));
      m.renderOrder = 10; g.add(m); this.huesos.push({ m, a, b });
    }
    this.nudos = {};
    for (const n of new Set(HUESOS.flatMap((h) => [h[0], h[1]]))) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff", depthTest: false })); m.renderOrder = 11; g.add(m); this.nudos[n] = m; }
    // columna (pelvis→cuello) y cabeza
    this.columna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), new THREE.MeshBasicMaterial({ color: COLOR_CADENA.tronco, depthTest: false })); this.columna.renderOrder = 10; g.add(this.columna);
  }
  crearRaqueta() {
    // v0.8: raqueta con proporciones reales: 68,5 cm, cabeza ovalada de ~630 cm² (≈98 in²) por dentro, perfil de 2,3 cm,
    // garganta abierta de dos brazos, cordaje 16×19, mango octogonal (grip 4 3/8", ~11 cm de perímetro) con cinta y tapón.
    // Ejes locales: y = eje del mango (culata en y = 0), x = ancho de la cabeza, z = normal de la cara.
    const g = this.grupos.raqueta; const R = DIM.raqueta; this.raq = new THREE.Group(); g.add(this.raq);
    const marco = new THREE.MeshStandardMaterial({ color: "#23262d", roughness: 0.32, metalness: 0.35 });
    const acento = new THREE.MeshStandardMaterial({ color: "#e4f53b", roughness: 0.4, metalness: 0.2 });
    const aL = 0.158, aA = 0.124, perfil = 0.023, viga = 0.013; // semiejes interiores (largo, ancho), profundidad y ancho del marco
    const yc = R.largo - viga - aL; this.raqCentroVisual = yc; // la punta exterior cae en 68,5 cm
    const anillo = new THREE.Shape(); anillo.absellipse(0, 0, aA + viga, aL + viga, 0, Math.PI * 2, false);
    const hueco = new THREE.Path(); hueco.absellipse(0, 0, aA, aL, 0, Math.PI * 2, true); anillo.holes.push(hueco);
    const cabeza = new THREE.Mesh(new THREE.ExtrudeGeometry(anillo, { depth: perfil, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 2, curveSegments: 72 }), marco);
    cabeza.geometry.translate(0, 0, -perfil / 2); cabeza.position.y = yc; cabeza.castShadow = true;
    // cordaje: 16 verticales × 19 horizontales recortadas a la elipse interior
    const pts = [];
    for (let i = 0; i < 16; i++) { const x = -aA + (2 * aA * (i + 0.5)) / 16; const h = aL * Math.sqrt(Math.max(0, 1 - (x / aA) ** 2)); pts.push(x, yc - h, 0, x, yc + h, 0); }
    for (let i = 0; i < 19; i++) { const y = -aL + (2 * aL * (i + 0.5)) / 19; const w = aA * Math.sqrt(Math.max(0, 1 - (y / aL) ** 2)); pts.push(-w, yc + y, 0, w, yc + y, 0); }
    const gc = new THREE.BufferGeometry(); gc.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const cuerdas = new THREE.LineSegments(gc, new THREE.LineBasicMaterial({ color: "#f4f6ea", transparent: true, opacity: 0.85 }));
    const malla = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false })); malla.scale.set(aA, aL, 1); malla.position.y = yc;
    // garganta abierta: dos brazos desde el corazón del mango hasta los lados de la cabeza
    const yMango = 0.2, yCorazon = 0.255, yBaseCabeza = yc - aL - viga;
    const brazoG = (s) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, yCorazon - 0.01, 0), new THREE.Vector3(s * 0.035, yCorazon + 0.04, 0), new THREE.Vector3(s * 0.085, yBaseCabeza + 0.03, 0), new THREE.Vector3(s * (aA * 0.83), yc - aL * 0.58, 0)]), 24, 0.0085, 8), marco);
    const puente = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8), marco); puente.rotation.z = Math.PI / 2; puente.position.y = yBaseCabeza + 0.004;
    const corazon = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.016, yCorazon - yMango, 8), marco); corazon.position.y = (yMango + yCorazon) / 2;
    // mango octogonal con cinta de grip, espiral de la cinta y tapón
    const rM = R.radioMango ?? 0.0175;
    const mango = new THREE.Mesh(new THREE.CylinderGeometry(rM, rM * 1.03, yMango - 0.008, 8), new THREE.MeshStandardMaterial({ color: "#f2f2ee", roughness: 0.95 })); mango.position.y = 0.008 + (yMango - 0.008) / 2; mango.rotation.y = Math.PI / 8; mango.castShadow = true;
    const espiral = []; for (let k = 0; k <= 160; k++) { const u = k / 160, a = u * Math.PI * 2 * 7; espiral.push(new THREE.Vector3(Math.cos(a) * rM * 1.035, 0.012 + u * (yMango - 0.02), Math.sin(a) * rM * 1.035)); }
    const cinta = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(espiral), 320, 0.0009, 4), new THREE.MeshStandardMaterial({ color: "#b9bdb5", roughness: 1 }));
    const tapon = new THREE.Mesh(new THREE.CylinderGeometry(rM * 1.12, rM * 1.08, 0.01, 8), marco); tapon.position.y = 0.005; tapon.rotation.y = Math.PI / 8;
    const anilloGrip = new THREE.Mesh(new THREE.CylinderGeometry(rM * 1.05, rM * 1.05, 0.006, 8), acento); anilloGrip.position.y = yMango; anilloGrip.rotation.y = Math.PI / 8;
    this.raq.add(cabeza, cuerdas, malla, brazoG(1), brazoG(-1), puente, corazon, mango, cinta, tapon, anilloGrip);
    // puño del maniquí (anillo de dedos alrededor del mango, en la marca del agarre); va en el grupo del maniquí
    this.puno = new THREE.Group(); this.puno.matrixAutoUpdate = true; this.grupos.maniqui.add(this.puno);
    const dedos = new THREE.Mesh(new THREE.TorusGeometry(rM + 0.0105, 0.0105, 12, 32), this.matPiel); dedos.rotation.x = Math.PI / 2; dedos.scale.set(1, 1, 3.6); dedos.position.y = R.agarre; dedos.castShadow = true;
    this.puno.add(dedos);
    this.normalFlecha = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 0.25, 0xffeb3b, 0.06, 0.035); this.normalFlecha.visible = false; g.add(this.normalFlecha);
  }
  crearBola() {
    const g = this.grupos.bola;
    this.bola = new THREE.Mesh(new THREE.SphereGeometry(0.033, 24, 16), new THREE.MeshStandardMaterial({ color: "#e4f53b", emissive: "#a4b51a", emissiveIntensity: 0.35, roughness: 0.7 }));
    this.bola.castShadow = true; g.add(this.bola);
    const costura = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.003, 6, 32), new THREE.MeshBasicMaterial({ color: "#ffffff" })); this.bola.add(costura);
    this.flechaGiro = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 0.15, 0xff8a65, 0.04, 0.025); g.add(this.flechaGiro);
  }
  crearFuerzas() {
    const g = this.grupos.fuerzas;
    const fl = (c) => { const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, c, 0.08, 0.05); a.traverse((o) => { if (o.material) { o.material.depthTest = false; o.material.transparent = true; } o.renderOrder = 12; }); g.add(a); return a; };
    this.frs = { total: fl(0xff5252), vertical: fl(0xffab91), lateral: fl(0xffab91), anterior: fl(0xffab91) };
    this.etqFrs = this.etiqueta(g, "", "etq-fuerza");
    this.velFlechas = {};
    for (const n of ["cadera_der", "hombro_der", "codo_der", "muneca_der", "raqueta"]) this.velFlechas[n] = fl(new THREE.Color(COLOR_CADENA[{ cadera_der: "pelvis", hombro_der: "hombro", codo_der: "codo", muneca_der: "muneca", raqueta: "raqueta" }[n]]).getHex());
    const gc = this.grupos.cadena; this.brillos = {};
    for (const n of ["rodilla_der", "rodilla_izq", "centro_pelvis", "cuello", "hombro_der", "codo_der", "muneca_der", "raqueta"]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshBasicMaterial({ color: "#fff59d", transparent: true, opacity: 0, depthTest: false, blending: THREE.AdditiveBlending }));
      m.renderOrder = 9; gc.add(m); this.brillos[n] = m;
    }
  }
  etiqueta(grupo, texto, clase) { const d = document.createElement("div"); d.className = "etq3d " + (clase || ""); d.textContent = texto; const o = new CSS2DObject(d); grupo.add(o); return o; }

  // ---------- actualización por cuadro ----------
  poner(m, a, b) { const d = b.clone().sub(a); const L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); if (L > 1e-6) m.quaternion.setFromUnitVectors(Yv, d.divideScalar(L)); m.scale.set(1, Math.max(L, 1e-4), 1); }
  actualizarCuerpo(kin) {
    const P = kin.P, M = kin.M;
    for (const s of this.segs) if (P[s.a] && P[s.b]) this.poner(s.m, P[s.a], P[s.b]);
    for (const a of this.arts) if (P[a.p]) a.m.position.copy(P[a.p]);
    const elip = (m, centro, q, sx, sy, sz) => { m.position.copy(centro); m.quaternion.copy(q); m.scale.set(sx, sy, sz); };
    const Pc = P.centro_pelvis, cu = P.cuello;
    elip(this.torax, Pc.clone().lerp(cu, 0.68), M.qT, 0.165, 0.2, 0.105);
    elip(this.abdomen, Pc.clone().lerp(cu, 0.32), M.qT.clone().slerp(M.qP, 0.5), 0.125, 0.15, 0.085);
    elip(this.pelvisM, Pc.clone().add(new THREE.Vector3(0, 0.02, 0)), M.qP, 0.16, 0.1, 0.1);
    const qc = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), M.mirada.clone().setY(M.mirada.y * 0.5).normalize());
    elip(this.cabeza, P.centro_cabeza.clone().add(new THREE.Vector3(0, 0.03, 0)), qc, 0.085, 0.11, 0.095);
    const caja = (m, a, b, ancho, alto, up) => { const d = b.clone().sub(a); const L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); const z = d.normalize(); let x = up.clone().cross(z); if (x.length() < 1e-3) x = new THREE.Vector3(1, 0, 0); x.normalize(); const y = z.clone().cross(x); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.scale.set(ancho, alto, L); };
    caja(this.manos[0], P.muneca_der, P.muneca_der.clone().lerp(P.indice_der, 0.72), 0.072, 0.034, M.brazoDer.palmaMano); // v0.8: dorso de la mano; los dedos son el puño alrededor del mango
    caja(this.manos[1], P.muneca_izq, P.indice_izq, 0.07, 0.03, M.brazoIzq.palma);
    caja(this.pies[0], P.talon_der.clone().setY(P.talon_der.y + 0.025), P.pie_der.clone().setY(P.pie_der.y + 0.02), 0.09, 0.07, Yv);
    caja(this.pies[1], P.talon_izq.clone().setY(0.04), P.pie_izq.clone().setY(0.04), 0.09, 0.07, Yv);
    // huesos
    for (const h of this.huesos) if (P[h.a] && P[h.b]) this.poner(h.m, P[h.a], P[h.b]);
    for (const [n, m] of Object.entries(this.nudos)) if (P[n]) m.position.copy(P[n]);
    this.poner(this.columna, Pc, cu);
    // raqueta
    const r = kin.raqueta; const x = r.ancho, y = r.eje, z = r.normal;
    this.raq.position.copy(r.culata); this.raq.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    if (this.puno) { this.puno.position.copy(this.raq.position); this.puno.quaternion.copy(this.raq.quaternion); }
    this.normalFlecha.position.copy(r.centro); this.normalFlecha.setDirection(r.normal);
  }
  opacidadManiqui(op) { for (const m of [this.matPiel, this.matArt]) { m.opacity = op; m.depthWrite = op > 0.95; } }

  vista(nombre, animar = true) {
    const T = nombre === "pies" ? new THREE.Vector3(-0.15, 0.15, -0.15) : /_alto$/.test(nombre) ? new THREE.Vector3(-0.2, 1.35, 0) : new THREE.Vector3(-0.2, 0.95, -0.2);
    const V = { pies: [-1.9, 1.35, 1.7], frontal: [-0.2, 1.3, 3.4], lateral: [-3.6, 1.25, -0.2], lateral_izq: [3.4, 1.25, -0.2], superior: [-0.2, 4.6, -0.22], atras: [-0.5, 1.6, -3.6], tres_cuartos: [-2.6, 1.8, 2.3], frontal_alto: [-0.2, 1.6, 4.9], lateral_alto: [-5.0, 1.55, 0] }[nombre]; // v0.9: *_alto, para ver el saque entero
    if (!V) return; const destino = new THREE.Vector3(...V);
    if (!animar) { this.camara.position.copy(destino); this.controles.target.copy(T); this.controles.update(); return; }
    const p0 = this.camara.position.clone(), t0 = this.controles.target.clone(); const ini = performance.now();
    const paso = () => { const u = Math.min(1, (performance.now() - ini) / 600); const e = u * u * (3 - 2 * u); this.camara.position.lerpVectors(p0, destino, e); this.controles.target.lerpVectors(t0, T, e); if (u < 1) requestAnimationFrame(paso); };
    paso();
  }
  render() { this.controles.update(); this.renderer.render(this.scene, this.camara); this.etq.render(this.scene, this.camara); }
}
