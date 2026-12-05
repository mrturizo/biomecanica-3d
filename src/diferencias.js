// v0.8: cuánto cambia el movimiento entre dos combinaciones de variantes (mismo golpe). Lo usan el aviso «Qué cambió» de la
// interfaz, el fantasma y la prueba automática herramientas/prueba_variantes.mjs. Solo mide; no cambia nada.
const NOMBRE = { muneca_der: "muñeca der.", indice_der: "mano der.", menique_der: "mano der.", pulgar_der: "mano der.", codo_der: "codo der.", hombro_der: "hombro der.",
  tobillo_izq: "tobillo izq.", tobillo_der: "tobillo der.", rodilla_izq: "rodilla izq.", rodilla_der: "rodilla der.", pie_izq: "pie izq.", pie_der: "pie der.", talon_izq: "talón izq.", talon_der: "talón der.",
  centro_pelvis: "pelvis", cadera_der: "cadera der.", cadera_izq: "cadera izq.", cuello: "cuello", nariz: "cabeza", centro_cabeza: "cabeza", muneca_izq: "mano izq.", codo_izq: "codo izq.", hombro_izq: "hombro izq." };
export const nombreArt = (j) => NOMBRE[j] || j.replace(/_/g, " ");
const CUERPO = (j) => !/^(ojo|oreja|boca|indice|menique|pulgar)/.test(j); // el cuerpo sin cara ni dedos

export function compararPoses(Ga, Gb) {
  const out = { porCuadro: [], max: { d: 0 }, media: 0, maxCuerpo: { d: 0 }, mediaCuerpo: 0 };
  let s = 0, n = 0, sc = 0, nc = 0;
  for (const k of Ga.def.keyframes) {
    const A = Ga.estado(k.t, false).kin, B = Gb.estado(k.t, false).kin; let mx = { d: 0 }, mxc = { d: 0 };
    for (const j of Object.keys(A.P)) { if (!B.P[j]) continue; const d = A.P[j].distanceTo(B.P[j]); s += d; n++; if (d > mx.d) mx = { d, j };
      if (CUERPO(j)) { sc += d; nc++; if (d > mxc.d) mxc = { d, j }; } }
    const dr = A.raqueta.centro.distanceTo(B.raqueta.centro);
    out.porCuadro.push({ id: k.id, nombre: k.nombre, t: k.t, max: mx, maxCuerpo: mxc, raqueta: dr });
    if (mx.d > out.max.d) out.max = { ...mx, kf: k.nombre, t: k.t }; if (mxc.d > out.maxCuerpo.d) out.maxCuerpo = { ...mxc, kf: k.nombre, t: k.t };
  }
  out.media = s / n; out.mediaCuerpo = sc / nc;
  out.raquetaMax = out.porCuadro.reduce((m, c) => (c.raqueta > m.d ? { d: c.raqueta, kf: c.nombre, t: c.t } : m), { d: 0 });
  out.pendiente = [Ga.resultadoRestricciones?.[0]?.logrado, Gb.resultadoRestricciones?.[0]?.logrado];
  return out;
}

/** Por qué cambia (o no) cada grupo, con las fuentes que ya usa el simulador. */
export function porQue(G, grupo, antes, ahora) {
  const v = (id) => (G.def.variantes[grupo] || []).find((x) => x.id === id);
  if (G.def.por_que?.[grupo]) return G.def.por_que[grupo]; // v0.9: golpes con motor genérico (texto con sus fuentes en el JSON)
  if (grupo === "efecto") return `La literatura citada solo da, para el efecto, la <b>pendiente de la raqueta al impacto</b> (Reid 2013: plano ≈20°, topspin ≈40°, globo ≈70°; Elliott y Marsh 1989: slice −19,5°) y la <b>cara</b> (Elliott y Marsh 1989). El simulador la logra moviendo antebrazo y muñeca en los últimos 35 ms; piernas y tronco no cambian porque no hay datos de cuerpo por efecto.${ahora === "slice" || antes === "slice" ? " El slice además usa un hombro más alto en el backswing y una terminación más corta: <i>ilustrativo</i>, sin dato." : ""}${ahora === "globo" || antes === "globo" ? " El globo termina con el hombro más arriba (120°): <i>ilustrativo</i>." : ""} Mira la raqueta y la bola: el fantasma muestra la trayectoria anterior.`;
  if (grupo === "direccion") return G.sel.estancia === "neutra_ataque" ? "Elliott 1989b: en el paralelo el impacto va 17 cm más atrás respecto al pie delantero; el simulador adelanta 17 cm el pie izquierdo. Los ángulos son los mismos (Pedro 2022 midió el cruzado). La bola cambia de dirección (10° → 0°, <i>ilustrativo</i>)." : "Elliott 1989b solo midió cruzado vs. paralelo en estancia neutra (ANS). En las estancias abiertas el cuerpo es el MISMO y solo cambia la dirección de la bola (10° → 0°, <i>ilustrativo</i>). Prueba con «De ataque · estancia neutra (ANS)» para ver el pie.";
  if (grupo === "estancia") return "Cambian las marcas de los pies, el ancho y la apertura (Martin 2020, Choi; apertura del pie <i>ilustrativa</i>) y con ellas piernas, cadera y pelvis (conjunto de referencia de cada estancia).";
  if (grupo === "empunadura") return "Cambia el brazo: codo y muñeca de la fuente elegida (Pedro 2022, Elliott 1989b; Reid 2013: codo ≈130° Eastern y ≈100° Western al impacto). La posición de la mano en el mango es la misma en todas (ver Fuentes).";
  return v(ahora)?.nota || "";
}
