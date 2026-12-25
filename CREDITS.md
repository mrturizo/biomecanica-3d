# Créditos del cuerpo y del movimiento

## Maniquí

Universal Animation Library, variante Standard, de Quaternius.
Licencia **CC0 1.0 Universal**. El texto que venía en el zip está en `assets/modelos/License.txt`, al lado de `assets/modelos/UAL1_Standard.glb`.
Quaternius cambió la licencia de las descargas nuevas el 28 de agosto de 2026. Ese `License.txt` es el de esta copia y la deja en dominio público.

El archivo es `AnimationLibrary_Godot_Standard.glb`, de la carpeta Godot del zip publicado en https://opengameart.org/content/universal-animation-library.
La marcha, el trote y el sprint del visor son los clips `Walk_Loop`, `Jog_Fwd_Loop` y `Sprint_Loop` de ese GLB.

## Gestos de fútbol

CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, NSF EIA-0196217.
Se pueden copiar, modificar y redistribuir. La conversión a BVH es la de cgspeed, tomada de https://github.com/konyshevgmbh/cmu-mocap.

Tomas usadas en el visor:

| Gesto | Toma |
| --- | --- |
| Despeje / balón largo | 10_06 |
| Remate al arco | 11_01 |
| Tiro libre | 10_01 |
| Tiro penal | 10_02 |
| Centro, perfil natural | 10_05, espejada |
| Centro, perfil cambiado | 10_03, espejada |

La marcha sale de los clips de Quaternius. `09_01`, `35_01` y `10_04` ya no están en el repo: las dos primeras no movían al maniquí, y `10_04` es un remate de empeine, no un pase con el borde interno.
El pase con el borde interno, el saque de banda y los dos cabezazos no tienen una toma libre que encaje. Están armados sobre el maniquí y el visor los marca como aproximados. Se revisaron tomas de CMU de patada, salto y lanzamiento, y ninguna quedó como pase de borde interno, saque de banda o cabezazo.

No hay archivos de Mixamo ni de Bandai.
