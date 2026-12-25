// Índices y conexiones de MediaPipe Pose (33 puntos). Sin DOM: se prueba en Node.
export const MP = {
  nariz: 0,
  hombro_izq: 11, hombro_der: 12,
  codo_izq: 13, codo_der: 14,
  muneca_izq: 15, muneca_der: 16,
  cadera_izq: 23, cadera_der: 24,
  rodilla_izq: 25, rodilla_der: 26,
  tobillo_izq: 27, tobillo_der: 28,
  talon_izq: 29, talon_der: 30,
  pie_izq: 31, pie_der: 32,
};

export const LADO = {
  izq: {
    hombro: 11, codo: 13, muneca: 15, cadera: 23, rodilla: 25,
    tobillo: 27, talon: 29, pie: 31,
  },
  der: {
    hombro: 12, codo: 14, muneca: 16, cadera: 24, rodilla: 26,
    tobillo: 28, talon: 30, pie: 32,
  },
};

export const HUESOS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 29], [29, 31], [27, 31],
  [28, 30], [30, 32], [28, 32],
  [15, 17], [15, 19], [15, 21], [16, 18], [16, 20], [16, 22],
];

export const GESTOS = [
  { id: "pase_borde_interno", nombre: "Pase borde interno" },
  { id: "remate_empeine", nombre: "Remate con empeine" },
  { id: "control_orientado", nombre: "Control orientado" },
  { id: "conduccion", nombre: "Conducción" },
  { id: "regate_finta", nombre: "Regate / finta" },
  { id: "salto_cabezazo", nombre: "Salto y cabezazo" },
  { id: "cabeceo_movimiento", nombre: "Cabeceo en movimiento" },
  { id: "saque_banda", nombre: "Saque de banda" },
  { id: "entrada_barrida", nombre: "Entrada / barrida" },
  { id: "sprint_cambio", nombre: "Sprint / cambio de dirección" },
];

export const VIS_MIN = 0.35;
export const ALTURA_DEFECTO_M = 1.75;
export const FPS_DEFECTO = 22;
export const TOPE_CAPTURA_S = 30;
export const TOPE_ARCHIVO_S = 45;

export function gestoPorId(id) {
  return GESTOS.find((g) => g.id === id) || GESTOS[0];
}
