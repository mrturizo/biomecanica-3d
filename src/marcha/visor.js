// Visor 3D del maniquí de marcha/carrera. Cámara alineada al plano activo.
import * as THREE from "three";
import { HUESOS_VISOR } from "./cinematica.js";

const VISTAS = {
  sagital: { pos: new THREE.Vector3(-3.15, 1.05, 0.15), tgt: new THREE.Vector3(0, 0.85, 0.1) },
  frontal: { pos: new THREE.Vector3(0.05, 1.05, 3.25), tgt: new THREE.Vector3(0, 0.85, 0.1) },
  transversal: { pos: new THREE.Vector3(0.02, 4.15, 0.12), tgt: new THREE.Vector3(0, 0.2, 0.1) },
  tres: { pos: new THREE.Vector3(-2.2, 1.7, 2.4), tgt: new THREE.Vector3(0, 0.85, 0.1) },
};

export class VisorMarcha {
  constructor(el) {
    this.el = el;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#0b1630");
    this.scene.fog = new THREE.Fog("#0b1630", 8, 16);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    el.appendChild(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight("#dce7ff", "#1a2748", 0.95));
    const sol = new THREE.DirectionalLight("#fff6dd", 1.05);
    sol.position.set(-2.2, 4.5, 2.4); sol.castShadow = true;
    this.scene.add(sol);
    const suelo = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 48),
      new THREE.MeshStandardMaterial({ color: "#122044", roughness: 0.92, metalness: 0.05 }),
    );
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true;
    this.scene.add(suelo);
    const rejilla = new THREE.GridHelper(6.4, 16, "#2a4278", "#1a2d58");
    rejilla.position.y = 0.002;
    this.scene.add(rejilla);
    this.huesos = [];
    this.juntas = [];
    const matH = new THREE.MeshStandardMaterial({ color: "#e8eefc", roughness: 0.45, metalness: 0.08 });
    const matJ = new THREE.MeshStandardMaterial({ color: "#e4f53b", roughness: 0.35, metalness: 0.1 });
    for (let i = 0; i < HUESOS_VISOR.length; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 1, 12), matH);
      m.castShadow = true; this.scene.add(m); this.huesos.push(m);
    }
    const nombres = ["cabeza", "hombro_der", "hombro_izq", "codo_der", "codo_izq", "muneca_der", "muneca_izq",
      "cadera_der", "cadera_izq", "rodilla_der", "rodilla_izq", "tobillo_der", "tobillo_izq", "pie_der", "pie_izq"];
    this.nombresJ = nombres;
    for (const n of nombres) {
      const r = n === "cabeza" ? 0.095 : 0.048;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), n.startsWith("pie") || n.startsWith("muneca") ? matH : matJ);
      m.castShadow = true; this.scene.add(m); this.juntas.push(m);
    }
    this.vista = "sagital";
    this.camAnim = null;
    this.aplicarVista("sagital", false);
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
  }

  resize() {
    const w = this.el.clientWidth || 640, h = this.el.clientHeight || 420;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  aplicarVista(nombre, animar = true) {
    const v = VISTAS[nombre] ?? VISTAS.sagital;
    this.vista = nombre;
    if (!animar) {
      this.camera.position.copy(v.pos);
      this.camera.lookAt(v.tgt);
      this.tgt = v.tgt.clone();
      return;
    }
    this.camAnim = {
      t0: performance.now(),
      p0: this.camera.position.clone(),
      tA: (this.tgt ?? v.tgt).clone(),
      p1: v.pos.clone(),
      t1: v.tgt.clone(),
    };
  }

  actualizar(pose) {
    if (!pose) return;
    const up = new THREE.Vector3(0, 1, 0);
    HUESOS_VISOR.forEach(([a, b], i) => {
      const A = pose[a], B = pose[b];
      const mesh = this.huesos[i];
      if (!A || !B) { mesh.visible = false; return; }
      mesh.visible = true;
      const va = new THREE.Vector3(A.x, A.y, A.z), vb = new THREE.Vector3(B.x, B.y, B.z);
      const dir = vb.clone().sub(va);
      const len = Math.max(0.02, dir.length());
      mesh.position.copy(va).add(vb).multiplyScalar(0.5);
      mesh.scale.set(1, len, 1);
      mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    });
    this.nombresJ.forEach((n, i) => {
      const p = pose[n];
      if (!p) { this.juntas[i].visible = false; return; }
      this.juntas[i].visible = true;
      this.juntas[i].position.set(p.x, p.y, p.z);
    });
  }

  render() {
    if (this.camAnim) {
      const u = Math.min(1, (performance.now() - this.camAnim.t0) / 520);
      const e = u * u * (3 - 2 * u);
      this.camera.position.lerpVectors(this.camAnim.p0, this.camAnim.p1, e);
      this.tgt = this.camAnim.tA.clone().lerp(this.camAnim.t1, e);
      this.camera.lookAt(this.tgt);
      if (u >= 1) this.camAnim = null;
    } else if (this.tgt) this.camera.lookAt(this.tgt);
    this.renderer.render(this.scene, this.camera);
  }
}

export function vistaDePlano(plano) {
  switch (plano) {
    case "sagital": return "sagital";
    case "frontal": return "frontal";
    case "transversal": return "transversal";
    case "tres": return "tres";
    default:
      return "sagital";
  }
}
