// Filtro One Euro (Casiez, Roussel y Vogel, CHI 2012) para suavizar landmarks.
// minCutoff bajo = más suave en reposo; beta alto = menos retraso en movimientos rápidos.

export function factorSuavizado(dt, cutoff) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  constructor({ freq = 22, minCutoff = 1.2, beta = 0.02, dCutoff = 1.0 } = {}) {
    this.freq = freq;
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  filter(x, t = null) {
    if (!Number.isFinite(x)) return this.xPrev;
    if (this.xPrev == null) {
      this.xPrev = x;
      this.tPrev = t;
      this.dxPrev = 0;
      return x;
    }
    let dt = 1 / this.freq;
    if (t != null && this.tPrev != null) dt = Math.max(1e-6, t - this.tPrev);
    this.tPrev = t;
    const dx = (x - this.xPrev) / dt;
    const aD = factorSuavizado(dt, this.dCutoff);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    this.dxPrev = dxHat;
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = factorSuavizado(dt, cutoff);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }
}

/** Un filtro por coordenada (x, y) de cada landmark. */
export class FiltroPose {
  constructor(n = 33, opciones = {}) {
    this.n = n;
    this.fx = Array.from({ length: n }, () => new OneEuroFilter(opciones));
    this.fy = Array.from({ length: n }, () => new OneEuroFilter(opciones));
  }

  reset() {
    for (const f of this.fx) f.reset();
    for (const f of this.fy) f.reset();
  }

  aplicar(landmarks, t) {
    if (!landmarks || landmarks.length < this.n) return null;
    return landmarks.map((p, i) => {
      const vis = p.visibility ?? p.vis ?? p[3] ?? 1;
      const x = p.x ?? p[0];
      const y = p.y ?? p[1];
      const z = p.z ?? p[2] ?? 0;
      return {
        x: this.fx[i].filter(x, t),
        y: this.fy[i].filter(y, t),
        z,
        visibility: vis,
      };
    });
  }
}
