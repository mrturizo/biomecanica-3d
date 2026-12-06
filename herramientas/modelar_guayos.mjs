// Sustituye la horma convexa por un guayo con suela y tacos.
// La bota se modela en el reposo (Y arriba, +Z adelante) y se guarda en el espacio del hueso del pie.
// Licencia: geometría propia, derivada de la posición del pie MakeHuman (CC0). No hay un modelo de terceros.
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import {
  BoxGeometry, BufferGeometry, ConeGeometry, Float32BufferAttribute, Matrix4, Quaternion, Vector3,
} from "three";

const entrada = process.argv[2] || "/tmp/mh/maniqui_nuevo.glb";
const salida = process.argv[3] || "/tmp/mh/maniqui_guayos.glb";

const TALON_Z = -0.048;
const PUNTA_Z = 0.212;
const SUELA = 0.016;
const ESTACIONES = [
  { t: 0.0, w: 0.030, h: 0.052 },
  { t: 0.14, w: 0.036, h: 0.096 },
  { t: 0.28, w: 0.040, h: 0.086 },
  { t: 0.46, w: 0.042, h: 0.058 },
  { t: 0.68, w: 0.040, h: 0.046 },
  { t: 0.86, w: 0.034, h: 0.036 },
  { t: 1.0, w: 0.016, h: 0.022 },
];

function centro(t, signo) {
  const x = (0.206 + (0.162 - 0.206) * t) * signo;
  const z = TALON_Z + (PUNTA_Z - TALON_Z) * t;
  return new Vector3(x, 0, z);
}

function ejes(signo) {
  const adelante = centro(1, signo).sub(centro(0, signo));
  adelante.y = 0;
  adelante.normalize();
  const arriba = new Vector3(0, 1, 0);
  const lateral = new Vector3().crossVectors(arriba, adelante).normalize();
  return { adelante, arriba, lateral };
}

function unir(geometrias) {
  let n = 0;
  for (const g of geometrias) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const idx = [];
  let base = 0;
  let o = 0;
  for (const g of geometrias) {
    const p = g.attributes.position.array;
    pos.set(p, o);
    const index = g.index ? g.index.array : null;
    const count = index ? index.length : g.attributes.position.count;
    for (let i = 0; i < count; i++) idx.push((index ? index[i] : i) + base);
    base += g.attributes.position.count;
    o += p.length;
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

function dome(signo) {
  const { adelante, arriba, lateral } = ejes(signo);
  const N = 12;
  const posiciones = [];
  const indices = [];
  const add = (v) => {
    posiciones.push(v.x, v.y, v.z);
    return posiciones.length / 3 - 1;
  };
  const anillo = (st) => {
    const c = centro(st.t, signo);
    const ids = [];
    for (let i = 0; i <= N; i++) {
      const ang = Math.PI * (i / N);
      ids.push(add(c.clone()
        .addScaledVector(lateral, Math.cos(ang) * st.w)
        .addScaledVector(arriba, SUELA + Math.sin(ang) * st.h)));
    }
    return ids;
  };
  const anillos = ESTACIONES.map(anillo);
  for (let s = 0; s < anillos.length - 1; s++) {
    for (let i = 0; i < N; i++) {
      const a = anillos[s][i];
      const b = anillos[s + 1][i];
      const c = anillos[s + 1][i + 1];
      const d = anillos[s][i + 1];
      indices.push(a, b, c, a, c, d);
    }
  }
  const tapa = (anillo, dir) => {
    const medio = new Vector3();
    for (const id of anillo) {
      medio.add(new Vector3(posiciones[id * 3], posiciones[id * 3 + 1], posiciones[id * 3 + 2]));
    }
    medio.multiplyScalar(1 / anillo.length).addScaledVector(dir, 0.012);
    const c = add(medio);
    for (let i = 0; i < anillo.length - 1; i++) {
      if (dir.z > 0) indices.push(c, anillo[i], anillo[i + 1]);
      else indices.push(c, anillo[i + 1], anillo[i]);
    }
  };
  tapa(anillos[anillos.length - 1], adelante);
  tapa(anillos[0], adelante.clone().negate());
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(posiciones, 3));
  geo.setIndex(indices);
  return geo;
}

function suela(signo) {
  const { adelante } = ejes(signo);
  const yaw = Math.atan2(adelante.x, adelante.z);
  const geo = new BoxGeometry(0.096, SUELA, PUNTA_Z - TALON_Z + 0.012, 1, 1, 8);
  geo.rotateY(yaw);
  const c = centro(0.5, signo);
  geo.translate(c.x, SUELA * 0.5, c.z);
  return geo;
}

function tacos(signo) {
  const { lateral } = ejes(signo);
  const geos = [];
  const filas = [0.1, 0.34, 0.58, 0.84];
  for (const t of filas) {
    const lados = t > 0.75 ? [-0.45, 0.45] : [-1, 0, 1];
    for (const lado of lados) {
      const c = centro(t, signo).addScaledVector(lateral, lado * 0.018);
      const cono = new ConeGeometry(0.009, 0.018, 8);
      cono.rotateX(Math.PI);
      cono.translate(c.x, -0.009, c.z);
      geos.push(cono);
    }
  }
  return geos;
}

function orientarHaciaFuera(geo, signo) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const dentro = centro(0.45, signo);
  dentro.y = 0.05;
  let puntaje = 0;
  for (let i = 0; i < pos.count; i += 4) {
    const p = new Vector3().fromBufferAttribute(pos, i);
    const n = new Vector3().fromBufferAttribute(nor, i);
    puntaje += n.dot(p.sub(dentro));
  }
  if (puntaje < 0) {
    const idx = geo.index;
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
    geo.computeVertexNormals();
  }
}

function bota(signo) {
  const geo = unir([dome(signo), suela(signo), ...tacos(signo)]);
  orientarHaciaFuera(geo, signo);
  geo.computeVertexNormals();
  return geo;
}

function mundoDe(nodo) {
  const cadena = [];
  let n = nodo;
  while (n && n.getTranslation) {
    cadena.push(n);
    n = n.getParentNode();
  }
  cadena.reverse();
  const m = new Matrix4();
  for (const x of cadena) {
    m.multiply(new Matrix4().compose(
      new Vector3(...x.getTranslation()),
      new Quaternion(...x.getRotation()),
      new Vector3(...x.getScale()),
    ));
  }
  return m;
}

function buscar(raiz, nombre) {
  if (raiz.getName && raiz.getName() === nombre) return raiz;
  for (const hijo of raiz.listChildren?.() || []) {
    const hallado = buscar(hijo, nombre);
    if (hallado) return hallado;
  }
  return null;
}

function caja(geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  return {
    min: b.min.toArray().map((v) => +v.toFixed(3)),
    max: b.max.toArray().map((v) => +v.toFixed(3)),
  };
}

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(entrada);
const escena = doc.getRoot().listScenes()[0];

for (const [nombre, hueso, signo] of [["guayoL", "foot.L", 1], ["guayoR", "foot.R", -1]]) {
  const nodo = buscar(escena, nombre);
  const pie = buscar(escena, hueso);
  if (!nodo || !pie) throw new Error("falta " + nombre);
  const geo = bota(signo);
  console.log(nombre, "mundo", caja(geo), "verts", geo.attributes.position.count);
  geo.applyMatrix4(mundoDe(pie).invert());
  const pos = geo.attributes.position.array;
  const nor = geo.attributes.normal.array;
  const ind = geo.index.array;
  const malla = nodo.getMesh();
  const prim = malla.listPrimitives()[0];
  for (const sem of prim.listSemantics()) prim.setAttribute(sem, null);
  prim.setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(pos)));
  prim.setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(new Float32Array(nor)));
  const IndexArray = ind.length > 65535 ? Uint32Array : Uint16Array;
  prim.setIndices(doc.createAccessor().setType("SCALAR").setArray(new IndexArray(ind)));
  nodo.setTranslation([0, 0, 0]);
  nodo.setRotation([0, 0, 0, 1]);
  nodo.setScale([1, 1, 1]);
}

const ioOut = new NodeIO();
await ioOut.write(salida, doc);
console.log("escrito", salida);
