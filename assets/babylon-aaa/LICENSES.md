# Assets AAA — licencias (verificado 2026-12-28)

Todos los modelos proceden de **Poly Haven** y son **CC0 1.0 Universal**
(dominio público: uso comercial, redistribución en repo público y modificación
permitidos, sin atribución obligatoria; se acredita por trazabilidad).

- Licencia oficial de la fuente: https://polyhaven.com/license
  («Our assets are all licensed as CC0» — HDRIs, texturas y modelos 3D).
- Texto CC0: https://creativecommons.org/publicdomain/zero/1.0/
- Descarga vía API oficial (https://api.polyhaven.com), variante glTF 1k,
  optimizados localmente: decimación (Blender 4.5), texturas a 512 px
  (farol a 256 px), weld + cuantización KHR_mesh_quantization
  (gltf-transform), PNG alfa cuantizado. Sin Draco/meshopt: Babylon los carga
  sin decodificadores extra.

| Archivo | Asset Poly Haven | Autor(es) | Fuente | Modificación |
|---|---|---|---|---|
| roca-musgo.glb / roca-musgo-lod1.glb | Rock Moss Set 01 | Kless Gyzen | https://polyhaven.com/a/rock_moss_set_01 | Decimado 63.127→11.993 tris (LOD1: 2.995) |
| roca-grande.glb | Boulder 01 | Rico Cilliers | https://polyhaven.com/a/boulder_01 | Decimado/simplificado 66.122→13.793 tris |
| estatua-gotica.glb / estatua-gotica-lod1.glb | Gothic Statue | Benny Weimer | https://polyhaven.com/a/gothic_statue | Decimado 27.739→16.000 tris (LOD1: 3.999) |
| barril-vino.glb | Wine Barrel 01 | James Ray Cock | https://polyhaven.com/a/wine_barrel_01 | Decimado 10.820→5.998 tris |
| caja-madera.glb | Wooden Crate 02 | James Ray Cock, Jurita Burger | https://polyhaven.com/a/wooden_crate_02 | Solo texturas/cuantización (5.176 tris) |
| katana-antigua.glb | Antique Katana 01 | Tal Swicegood | https://polyhaven.com/a/antique_katana_01 | Solo texturas/cuantización (6.670 tris) |
| soporte-katana.glb | Katana Stand 01 | Rico Cilliers | https://polyhaven.com/a/katana_stand_01 | Solo texturas/cuantización (3.780 tris) |
| farol-madera.glb | Wooden Lantern 01 | James Ray Cock | https://polyhaven.com/a/wooden_lantern_01 | Texturas 256 px (8.321 tris) |
| helecho.glb | Fern 02 | Rob Tuytel, Rico Cilliers | https://polyhaven.com/a/fern_02 | Solo texturas/cuantización (6.232 tris) |
| cofre-tesoro.glb | Treasure Chest | Rico Cilliers | https://polyhaven.com/a/treasure_chest | Decimado 103.330→9.997 tris |
| puerta-castillo.glb | Large Castle Door | Tina | https://polyhaven.com/a/large_castle_door | Decimado 12.640→9.999 tris |
| arbusto-sakura.glb | Shrub 02 | Rico Cilliers | https://polyhaven.com/a/shrub_02 | Decimado 27.254→7.997 tris + recoloreado del follaje verde→rosa sakura (derivado CC0) |

## Descartado por licencia/procedencia (no incluido)
- Arquitectura japonesa «CC0» de Mint / Voyager / 3DAssets.dev: modelos
  generados recientemente sin procedencia verificable; no son fuente
  preferente ni CC0 probado al nivel exigido para repo público. Fuera.
- Quaternius (licencia QAL) y Mixamo: excluidos por instrucción.
- Árboles Poly Haven (jacaranda_tree, pine_tree_01, fir_tree_01,
  tree_small_02, island_tree_*): CC0 reales, pero binarios de 39–251 MB
  (millones de tris, grado cine); inviables en móvil incluso decimando.
  Fuera por presupuesto, no por licencia.
