// Comprime el GLB del maniquí (meshopt + cuantización). No toca el de tenis.
import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { dedup, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const entrada = process.argv[2] || "/tmp/mh/maniqui_nuevo.glb";
const salida = process.argv[3] || "datos/futbol/maniqui.glb";

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(entrada);
await doc.transform(
  dedup(),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
await io.write(salida, doc);
const { statSync } = await import("fs");
console.log("ok", salida, statSync(salida).size);
