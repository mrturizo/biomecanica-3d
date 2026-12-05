// Cinemática directa del modelo humano (diestro) a partir de grados de libertad (DOF) anatómicos.
// Sistema: Y arriba, +Z hacia la red, la derecha del jugador que mira la red es −X.
// Devuelve puntos con nombres e índices de MediaPipe Pose (33 landmarks) + raqueta + marcos de segmento.
import { Vector3, Quaternion } from "three";

const D2R = Math.PI / 180;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

// Proporciones antropométricas genéricas (Winter, ×1,78 m). ILUSTRATIVO: no es el cuerpo de Martín.
export const DIM = {
  estatura: 1.78, caderaMedia: 0.09, tronco: 0.50, hombroMedio: 0.18, hombroBaja: 0.04, cuello: 0.15,
  brazo: 0.33, antebrazo: 0.26, mano: 0.09, muslo: 0.43, pierna: 0.43, tobilloAltura: 0.075, pie: 0.24,
  raqueta: { largo: 0.685, centroCabeza: 0.53, semiLargo: 0.165, semiAncho: 0.125, agarre: 0.08, anguloMango: 35, palma: 0.03, radioMango: 0.0175 },
};

// Índices oficiales MediaPipe Pose
export const MP = {
  nariz: 0, ojo_izq_int: 1, ojo_izq: 2, ojo_izq_ext: 3, ojo_der_int: 4, ojo_der: 5, ojo_der_ext: 6, oreja_izq: 7, oreja_der: 8,
  boca_izq: 9, boca_der: 10, hombro_izq: 11, hombro_der: 12, codo_izq: 13, codo_der: 14, muneca_izq: 15, muneca_der: 16,
  menique_izq: 17, menique_der: 18, indice_izq: 19, indice_der: 20, pulgar_izq: 21, pulgar_der: 22, cadera_izq: 23, cadera_der: 24,
  rodilla_izq: 25, rodilla_der: 26, tobillo_izq: 27, tobillo_der: 28, talon_izq: 29, talon_der: 30, pie_izq: 31, pie_der: 32,
};
export const MP_NOMBRES = Object.keys(MP).sort((a, b) => MP[a] - MP[b]);

// Huesos/segmentos para dibujar, con grupo de la cadena cinética
export const HUESOS = [
  ["hombro_izq", "hombro_der", "tronco"], ["cadera_izq", "cadera_der", "pelvis"], ["hombro_der", "cadera_der", "tronco"], ["hombro_izq", "cadera_izq", "tronco"],
  ["hombro_der", "codo_der", "hombro"], ["codo_der", "muneca_der", "codo"], ["muneca_der", "indice_der", "muneca"],
  ["hombro_izq", "codo_izq", "brazo_izq"], ["codo_izq", "muneca_izq", "brazo_izq"], ["muneca_izq", "indice_izq", "brazo_izq"],
  ["cadera_der", "rodilla_der", "piernas"], ["rodilla_der", "tobillo_der", "piernas"], ["tobillo_der", "talon_der", "piernas"], ["talon_der", "pie_der", "piernas"], ["tobillo_der", "pie_der", "piernas"],
  ["cadera_izq", "rodilla_izq", "piernas"], ["rodilla_izq", "tobillo_izq", "piernas"], ["tobillo_izq", "talon_izq", "piernas"], ["talon_izq", "pie_izq", "piernas"], ["tobillo_izq", "pie_izq", "piernas"],
  ["oreja_izq", "oreja_der", "cabeza"], ["nariz", "ojo_izq", "cabeza"], ["nariz", "ojo_der", "cabeza"],
];

const q = () => new Quaternion();
const eje = (v, ang) => new Quaternion().setFromAxisAngle(v.clone().normalize(), ang * D2R);
const yaw = (g) => eje(Y, g), rx = (g) => eje(X, g), rz = (g) => eje(Z, g);
const rot = (v, axis, g) => v.clone().applyQuaternion(eje(axis, g));

/** dof: objeto con grados. opts: { pies: {der:[x,y,z], izq:[x,y,z]}, mirar: Vector3 } */
export function cinematica(dof, opts = {}) {
  const g = (k, d = 0) => (Number.isFinite(dof[k]) ? dof[k] : d);
  const P = {}; const M = {};
  const qP = yaw(g("pelvis_yaw")).multiply(rx(g("pelvis_tilt")));
  const qT = yaw(g("tronco_yaw")).multiply(rx(g("tronco_flex"))).multiply(rz(g("tronco_incl")));
  M.qP = qP; M.qT = qT;
  const Pc = new Vector3();
  P.cadera_der = new Vector3(-DIM.caderaMedia, 0, 0).applyQuaternion(qP);
  P.cadera_izq = new Vector3(DIM.caderaMedia, 0, 0).applyQuaternion(qP);

  // Pierna derecha (FK con datos de cadera)
  const qMus = qP.clone().multiply(rx(-g("cadera_der_flex"))).multiply(rz(-g("cadera_der_abd")));
  const mus = new Vector3(0, -1, 0).applyQuaternion(qMus);
  let fpR = Z.clone().applyQuaternion(qMus);
  fpR = rot(fpR, mus, g("cadera_der_rot")); // rotación externa: rodilla hacia afuera (−X)
  const kR = g("rodilla_der_flex");
  P.rodilla_der = P.cadera_der.clone().addScaledVector(mus, DIM.muslo);
  const pierR = mus.clone().multiplyScalar(Math.cos(kR * D2R)).addScaledVector(fpR, -Math.sin(kR * D2R));
  P.tobillo_der = P.rodilla_der.clone().addScaledVector(pierR, DIM.pierna);
  M.piernaDer = { muslo: mus, frente: fpR, pierna: pierR };

  // Apoyo: el tobillo derecho va sobre su marca en el suelo. v0.3: el talón puede elevarse girando sobre los
  // metatarsianos (pivote a 0,18 m delante del tobillo) y todo el cuerpo puede avanzar (pelvis_avance, +Z; el pie trasero arrastra).
  const pies = opts.pies || { der: [-0.25, 0, -0.3], izq: [0.2, 0, 0.35] };
  // v0.7: el golpe puede fijar la dirección del pie derecho (opts.dirPieDer, horizontal): del backswing al impacto el pie no barre el
  // suelo (gira levantando el talón). Sin ella, la dirección sale de la rodilla de la FK (como hasta la v0.6).
  const dirPieR = opts.dirPieDer ? opts.dirPieDer.clone().setY(0).normalize() : horiz(fpR, Z.clone().applyQuaternion(qP));
  const th = g("talon_der") * D2R, av = g("pelvis_avance"), piv = 0.18;
  const base = new Vector3(...pies.der).setY(0).add(new Vector3(0, 0, av));
  // v0.5: si el golpe fija el pivote (metatarsianos) en el suelo, el pie gira sobre la bola del pie sin trasladarse (sin arrastre)
  const pivote = pies.pivDer ? new Vector3(pies.pivDer[0], 0, pies.pivDer[2]) : base.clone().addScaledVector(dirPieR, piv);
  const enPie = (u, y) => { const r = Math.hypot(u, y), a0 = Math.atan2(y, u), a = u < 0 ? a0 - th : a0; /* los dedos quedan en el suelo */ return pivote.clone().addScaledVector(dirPieR, r * Math.cos(a)).add(new Vector3(0, r * Math.sin(a), 0)); };
  const objR = enPie(-piv, DIM.tobilloAltura);
  // v0.6: modo RAÍZ. Si se da opts.raiz (posición del centro de la pelvis), la pelvis va ahí y la pierna derecha se resuelve por
  // IK de dos segmentos hacia el tobillo sobre el pie (polo = dirección de la rodilla de la FK). Sin raíz: FK anclada al pie derecho.
  const off = opts.raiz ? opts.raiz.clone().sub(Pc) : objR.clone().sub(P.tobillo_der);
  for (const k of Object.keys(P)) P[k].add(off);
  Pc.add(off); P.centro_pelvis = Pc.clone();
  M.excesoDer = 0;
  if (opts.raiz) {
    const dR = P.cadera_der.distanceTo(objR); M.excesoDer = dR - (DIM.muslo + DIM.pierna) * 0.999;
    // v0.7: con dirección de pie fijada, la rodilla apunta sobre los dedos (polo = dirección del pie); si no, la de la FK
    // v0.7: con la dirección del pie fijada, la rodilla apunta como en la FK (sigue a la pelvis) pero su frente no se separa de la
    // dirección del pie más de opts.torsionMax grados (rotación tibial + subastragalina, ILUSTRATIVA); el resto lo toma la cadera.
    let poloR = opts.poloDer ? opts.poloDer.clone() : fpR; // v1.0 «Desde video»: polo de la rodilla detectada (sin él, igual que v0.9)
    if (opts.dirPieDer && !opts.poloDer) { const fh = fpR.clone().setY(0); if (fh.length() > 1e-3) { fh.normalize();
      const ang = Math.atan2(dirPieR.clone().cross(fh).y, dirPieR.dot(fh)) * 180 / Math.PI, T = opts.torsionMax ?? 20;
      const angC = Math.max(-T, Math.min(T, ang)); poloR = fpR.clone().applyAxisAngle(Y, (angC - ang) * D2R); } }
    let ikR = dosSegmentos(P.cadera_der, objR, DIM.muslo, DIM.pierna, poloR);
    // el polo no es exactamente el frente de la rodilla (la pierna no es vertical): se corrige el polo hasta que el frente REAL de la
    // rodilla quede dentro de ±torsionMax de la dirección del pie (3 iteraciones bastan; error < 0,5°)
    if (opts.dirPieDer && !opts.poloDer) { const T = opts.torsionMax ?? 20;
      for (let it = 0; it < 4; it++) { const mu = ikR.medio.clone().sub(P.cadera_der).normalize(), pi = ikR.fin.clone().sub(ikR.medio).normalize();
        const fr = mu.clone().multiplyScalar(mu.dot(pi)).sub(pi).setY(0); if (fr.length() < 1e-3) break; fr.normalize();
        const ang = Math.atan2(dirPieR.clone().cross(fr).y, dirPieR.dot(fr)) * 180 / Math.PI, angC = Math.max(-T, Math.min(T, ang));
        if (Math.abs(ang - angC) < 0.3) break;
        const p2 = poloR.clone().applyAxisAngle(Y, (angC - ang) * D2R); if (p2.dot(fpR) < 0.2) break; // sin voltear la rodilla (nunca más de ≈78° del frente de la FK)
        poloR = p2; ikR = dosSegmentos(P.cadera_der, objR, DIM.muslo, DIM.pierna, poloR); } }
    P.rodilla_der = ikR.medio; P.tobillo_der = ikR.fin;
    const musE = P.rodilla_der.clone().sub(P.cadera_der).normalize();
    const loc = musE.clone().applyQuaternion(qP.clone().invert()); // muslo en el marco de la pelvis: (−sen a, −cos a cos f, cos a sen f)
    M.efectivo = { rodilla_der_flex: 180 - P.cadera_der.clone().sub(P.rodilla_der).angleTo(P.tobillo_der.clone().sub(P.rodilla_der)) * 180 / Math.PI,
      cadera_der_flex: Math.atan2(loc.z, -loc.y) * 180 / Math.PI, cadera_der_abd: Math.asin(Math.max(-1, Math.min(1, -loc.x))) * 180 / Math.PI };
    // v0.7: rotación efectiva de la cadera (+ externa): ángulo, alrededor del muslo, entre el «frente» de referencia del muslo
    // (Z tras flexión y abducción efectivas, misma secuencia que la FK) y el frente real de la rodilla (plano muslo–pierna)
    { const ef = M.efectivo; const qE = qP.clone().multiply(rx(-ef.cadera_der_flex)).multiply(rz(-ef.cadera_der_abd));
      const ref = Z.clone().applyQuaternion(qE); ref.addScaledVector(musE, -ref.dot(musE)).normalize();
      const pierE = P.tobillo_der.clone().sub(P.rodilla_der).normalize(); const ck = Math.cos(ef.rodilla_der_flex * D2R);
      let fE = musE.clone().multiplyScalar(ck).sub(pierE); if (fE.length() < 0.05) fE = poloR.clone(); fE.addScaledVector(musE, -fE.dot(musE)).normalize();
      ef.cadera_der_rot = Math.atan2(ref.clone().cross(fE).dot(musE), ref.dot(fE)) * 180 / Math.PI;
      // torsión implícita rodilla–pie (no modelada: rotación tibial + subastragalina): frente de la rodilla vs. dirección del pie, en planta
      const fh = fE.clone().setY(0); M.torsionPie = fh.length() > 1e-3 ? Math.atan2(fh.clone().normalize().cross(dirPieR).y, fh.normalize().dot(dirPieR)) * 180 / Math.PI : 0; }
    M.piernaDer = { muslo: musE, frente: fpR.clone().addScaledVector(musE, -fpR.dot(musE)).normalize(), pierna: P.tobillo_der.clone().sub(P.rodilla_der).normalize() };
  }
  M.talonDer = g("talon_der"); M.avancePelvis = av; M.pivoteDer = pivote.clone();

  // Pie derecho (talón y punta siguen el giro sobre los metatarsianos)
  P.talon_der = enPie(-piv - 0.05, 0.015);
  P.pie_der = enPie(DIM.pie - 0.05 - piv, 0.02);

  // Pierna izquierda: IK de dos segmentos hacia su marca (ILUSTRATIVO)
  const objL = new Vector3(...pies.izq).setY(DIM.tobilloAltura + (opts.antepieIzq || 0)); // antepiéIzq (m): talón izquierdo elevado (ilustrativo)
  M.objetivoPieIzq = objL.clone();
  const polo = opts.poloIzq ? opts.poloIzq.clone() : Z.clone().applyQuaternion(qP).add(new Vector3(0.3, 0, 0)).normalize(); // v1.0: polo detectado
  M.excesoIzq = P.cadera_izq.distanceTo(objL) - (DIM.muslo + DIM.pierna) * 0.999;
  const ik = dosSegmentos(P.cadera_izq, objL, DIM.muslo, DIM.pierna, polo);
  P.rodilla_izq = ik.medio; P.tobillo_izq = ik.fin;
  const musL = P.rodilla_izq.clone().sub(P.cadera_izq).normalize();
  const pierL = P.tobillo_izq.clone().sub(P.rodilla_izq).normalize();
  const fpL = polo.clone().addScaledVector(musL, -polo.dot(musL)).normalize();
  M.piernaIzq = { muslo: musL, frente: fpL, pierna: pierL };
  pieDe(P, "izq", horiz(new Vector3(Math.sin(20 * D2R), 0, Math.cos(20 * D2R)), Z), (opts.antepieIzq || 0) * 1.4);

  // Tronco y cabeza
  P.cuello = Pc.clone().add(new Vector3(0, DIM.tronco, 0).applyQuaternion(qT));
  P.hombro_der = P.cuello.clone().add(new Vector3(-DIM.hombroMedio, -DIM.hombroBaja, 0).applyQuaternion(qT));
  P.hombro_izq = P.cuello.clone().add(new Vector3(DIM.hombroMedio, -DIM.hombroBaja, 0).applyQuaternion(qT));
  const cab = P.cuello.clone().add(new Vector3(0, DIM.cuello, 0.02).applyQuaternion(qT));
  P.centro_cabeza = cab;
  let mir = Z.clone().applyQuaternion(qT);
  if (opts.mirar) { const m = opts.mirar.clone().sub(cab); if (m.length() > 0.05) mir = m.normalize(); }
  // limitar la mirada a ±110° del tronco en horizontal
  const lado = mir.clone().cross(Y).normalize(); // derecha de la cabeza
  P.nariz = cab.clone().addScaledVector(mir, 0.10);
  P.ojo_der = cab.clone().addScaledVector(mir, 0.085).addScaledVector(lado, 0.032).addScaledVector(Y, 0.03);
  P.ojo_izq = cab.clone().addScaledVector(mir, 0.085).addScaledVector(lado, -0.032).addScaledVector(Y, 0.03);
  P.ojo_der_int = P.ojo_der.clone().lerp(P.nariz, 0.3); P.ojo_der_ext = P.ojo_der.clone().addScaledVector(lado, 0.015);
  P.ojo_izq_int = P.ojo_izq.clone().lerp(P.nariz, 0.3); P.ojo_izq_ext = P.ojo_izq.clone().addScaledVector(lado, -0.015);
  P.oreja_der = cab.clone().addScaledVector(lado, 0.075); P.oreja_izq = cab.clone().addScaledVector(lado, -0.075);
  P.boca_der = P.nariz.clone().addScaledVector(Y, -0.045).addScaledVector(lado, 0.02);
  P.boca_izq = P.nariz.clone().addScaledVector(Y, -0.045).addScaledVector(lado, -0.02);
  M.mirada = mir;

  // Brazo derecho (datos de Pedro 2022 donde existen)
  const brazo = (lado, flex, abd, rotInt, codo) => {
    const s = lado === "der" ? -1 : 1;
    const qA = qT.clone().multiply(rx(-flex)).multiply(rz(s * abd));
    const h = new Vector3(0, -1, 0).applyQuaternion(qA);
    let f = Z.clone().applyQuaternion(qA);
    f = rot(f, h, s * rotInt); // interna (+): antebrazo hacia la línea media
    const fa = h.clone().multiplyScalar(Math.cos(codo * D2R)).addScaledVector(f, Math.sin(codo * D2R));
    const palma0 = f.clone().cross(h).multiplyScalar(-s).normalize(); // palma hacia medial en neutro
    return { h, f, fa, palma0 };
  };
  const bR = brazo("der", g("hombro_der_flex"), g("hombro_der_abd"), g("hombro_der_rot"), g("codo_der_flex"));
  P.codo_der = P.hombro_der.clone().addScaledVector(bR.h, DIM.brazo);
  P.muneca_der = P.codo_der.clone().addScaledVector(bR.fa, DIM.antebrazo);
  const palma = rot(bR.palma0, bR.fa, -g("antebrazo_pron"));
  const w = g("muneca_der_ext") * D2R;
  const mano = bR.fa.clone().multiplyScalar(Math.cos(w)).addScaledVector(palma, -Math.sin(w));
  const palmaM = bR.fa.clone().multiplyScalar(Math.sin(w)).addScaledVector(palma, Math.cos(w));
  let pulgar = mano.clone().cross(palmaM).normalize();
  const dv = g("muneca_der_desv"); // v0.6: desviación radial (+) / cubital (−) de la muñeca, sin dato (ilustrativa)
  if (dv) { mano.applyQuaternion(eje(palmaM, -dv)); // signo comprobado: + lleva el índice hacia el pulgar (radial)
    pulgar = mano.clone().cross(palmaM).normalize(); }
  P.indice_der = P.muneca_der.clone().addScaledVector(mano, DIM.mano).addScaledVector(pulgar, 0.02);
  P.menique_der = P.muneca_der.clone().addScaledVector(mano, DIM.mano * 0.85).addScaledVector(pulgar, -0.03);
  P.pulgar_der = P.muneca_der.clone().addScaledVector(mano, 0.05).addScaledVector(pulgar, 0.045);
  M.brazoDer = { humero: bR.h, flexion: bR.f, antebrazo: bR.fa, palma, palmaMano: palmaM, mano, pulgar };

  // Raqueta (agarre ILUSTRATIVO: mango a 35° de la mano hacia el pulgar)
  const R = DIM.raqueta;
  const am = (opts.anguloMango ?? R.anguloMango) * D2R;
  const ejeR = mano.clone().multiplyScalar(Math.cos(am)).addScaledVector(pulgar, Math.sin(am)).normalize();
  let n0 = palmaM.clone().addScaledVector(ejeR, -palmaM.dot(ejeR)).normalize();
  if (opts.caraDorso) n0.negate(); // v0.9: reveses: se golpea con la cara del lado del dorso de la mano derecha (+ sigue siendo «cerrada»)
  const sgn = -Math.sign(ejeR.clone().cross(n0).y || 1);
  const normal = rot(n0, ejeR, sgn * g("raqueta_cara"));
  // v0.8: el eje del mango va 3 cm hacia la palma (antes pasaba por el centro de la mano): la mano lo cierra en vez de atravesarlo
  const agarre = P.muneca_der.clone().addScaledVector(mano, 0.055).addScaledVector(palmaM, R.palma ?? 0);
  const culata = agarre.clone().addScaledVector(ejeR, -R.agarre);
  const raq = {
    culata, agarre, eje: ejeR, normal, ancho: ejeR.clone().cross(normal).normalize(),
    centro: culata.clone().addScaledVector(ejeR, R.centroCabeza), punta: culata.clone().addScaledVector(ejeR, R.largo),
    cuello: culata.clone().addScaledVector(ejeR, R.centroCabeza - R.semiLargo),
  };

  if (opts.manoIzq) { manoIzqEnMango(P, M, raq, palmaM, qT, opts.manoIzq); return { P, M, raqueta: raq }; }
  // Brazo izquierdo (ILUSTRATIVO)
  const bL = brazo("izq", g("hombro_izq_flex"), g("hombro_izq_abd"), g("hombro_izq_rot", 10), g("codo_izq_flex"));
  P.codo_izq = P.hombro_izq.clone().addScaledVector(bL.h, DIM.brazo);
  P.muneca_izq = P.codo_izq.clone().addScaledVector(bL.fa, DIM.antebrazo);
  P.indice_izq = P.muneca_izq.clone().addScaledVector(bL.fa, DIM.mano);
  P.menique_izq = P.indice_izq.clone().addScaledVector(bL.palma0, -0.02).addScaledVector(Y, -0.01);
  P.pulgar_izq = P.muneca_izq.clone().addScaledVector(bL.fa, 0.05).addScaledVector(bL.h.clone().cross(bL.fa).normalize(), 0.03);
  M.brazoIzq = { humero: bL.h, flexion: bL.f, antebrazo: bL.fa, palma: bL.palma0 };

  return { P, M, raqueta: raq };
}

/** v0.9 (revés a dos manos): la mano izquierda agarra el mango por encima de la derecha. Su palma mira al lado contrario que la
 *  derecha (−palma derecha) y su eje forma con el mango el mismo ángulo que en la derecha, en espejo. El brazo izquierdo se
 *  resuelve por IK de dos segmentos (hombro → codo → muñeca) con el codo hacia abajo y afuera. GEOMETRÍA ILUSTRATIVA (sin dato). */
function manoIzqEnMango(P, M, raq, palmaM, qT, o) {
  const e = raq.eje.clone().normalize(), sobre = o.sobreMango ?? 0.09, am = (o.anguloMango ?? 5) * D2R;
  const G = raq.agarre.clone().addScaledVector(e, sobre); // punto del eje del mango bajo la palma izquierda
  const pal = palmaM.clone().negate(); pal.addScaledVector(e, -pal.dot(e)).normalize(); // de la mano izquierda hacia el mango
  // eje de la mano (muñeca → dedos), ⊥ a la palma: el que cumple e ≈ cos(am)·mano + sen(am)·(palma × mano) (pulgar hacia la cabeza)
  const e0 = e.clone().addScaledVector(pal, -e.dot(pal)).normalize(); let mano = null, mejor = -2;
  for (const sg of [1, -1]) { const m = rot(e0, pal, sg * am * 180 / Math.PI); const pu = pal.clone().cross(m).normalize(); const c = m.clone().multiplyScalar(Math.cos(am)).addScaledVector(pu, Math.sin(am)).dot(e0); if (c > mejor) { mejor = c; mano = m; } }
  const pulgar = pal.clone().cross(mano).normalize();
  const centro = G.clone().addScaledVector(pal, -(DIM.raqueta.palma ?? 0.03)); // centro de la mano (el mango queda 3 cm hacia la palma)
  const objW = centro.clone().addScaledVector(mano, -0.055);
  const afuera = new Vector3(1, 0, 0).applyQuaternion(qT); const polo = new Vector3(0, -1, 0).addScaledVector(afuera, 0.6).normalize();
  const ik = dosSegmentos(P.hombro_izq, objW, DIM.brazo, DIM.antebrazo, polo);
  P.codo_izq = ik.medio; P.muneca_izq = ik.fin;
  M.errorManoIzq = ik.fin.distanceTo(objW); // > 0 si el brazo no llega al mango
  const h = P.codo_izq.clone().sub(P.hombro_izq).normalize(), fa = P.muneca_izq.clone().sub(P.codo_izq).normalize();
  let f = fa.clone().addScaledVector(h, -fa.dot(h)); f = f.length() > 1e-3 ? f.normalize() : polo.clone().negate().addScaledVector(h, polo.dot(h)).normalize();
  const palmaAnt = pal.clone().addScaledVector(fa, -pal.dot(fa)).normalize();
  P.indice_izq = P.muneca_izq.clone().addScaledVector(mano, DIM.mano);
  P.menique_izq = P.muneca_izq.clone().addScaledVector(mano, DIM.mano * 0.85).addScaledVector(pulgar, -0.03);
  P.pulgar_izq = P.muneca_izq.clone().addScaledVector(mano, 0.05).addScaledVector(pulgar, 0.045);
  M.brazoIzq = { humero: h, flexion: f, antebrazo: fa, palma: palmaAnt, palmaMano: pal, mano, pulgar, agarra: true, puntoMango: G };
}

function horiz(v, porDefecto) { const h = v.clone().setY(0); return h.length() > 1e-3 ? h.normalize() : porDefecto.clone().setY(0).normalize(); }
function pieDe(P, lado, dir, talonArriba = 0) {
  const t = P["tobillo_" + lado];
  P["talon_" + lado] = t.clone().addScaledVector(dir, -0.05).setY(0.015 + talonArriba);
  P["pie_" + lado] = t.clone().addScaledVector(dir, DIM.pie - 0.05).setY(0.02);
}
function dosSegmentos(a, objetivo, l1, l2, polo) {
  const v = objetivo.clone().sub(a); let d = v.length(); const u = v.normalize();
  d = Math.min(d, (l1 + l2) * 0.999); d = Math.max(d, Math.abs(l1 - l2) + 1e-3);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const w = polo.clone().addScaledVector(u, -polo.dot(u)).normalize();
  const medio = a.clone().addScaledVector(u, x).addScaledVector(w, hgt);
  return { medio, fin: a.clone().addScaledVector(u, d) };
}

/** Convierte un resultado de cinemática a lista de 33 landmarks [x,y,z] (orden MediaPipe, sistema bio3d). */
export function aLandmarks(P) { return MP_NOMBRES.map((n) => (P[n] ? [P[n].x, P[n].y, P[n].z] : null)); }
export function desdeLandmarks(lm) {
  const P = {};
  MP_NOMBRES.forEach((n, i) => { const v = lm[i]; if (v) P[n] = new Vector3(v[0], v[1], v[2]); });
  if (P.cadera_der && P.cadera_izq) P.centro_pelvis = P.cadera_der.clone().add(P.cadera_izq).multiplyScalar(0.5);
  return P;
}
