// Gestos de fútbol. Cada número con `origen: "publicado"` sale de un artículo citado en
// docs/fuentes_futbol.md. El resto es aproximado o derivado y lo dice la nota.
// t = 0 en el contacto. Pierna de golpeo = derecha; apoyo = izquierda.

const C = (...pares) => pares.map(([t, v]) => ({ t, v }));

const FASES_PATADA = [
  { id: "aproximacion", nombre: "Aproximación", t0: -0.9, t1: -0.58, clave: -0.78 },
  { id: "apoyo", nombre: "Último paso y apoyo", t0: -0.58, t1: -0.12, clave: -0.45 },
  { id: "armado", nombre: "Armado", t0: -0.12, t1: -0.02, clave: -0.07 },
  { id: "impacto", nombre: "Impacto", t0: -0.02, t1: 0.045, clave: 0 },
  { id: "seguimiento", nombre: "Seguimiento", t0: 0.045, t1: 0.26, clave: 0.14 },
];

// Último paso de 0,77 m a 45°: punto medio de 0,72 y 0,81 m (Lees y Nolan 2002, dos
// profesionales, vía Lees et al. 2010) y ángulo de máxima velocidad del balón (Isokawa y Lees 1988).
function paso(angDeg, largo = 0.77, planta = { x: 0.2, z: 0 }) {
  const a = angDeg * Math.PI / 180;
  const x0 = planta.x + Math.sin(a) * largo;
  const z0 = planta.z - Math.cos(a) * largo;
  const medio = { x: planta.x + Math.sin(a) * largo * 0.45, z: planta.z - Math.cos(a) * largo * 0.45 };
  return {
    tob_izq_x: C([-0.9, x0], [-0.68, medio.x], [-0.45, planta.x], [0.26, planta.x]),
    tob_izq_y: C([-0.9, 0.2], [-0.68, 0.24], [-0.45, 0.075], [0.26, 0.075]),
    tob_izq_z: C([-0.9, z0], [-0.68, medio.z], [-0.45, planta.z], [0.26, planta.z]),
    // Pie de empuje (derecho) en el suelo hasta el apoyo del izquierdo.
    tob_der_x: C([-0.9, planta.x - 0.08], [-0.5, planta.x - 0.06], [-0.3, planta.x - 0.16]),
    tob_der_y: C([-0.9, 0.075], [-0.5, 0.075], [-0.32, 0.16]),
    tob_der_z: C([-0.9, planta.z - 0.62], [-0.5, planta.z - 0.58], [-0.32, planta.z - 0.42]),
  };
}

function basePatada() {
  return {
    ...paso(45),
    // Apoyo. Rodilla 26° al contacto del pie y 42° al golpeo: Lees et al. 2009, vía Lees et al. 2010.
    rodilla_izq: C([-0.9, 85], [-0.62, 100], [-0.48, 78], [-0.4, 26], [0, 42], [0.26, 38]),
    cadera_izq: C([-0.9, 48], [-0.6, 36], [-0.45, 18], [0, 20], [0.26, 16]),
    abd_izq: C([-0.9, 5], [0, 7]),
    rot_izq: C([0, 4]),
    yaw_izq: C([-0.9, 25], [-0.45, 12], [0, 6]),
    plantar_izq: C([0, 2]),
    // Golpeo. Cadera −29° (extensión máxima) y +22° al impacto, rodilla 113°: Levanon y Dapena 1998,
    // citados por Kellis y Katis 2007 (−29° y ~20°) y por la tesis de Basumatary (113±9° y 22±9°).
    // 45° al impacto: punto medio del rango de élite 35,3±10,0 a 55,0±7,5 (revisión de cinemática del empeine). APROXIMADO.
    cadera_der: C([-0.9, 36], [-0.5, 12], [-0.07, -29], [-0.028, 6], [0, 22], [0.045, 42], [0.26, 30]),
    abd_der: C([-0.9, 6], [-0.07, 10], [0, 14], [0.26, 8]),
    rot_der: C([-0.07, 10], [0, 6], [0.26, 2]),
    rodilla_der: C([-0.9, 48], [-0.45, 78], [-0.07, 113], [-0.028, 82], [0, 45], [0.045, 34], [0.26, 58]),
    yaw_der: C([-0.9, 8], [0, -8], [0.26, 4]),
    plantar_der: C([-0.07, 10], [0, 12]),
    // Pelvis: recorrido ~32°, dentro de 30–36° (Lees y Nolan 2002; Lees et al. 2009; Levanon y Dapena 1998, vía Lees 2010).
    // El reparto en el tiempo es aproximado.
    pelvis_yaw: C([-0.9, -4], [-0.45, -10], [-0.07, -16], [0, 16], [0.26, 20]),
    pelvis_tilt: C([-0.07, -6], [0, -12], [0.26, -4]),
    // Separación hombro–cadera: el recorrido publicado es 38° y 42° en dos profesionales (Lees y Nolan 2002, vía Lees 2010).
    tronco_yaw: C([-0.9, -6], [-0.45, -24], [-0.07, -56], [0, 16], [0.26, 28]),
    // Tronco atrás al impacto: 13° en el tiro bajo (Prassas, Terauds y Nathan 1990, vía Lees 2010).
    tronco_flex: C([-0.9, -4], [-0.07, -10], [0, -13], [0.26, -4]),
    tronco_incl: C([-0.07, 6], [0, 10], [0.26, 4]),
    // Brazo contrario: abducción 36° es el RECORRIDO de Shan y Westerhoff 2005 (vía Lees 2010), usado aquí como pico. APROXIMADO.
    hombro_izq_flex: C([-0.9, 18], [-0.2, -20], [-0.07, -48], [0, 20], [0.26, 36]),
    hombro_izq_abd: C([-0.9, 14], [-0.07, 36], [0, 20], [0.26, 12]),
    codo_izq_flex: C([-0.9, 35], [-0.07, 28], [0, 22]),
    hombro_der_flex: C([-0.9, 12], [-0.07, 28], [0, 42], [0.26, 18]),
    hombro_der_abd: C([0, 16]),
    codo_der_flex: C([-0.9, 30], [0, 24]),
    cabeza: C([-0.9, 8], [0, 12], [0.26, 6]),
  };
}

function fusion(base, extra) {
  return { ...base, ...extra };
}

const MET_PATADA = ["rodilla_golpeo", "cadera_golpeo", "rodilla_apoyo", "tronco", "separacion", "pie_apoyo", "velocidad_pie", "velocidad_balon"];

export const MOVIMIENTOS = [
  {
    id: "pase_interior",
    nombre: "Control y pase con el borde interno",
    grupo: "pase",
    resumen: "Pase con la cara interna del pie. La velocidad del balón es la del side-foot de Nunome et al. 2002. Los ángulos sagitales de la pierna se toman del empeine porque ese artículo no publica la flexión de rodilla ni de cadera.",
    ancla: "cambia",
    tApoyo: -0.45,
    golpeo: "der",
    contacto: "interior",
    t0: -0.9,
    t1: 0.26,
    fases: FASES_PATADA,
    compararCon: "remate_al_arco",
    salida: { velocidad: 23.4, elevacion: 6, rumbo: 0, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      ...paso(15, 0.7),
      // Más rotación externa para presentar la cara interna. El ángulo no está publicado: lo fija la geometría del contacto.
      rot_der: C([-0.07, 18], [0, 28], [0.26, 10]),
      yaw_der: C([-0.45, -15], [0, -58], [0.26, -20]),
      plantar_der: C([0, 6]),
      cadera_der: C([-0.9, 34], [-0.5, 10], [-0.07, -24], [-0.028, 8], [0, 24], [0.1, 40], [0.26, 28]),
    }),
    metricas: MET_PATADA,
  },
  {
    id: "despeje",
    nombre: "Despeje / balón largo",
    grupo: "tiro",
    resumen: "Empeine con el tronco más atrás, como el tiro de trayectoria alta de Prassas et al. 1990 (17°). La elevación del balón no tiene una media publicada para el despeje.",
    ancla: "cambia",
    tApoyo: -0.45,
    golpeo: "der",
    contacto: "empeine",
    t0: -0.9,
    t1: 0.28,
    fases: FASES_PATADA,
    compararCon: "remate_al_arco",
    salida: { velocidad: 28.0, elevacion: 28, rumbo: 0, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      tronco_flex: C([-0.9, -6], [-0.07, -12], [0, -17], [0.26, -6]),
      cadera_der: C([-0.9, 36], [-0.5, 12], [-0.07, -29], [-0.028, 4], [0, 20], [0.1, 48], [0.28, 36]),
    }),
    metricas: MET_PATADA,
  },
  {
    id: "centro_natural",
    nombre: "Centro al área con el perfil natural",
    grupo: "centro",
    resumen: "Centro con la cara interna, cuerpo abierto, desde el perfil del pie hábil. La velocidad es la del side-foot (Nunome et al. 2002). La dirección hacia el área es aproximada: no hay un ángulo de salida publicado para el centro.",
    ancla: "cambia",
    tApoyo: -0.45,
    golpeo: "der",
    contacto: "interior",
    t0: -0.9,
    t1: 0.28,
    fases: FASES_PATADA,
    compararCon: "centro_cambiado",
    salida: { velocidad: 23.4, elevacion: 18, rumbo: 32, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      ...paso(50, 0.77),
      rot_der: C([-0.07, 16], [0, 26], [0.26, 8]),
      yaw_der: C([0, -50], [0.26, -18]),
      pelvis_yaw: C([-0.9, -2], [-0.07, -12], [0, 24], [0.26, 28]),
      tronco_yaw: C([-0.07, -40], [0, 22], [0.26, 30]),
      tronco_incl: C([0, 14]),
      cadera_der: C([-0.9, 34], [-0.07, -26], [-0.028, 8], [0, 24], [0.12, 46], [0.28, 30]),
    }),
    metricas: MET_PATADA,
  },
  {
    id: "centro_cambiado",
    nombre: "Centro al área con el perfil cambiado",
    grupo: "centro",
    resumen: "El pie hábil cruza el cuerpo (perfil cambiado). Se modela como empeine con más rotación del tronco. La velocidad es la del instep de Nunome et al. 2002. No es la pierna no dominante: esa diferencia de velocidad está en Dörge et al. 2002 y se cita aparte.",
    ancla: "cambia",
    tApoyo: -0.45,
    golpeo: "der",
    contacto: "empeine",
    t0: -0.9,
    t1: 0.28,
    fases: FASES_PATADA,
    compararCon: "centro_natural",
    salida: { velocidad: 28.0, elevacion: 16, rumbo: -18, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      ...paso(-20, 0.74),
      pelvis_yaw: C([-0.9, 6], [-0.07, -8], [0, 6], [0.26, 14]),
      tronco_yaw: C([-0.45, -10], [-0.07, -36], [0, 28], [0.26, 34]),
      tronco_incl: C([0, 4]),
      yaw_der: C([0, 12], [0.26, 6]),
      abd_der: C([-0.07, 6], [0, 8], [0.26, 4]),
      cadera_der: C([-0.9, 32], [-0.07, -29], [-0.028, 8], [0, 26], [0.1, 46], [0.28, 28]),
    }),
    metricas: MET_PATADA,
  },
  {
    id: "saque_banda",
    nombre: "Saque de banda",
    grupo: "saque",
    resumen: "Saque largo. El óptimo de salida está cerca de 30° (Linthorne y Everett 2006). Los dos pies siguen en el suelo. La velocidad de las manos del modelo se compara con el rango de laboratorio 12–19 m/s.",
    ancla: "izq",
    golpeo: "der",
    contacto: "manos",
    t0: -0.55,
    t1: 0.4,
    fases: [
      { id: "preparacion", nombre: "Preparación", t0: -0.55, t1: -0.22, clave: -0.4 },
      { id: "armado", nombre: "Armado", t0: -0.22, t1: -0.016, clave: -0.016 },
      { id: "suelta", nombre: "Suelta", t0: -0.045, t1: 0.06, clave: 0 },
      { id: "seguimiento", nombre: "Seguimiento", t0: 0.06, t1: 0.4, clave: 0.16 },
    ],
    compararCon: null,
    salida: { velocidad: null, elevacion: 30, rumbo: 0, origenVel: "modelo", origenDir: "publicado" },
    curvas: {
      tob_izq_x: C([-0.55, 0.16], [0.4, 0.16]),
      tob_izq_y: C([-0.55, 0.075], [0.4, 0.075]),
      tob_izq_z: C([-0.55, 0.04], [0.4, 0.04]),
      tob_der_x: C([-0.55, -0.16], [0.4, -0.16]),
      tob_der_y: C([-0.55, 0.075], [0.4, 0.075]),
      tob_der_z: C([-0.55, 0.04], [0.4, 0.04]),
      rodilla_izq: C([-0.55, 22], [-0.12, 28], [0, 18], [0.4, 16]),
      rodilla_der: C([-0.55, 22], [-0.12, 28], [0, 18], [0.4, 16]),
      cadera_izq: C([-0.55, 16], [0, 12]),
      cadera_der: C([-0.55, 16], [0, 12]),
      abd_izq: C([0, 4]),
      abd_der: C([0, 4]),
      rot_izq: C([0, 0]),
      rot_der: C([0, 0]),
      yaw_izq: C([0, 4]),
      yaw_der: C([0, -4]),
      plantar_izq: C([0, 0]),
      plantar_der: C([0, 0]),
      pelvis_yaw: C([0, 0]),
      tronco_yaw: C([0, 0]),
      pelvis_tilt: C([-0.55, -2], [-0.1, -16], [-0.009, -16], [0, -12.5], [0.009, -9], [0.017, -5.5], [0.026, -2], [0.035, 1.5], [0.043, 5], [0.052, 8.5], [0.06, 12], [0.24, 4]),
      tronco_flex: C([-0.55, -4], [-0.1, -32], [-0.009, -32], [0, -25.8], [0.009, -19.5], [0.017, -13.3], [0.026, -7], [0.035, -0.8], [0.043, 5.5], [0.052, 11.8], [0.06, 18], [0.24, 6]),
      tronco_incl: C([0, 0]),
      // Nudos cada ~9 ms. Los ángulos no están publicados: el tramo se alargó hasta dejar la suelta dentro de 12–19 m/s, cerca de los 30° óptimos.
      hombro_izq_flex: C([-0.55, 18], [-0.1, 40], [-0.009, 40], [0, 52.5], [0.009, 65], [0.017, 77.5], [0.026, 90], [0.035, 102.5], [0.043, 115], [0.052, 127.5], [0.06, 140], [0.24, 70]),
      hombro_der_flex: C([-0.55, 18], [-0.1, 40], [-0.009, 40], [0, 52.5], [0.009, 65], [0.017, 77.5], [0.026, 90], [0.035, 102.5], [0.043, 115], [0.052, 127.5], [0.06, 140], [0.24, 70]),
      hombro_izq_abd: C([-0.1, 16], [0.06, 20], [0.24, 12]),
      hombro_der_abd: C([-0.1, 16], [0.06, 20], [0.24, 12]),
      codo_izq_flex: C([-0.55, 65], [-0.1, 120], [-0.009, 120], [0, 106], [0.009, 92], [0.017, 78], [0.026, 64], [0.035, 50], [0.043, 36], [0.052, 22], [0.06, 8], [0.24, 16]),
      codo_der_flex: C([-0.55, 65], [-0.1, 120], [-0.009, 120], [0, 106], [0.009, 92], [0.017, 78], [0.026, 64], [0.035, 50], [0.043, 36], [0.052, 22], [0.06, 8], [0.24, 16]),
      cabeza: C([-0.3, 10], [0, 6], [0.2, 14]),
    },
    metricas: ["angulo_salida", "velocidad_balon", "tronco", "rodilla_apoyo", "codo"],
  },
  {
    id: "remate_al_arco",
    nombre: "Remate al arco",
    grupo: "tiro",
    resumen: "Empeine máximo hacia la portería. Referencia de velocidad del balón: 28,0±2,1 m/s (Nunome et al. 2002). La del pie, en otro protocolo: 18,6 m/s con la pierna preferida (Dörge et al. 2002).",
    ancla: "cambia",
    tApoyo: -0.45,
    golpeo: "der",
    contacto: "empeine",
    t0: -0.9,
    t1: 0.26,
    fases: FASES_PATADA,
    compararCon: "pase_interior",
    salida: { velocidad: 28.0, elevacion: 4, rumbo: 0, origenVel: "publicado", origenDir: "aproximado" },
    curvas: basePatada(),
    metricas: MET_PATADA,
  },
  {
    id: "tiro_libre",
    nombre: "Tiro libre",
    grupo: "tiro",
    resumen: "Tiro libre directo modelado sobre el empeine máximo: no hay una media cinemática propia del tiro libre en las fuentes leídas. La elevación para pasar una barrera es aproximada.",
    ancla: "cambia",
    tApoyo: -0.4,
    golpeo: "der",
    contacto: "empeine",
    t0: -0.7,
    t1: 0.26,
    fases: [
      { id: "aproximacion", nombre: "Aproximación", t0: -0.7, t1: -0.48, clave: -0.6 },
      { id: "apoyo", nombre: "Último paso y apoyo", t0: -0.48, t1: -0.12, clave: -0.4 },
      { id: "armado", nombre: "Armado", t0: -0.12, t1: -0.02, clave: -0.07 },
      { id: "impacto", nombre: "Impacto", t0: -0.02, t1: 0.045, clave: 0 },
      { id: "seguimiento", nombre: "Seguimiento", t0: 0.045, t1: 0.26, clave: 0.14 },
    ],
    compararCon: "remate_al_arco",
    salida: { velocidad: 28.0, elevacion: 12, rumbo: 6, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      ...paso(40, 0.62, { x: 0.2, z: 0 }),
      tronco_incl: C([0, 8]),
    }),
    metricas: MET_PATADA,
  },
  {
    id: "tiro_penal",
    nombre: "Tiro penal",
    grupo: "tiro",
    resumen: "Penal con empeine. Ángulos en el impacto convertidos desde los ángulos incluidos de Scurr y Hall 2009 (aproximación elegida por el jugador). Velocidad del balón 25,15±2,07 m/s.",
    ancla: "cambia",
    tApoyo: -0.42,
    golpeo: "der",
    contacto: "empeine",
    t0: -0.72,
    t1: 0.26,
    fases: [
      { id: "aproximacion", nombre: "Aproximación", t0: -0.72, t1: -0.5, clave: -0.6 },
      { id: "apoyo", nombre: "Último paso y apoyo", t0: -0.5, t1: -0.12, clave: -0.42 },
      { id: "armado", nombre: "Armado", t0: -0.12, t1: -0.02, clave: -0.07 },
      { id: "impacto", nombre: "Impacto", t0: -0.02, t1: 0.045, clave: 0 },
      { id: "seguimiento", nombre: "Seguimiento", t0: 0.045, t1: 0.26, clave: 0.14 },
    ],
    compararCon: "remate_al_arco",
    salida: { velocidad: 25.15, elevacion: 3, rumbo: -4, origenVel: "publicado", origenDir: "aproximado" },
    curvas: fusion(basePatada(), {
      ...paso(30.3, 0.7, { x: 0.05, z: 0.02 }),
      // Scurr, ángulo incluido 156,2±10,1° → flexión clínica 23,8°. Cadera incluida 147,6±5° → 32,4°. Muslo en abducción 20±9°.
      rodilla_der: C([-0.72, 50], [-0.42, 70], [-0.07, 92], [-0.03, 55], [0, 24], [0.08, 30], [0.26, 50]),
      cadera_der: C([-0.72, 30], [-0.07, -18], [-0.03, 10], [0, 26], [0.1, 42], [0.26, 30]),
      abd_der: C([-0.07, 12], [0, 20], [0.26, 10]),
      // Rodilla de apoyo incluida 135,3±7,8° → flexión 44,7°.
      rodilla_izq: C([-0.72, 80], [-0.5, 95], [-0.4, 40], [-0.32, 32], [0, 45], [0.26, 36]),
      pelvis_yaw: C([-0.42, -8], [-0.07, -10], [0, 14], [0.26, 18]),
      tronco_yaw: C([-0.07, -36], [0, 12], [0.26, 20]),
    }),
    metricas: ["rodilla_golpeo", "cadera_golpeo", "abduccion", "rodilla_apoyo", "pie_apoyo", "tronco", "velocidad_balon", "velocidad_pie"],
  },
  {
    id: "cabezazo_defensivo",
    nombre: "Cabezazo defensivo",
    grupo: "cabeza",
    resumen: "Despeje de cabeza en salto. Ángulos de Becker et al. 2021 del cabeceo en salto (otra definición de marcadores) y descripción cualitativa del clearing de Shewchenko et al. 2005. La salida hacia arriba no tiene grados publicados.",
    ancla: "izq",
    golpeo: "der",
    contacto: "frente",
    t0: -0.55,
    t1: 0.35,
    fases: [
      { id: "preparacion", nombre: "Preparación", t0: -0.55, t1: -0.28, clave: -0.4 },
      { id: "salto", nombre: "Salto", t0: -0.28, t1: -0.08, clave: -0.16 },
      { id: "armado", nombre: "Armado", t0: -0.08, t1: -0.02, clave: -0.05 },
      { id: "contacto", nombre: "Contacto", t0: -0.02, t1: 0.05, clave: 0 },
      { id: "seguimiento", nombre: "Seguimiento", t0: 0.05, t1: 0.35, clave: 0.14 },
    ],
    compararCon: "cabezazo_ofensivo",
    // 17,72 km/h = 4,92 m/s (Becker, cabeceo en salto).
    salida: { velocidad: 4.92, elevacion: 26, rumbo: 0, origenVel: "publicado", origenDir: "aproximado" },
    curvas: curvasCabeza({ salto: 0.22, troncoContacto: -6, cabezaContacto: 8, rumboTronco: 4 }),
    metricas: ["tronco", "cabeza", "cervical", "velocidad_balon", "rodilla_apoyo"],
  },
  {
    id: "cabezazo_ofensivo",
    nombre: "Cabezazo ofensivo a portería",
    grupo: "cabeza",
    resumen: "Cabeceo en carrera hacia la portería. Becker et al. 2021 pidieron un envío horizontal: la velocidad es la de ese cabeceo en carrera (29,87±4,01 km/h) y la salida del modelo es horizontal, hacia el arco.",
    ancla: "izq",
    golpeo: "der",
    contacto: "frente",
    t0: -0.7,
    t1: 0.32,
    fases: [
      { id: "aproximacion", nombre: "Aproximación", t0: -0.7, t1: -0.3, clave: -0.5 },
      { id: "salto", nombre: "Salto", t0: -0.3, t1: -0.08, clave: -0.16 },
      { id: "armado", nombre: "Armado", t0: -0.08, t1: -0.02, clave: -0.05 },
      { id: "contacto", nombre: "Contacto", t0: -0.02, t1: 0.05, clave: 0 },
      { id: "seguimiento", nombre: "Seguimiento", t0: 0.05, t1: 0.32, clave: 0.14 },
    ],
    compararCon: "cabezazo_defensivo",
    salida: { velocidad: 8.3, elevacion: 0, rumbo: 0, origenVel: "publicado", origenDir: "publicado" },
    curvas: curvasCabeza({ salto: 0.22, troncoContacto: 12, cabezaContacto: 18, correr: true, rumboTronco: 8 }),
    metricas: ["tronco", "cabeza", "cervical", "velocidad_balon", "rodilla_apoyo"],
  },
];

function curvasCabeza({ salto, troncoContacto, cabezaContacto, correr = false, rumboTronco = 0 }) {
  const z0 = correr ? -1.15 : -0.05;
  const z1 = correr ? 0.15 : 0.02;
  const ySuelo = 0.075;
  const yAire = ySuelo + salto;
  return {
    tob_izq_x: C([-0.7, 0.14], [0.32, 0.14]),
    tob_izq_y: C([-0.7, ySuelo], [-0.22, ySuelo], [-0.06, yAire], [0.06, yAire], [0.28, ySuelo]),
    tob_izq_z: C([-0.7, z0 + 0.12], [-0.2, z1], [0.32, z1 + 0.05]),
    tob_der_x: C([-0.7, -0.12], [0.32, -0.12]),
    tob_der_y: C([-0.7, ySuelo], [-0.22, ySuelo], [-0.06, yAire], [0.06, yAire], [0.28, ySuelo]),
    tob_der_z: C([-0.7, z0 - 0.16], [-0.2, z1 - 0.2], [0.32, z1 - 0.12]),
    rodilla_izq: C([-0.7, 28], [-0.22, 48], [-0.06, 22], [0, 20], [0.28, 30]),
    rodilla_der: C([-0.7, 32], [-0.22, 50], [-0.06, 24], [0, 22], [0.28, 32]),
    cadera_izq: C([-0.7, 20], [-0.22, 32], [0, 16]),
    cadera_der: C([-0.7, 18], [-0.22, 30], [0, 14]),
    abd_izq: C([0, 5]),
    abd_der: C([0, 5]),
    rot_izq: C([0, 0]),
    rot_der: C([0, 0]),
    yaw_izq: C([0, 8]),
    yaw_der: C([0, -6]),
    plantar_izq: C([0, 0]),
    plantar_der: C([0, 0]),
    pelvis_yaw: C([0, 0]),
    pelvis_tilt: C([-0.12, -10], [0, troncoContacto > 0 ? 4 : -6]),
    tronco_yaw: C([-0.1, -rumboTronco], [0, rumboTronco * 0.4]),
    tronco_flex: C([-0.35, troncoContacto > 0 ? -8 : -14], [-0.08, troncoContacto > 0 ? -4 : -12], [0, troncoContacto], [0.16, troncoContacto + 8]),
    tronco_incl: C([0, 0]),
    hombro_izq_flex: C([-0.2, 30], [0, 50], [0.2, 20]),
    hombro_der_flex: C([-0.2, 30], [0, 50], [0.2, 20]),
    hombro_izq_abd: C([0, 30]),
    hombro_der_abd: C([0, 30]),
    codo_izq_flex: C([0, 40]),
    codo_der_flex: C([0, 40]),
    // La flexión de cuello del modelo es una lectura de la diferencia entre el ángulo de cabeza y el cervical de Becker (≈15° en el de pie). APROXIMADO.
    cabeza: C([-0.2, 4], [0, cabezaContacto], [0.16, cabezaContacto * 0.4]),
  };
}

export const POR_ID = Object.fromEntries(MOVIMIENTOS.map((m) => [m.id, m]));

export const FUENTES = [
  {
    id: "kellis2007",
    cita: "Kellis E, Katis A. Biomechanical characteristics and determinants of instep soccer kick. J Sports Sci Med. 2007;6(2):154-165.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3786235/",
    nota: "Texto completo. Velocidad del balón en el empeine máximo 18–35 m/s. Cadera hasta 29° de extensión y ~20° de flexión, citando a Levanon y Dapena 1998. Apoyo del pie 5–10 cm detrás y 5–28 cm al lado, de Hay 1993, sin confirmación experimental.",
  },
  {
    id: "lees2010",
    cita: "Lees A, Asai T, Andersen TB, Nunome H, Sterzing T. The biomechanics of kicking in soccer: a review. J Sports Sci. 2010;28(8):805-817.",
    url: "https://doi.org/10.1080/02640414.2010.481305",
    nota: "Ángulo de aproximación elegido ~43° (Egan et al. 2007) y ~45° para la máxima velocidad (Isokawa y Lees 1988). Velocidad de aproximación 3–4 m/s. Último paso 0,72 y 0,81 m en dos profesionales (Lees y Nolan 2002). Rodilla de apoyo 26° al contacto y 42° en el golpeo (Lees et al. 2009). Tronco atrás 13° y 17° (Prassas et al. 1990). Inclinación lateral 10° y 16°, separación hombro–cadera 38° y 42° (Lees y Nolan 2002). Recorrido de pelvis 30–36°. Abducción del brazo contrario 36° y extensión horizontal 158° de recorrido (Shan y Westerhoff 2005).",
  },
  {
    id: "lees1998",
    cita: "Lees A, Nolan L. The biomechanics of soccer: a review. J Sports Sci. 1998;16(3):211-234.",
    url: "https://doi.org/10.1080/026404198366740",
    nota: "Revisión de partida. El apoyo del pie y varios ángulos absolutos siguen sin una norma única; Lees et al. 2010 lo reiteran.",
  },
  {
    id: "nunome2002",
    cita: "Nunome H, Asai T, Ikegami Y, Sakurai S. Three-dimensional kinetic analysis of side-foot and instep soccer kicks. Med Sci Sports Exerc. 2002;34(12):2028-2036.",
    url: "https://doi.org/10.1097/00005768-200212000-00025",
    nota: "Resumen. Balón: side-foot 23,4±1,7 m/s, instep 28,0±2,1 m/s. Velocidad angular de rotación externa de cadera 11,1±2,4 rad/s (interior) y 6,0±2,0 rad/s (empeine). No da el ángulo de esa rotación.",
  },
  {
    id: "shan2005",
    cita: "Shan G, Westerhoff P. Full-body kinematic characteristics of the maximal instep soccer kick by male soccer players and parameters related to kick quality. Sports Biomech. 2005;4(1):59-72.",
    url: "https://doi.org/10.1080/14763140508522852",
    nota: "Arco de tensión: cadera del lado de golpeo en extensión, rodilla flexionada, tronco girado al lado contrario y brazo contrario en extensión y abducción. Los recorridos del hombro (158° y 36°) se leen vía Lees et al. 2010.",
  },
  {
    id: "levanon1998",
    cita: "Levanon J, Dapena J. Comparison of the kinematics of the full-instep and pass kicks in soccer. Med Sci Sports Exerc. 1998;30(6):917-927.",
    url: "https://doi.org/10.1097/00005768-199806000-00022",
    nota: "No se leyó el PDF. Kellis y Katis 2007 citan extensión de cadera de hasta 29° y flexión ~20°. La tesis de Basumatary (VU) cita flexión máxima de rodilla 113±9°, cadera al impacto 22±9° y velocidad angular de rodilla 1520±400 °/s.",
  },
  {
    id: "dorge2002",
    cita: "Dörge HC, Andersen TB, Sørensen H, Simonsen EB. Biomechanical differences in soccer kicking with the preferred and the non-preferred leg. J Sports Sci. 2002;20(4):293-299.",
    url: "https://doi.org/10.1080/026404102753576062",
    nota: "Balón 24,7±2,5 m/s (preferida) y 21,5±2,0 m/s (no preferida). Pie 18,6 m/s (rango 16,1–20,3) y 17,0 m/s (15,5–18,6). Carrera recta de 3 m, no el centro ni el perfil cambiado.",
  },
  {
    id: "scurr2009",
    cita: "Scurr J, Hall B. The effects of approach angle on penalty kicking accuracy and kick kinematics with recreational soccer players. J Sports Sci Med. 2009;8(2):230-234.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3761486/",
    nota: "Texto completo. Aproximación elegida 30,3±15,2°. Balón 25,15±2,07 m/s. En el impacto, ángulos incluidos: rodilla 156,2±10,1°, cadera 147,6±5°, rodilla de apoyo 135,3±7,8°, abducción del muslo 20±9°. Pie de apoyo 32,7±7 cm lateral y 9,7±8,1 cm posterior al centro del balón.",
  },
  {
    id: "linthorne2006",
    cita: "Linthorne NP, Everett DJ. Release angle for attaining maximum distance in the soccer throw-in. Sports Biomech. 2006;5(2):243-260.",
    url: "https://doi.org/10.1080/14763140608522877",
    nota: "Óptimo cerca de 30° (el cálculo del sujeto, 29,7±1,5°). En laboratorio, hombres a 12–19 m/s y 22–40° (Messier y Brody 1986; Kollath y Schwirtz 1988; Bray y Kerwin 2004; Kerwin y Bray 2004). Altura representativa usada en sus cuentas: 2,3 m.",
  },
  {
    id: "shewchenko2005",
    cita: "Shewchenko N, Withnall C, Keown M, Gittens R, Dvorak J. Heading in football. Part 1: development of biomechanical methods to investigate head response. Br J Sports Med. 2005;39(suppl 1):i10-i25.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1765311/",
    nota: "Texto completo. Balones a 6 y 8 m/s. Técnica: pies separados, tronco atrás y luego flexión, cabeza y hombros juntos, contacto en la línea del pelo. El despeje (clearing) lleva la cabeza más horizontal y el balón arriba y adelante, sin un ángulo en grados.",
  },
  {
    id: "becker2021",
    cita: "Becker S, Berger J, Backfisch M, Ludwig O, Kelm J, Fröhlich M. Heading in soccer: does kinematics of the head-neck-torso alignment influence head acceleration? J Hum Kinet. 2021;77:71-80.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8008297/",
    nota: "Texto completo. En el contacto: cervical 161,35±6,28° (de pie), 160,00±7,18° (salto), 159,44±6,57° (carrera); cabeza 146,03±8,25°, 144,83±11,22°, 144,54±8,60°; tórax 164,41±6,27°, 161,01±7,54°, 158,10±6,57°. Balón 22,91±2,74, 17,72±2,99 y 29,87±4,01 km/h. Aceleración de la cabeza 6,41±1,31 g (de pie). Pidieron un envío horizontal. El balón de salto iba un diámetro (22 cm) por encima de la cabeza.",
  },
  {
    id: "soucie2011",
    cita: "Soucie JM, Wang C, Forsyth A, et al. Range of motion measurements: reference values and a database for comparison studies. Haemophilia. 2011;17(3):500-507.",
    url: "https://doi.org/10.1111/j.1365-2516.2010.02399.x",
    nota: "Límites usados ya en el tenis: rodilla flexión máxima 137,7°, codo 144,6°, extensión de rodilla 1,0°. Hombres de 20–44 años.",
  },
  {
    id: "roaas1982",
    cita: "Roaas A, Andersson GBJ. Normal range of motion of the hip, knee and ankle joints in male subjects, 30–40 years of age. Acta Orthop Scand. 1982;53(2):205-208.",
    url: "https://doi.org/10.3109/17453678208992202",
    nota: "Los mismos topes que el drive: extensión de cadera ≤ 35°, abducción ≤ 55°.",
  },
];
