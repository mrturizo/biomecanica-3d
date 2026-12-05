# Formato de golpe `bio3d-golpe/1`

Cada movimiento (drive, revés, volea, remate, tiro de fútbol, swing de béisbol…) es **un JSON** en `datos/golpes/`.
`herramientas/construir.mjs` embebe todos los JSON de esa carpeta y aparecen solos en el selector «Golpe».
También se puede abrir un JSON suelto con el botón **Cargar golpe…** sin reconstruir nada.

El drive (`tenis_drive.json`) se genera con `herramientas/generar_datos.py`, que lee las cifras directo de la tabla de
Biomecánica (`angulos_referencia.json`) para no copiar números a mano.

## Estructura

```jsonc
{
  "formato": "bio3d-golpe/1",
  "id": "tenis_drive_diestro",            // único
  "deporte": "tenis", "nombre": "Drive (derecha) · jugador diestro", "lado": "derecho",
  "tabla_referencia": "datos/referencias/tenis_drive_refs.json", // {meta, fuentes, filas:{id_fila: fila}}
  "t_inicio": -0.90, "t_fin": 0.45,       // segundos respecto al evento principal (impacto = 0)
  "fases": [ { "id", "nombre", "t0", "t1", "color", "kf": "keyframe al que salta el botón",
               "col_musculos": 0,          // columna de niveles musculares que usa esta fase
               "explicacion": "texto simple", "organos": ["…"] } ],
  "keyframes": [ { "id": "impacto", "nombre": "Impacto", "t": 0.0,
                   "pose": { "<dof>": [valor, origen, nota?] } } ],
  "variantes": { "<grupo>": [ { "id", "nombre", "por_defecto"?,
                   "poses": { "<keyframe_id>": { "<dof>": [valor, origen, nota?] } },   // sobrescribe DOF
                   "restricciones": [ { "tipo": "trayectoria_raqueta", "grados": 40, "ref": "id_fila" } ],
                   "pies": { "der": [[x,y,z], "ilustrativo"], "izq": [...] },          // apoyo (estancias)
                   "frs": {...}, "bola": {...}, "aviso": "…" } ] },
  "musculos": { "niveles_texto": {...}, "lista": [ { "id", "nombre", "fuente", "niveles": [prep, aceleración, terminación] } ] },
  "cadena_cinetica": { "picos_velocidad_lineal": [...], "eventos": [...], "contribuciones": {...} },
  "fuerzas": {...},
  "angulos": [ { "id", "nombre", "dof", "geom", "articulacion", "en_3d"?, "conv",
                 "refs": [ { "evento": "keyframe_id", "fila": "id_fila" | "@grupo:clave", "signo"?: -1, "valor"? } ] } ],
  "calibracion_modelo": { "hombro_der_rot_offset": 30, "angulo_mango": 5, "nota": "…" },
  "sin_dato": ["lista de lo que no tiene dato verificado"]
}
```

### `origen` de cada valor
| origen | significado | cómo se ve |
|---|---|---|
| id de fila de la tabla (p. ej. `codo_flexion_impacto`) | valor publicado (media) | verde, con cita y DOI |
| `"ilustrativo"` | pose plausible **sin dato verificado** | ámbar, rotulado «ilustrativo» |
| `"derivado"` | calculado de dos valores con fuente (la nota dice cómo) | verde, con nota |
| (automático) `ajustado` | el programa lo movió para cumplir una restricción con fuente | verde, con nota |

Entre keyframes la pose se interpola (PCHIP, sin sobrepasos) y se muestra como «interpolado».

### Grados de libertad (DOF) del modelo humano (grados)
`pelvis_yaw`, `tronco_yaw` (alineación de caderas / hombros respecto a la línea de fondo, 0 = de frente a la red, convención
Pedro 2022), `tronco_flex`, `tronco_incl`, `pelvis_tilt`, `cadera_der_flex`, `cadera_der_abd`, `cadera_der_rot` (externa +),
`rodilla_der_flex`, `hombro_der_flex`, `hombro_der_abd` (abducción +), `hombro_der_rot` (interna +), `codo_der_flex`,
`antebrazo_pron`, `muneca_der_ext` (extensión +), `hombro_izq_flex`, `hombro_izq_abd`, `codo_izq_flex`, `raqueta_cara` (cerrada +).
La pierna izquierda se resuelve con IK hacia la marca del pie. Para otros deportes se añaden DOF en `src/esqueleto.js`
(p. ej. `rodilla_izq_flex` para una patada) y se usan igual en el JSON.

### Para un golpe nuevo (revés, volea, remate, fútbol, béisbol)
1. Copia `tenis_drive.json`, cambia `id`, `nombre`, `fases` y `keyframes`.
2. Pon cada valor con su fila de referencia o `"ilustrativo"`. Si el golpe es zurdo o a dos manos, ajusta `lado` y los DOF del brazo izquierdo.
3. Si la tabla de referencia es otra, apunta `tabla_referencia` a su JSON (mismo formato que `tenis_drive_refs.json`).
4. `node herramientas/construir.mjs` y abre `index.html`.

## Novedades de la v0.2 (siguen siendo `bio3d-golpe/1`, todo opcional)
- `restricciones`: lista de `{tipo:"angulo_geom", kf, geom, dof, grados, ref}`. El programa mueve `dof` en el cuadro clave `kf`
  hasta que el ángulo geométrico `geom` (ver `src/angulos.js`, p. ej. `flex_cadera_der`, `elev_humero_der`) valga `grados`.
- `objetivos_ik.rodilla_izq`: `{fin_backswing: valor, impacto: valor}`. Se usan para colocar la marca del pie izquierdo (fija en el suelo).
- `variantes.estancia[i]`: `punto_delante_pie: true` (en esa estancia se ajusta el punto de impacto delante del pie adelantado) y
  `lateral: {ref, cm, de}` (distancia lateral bola–punta del pie izquierdo de referencia).
- `variantes.direccion`: `{id, nombre, delante_extra_m, bola_dir_grados, ref_extra?, nota?}` (cruzado/paralelo).
- `variantes.efecto[i].aviso` y `variantes.estancia[i].aviso`: texto que se muestra en pantalla.
- En `angulos[i]`: `dof: "@geom"` (el valor es el ángulo geométrico `geom`; `dof_origen` dice de qué DOF sale su origen, `"@ik"` = de la IK,
  `origen_fijo: "ilustrativo"` lo marca en ámbar), `dof: "@ninguno"` (solo referencia), `extras` (ids de filas que se muestran como
  «Otra fuente»), `rango_texto` (texto con citas), y en cada `refs[j]`: `rango: [min, max]`, `nota` y `fila_por_estancia`.

## Novedades de la v0.3 (siguen siendo `bio3d-golpe/1`, todo opcional)
- **DOF nuevos** (en cada keyframe; el programa los sobrescribe como `"derivado"`):
  `talon_der` (grados; el talón derecho sube pivotando 0,18 m delante del tobillo, la punta queda en el suelo) y
  `pelvis_avance` (m, +Z hacia la red; se traslada todo el cuerpo, incluido el pie derecho, que «se arrastra»).
- `talon_pelvis`: `{talon_grados:[min,max], avance_m:[min,max], texto, refs:[…], reparto:{keyframe: fracción}}`. `reparto` dice qué
  fracción del talón y del avance hay en cada cuadro clave (0 en el fin del backswing, 1 en el impacto).
- `objetivos_ik.rodilla_izq`: además de los valores, `tolerancia: {fin_backswing:[min,max], impacto:[min,max]}` y
  `no_aplica: {efecto:[…], estancia:[…]}` (ahí sale «sin dato verificado»).
- `variantes.estancia[i]`:
  - `ancho`: `{cm, de, ref, texto}` o `{min_cm, ilustrativo:true, ref, texto}` (separación entre pies).
  - `lateral`: `{ref, min, max, escala?, texto}` (distancia lateral bola–pie, en cm; `escala` = talla del maniquí / talla del estudio).
  - `altura`: `{min, max, ilustrativo, refs, texto, ajustar?:{kf, dof}}` (altura del impacto sobre la cadera, en cm). Con `ajustar` el
    programa mueve ese DOF ilustrativo hacia la ventana sin romper las duras.
  - `sin_objetivo_rodilla_izq: true`. El `punto_delante_pie` de la v0.2 se quitó.
- `variantes.direccion[i].pie_izq_dz` (m): diferencia relativa del pie izquierdo (paralelo +0,17 m); reemplaza a `delante_extra_m`.
- `variantes.empunadura[i].altura`: ventana de altura propia de esa empuñadura (mismo formato que en la estancia; tiene prioridad).
- `variantes.efecto[i].punto_impacto`: `{ref, m, min, max, ref2:{fuente, m, de, texto}}` (ventana en m, medida desde la punta del pie izquierdo).
- En `angulos[i].refs[j]`: `excluir: {efecto:[…], estancia:[…]}` (en esas variantes la referencia no se juzga).
- `cache_talon_pelvis`: lo añade `herramientas/construir.mjs` al golpe dentro de `datos/datos_embebidos.js` (no en el JSON). Clave `estancia|direccion|rod` (o `|sin` sin objetivo de rodilla);
  valor `{abd, rot, tf, ti, th, av, dz, dx}` = perillas blandas usadas, talón, avance, retroceso y corrimiento lateral del pie.
  Si falta (p. ej. un golpe cargado con «Cargar golpe…»), el programa lo calcula al vuelo (varios segundos).
- Jerarquía: duras (`restricciones`, pendiente y cara) → pies (`ancho`, `pie_izq_dz`) → talón + pelvis (rodilla izquierda) → blandas
  (`comprobarBlandas()` en `src/golpe.js`, estado verde / ámbar / rojo).

## Novedades de la v0.4 (siguen siendo `bio3d-golpe/1`, todo opcional)
- `pelvis_avance` ya no se usa (el esqueleto aún lo acepta): los pies son condiciones de contorno y no se arrastran.
- `apoyo`: `{alcance_pierna_m, bajar_pelvis_max_grados, paso_estrechar_m, intermedios?, texto}`. Reglas físicas del apoyo y de cuánto
  se puede bajar la pelvis o estrechar la estancia si la pierna izquierda no llega.
- `poblaciones`: `{id_fuente: "texto de la población"}` para las insignias.
- `restricciones[i].solo_estancia`: la restricción solo se aplica en esas estancias.
- `variantes.direccion[i].solo_estancia`: el `pie_izq_dz` solo se aplica en esas estancias.
- `variantes.estancia[i]`: `ancho` = `{cm, de, ref, poblacion, texto}` (comparación y objetivo de colocación) o `{sin_dato:true, texto}`;
  `lateral` = `{ref, min, max, escala, poblacion, texto}` o `{ref, cm, de, observado:[min,max], poblacion, texto}` (siempre comparación).
- `altura` (estancia o empuñadura): `{min, max, ilustrativo, poblacion, refs, texto}` o `{comparacion:true, valor, poblacion, refs, texto}`.
- En `angulos[i].refs[j]`: `solo_estancia`, `solo_efecto` (fuera de ellos la referencia es «comparación») e `ilustrativa: true`
  (la tolerancia es ilustrativa: fuera de ella se ve en ámbar, nunca en rojo).
- `cache_talon_pelvis` se eliminó.
- Estados de las comprobaciones (`Golpe.comprobarBlandas()`): `verde`, `rojo`, `comp` (insignia con `delta` y `poblacion`), `ambar`.

## Novedades de la v0.5 (siguen siendo `bio3d-golpe/1`, todo opcional)
- `variantes.estancia[i].conjunto_activo`: `{nombre, estudio_piernas, grupo, aviso?, comparacion_efecto?, texto_comparacion?, objetivos:[…]}`.
  Cada objetivo es una de estas formas:
  - `{id, nombre, kf, tipo:"dof"|"geom"|"ik", dof?, geom?, media, de, tope?, fila, poblacion, nota?}`: fila con DE que el
    optimizador Σz² mueve hasta ±1 DE. `tope` es el límite superior si difiere de media + DE.
  - `{…, rango:[min,max], limite?:[lo,hi], sin_de:true}`: ámbar entre mínimo y máximo; `limite` es hasta dónde puede llegar el
    optimizador.
  - `{…, libre:[−a,+b], sin_de:true}`: ilustrativo, solo regularizado hacia su valor inicial.
  `tipo:"geom"` mide la z en el ángulo geométrico (p. ej. `flex_cadera_der`, tronco–muslo) moviendo el DOF; `tipo:"ik"` solo
  aporta su z (rodilla izquierda).
- `restricciones[i]` de tipo `trayectoria_raqueta`: `objetivo:true` e `insignia` (texto de la fuente sin DE).
- `variantes.empunadura[i]`:
  - `de_refs:{dof: DE}` (DE de la referencia de ese DOF; la usa el codo de Elliott Gm para moverse ±1 DE);
  - `tren_superior`;
  - `extras_sin_de:[{id, fila, valor, geom?, nombre}]`.
- `altura`: `{objetivo_min, comparacion_max?, poblacion, poblacion_max?, texto, texto_max?, refs}` (≥ objetivo sin DE + insignia de
  comparación) o `{objetivo_aprox, poblacion, texto, refs}`.
- En `angulos[i].refs[j]`:
  - `de` y `grupo` (DE explícita, p. ej. del grupo Gm de Elliott 1989b);
  - `si:{estancia|efecto|empunadura:[…]}` (la referencia solo existe en esas variantes);
  - `comp_si:{…}` (en esas variantes la referencia es de otro estudio → violeta).
- `apoyo.bajar_pelvis_max_grados` se eliminó (ya no hay tope ilustrativo). `objetivos_ik.rodilla_izq.tolerancia` se eliminó: la
  rodilla izquierda entra con su z en el Σz².
- Estados de `Golpe.comprobarBlandas()`: `verde`, `ambar`, `rojo` (por |z|, con `z`, `media`, `de`), `violeta` (otro estudio, con
  `delta` y `poblacion`) y `sinde` (objetivo sin DE, con `ref` y `delta`).
  - `Golpe.fisicas` = lista de restricciones físicas comprobadas.
  - `Golpe.talonPelvis` trae `items` (valor y z de cada fila del conjunto activo), `sumaZ2`, `estrechar` y `conjunto`.
- Clases de `calcularAngulos`: `z-verde`, `z-ambar`, `z-rojo`, `violeta`, `sinde`, `ilus`, `interp` y `con-fuente`, más `z` y `juzgado`.

## Novedades de la v0.6 (siguen siendo `bio3d-golpe/1`, todo opcional)
- `apoyo`: `margen_base_m` (margen de la pelvis respecto al borde de la base de apoyo), `limite_estrechar_m` (2 DE de Choi y Kim
  2005), `antepie_m` (antepié izquierdo ilustrativo).
- `conjunto_activo.objetivos[]`: `tipo` = `"geom"` (con `geom`, ángulo de `GEOM` sobre los puntos) o `"efectivo"` (con `clave`,
  ángulo efectivo de la IK de la pierna derecha: `rodilla_der_flex`, `cadera_der_flex`, `cadera_der_abd`); `max_animacion: true`
  compara con el máximo de toda la animación; `tope` = máximo + 1 DE (duro) y `tope_blando: true` lo vuelve penalización.
- `restricciones[]` de tipo `angulo_geom`: `solo_empunadura` y `dof2` (segundo DOF si el primero no basta).
- Referencias de ángulos: `no_si` (se omite con esas variantes), `usar_geom` (la z se calcula con el ángulo geométrico) y
  `max_animacion`.
- DOF nuevo `muneca_der_desv` (desviación de muñeca, + radial).
- `talon_pelvis.avance_m` se retiró; queda `texto_pelvis`.

## Novedades de la v0.7 (siguen siendo `bio3d-golpe/1`, todo opcional)
- `variantes.estancia[].martin_apoyo`: filas de la tabla 2 de Martin 2020 para esa estancia: `{id, nombre, fila, tipo: "max"|"min"|"rango",
  clave: "cadera_der_flex"|"cadera_der_abd"|"cadera_der_rot", media, de, poblacion}`. Se comparan con el modelo en la ventana de apoyo
  (inicio → impacto); después del impacto, gris. En ANS se muestran en violeta.
- `variantes.estancia[].apertura_pie`: `[grados, "ilustrativo", nota]`. Dirección del pie derecho respecto a la de la FK en el fin del
  backswing (+ = punta hacia la red, menos rotación externa de cadera).
- `apoyo`: `tobillo_der_max_m` (0,03; desplazamiento horizontal máx. del tobillo derecho del inicio al impacto), `torsion_rodilla_pie_max`
  (30°), `tronco_lateral_max` (15°), `tronco_flex_rango` ([−20, 30], rango del optimizador para la flexión propia del tronco en el
  backswing), `limite_estrechar_m` (0,112 = Choi 1 DE) y `roaas: {ext_max, abd_max, fila}` (límites pasivos, duros).
- `tronco_e89_bs: {media, de, fila, poblacion, texto}`: inclinación sagital de pista de Elliott 1989b en el fin del backswing.
- Variantes: `poses_solo_efecto` (lista de efectos en los que las `poses` de la variante se aplican) y `aviso_poses_solo_efecto`.
- Filas de `angulos[]`: `signo_modelo` (multiplica el DOF para mostrarlo; muñeca −1 → flexión +, extensión −).
- Referencias de `angulos[].refs[]`: `geom_signo` (signo del ángulo geométrico de `usar_geom`), `etiqueta` (nombre de la magnitud,
  p. ej. «ángulo incluido 3D (Elliott)»), `signo_dudoso` (siempre ámbar, nunca rojo). Si alguna referencia activa usa `usar_geom`, el
  valor mostrado en todos los instantes es ese ángulo (etiqueta y z de la misma magnitud).
- `restricciones[]` de tipo `angulo_geom`: `solo_efecto` (además de `solo_estancia` y `solo_empunadura`).
- Ángulos geométricos nuevos (`src/angulos.js`): `incl_sagital_pista` (atan2(v.z, v.y) del vector caderas→hombros; + hacia la red) e
  `incl_lateral_pista` (atan2(v.x, v.y); + hacia la izquierda del jugador).
- Objetivo nuevo del conjunto activo ANS: `trs_bs` (`tipo: "geom"`, `geom: "incl_sagital_pista"`).

