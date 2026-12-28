# Assets AAA2 — licencias y procedencia (2026-12-28)

Ningún asset nuevo de terceros. Todo es **derivado de material ya publicado
en el repo** (procedencia verificada en `../repo/LICENSES.md` y
`../assets-aaa/LICENSES.md`) o **obra propia** de esta ronda. Repo público:
solo CC0 verificable, coste cero.

## Derivados de modelos ya publicados (modificación permitida por su licencia)

| Salida | Origen | Licencia del origen |
|---|---|---|
| hana_*.glb (13 + 2 LOD) | Hanamori Village Kit de BennyTheHeal (`assets/hanamori/*.glb.b64`) | CC0 1.0 (texto en página y en el zip, verificado 2026-12-26 en repo/LICENSES.md) |
| SakuraTree_1/3, Pine_1, CommonTree_3, Bush_Common_Flowers, Rock_Medium_1/2 (+2 LOD) | Stylized Nature MegaKit de Quaternius (`assets/nature/`) | CC0 en su versión publicada; packs nuevos QAL no usados |
| oni, esqueleto, goblin, mago, lobo, zorro, slime, slime-rosa, yuna, ren, goro | Quaternius vía Poly Pizza, CC0 1.0 verificado por modelo (URLs y SHA en repo/LICENSES.md) | CC0 1.0 |
| barca-vela, zorro-estatua, columna, pedestal, arco, antorcha, hoguera2 y demás props Quaternius/KayKit ya publicados | Poly Pizza / packs ya en `assets/mundo/` (detalle por modelo en repo/LICENSES.md) | CC0 1.0 por modelo |
| bambu, cristal-grande, faroles KayKit, cartel, seta, valla, muelle, caldero, foso-fuego, mineral, puerta-arco | Props ya publicados en `assets/mundo/` | Según repo/LICENSES.md |

Modificaciones: bevel, suavizado por ángulo, UV cúbica donde faltaba,
materiales PBR, AO horneado a vertex colors, decimación LOD, cuantización
KHR_mesh_quantization. En rigados: solo factores de material en el JSON;
geometría, rig y animaciones sin tocar.

## Texturas PBR aplicadas (ya publicadas, CC0)

- Sets ambientCG 512 px ya en `babylon/assets/`: PavingStones128 (adoquín),
  Rock051 (roca), Planks037A (tablones), RoofingTiles013A (teja normal/
  roughness). ambientCG = CC0 1.0 (https://ambientcg.com/license).
- Texturas Poly Haven ya publicadas: rough_wood (tex-madera),
  rustic_stone_wall (tex-muro), cliff_side (tex-acantilado).
  Poly Haven = CC0 (https://polyhaven.com/license).
- Variantes tintadas a 256 px y normales a 128 px generadas en local desde
  esos sets (derivado CC0). Hojas/corteza de árboles: textura original del
  modelo, realzada (saturación/contraste) y reducida a ≤256 px.

## Obra propia (CC0 por esta entrega)

- `katana-jugador.glb`: modelada desde cero en Blender
  (`scripts/katana.py`), textura de rombos del tsuka dibujada en local.
- Textura noren `crest-red` (flor de sakura dibujada en local) aplicada a
  hana_dojo/shrine/tea_house/market_stall.
- Scripts en `scripts/` (mejorar.py, parche-rigados.py, katana.py, post.py,
  capturas.py): obra propia.

## Excluido (como en assets-aaa)

Quaternius packs nuevos (QAL), Mixamo, arquitectura japonesa «CC0» de
Mint/Voyager/3DAssets.dev sin procedencia verificable, árboles
fotogramétricos Poly Haven por presupuesto móvil. Nada descargado en esta
ronda: cero fuentes nuevas que verificar.
