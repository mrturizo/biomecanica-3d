// Ángulos en vivo (sin DOM): valor del modelo, origen, referencia del cuadro clave y clase de color. Lo usan main.js y la prueba.
import { ORIGEN } from "./golpe.js";
import { GEOM } from "./angulos.js";
export const fmt = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? "—" : v.toFixed(d).replace(".", ",").replace("-", "−"));

export const fmtZ = (z) => (z === null || z === undefined ? "—" : (z >= 0 ? "+" : "−") + Math.abs(z).toFixed(2).replace(".", ","));

export function calcularAngulos(G, st, Pcap) {
  const t = st.t, filas = {};
  for (const a of G.def.angulos) {
    let v, origen;
    if (a.dof === "separacion") { v = st.dof.pelvis_yaw - st.dof.tronco_yaw; const o1 = G.origen("pelvis_yaw", t), o2 = G.origen("tronco_yaw", t); origen = o1.tipo === ORIGEN.INTERP ? o1 : o1.tipo === ORIGEN.ILUS || o2.tipo === ORIGEN.ILUS ? { tipo: ORIGEN.ILUS } : { tipo: ORIGEN.DER, nota: o1.nota }; }
    else if (a.dof === "@trayectoria") { const r = G.resultadoRestricciones?.[0]; v = t > -0.06 && t < 0.02 ? r?.logrado : null; origen = { tipo: r?.ok ? ORIGEN.AJUSTE : ORIGEN.ILUS, nota: r ? `el modelo llega con ${fmt(r.logrado)}°` : "" }; }
    else if (a.dof === "@geom") { v = GEOM[a.geom](st.kin.P);
      origen = a.origen_fijo === "ilustrativo" ? { tipo: ORIGEN.ILUS, nota: "derivado por IK con el pie apoyado" }
        : a.dof_origen === "@ik" ? { tipo: ORIGEN.DER, nota: "resultado de la IK con el pie fijo en su marca (ilustrativa)" }
        : a.dof_origen ? G.origen(a.dof_origen, t) : { tipo: ORIGEN.DER }; }
    else if (a.dof === "@ninguno") { v = null; origen = { tipo: ORIGEN.DER, nota: "solo referencia (otra definición, no se compara con el modelo)" }; }
    else { v = (a.signo_modelo || 1) * st.dof[a.dof]; origen = G.origen(a.dof, t); } // v0.7: signo_modelo (p. ej. muñeca: flexión +, extensión −, Pedro 2022)
    const refs = a.refs.map((r) => ({ ...r, ...G.referencia(r), kf: G.def.keyframes.find((k) => k.id === r.evento) })).filter((r) => !r.omitir);
    // v0.7 (6.ª revisión): etiqueta y z salen SIEMPRE de la misma magnitud del conjunto activo. Si las filas activas usan un ángulo
    // geométrico (usar_geom, p. ej. el incluido 3D de Elliott), ese es el valor que se muestra en todos los instantes.
    const rg = refs.find((r) => r.usar_geom && !r.sinDato); let etiqueta = null;
    if (rg && GEOM[rg.usar_geom]) { v = (rg.geom_signo || 1) * GEOM[rg.usar_geom](st.kin.P); etiqueta = rg.etiqueta || null; }
    const cerca = refs.reduce((m, r) => (!m || Math.abs((r.kf?.t ?? 0) - t) < Math.abs((m.kf?.t ?? 0) - t) ? r : m), null);
    const geo = a.geom ? GEOM[a.geom](st.kin.P) : null; const cap = a.geom && Pcap && tieneTodo(Pcap) ? GEOM[a.geom](Pcap) : null;
    const cercaKf = cerca && !cerca.sinDato && Math.abs((cerca.kf?.t ?? 1e9) - t) < 0.006 && v !== null && v !== undefined; // solo se juzga en el cuadro clave
    // v0.5 (4.ª revisión): z = (valor − media) / DE. verde |z| ≤ 1 · ámbar 1 < |z| ≤ 2 · rojo |z| > 2, solo si la fila es del mismo
    // estudio y grupo que el conjunto activo. Otra población o protocolo → violeta (nunca rojo). Sin DE → «sinde» (objetivo/insignia).
    // v0.6: filas de Elliott con definición geométrica (usar_geom) y máximos de Martin sobre TODA la animación (max_animacion)
    let vz = v, maxT = null;
    if (cercaKf && cerca.usar_geom) vz = (cerca.geom_signo || 1) * GEOM[cerca.usar_geom](st.kin.P);
    if (cercaKf && cerca.max_animacion && G.muestras) { const mx = G.maximoAnimacion({ tipo: "efectivo", clave: a.dof }); vz = mx.v; maxT = mx.t; }
    let clase, z = null, delta = null;
    const enRango = cercaKf && cerca.min !== null && cerca.min !== undefined ? vz >= cerca.min && vz <= cerca.max : null;
    if (cercaKf) {
      if (cerca.de !== null && cerca.de !== undefined && cerca.de > 0) z = (vz - cerca.valor) / cerca.de;
      delta = cerca.min !== null && cerca.min !== undefined && cerca.de === null ? (vz < cerca.min ? vz - cerca.min : vz > cerca.max ? vz - cerca.max : 0) : vz - cerca.valor;
      if (cerca.comparacion) clase = "violeta";
      else if (cerca.signo_dudoso) clase = "z-ambar"; // v0.7: signo dudoso (tronco al impacto, Elliott 1989b) → siempre ámbar, nunca rojo
      else if (z !== null) clase = Math.abs(z) <= 1 ? "z-verde" : Math.abs(z) <= 2 ? "z-ambar" : "z-rojo";
      else if (cerca.rango && cerca.fila?.fuente === "martin2021") clase = enRango ? "z-verde" : "z-ambar"; // v0.6: rango publicado mín–máx del apoyo: verde dentro, ámbar fuera
      else if (cerca.ilustrativa && cerca.fila?.fuente === "martin2021") clase = "gris";
      else clase = cerca.fila?.fuente === "pedro2026" ? "violeta" : "sinde"; // Pedro 2026 (lectura de figura, otra población) → violeta
    } else clase = origen.tipo === ORIGEN.INTERP ? "interp" : origen.tipo === ORIGEN.ILUS ? "ilus" : "con-fuente";
    if (cercaKf && cerca.sinDato) clase = "gris";
    filas[a.id] = { a, v, vz, maxT, origen, refs, cerca: cercaKf ? cerca : cerca, juzgado: !!cercaKf, geo, cap, enRango, clase, z, delta, etiqueta,
      html3d: `${corto(a.nombre)}${etiqueta ? ` <small>(${etiqueta})</small>` : ""} <b>${fmt(v, 0)}°</b>${z !== null && !cerca.comparacion ? ` <i>z ${fmtZ(z)}</i>` : clase === "ilus" ? " <i>ilustr.</i>" : ""}` };
  }
  return filas;
}
function tieneTodo(P) { return P.hombro_der && P.hombro_izq && P.cadera_der && P.cadera_izq && P.codo_der && P.muneca_der && P.rodilla_der && P.tobillo_der; }
export function corto(n) { return n.replace("Flexión de ", "").replace("Abducción de ", "Abd. ").replace(" derecho", "").replace(" derecha", "").replace("Línea de hombros vs. línea de fondo", "Hombros").replace("Separación hombros–pelvis", "Separación").replace(" (máx. en el apoyo)", "").replace("Pendiente de la raqueta al llegar al impacto", "Pendiente raqueta").replace("Inclinación de la cara de la raqueta", "Cara").replace("Rotación de hombro (+interna / −externa)", "Rot. hombro").replace("Pronación del antebrazo", "Pronación").replace("Extensión de muñeca", "Ext. muñeca").replace("Muñeca: flexión (+) / extensión (−)", "Muñeca flex+/ext−").replace("Inclinación del tronco, plano sagital de la pista (+ hacia la red / − atrás)", "Tronco sagital (pista)").replace("Inclinación lateral del tronco, plano frontal de la pista (+ hacia la izquierda)", "Tronco lateral (pista)"); }

