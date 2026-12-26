# Licencias de assets (ruta C+A)

Todos los modelos de `assets/` son **CC0 1.0** (dominio público): se pueden
usar, modificar y redistribuir, también comercialmente y como archivos
sueltos en este repositorio público, sin crédito obligatorio. El crédito de
abajo es cortesía. Verificado el **2026-12-26**.

Nota de formato: los modelos se versionan como texto **base64**
(`assets/zeta.vrm.b64.part1 + zeta.vrm.b64.part2`, `assets/hanamori/*.glb.b64`,
`assets/nature/*.glb.b64`) porque el conector de publicación a GitHub solo
acepta archivos UTF-8 (≤16 MiB en total, sin binarios). Es el mismo
contenido CC0 codificado: `assets-ca.js` lo decodifica en el navegador
(fetch → atob → ArrayBuffer → GLTFLoader.parse). Los de naturaleza son GLB
autocontenidos convertidos desde los glTF originales, con su `.bin` y sus
texturas PNG embebidos.

CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/

## Protagonista — `assets/zeta.vrm.b64.part1 + zeta.vrm.b64.part2`

- Base: **HairSample_Male** de VRoid Studio (pixiv / VRoidプロジェクト),
  optimizado con `tools/optimizar-vrm.py` (texturas reducidas, thumbnail y
  morphs no usados fuera; skin, huesos humanoid y expresiones intactos).
- Descarga: OpenGameArt «VRoid Studio CC0 models»,
  https://opengameart.org/content/vroid-studio-cc0-models
  (zip: https://opengameart.org/sites/default/files/hairsample_male.zip)
- Prueba primaria: FAQ oficial de VRoid, sección «CC0 license models»
  (HairSample_Male figura expresamente en la lista CC0):
  https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use
- Metadatos embebidos en el propio archivo: `licenseName: "CC0"`,
  `author: "VRoidプロジェクト"`, redistribución/modificación/uso
  comercial/violencia permitidos, crédito innecesario.
- SHA-256 del original descargado:
  `4af2194f90ba846f3b13c00b50b14262419062d2171d17de922bcce2f89979c7`

## Aldea y props japoneses — `assets/hanamori/*.glb.b64`

- **Hanamori Village Kit** de **BennyTheHeal** («Made by Benny, with AI
  tools»), v1.0.0 (publicado 2026-11-27, actualizado 2026-12-04).
- Página primaria: https://elliottfhotmailfr.itch.io/hanamori-village-kit
- Texto en la página (verificado 2026-12-26): «Licence — CC0 1.0 (public
  domain): use it in any project, commercial or not, no credit required.»
- Texto dentro del zip descargado: «The models, textures, code, scenes and
  previews in this asset pack are dedicated to the public domain under
  CC0 1.0 Universal. Commercial use, modification and redistribution are
  permitted. Attribution is appreciated and optional.» El manifiesto del
  pack declara `"license": "CC0-1.0"`.
- Zip descargado: `hanamori-village-kit-hanamori-village-kit.zip`
  (15.675.791 B, SHA-256
  `540dd514f21c0ceaa1aef89266d2afed3d2121786369f76938fef6a248b602c7`),
  descarga gratuita «pay what you want» a 0 €.
- Aquí solo se versiona el subconjunto usado (24 GLB de los 44 del pack).

## Naturaleza — `assets/nature/*.glb.b64`

- **Stylized Nature MegaKit [Standard]** de **Quaternius**.
- Página primaria: https://quaternius.itch.io/stylized-nature-megakit
  («Free to use in personal, educational and commercial projects. (CC0
  License)», verificado 2026-12-26).
- Texto en el zip original (`License_Standard.txt`): «License: CC0 1.0
  Universal (CC0 1.0) Public Domain Dedication
  https://creativecommons.org/publicdomain/zero/1.0/»
- Nota: Quaternius cambió packs *nuevos* a licencia QAL (sin
  redistribución de archivos sueltos); este pack clásico declara CC0 en
  itch.io y en el propio zip. Esta es la prueba fechada.
- `SakuraTree_1.glb.b64` / `SakuraTree_3.glb.b64` son variantes propias de
  `CommonTree_1/3` con la textura de hojas recoloreada a rosa
  (recoloreado propio de `Leaves_NormalTree_C.png`, embebida en el GLB).

## Propio

- `assets-ca.js`, `tools/optimizar-vrm.py` y los props procedurales
  (zanpakuto, sombrero, cola) son código/modelado propio del proyecto.
