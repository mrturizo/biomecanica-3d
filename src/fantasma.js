// v0.8: «fantasma» = la combinación anterior (u otra), dibujada en naranja translúcido encima del golpe actual, con su raqueta y
// la trayectoria del centro de su raqueta. Sirve para ver cuánto cambia el movimiento al tocar Efecto, Estancia o Dirección.
import * as THREE from "three";
import { HUESOS } from "./esqueleto.js";

export class Fantasma {
  constructor(E) {
    this.E = E; this.grupo = new THREE.Group(); this.grupo.name = "fantasma"; E.scene.add(this.grupo); this.G = null;
    const mat = new THREE.MeshBasicMaterial({ color: "#ff8a3d", transparent: true, opacity: 0.55, depthWrite: false });
    this.huesos = HUESOS.map(([a, b]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 8), mat); m.renderOrder = 12; this.grupo.add(m); return { m, a, b }; });
    this.nudos = ["centro_cabeza", "hombro_der", "hombro_izq", "codo_der", "codo_izq", "muneca_der", "muneca_izq", "cadera_der", "cadera_izq", "rodilla_der", "rodilla_izq", "tobillo_der", "tobillo_izq"]
      .map((n) => { const m = new THREE.Mesh(new THREE.SphereGeometry(n === "centro_cabeza" ? 0.07 : 0.022, 12, 8), mat); this.grupo.add(m); return { m, n }; });
    const R = new THREE.EllipseCurve(0, 0, 0.13, 0.17).getPoints(40).map((p) => new THREE.Vector3(p.x, p.y, 0));
    this.raq = new THREE.Group(); this.grupo.add(this.raq);
    this.raq.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(R), new THREE.LineBasicMaterial({ color: "#ff8a3d" })));
    this.mango = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.53, 0), new THREE.Vector3(0, -0.17, 0)]), new THREE.LineBasicMaterial({ color: "#ff8a3d" })); this.raq.add(this.mango);
    this.camino = null; this.caminoActual = null; this.etq = E.etiqueta(this.grupo, "antes", "etq-fantasma");
  }
  /** G = Golpe ya construido de la combinación a comparar; Gact = el actual (para dibujar también su trayectoria de raqueta). */
  poner(G, Gact, texto) {
    this.G = G; this.etq.element.textContent = texto || "antes";
    for (const c of [this.camino, this.caminoActual]) if (c) { this.grupo.remove(c); c.geometry.dispose(); }
    const linea = (g, color) => { const pts = []; for (let t = g.def.t_inicio; t <= g.def.t_fin + 1e-9; t += 1 / 120) pts.push(g.estado(t, false).kin.raqueta.centro.clone()); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })); };
    this.camino = G ? linea(G, "#ff8a3d") : null; this.caminoActual = G && Gact ? linea(Gact, "#4dd0e1") : null;
    for (const c of [this.camino, this.caminoActual]) if (c) this.grupo.add(c);
  }
  actualizar(t) {
    if (!this.G) { this.grupo.visible = false; return; }
    const k = this.G.estado(t, false).kin, P = k.P;
    for (const h of this.huesos) { const ok = P[h.a] && P[h.b]; h.m.visible = !!ok; if (ok) this.E.poner(h.m, P[h.a], P[h.b]); }
    for (const x of this.nudos) if (P[x.n]) x.m.position.copy(P[x.n]);
    const r = k.raqueta; this.raq.position.copy(r.centro); this.raq.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.ancho, r.eje, r.normal));
    this.etq.position.copy(P.centro_cabeza).add(new THREE.Vector3(0, 0.22, 0));
  }
}
