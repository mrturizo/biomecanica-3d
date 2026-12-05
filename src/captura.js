// Captura real (o sintética) de poses: formato bio3d-captura/1 (ver docs/FORMATO_CAPTURA.md).
import { Vector3, Quaternion } from "three";
import { desdeLandmarks } from "./esqueleto.js";

// MediaPipe worldLandmarks: x a la derecha de la imagen, y hacia abajo, z hacia la cámara (menor = más cerca), origen en las caderas.
// Con la cámara DETRÁS del jugador mirando a la red: X_bio = −x, Y_bio = −y, Z_bio = z  (rotación de 180° sobre Z, sin espejo).
const GIRO_CAMARA = { atras: 0, frente: 180, lateral_derecha: -90, lateral_izquierda: 90 };

export class Captura {
  constructor(json) {
    if (json.formato !== "bio3d-captura/1") throw new Error("La captura debe tener formato 'bio3d-captura/1' (ver docs/FORMATO_CAPTURA.md)");
    this.meta = json; this.sistema = json.sistema || "mediapipe_world"; this.camara = json.camara || "atras";
    this.tImpacto = json.t_impacto ?? 0; this.giroExtra = 0; this.anclar = true;
    this.cuadros = (json.cuadros || []).map((c) => ({ t: c.t - this.tImpacto, lm: (c.lm || c.worldLandmarks || []).map(normalizar) })).filter((c) => c.lm.length === 33).sort((a, b) => a.t - b.t);
    if (!this.cuadros.length) throw new Error("La captura no tiene cuadros con 33 landmarks");
    this.t0 = this.cuadros[0].t; this.t1 = this.cuadros[this.cuadros.length - 1].t;
  }
  convertir(lm) {
    let pts = lm.map((p) => (p && (p[3] ?? 1) >= 0.3 ? (this.sistema === "bio3d" ? new Vector3(p[0], p[1], p[2]) : new Vector3(-p[0], -p[1], p[2])) : null));
    const g = (GIRO_CAMARA[this.camara] || 0) + this.giroExtra;
    if (g) { const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), g * Math.PI / 180); pts = pts.map((p) => p && p.applyQuaternion(q)); }
    return pts;
  }
  /** Puntos con nombres en t (interpolación lineal). Si anclaje, la pelvis se coloca sobre la del modelo. */
  en(t, pelvisModelo) {
    if (t < this.t0 - 0.02 || t > this.t1 + 0.02) return null;
    let i = 0; while (i < this.cuadros.length - 2 && this.cuadros[i + 1].t < t) i++;
    const a = this.cuadros[i], b = this.cuadros[Math.min(i + 1, this.cuadros.length - 1)];
    const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    const A = this.convertir(a.lm), B = this.convertir(b.lm);
    const lm = A.map((p, k) => (p && B[k] ? [p.x + (B[k].x - p.x) * u, p.y + (B[k].y - p.y) * u, p.z + (B[k].z - p.z) * u] : p ? [p.x, p.y, p.z] : null));
    const P = desdeLandmarks(lm);
    if (this.anclar && pelvisModelo && P.centro_pelvis) { const off = pelvisModelo.clone().sub(P.centro_pelvis); for (const k of Object.keys(P)) P[k].add(off); }
    return P;
  }
}
function normalizar(p) { if (!p) return null; if (Array.isArray(p)) return [p[0], p[1], p[2], p[3] ?? 1]; return [p.x, p.y, p.z, p.visibility ?? 1]; }
