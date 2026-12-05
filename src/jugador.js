// v0.8: capa «Jugador vestido». Personaje CC0 de Quaternius (camiseta y zapatillas del «Casual Character», pantalón corto del
// «Beach Character», mismo esqueleto de 62 huesos) que se mueve con el MISMO esqueleto del simulador: cada hueso del personaje se
// coloca con el marco de su segmento (los mismos marcos que usa la anatomía realista), así que no hay otra biomecánica: ni
// animaciones propias ni IK propia. Los dedos, el cuello y las piezas sin segmento siguen a su hueso padre.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { marcos, base } from "./anatomia.js";
import { DIM } from "./esqueleto.js";

const b64aBuffer = (s) => { const bin = atob(s); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer; };
const parse = (buf) => new Promise((ok, mal) => new GLTFLoader().parse(buf, "", ok, mal));
// hueso → segmento del simulador (L = izquierda del jugador, R = derecha)
const SEG = { Hips: "pelvis", Neck: "torax", "Shoulder.L": "torax", "Shoulder.R": "torax", Chest: "torax", Head: "cabeza" };
for (const [l, s] of [["L", "izq"], ["R", "der"]]) Object.assign(SEG, { [`UpperArm.${l}`]: `brazo_${s}`, [`LowerArm.${l}`]: `antebrazo_${s}`, [`Wrist.${l}`]: `mano_${s}`, [`UpperLeg.${l}`]: `muslo_${s}`, [`LowerLeg.${l}`]: `pierna_${s}`, [`Foot.${l}`]: `pie_${s}` });
// GLTFLoader quita los puntos de los nombres de nodo («UpperArm.L» → «UpperArmL»)
const N = (n) => n.replace(/\./g, "");
for (const k of Object.keys(SEG)) if (k !== N(k)) { SEG[N(k)] = SEG[k]; delete SEG[k]; }
const COLUMNA = { Abdomen: 0.3, Torso: 0.65 }; // fracción del giro pelvis → tórax (las dos tienen el origen en el centro de la pelvis)
// colores de la ropa de tenis (los modelos traen camiseta marrón claro, zapatillas rojas y bañador rojo)
const ROPA = { Casual2_Body: { LightBrown: "#f3f3ef" }, Casual2_Feet: { Red_Dark: "#f2f2f2", White: "#8f99a6" }, Beach_Legs: { Red_Dark: "#1d2b53", White: "#f2f2f2" } };

export class Jugador {
  static async crear(escena, datos) { const j = new Jugador(escena); await j.cargar(datos); return j; }
  constructor(escena) { this.E = escena; this.grupo = new THREE.Group(); this.grupo.name = "jugador"; escena.scene.add(this.grupo); }
  async cargar(D) {
    const [a, b] = await Promise.all([parse(b64aBuffer(D.casual)), parse(b64aBuffer(D.corto))]);
    const raiz = a.scene; this.grupo.add(raiz); raiz.updateMatrixWorld(true);
    const mallas = []; raiz.traverse((o) => o.isSkinnedMesh && mallas.push(o));
    const sk = mallas[0].skeleton; const porNombre = Object.fromEntries(sk.bones.map((h) => [h.name, h]));
    // pantalón corto: se vuelve a enlazar a los huesos del primer personaje (mismos nombres y mismas matrices de enlace)
    b.scene.updateMatrixWorld(true); const cortos = []; b.scene.traverse((o) => o.isSkinnedMesh && cortos.push(o));
    for (const m of cortos) { const s2 = new THREE.Skeleton(m.skeleton.bones.map((h) => porNombre[h.name]), m.skeleton.boneInverses); const bm = m.bindMatrix.clone();
      mallas[0].parent.add(m); m.position.copy(mallas[0].position); m.quaternion.copy(mallas[0].quaternion); m.scale.copy(mallas[0].scale); m.updateMatrixWorld(true); m.bind(s2, bm); mallas.push(m); }
    for (const m of mallas) { m.castShadow = true; m.frustumCulled = false; const mats = Array.isArray(m.material) ? m.material : [m.material];
      const nuevos = mats.map((mt) => { const c = mt.clone(); const col = ROPA[m.name.replace(/_\d+$/, "")]?.[mt.name]; if (col) c.color.set(col); c.roughness = 0.75; c.metalness = 0; return c; });
      m.material = Array.isArray(m.material) ? nuevos : nuevos[0]; }
    this.mallas = mallas;
    // pose de enlace (T) → marcos de reposo del personaje
    for (const m of mallas) m.skeleton.pose(); raiz.updateMatrixWorld(true);
    this.huesos = sk.bones; this.restW = new Map(this.huesos.map((h) => [h, h.matrixWorld.clone()]));
    const p = (n) => new THREE.Vector3().setFromMatrixPosition(this.restW.get(porNombre[N(n)]));
    const caja = new THREE.Box3(); for (const m of mallas) { m.computeBoundingBox(); caja.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); } // caja ya con piel (SkinnedMesh)
    this.k = 1.78 / (caja.max.y - Math.max(0, caja.min.y)); // proporciones del modelo, a la talla del simulador (1,78 m)
    const c = p("UpperLeg.L").add(p("UpperLeg.R")).multiplyScalar(0.5), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
    const tob = (l) => p(`Foot.${l}`).setY(DIM.tobilloAltura / this.k); // el hueso «Foot» está en la planta: el tobillo se pone a la altura del del simulador
    // palma: en la T del modelo las palmas miran hacia abajo; en el reposo del simulador (posición anatómica), hacia delante
    const PALMA = new THREE.Vector3(0, -1, 0);
    const R = { pelvis: [c, Y, p("UpperLeg.L").sub(p("UpperLeg.R"))], torax: [c, p("Neck").sub(c), p("UpperArm.L").sub(p("UpperArm.R"))], cabeza: [p("Neck"), p("Head").sub(p("Neck")), Z] };
    for (const [l, s] of [["L", "izq"], ["R", "der"]]) Object.assign(R, {
      [`brazo_${s}`]: [p(`UpperArm.${l}`), p(`LowerArm.${l}`).sub(p(`UpperArm.${l}`)), Z],
      [`antebrazo_${s}`]: [p(`LowerArm.${l}`), p(`Wrist.${l}`).sub(p(`LowerArm.${l}`)), PALMA],
      [`mano_${s}`]: [p(`Wrist.${l}`), p(`Wrist.${l}`).sub(p(`LowerArm.${l}`)), PALMA],
      [`muslo_${s}`]: [p(`UpperLeg.${l}`), p(`LowerLeg.${l}`).sub(p(`UpperLeg.${l}`)), Z],
      [`pierna_${s}`]: [p(`LowerLeg.${l}`), tob(l).sub(p(`LowerLeg.${l}`)), Z],
      [`pie_${s}`]: [tob(l), Z.clone(), Y.clone()] });
    // mano derecha: en el simulador el eje del segmento va de la muñeca al ÍNDICE (2 cm hacia el pulgar sobre 9 cm), no en la
    // línea del antebrazo; se gira igual el eje de reposo del personaje para que el mango quede a 35° de la mano, como en el simulador
    { const m = R.mano_der; const ax = m[1].clone().normalize(); const pul = ax.clone().cross(m[2]).normalize(); m[1] = ax.multiplyScalar(0.09).addScaledVector(pul, 0.02); }
    this.rep = R; this.porNombre = porNombre;
    // mano de la raqueta (derecha): los dedos se cierran sobre el mango. Los ángulos se calculan UNA vez (resolverAgarre) con la
    // posición del mango respecto a la mano, que es fija en el simulador; es solo de aspecto (el simulador no tiene dedos).
    this.curl = new Map(); this.p = p;
    // orden padre → hijo
    this.orden = []; const visitar = (h) => { this.orden.push(h); for (const c2 of h.children) if (c2.isBone) visitar(c2); };
    for (const h of this.huesos) if (!h.parent?.isBone) visitar(h);
  }
  actualizar(kin) {
    if (!this.orden) return;
    const cur = marcos(kin.P, kin.M), S = new THREE.Matrix4().makeScale(this.k, this.k, this.k), Mseg = {}, Q = {};
    for (const [seg, r] of Object.entries(this.rep)) { const a = cur[seg]; if (!a) continue;
      const rot = base(a[1], a[2]).multiply(base(r[1], r[2]).transpose()); Q[seg] = new THREE.Quaternion().setFromRotationMatrix(rot);
      Mseg[seg] = new THREE.Matrix4().makeTranslation(a[0].x, a[0].y, a[0].z).multiply(rot).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-r[0].x, -r[0].y, -r[0].z)); }
    for (const [n, f] of Object.entries(COLUMNA)) { const q = Q.pelvis.clone().slerp(Q.torax, f), a = cur.pelvis[0], r = this.rep.pelvis[0];
      Mseg["@" + n] = new THREE.Matrix4().makeTranslation(a.x, a.y, a.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z)); }
    if (!this.agarreListo && kin.raqueta && Mseg.mano_der) this.resolverAgarre(Mseg.mano_der, kin.raqueta);
    // v0.9: revés a dos manos → la mano izquierda también se cierra sobre el mango (espejo de la derecha, solo de aspecto)
    const dos = !!kin.M?.brazoIzq?.agarra;
    if (dos && !this.agarreIzqListo && this.agarre) this.resolverAgarreIzq(); else if (!dos && this.agarreIzqListo) this.quitarAgarreIzq();
    const des = new Map(), inv = new THREE.Matrix4();
    for (const h of this.orden) {
      const seg = SEG[h.name] ? Mseg[SEG[h.name]] : COLUMNA[h.name] !== undefined ? Mseg["@" + h.name] : null;
      const padreW = h.parent?.isBone ? des.get(h.parent) : h.parent.matrixWorld;
      let W;
      if (seg) W = seg.clone().multiply(this.restW.get(h));
      else { const padreRest = h.parent?.isBone ? this.restW.get(h.parent) : h.parent.matrixWorld; const c = this.curl.get(h); const r = c ? c.clone().multiply(this.restW.get(h)) : this.restW.get(h);
        W = padreW.clone().multiply(inv.copy(padreRest).invert().multiply(r)); }
      des.set(h, W);
      inv.copy(padreW).invert().multiply(W).decompose(h.position, h.quaternion, h.scale);
    }
    this.grupo.updateMatrixWorld(true);
  }
  /** v0.9: dedos de la mano izquierda cerrados con los mismos ángulos que la derecha, en espejo (el modelo es simétrico en X:
   *  un giro alrededor de Z cambia de signo; uno alrededor de X se conserva). Es solo de aspecto. */
  resolverAgarreIzq() {
    const p = this.p, D = THREE.MathUtils.degToRad, Zv = new THREE.Vector3(0, 0, 1); this.agarreIzqListo = true; this.curlIzq = [];
    const poner = (h, q, M) => { if (!h) return; this.curl.set(h, new THREE.Matrix4().makeTranslation(q.x, q.y, q.z).multiply(M).multiply(new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z))); this.curlIzq.push(h); };
    try {
      for (const d of ["Index", "Middle", "Ring", "Pinky"]) { const [a1, a2] = this.agarre[d]; const q = [1, 2, 3].map((i) => p(`${d}${i}.L`)); const h = (i) => this.porNombre[`${d}${i}L`];
        poner(h(1), q[0], new THREE.Matrix4().makeRotationAxis(Zv, -D(a1))); poner(h(2), q[1], new THREE.Matrix4().makeRotationAxis(Zv, -D(a2))); poner(h(3), q[2], new THREE.Matrix4().makeRotationAxis(Zv, -D(a2 * 0.8))); }
      const [az, ax, b] = this.agarre.Thumb; const q = [1, 2].map((i) => p(`Thumb${i}.L`));
      poner(this.porNombre.Thumb1L, q[0], new THREE.Matrix4().makeRotationX(D(ax)).multiply(new THREE.Matrix4().makeRotationZ(-D(az)))); poner(this.porNombre.Thumb2L, q[1], new THREE.Matrix4().makeRotationAxis(Zv, -D(b)));
    } catch (e) { console.warn("agarre izquierdo:", e.message); }
  }
  quitarAgarreIzq() { for (const h of this.curlIzq || []) this.curl.delete(h); this.curlIzq = []; this.agarreIzqListo = false; }
  /** Cierra los dedos de la mano derecha alrededor del mango: busca, por dedo, el giro de la 1.ª falange y el de la 2.ª–3.ª que
   *  dejan las falanges a «radio del mango + medio dedo» del eje del mango, sin atravesarlo. Todo en el espacio de reposo del modelo. */
  resolverAgarre(Mmano, rq) {
    this.agarreListo = true; const V = THREE.Vector3, p = this.p, R = DIM.raqueta;
    const inv = Mmano.clone().invert(); const c0 = rq.culata.clone().applyMatrix4(inv);
    const e = rq.eje.clone().transformDirection(inv); const rr = (R.radioMango ?? 0.0175) / this.k, objetivo = rr + 0.0085 / this.k;
    const uPal = new V(0, -1, 0); uPal.sub(e.clone().multiplyScalar(uPal.dot(e))).normalize(); // de la palma hacia el mango (⊥ al eje)
    const lado = (x) => x.clone().sub(c0).dot(uPal); // > 0: más allá del eje del mango, del lado opuesto a la palma
    const dist = (x) => { const d = x.clone().sub(c0); return d.sub(e.clone().multiplyScalar(d.dot(e))).length(); };
    const rotar = (x, piv, eje, g) => x.clone().sub(piv).applyAxisAngle(eje, g).add(piv);
    const Zv = new V(0, 0, 1), Xv = new V(1, 0, 0), D = THREE.MathUtils.degToRad, piv = (m) => { const q = new THREE.Matrix4().makeTranslation(m[0].x, m[0].y, m[0].z); return q; };
    const coste = (pts) => pts.reduce((s2, x) => { const d = dist(x); return s2 + (d - objetivo) ** 2 + (d < rr ? 40 * (rr - d) ** 2 : 0); }, 0);
    const poner = (h, q, eje, g) => this.curl.set(h, new THREE.Matrix4().makeTranslation(q.x, q.y, q.z).multiply(new THREE.Matrix4().makeRotationAxis(eje, g)).multiply(new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z)));
    this.agarre = {};
    for (const d of ["Index", "Middle", "Ring", "Pinky"]) {
      const q = [1, 2, 3, 4].map((i) => p(`${d}${i}.R`)); let mejor = { c: Infinity };
      for (let a1 = 0; a1 <= 100; a1 += 2.5) for (let a2 = 20; a2 <= 115; a2 += 2.5) {
        // C1·C2·C3 aplicado a los puntos de la falange (de la punta hacia la base)
        let q3 = rotar(q[3], q[2], Zv, D(a2 * 0.8)); let q2 = q[2].clone();
        q3 = rotar(q3, q[1], Zv, D(a2)); q2 = rotar(q2, q[1], Zv, D(a2));
        q3 = rotar(q3, q[0], Zv, D(a1)); q2 = rotar(q2, q[0], Zv, D(a1)); const q1 = rotar(q[1], q[0], Zv, D(a1));
        const c = coste([q1.clone().lerp(q2, 0.5), q2, q2.clone().lerp(q3, 0.5), q3]) + 20 * Math.max(0, 0.6 * rr - lado(q3)) ** 2;
        if (c < mejor.c) mejor = { c, a1, a2 };
      }
      const h = (i) => this.porNombre[`${d}${i}R`];
      poner(h(1), q[0], Zv, D(mejor.a1)); poner(h(2), q[1], Zv, D(mejor.a2)); poner(h(3), q[2], Zv, D(mejor.a2 * 0.8));
      this.agarre[d] = [mejor.a1, mejor.a2, +(Math.sqrt(mejor.c / 4) * this.k * 100).toFixed(2)];
    }
    { // pulgar: giro de la base alrededor de Z y X del modelo y flexión de la 2.ª falange
      const q = [1, 2, 3].map((i) => p(`Thumb${i}.R`)); const tip = q[2].clone().add(q[2].clone().sub(q[1])); let mejor = { c: Infinity };
      for (let az = -60; az <= 90; az += 5) for (let ax = -90; ax <= 90; ax += 5) for (let b = 0; b <= 80; b += 10) {
        const r1 = (x) => rotar(rotar(x, q[0], Zv, D(az)), q[0], Xv, D(ax));
        const t2 = r1(rotar(tip, q[1], Zv, D(b))), m3 = r1(rotar(q[2], q[1], Zv, D(b))), m2 = r1(q[1]);
        const c = coste([m2, m3, t2]) + 20 * Math.max(0, 0.3 * rr - lado(t2)) ** 2; if (c < mejor.c) mejor = { c, az, ax, b };
      }
      const M1 = new THREE.Matrix4().makeTranslation(q[0].x, q[0].y, q[0].z).multiply(new THREE.Matrix4().makeRotationX(D(mejor.ax))).multiply(new THREE.Matrix4().makeRotationZ(D(mejor.az))).multiply(new THREE.Matrix4().makeTranslation(-q[0].x, -q[0].y, -q[0].z));
      this.curl.set(this.porNombre.Thumb1R, M1); poner(this.porNombre.Thumb2R, q[1], Zv, D(mejor.b));
      this.agarre.Thumb = [mejor.az, mejor.ax, mejor.b, +(Math.sqrt(mejor.c / 3) * this.k * 100).toFixed(2)];
    }
  }
}
