// Capa de anatomía realista (BodyParts3D, CC BY-SA 2.1 JP): huesos, músculos y órganos reales
// unidos de forma RÍGIDA a cada segmento del modelo (semiarticulada: no hay deformación de piel/músculo en las articulaciones).
import * as THREE from "three";
import { NIVEL_COLOR } from "./capas.js";

const COLOR_ORG = { corazon: "#c62828", vias_aereas: "#f48fb1", estomago: "#f8bbd0", bazo: "#8e24aa", rinones: "#8d3b2b", pancreas: "#ffcc80", esofago: "#f06292", intestino: "#f4a582", vejiga: "#fff176", diafragma: "#ad1457", higado_parcial: "#6d2a1a", cerebro: "#f3c6c6" };
export const NOMBRE_ORG = { corazon: "Corazón", vias_aereas: "Tráquea y bronquios", estomago: "Estómago", bazo: "Bazo", rinones: "Riñones", pancreas: "Páncreas", esofago: "Esófago", intestino: "Intestino", vejiga: "Vejiga", diafragma: "Diafragma", higado_parcial: "Hígado (solo lóbulo caudado)", cerebro: "Cerebro y cerebelo" };

// Segmento → [origen, punto distal, vector secundario] en el modelo actual y en reposo
export function marcos(P, M) {
  const v = (a, b) => P[b].clone().sub(P[a]);
  const izq = (s) => (s === "der" ? "izq" : "der");
  const out = {
    torax: [P.centro_pelvis, v("centro_pelvis", "cuello"), P.hombro_izq.clone().sub(P.hombro_der)],
    pelvis: [P.centro_pelvis, new THREE.Vector3(0, 1, 0).applyQuaternion(M.qP), P.cadera_izq.clone().sub(P.cadera_der)],
    cabeza: [P.cuello, v("cuello", "centro_cabeza"), M.mirada.clone()],
  };
  for (const s of ["der", "izq"]) {
    const B = s === "der" ? M.brazoDer : M.brazoIzq, L = s === "der" ? M.piernaDer : M.piernaIzq;
    out["brazo_" + s] = [P["hombro_" + s], v("hombro_" + s, "codo_" + s), B.flexion];
    out["antebrazo_" + s] = [P["codo_" + s], v("codo_" + s, "muneca_" + s), B.palma];
    out["mano_" + s] = [P["muneca_" + s], v("muneca_" + s, "indice_" + s), B.palmaMano || B.palma];
    out["muslo_" + s] = [P["cadera_" + s], v("cadera_" + s, "rodilla_" + s), L.frente];
    out["pierna_" + s] = [P["rodilla_" + s], v("rodilla_" + s, "tobillo_" + s), L.frente];
    out["pie_" + s] = [P["tobillo_" + s], v("talon_" + s, "pie_" + s), new THREE.Vector3(0, 1, 0)];
  }
  return out;
}
function reposo(J) {
  const V = (k) => new THREE.Vector3(...J[k]); const d = (a, b) => V(b).sub(V(a));
  const out = { torax: [V("centro_pelvis"), d("centro_pelvis", "cuello"), d("hombro_der", "hombro_izq")], pelvis: [V("centro_pelvis"), new THREE.Vector3(0, 1, 0), d("cadera_der", "cadera_izq")], cabeza: [V("cuello"), d("cuello", "centro_cabeza"), new THREE.Vector3(0, 0, 1)] };
  for (const s of ["der", "izq"]) {
    const medial = new THREE.Vector3(s === "der" ? 1 : -1, 0, 0), fr = new THREE.Vector3(0, 0, 1);
    out["brazo_" + s] = [V("hombro_" + s), d("hombro_" + s, "codo_" + s), fr];
    out["antebrazo_" + s] = [V("codo_" + s), d("codo_" + s, "muneca_" + s), fr]; // posición anatómica: palma hacia delante
    out["mano_" + s] = [V("muneca_" + s), d("muneca_" + s, "indice_" + s), fr];
    out["muslo_" + s] = [V("cadera_" + s), d("cadera_" + s, "rodilla_" + s), fr];
    out["pierna_" + s] = [V("rodilla_" + s), d("rodilla_" + s, "tobillo_" + s), fr];
    out["pie_" + s] = [V("tobillo_" + s), d("talon_" + s, "pie_" + s), new THREE.Vector3(0, 1, 0)];
  }
  return out;
}
export function base(eje, sec) { // y = eje, z = secundario ortogonalizado (o x para cabeza/pelvis/torax)
  const y = eje.clone().normalize(); const z = sec.clone().addScaledVector(y, -sec.dot(y)).normalize(); const x = y.clone().cross(z);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

export class Anatomia {
  constructor(escena, datos) {
    this.E = escena; this.D = datos; this.grupo = new THREE.Group(); this.grupo.name = "anatomia"; escena.scene.add(this.grupo);
    this.segs = {}; this.rep = reposo(datos.reposo); this.mats = [];
    const b64 = (s, T) => { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new T(u8.buffer); };
    for (const g of datos.grupos) {
      const q = b64(g.v, Uint16Array), pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) { const k = i % 3; pos[i] = g.min[k] + (q[i] / 65535) * g.esc[k]; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(b64(g.i, g.u32 ? Uint32Array : Uint16Array), 1)); geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ roughness: g.tipo === "hueso" ? 0.7 : 0.5, metalness: 0, transparent: true, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat); m.castShadow = g.tipo === "hueso"; m.userData = g; m.renderOrder = g.tipo === "organo" ? 2 : g.tipo === "hueso" ? 1 : 3;
      if (!this.segs[g.seg]) { const s = new THREE.Group(); s.matrixAutoUpdate = false; this.grupo.add(s); this.segs[g.seg] = s; }
      this.segs[g.seg].add(m); this.mats.push(m);
    }
    this.etqOrg = {};
    for (const k of Object.keys(NOMBRE_ORG)) if (this.mats.some((m) => m.userData.clave === k)) this.etqOrg[k] = escena.etiqueta(this.grupo, NOMBRE_ORG[k], "etq-organo");
    this.ver = { huesos: true, musculos: true, organos: true };
  }
  actualizar(kin, fase, nombresOrg) {
    const P = kin.P, cur = marcos(P, kin.M); const k = 1.78 / this.D.altura;
    for (const [seg, grp] of Object.entries(this.segs)) {
      const a = cur[seg], r = this.rep[seg]; if (!a || !r) continue;
      const L1 = a[1].length(), L0 = r[1].length(); const sy = seg === "pelvis" ? k : L1 / L0;
      const R1 = base(a[1], a[2]), R0 = base(r[1], r[2]);
      const m = new THREE.Matrix4().makeTranslation(a[0].x, a[0].y, a[0].z).multiply(R1).multiply(new THREE.Matrix4().makeScale(k, sy, k)).multiply(R0.clone().transpose()).multiply(new THREE.Matrix4().makeTranslation(-r[0].x, -r[0].y, -r[0].z));
      grp.matrix.copy(m); grp.matrixWorldNeedsUpdate = true;
    }
    const col = fase.col_musculos; const lista = this.listaMusculos || [];
    for (const me of this.mats) {
      const g = me.userData, mat = me.material;
      if (g.tipo === "hueso") { me.visible = this.ver.huesos; mat.color.set("#efe6d2"); mat.opacity = 1; mat.depthWrite = true; mat.emissive.set("#000"); }
      else if (g.tipo === "organo") { me.visible = this.ver.organos; mat.color.set(COLOR_ORG[g.clave] || "#e57373"); mat.opacity = 0.92; mat.depthWrite = true; mat.emissive.set("#000"); }
      else {
        me.visible = this.ver.musculos;
        const def = lista.find((x) => x.id === g.clave);
        const brazo = /brazo|antebrazo|mano/.test(g.seg) || ["pectoral_mayor", "subescapular", "serrato_anterior", "deltoides_medio", "supraespinoso", "infraespinoso"].includes(g.clave);
        const conDato = def && !(brazo && g.lado === "izq"); // los EMG son del brazo de la raqueta
        const n = conDato ? def.niveles[col] : undefined;
        if (conDato && n !== null && n !== undefined) { const c = NIVEL_COLOR(n); mat.color.copy(c); mat.emissive.copy(c); mat.emissiveIntensity = n > 0 ? 0.12 * n : 0.05; mat.opacity = n > 0 ? 0.55 + 0.13 * n : 0.6; }
        else { mat.color.set("#b5655a"); mat.emissive.set("#000"); mat.opacity = this.ver.huesos ? 0.35 : 0.7; }
        mat.depthWrite = mat.opacity > 0.9;
      }
    }
    for (const [kk, e] of Object.entries(this.etqOrg)) {
      const m = this.mats.find((x) => x.userData.clave === kk); e.visible = nombresOrg && this.ver.organos;
      if (m && e.visible) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); e.position.copy(m.geometry.boundingSphere.center).applyMatrix4(m.parent.matrix); }
    }
  }
}
