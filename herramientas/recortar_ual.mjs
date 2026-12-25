// Deja en el GLB solo los clips que usa el simulador.
// El archivo original trae 46 animaciones; la malla pesa menos de 1 MB.
import fs from "fs";

const ENTRADA = "assets/modelos/UAL1_Standard.glb";
const SALIDA = process.argv[2] || ENTRADA;
const QUEDAN = new Set(["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop"]);

const data = fs.readFileSync(ENTRADA);
const jsonLen = data.readUInt32LE(12);
const json = JSON.parse(data.subarray(20, 20 + jsonLen).toString("utf8"));
const binHead = 20 + jsonLen;
const binLen = data.readUInt32LE(binHead);
const bin = data.subarray(binHead + 8, binHead + 8 + binLen);

json.animations = (json.animations || []).filter((a) => QUEDAN.has(a.name));
if (json.animations.length !== QUEDAN.size) {
  throw new Error("faltan clips: " + json.animations.map((a) => a.name).join(", "));
}

const vistasUsadas = new Set();
const accesoriosUsados = new Set();
function usarAcc(i) {
  if (i == null || accesoriosUsados.has(i)) return;
  accesoriosUsados.add(i);
  const acc = json.accessors[i];
  if (acc.bufferView != null) vistasUsadas.add(acc.bufferView);
  if (acc.sparse) {
    if (acc.sparse.indices?.bufferView != null) vistasUsadas.add(acc.sparse.indices.bufferView);
    if (acc.sparse.values?.bufferView != null) vistasUsadas.add(acc.sparse.values.bufferView);
  }
}
for (const mesh of json.meshes || []) {
  for (const prim of mesh.primitives || []) {
    for (const i of Object.values(prim.attributes || {})) usarAcc(i);
    usarAcc(prim.indices);
    for (const t of prim.targets || []) for (const i of Object.values(t)) usarAcc(i);
  }
}
for (const skin of json.skins || []) usarAcc(skin.inverseBindMatrices);
for (const anim of json.animations) {
  for (const s of anim.samplers) {
    usarAcc(s.input);
    usarAcc(s.output);
  }
}
for (const img of json.images || []) if (img.bufferView != null) vistasUsadas.add(img.bufferView);

const mapaVista = new Map();
const mapaAcc = new Map();
const trozos = [];
let offset = 0;
const nuevasVistas = [];
for (const i of [...vistasUsadas].sort((a, b) => a - b)) {
  const v = json.bufferViews[i];
  const start = v.byteOffset || 0;
  const slice = bin.subarray(start, start + v.byteLength);
  const pad = (4 - (offset % 4)) % 4;
  if (pad) {
    trozos.push(Buffer.alloc(pad));
    offset += pad;
  }
  mapaVista.set(i, nuevasVistas.length);
  nuevasVistas.push({ ...v, buffer: 0, byteOffset: offset, byteLength: v.byteLength });
  trozos.push(Buffer.from(slice));
  offset += v.byteLength;
}
const nuevosAcc = [];
for (const i of [...accesoriosUsados].sort((a, b) => a - b)) {
  const acc = { ...json.accessors[i] };
  mapaAcc.set(i, nuevosAcc.length);
  if (acc.bufferView != null) acc.bufferView = mapaVista.get(acc.bufferView);
  if (acc.sparse) {
    acc.sparse = {
      ...acc.sparse,
      indices: { ...acc.sparse.indices, bufferView: mapaVista.get(acc.sparse.indices.bufferView) },
      values: { ...acc.sparse.values, bufferView: mapaVista.get(acc.sparse.values.bufferView) },
    };
  }
  nuevosAcc.push(acc);
}
for (const mesh of json.meshes || []) {
  for (const prim of mesh.primitives || []) {
    for (const k of Object.keys(prim.attributes || {})) prim.attributes[k] = mapaAcc.get(prim.attributes[k]);
    if (prim.indices != null) prim.indices = mapaAcc.get(prim.indices);
  }
}
for (const skin of json.skins || []) {
  if (skin.inverseBindMatrices != null) skin.inverseBindMatrices = mapaAcc.get(skin.inverseBindMatrices);
}
for (const anim of json.animations) {
  for (const s of anim.samplers) {
    s.input = mapaAcc.get(s.input);
    s.output = mapaAcc.get(s.output);
  }
}
json.accessors = nuevosAcc;
json.bufferViews = nuevasVistas;
const binNuevo = Buffer.concat(trozos);
const binPad = (4 - (binNuevo.length % 4)) % 4;
const binFinal = binPad ? Buffer.concat([binNuevo, Buffer.alloc(binPad)]) : binNuevo;
json.buffers = [{ byteLength: binFinal.length }];

let jsonBuf = Buffer.from(JSON.stringify(json));
const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

const total = 12 + 8 + jsonBuf.length + 8 + binFinal.length;
const out = Buffer.alloc(total);
out.write("glTF", 0);
out.writeUInt32LE(2, 4);
out.writeUInt32LE(total, 8);
out.writeUInt32LE(jsonBuf.length, 12);
out.write("JSON", 16);
jsonBuf.copy(out, 20);
const binAt = 20 + jsonBuf.length;
out.writeUInt32LE(binFinal.length, binAt);
out.write("BIN\0", binAt + 4);
binFinal.copy(out, binAt + 8);
fs.writeFileSync(SALIDA, out);
console.log("ok", SALIDA, (out.length / 1024).toFixed(0), "KB", "clips", json.animations.map((a) => a.name).join(", "));
