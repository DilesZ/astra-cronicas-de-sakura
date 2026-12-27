# Licencias de assets (ruta C+A)

Todos los modelos de `assets/` son **CC0 1.0** (dominio público): se pueden
usar, modificar y redistribuir, también comercialmente y como archivos
sueltos en este repositorio público, sin crédito obligatorio. El crédito de
abajo es cortesía. Verificado el **2026-12-26**.

Nota de formato: los modelos se versionan como texto **base64**
(`assets/zeta.vrm.b64.part1 + zeta.vrm.b64.part2`, `assets/hanamori/*.glb.b64`,
`assets/nature/*.glb.b64`, `assets/personajes/*.b64`,
`assets/mundo/*.b64`) porque el conector de publicación a GitHub solo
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
- Aquí solo se versiona el subconjunto usado (36 GLB de los 44 del pack; 12 añadidos en la ronda 3).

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

## Personajes — `assets/personajes/*.glb.b64` (rondas 1-2, 2026-12-26)

Enemigos, jefes, NPCs y Kitsu: modelos **CC0 1.0** de **Quaternius**
descargados de Poly Pizza el 2026-12-26. La licencia se verificó
**por modelo** en su página de Poly Pizza («Public Domain (CC0)» /
`Licence: CC0 1.0` en los datos de la página); otros modelos del mismo
autor allí son CC-BY y se descartaron. CC0 permite uso comercial,
modificación y redistribución como archivos sueltos en este repo
público, sin crédito obligatorio; el crédito es cortesía.

Optimización propia aplicada a cada GLB (poda de clips a los usados,
diezmo de keyframes, cuantización de atributos, texturas ≤512):
el contenido sigue siendo el modelo CC0 modificado, permitido por CC0.
Viajan como texto base64 igual que el resto de assets.

- slime: «Slime» de Quaternius, CC0 1.0, https://poly.pizza/m/LyjSUKHKnh (GLB: https://static.poly.pizza/195565b4-842a-44e9-a59a-5ebb1d133255.glb). Original 174396 B, SHA-256 `21d9819032c8cf6e5cacd20ffb83c4bc781f65843f707b2a0dcc71ba6e75d75a`; optimizado 94312 B en `assets/personajes/slime.glb.b64`.
- slimePink: «Pink Slime» de Quaternius, CC0 1.0, https://poly.pizza/m/AyP8sQmDLh (GLB: https://static.poly.pizza/3ddbff73-430c-4ca0-bb25-11211683fbb9.glb). Original 62652 B, SHA-256 `34bb111a7931bb957f992e127d71fac321aaeea1bdcc7da56fa5aba55c83d783`; optimizado 36796 B en `assets/personajes/slime-rosa.glb.b64`.
- sombra: «Slime Enemy» de Quaternius, CC0 1.0, https://poly.pizza/m/eSLKTsbl7F (GLB: https://static.poly.pizza/93e6c3e3-75f8-441f-86d0-b223f7829005.glb). Original 159796 B, SHA-256 `1432712fb6a0734adbed0a13fea9d1f793908e6757dd0e4fd97f20aeb9021d6a`; optimizado 79632 B en `assets/personajes/slime-sombra.glb.b64`.
- espirituLago: «Ghost» de Quaternius, CC0 1.0, https://poly.pizza/m/Iip30bDHmu (GLB: https://static.poly.pizza/810f60a2-6e45-4c4e-a0d5-da91cd7288bd.glb). Original 203360 B, SHA-256 `4ed7656e2155d47b7d5fe08f31a7e764d79255f477d90040e4472552d7d5ac68`; optimizado 118112 B en `assets/personajes/fantasma-lago.glb.b64`.
- goblin: «Goblin» de Quaternius, CC0 1.0, https://poly.pizza/m/OdCOFSmEhl (GLB: https://static.poly.pizza/54e0fd61-6898-4b17-b039-8fa656d02954.glb). Original 215420 B, SHA-256 `189c34c4ae369d0e722f5555fc214fd6a3757f4babc71b864c3a5d686d3cae14`; optimizado 120048 B en `assets/personajes/goblin.glb.b64`.
- esqueleto: «Skeleton» de Quaternius, CC0 1.0, https://poly.pizza/m/wODZYCgX5Z (GLB: https://static.poly.pizza/b1ea7fcc-7d7f-4e93-aac5-507358399a7b.glb). Original 178460 B, SHA-256 `ccdc14bb5ebe996fff407081af7f13466e874c14498a6281a775382c5e55cc59`; optimizado 103548 B en `assets/personajes/esqueleto.glb.b64`.
- mage/cultista: «Wizard» de Quaternius, CC0 1.0, https://poly.pizza/m/o87Upt5uHX (GLB: https://static.poly.pizza/d206c071-7934-40eb-9091-35ebdf93c317.glb). Original 89464 B, SHA-256 `fb577146c7624e001222f0efaed6fb553b2fadff181f1a8d2585c3940a5d1a25`; optimizado 53204 B en `assets/personajes/mago.glb.b64`.
- wolf: «Wolf» de Quaternius, CC0 1.0, https://poly.pizza/m/P1gU3Qkr9r (GLB: https://static.poly.pizza/f1d12388-e39b-4157-b32a-646a1d089fc4.glb). Original 986712 B, SHA-256 `16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84`; optimizado 229500 B en `assets/personajes/lobo.glb.b64`.
- Kitsu: «Fox» de Quaternius, CC0 1.0, https://poly.pizza/m/Bc97C66HKi (GLB: https://static.poly.pizza/e18e86df-1692-48d8-ac6e-1e25ab4ad574.glb). Original 960228 B, SHA-256 `9917771e1414c46557b011cbaaee6de82a827605008227a364c3862f0be62ddc`; optimizado 222972 B en `assets/personajes/zorro.glb.b64`.
- arquero: «Hooded Adventurer» de Quaternius, CC0 1.0, https://poly.pizza/m/y9KWOVG21R (GLB: https://static.poly.pizza/3186b8e9-afd5-4d48-846c-b2b530cd23e2.glb). Original 1598564 B, SHA-256 `703d20f529f7bc46763c4abc59db7df636d1a018e74e348c53341b4a1083608b`; optimizado 560344 B en `assets/personajes/arquera.glb.b64`.
- Yuna: «Animated Woman» de Quaternius, CC0 1.0, https://poly.pizza/m/nIItLV9nxS (GLB: https://static.poly.pizza/46d6db5a-3c9f-4238-8cdf-8eb7194498dc.glb). Original 1491780 B, SHA-256 `a6522fe53d15de21130a957d1bf2b8a9a58d4e4e9a12af646645b667a9bb2d17`; optimizado 449008 B en `assets/personajes/yuna.glb.b64`.
- Ren: «Adventurer» de Quaternius, CC0 1.0, https://poly.pizza/m/5EGWBMpuXq (GLB: https://static.poly.pizza/bbe369ee-a686-42c7-adad-14356f5f2f15.glb). Original 1944116 B, SHA-256 `4a8639cd8eee9d8a150464edc25eb0536ced464790704a64e40c8620d99f66db`; optimizado 682804 B en `assets/personajes/ren.glb.b64`.
- Goro: «Worker» de Quaternius, CC0 1.0, https://poly.pizza/m/Yg2bQZO6Hj (GLB: https://static.poly.pizza/3a5f3056-ffe6-42eb-bd52-122afcbd22b2.glb). Original 1344928 B, SHA-256 `9c28614f465b7dc105f908c20c22fc045f4b07caf8c5ef0e9f8049eceb6dd38d`; optimizado 437824 B en `assets/personajes/goro.glb.b64`.
- boss Oni: «Demon» de Quaternius, CC0 1.0, https://poly.pizza/m/LnfIziKv4o (GLB: https://static.poly.pizza/46b52ba4-5d2a-4fc8-85cc-3e980f199141.glb). Original 485516 B, SHA-256 `7da854e1d43428b89b1afca0feca3f323b869b1d8ed7df74d17354260b607262`; optimizado 235140 B en `assets/personajes/oni.glb.b64`.
- guardian: «Giant» de Quaternius, CC0 1.0, https://poly.pizza/m/BldaiPtyJa (GLB: https://static.poly.pizza/260aff73-1409-4a45-9746-b078229d8cf3.glb). Original 245620 B, SHA-256 `09f2fc7a7d8e9504bea781df0730de0f9e479d04be10af134ae618a158f7abb1`; optimizado 137336 B en `assets/personajes/guardian.glb.b64`.

Variantes por tinte de material sobre el mismo modelo CC0: sombra
(Slime Enemy violeta), cultista (Wizard rojo oscuro), espíritu del
lago (Ghost azul translúcido), lobo espíritu (Wolf azulado), arquero
oscuro (Hooded Adventurer oscuro), Guardián (Giant piedra azulada),
Yuna/Ren/Goro (ropas recoloreadas). Props propios procedurales:
arco del arquero, martillo de Goro, bastón de Ren.

## Kaede — `assets/personajes/kaede.vrm.b64`

- Base: **HairSample_Female** de VRoid Studio (pixiv / VRoidプロジェクト),
  optimizado con `tools/optimizar-vrm.py` y cuantización de atributos
  (texturas ≤512, thumbnail y texturas solo-MToon a 1×1, morphs podados
  a los de las expresiones; skin, 54 huesos humanoid y expresiones
  intactos). Pelo recoloreado a plateado y ropa a verde azulado por
  material en `assets-ca.js`.
- Descarga: OpenGameArt «VRoid Studio CC0 models»,
  https://opengameart.org/content/vroid-studio-cc0-models
  (zip: https://opengameart.org/sites/default/files/hairsample_female.zip,
  14.314.392 B, SHA-256
  `e00fc6618d37e03c501025a34fe599a0f0c9a3d2260415c26b194197def5bbe4`;
  VRM original 17.954.972 B, SHA-256
  `d9ef39f04e54b3684d31a8db47efe4c2537b80f1bc15dedce3ae3d1d2acebda2`).
- Prueba primaria: FAQ oficial de VRoid, sección «CC0 license models»
  (HairSample_Female figura expresamente en la lista CC0):
  https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use
- Metadatos embebidos en el propio archivo: `licenseName: "CC0"`,
  `author: "VRoidプロジェクト"`, redistribución/modificación/uso
  comercial/violencia permitidos, crédito innecesario.
- Optimizado: 2.266.500 B.

## Mundo ronda 3 — `assets/mundo/*.glb.b64` (2026-12-26)

Templo, lago y props de las 4 zonas: modelos **CC0 1.0** descargados
de Poly Pizza el 2026-12-26, con la licencia verificada **por modelo**
en su página («Public Domain (CC0)» / `Licence: CC0 1.0`); los CC-BY
del mismo autor se descartaron. Optimización propia (cuantización de
atributos, texturas ≤512, fuera mapas normal/roughness): el contenido
sigue siendo el modelo CC0 modificado, permitido por CC0. El cofre se
partió en base/tapa para conservar la animación de apertura del juego.
Viajan como texto base64 igual que el resto de assets.

- cofre-base + cofre-tapa: «Chest Closed» de Quaternius, CC0 1.0, https://poly.pizza/m/AngpV0HxD8 (GLB: https://static.poly.pizza/0ae3f497-8628-4864-b5d4-e81ab14704f8.glb). Original 102544 B, SHA-256 `1e018baab333027683c867357180b25f4228b878116ce5a69220161543a2a057`.
- columna: «Column» de Quaternius, CC0 1.0, https://poly.pizza/m/wLubNpOTX4 (GLB: https://static.poly.pizza/5239f88f-e30b-452b-a19e-89745d580b1e.glb). Original 30328 B, SHA-256 `801df4da3026c50ae757195f49244d7b1c68b4860d3b816f5b5ae2a54b5bcc69`.
- pedestal: «Pedestal» de Quaternius, CC0 1.0, https://poly.pizza/m/wUeoDKnFBF (GLB: https://static.poly.pizza/cc5afa7b-86ed-44d0-9521-709ade03fda3.glb). Original 58380 B, SHA-256 `502b3644c09ecd77568aec90889bb7e801843e17d1fb45afe9de2a4abac4567b`.
- arco: «Arch Round» de Quaternius, CC0 1.0, https://poly.pizza/m/B9QABewqLv (GLB: https://static.poly.pizza/550d94ae-da60-4e00-a236-fa29541dceb5.glb). Original 103428 B, SHA-256 `1592d1c51a5a88334e9a18578624deb6f6e0a7f140b97878f6ed11567cedcfb6`.
- zorro-estatua: «Fox Statue» de Quaternius, CC0 1.0, https://poly.pizza/m/abxyXID5EA (GLB: https://static.poly.pizza/9a765c68-38b8-40a8-95a2-892b44ef8b46.glb). Original 65708 B, SHA-256 `62b22264c61ed4db1596dc9f1a8ffe68bca30dcbe86b23c31c17a2c7e2155acc`.
- barca-vela: «Sail Boat» de Quaternius, CC0 1.0, https://poly.pizza/m/BgSZXwmm7k (GLB: https://static.poly.pizza/b1d42c7e-152a-4d56-a754-cca000a5abad.glb). Original 58132 B, SHA-256 `dd0d959f66c058e2afcfc01227f80b83347b5105d324690596a0c0eb6e65fb95`.
- antorcha: «Torch» de Quaternius, CC0 1.0, https://poly.pizza/m/Gq38E7hFZw (GLB: https://static.poly.pizza/0dcdbabb-629d-4eee-af16-7c49f6ba6e5e.glb). Original 23492 B, SHA-256 `f6a8c78b5a79175df86e25fc9ba3b470101dc78529c05fe64d977c90b65610af`.
- hoguera2: «Bonfire» de Quaternius, CC0 1.0, https://poly.pizza/m/k1e0cOzi8A (GLB: https://static.poly.pizza/98f86943-7855-434a-a1b2-81a16f2e4b40.glb). Original 43676 B, SHA-256 `2d14eb6c59776a0f43fb3e3158793e2fad59b1360c150fc138e6f8216947462c`.
- barril: «Barrel» de Quaternius, CC0 1.0, https://poly.pizza/m/Eko3cjAMW9 (GLB: https://static.poly.pizza/bb7f786f-2204-4dac-afe8-4d47243a3ac2.glb). Original 39524 B, SHA-256 `56c23f93dbab96234d7d77a5bd39234dc56fe7cca4632ecc6ca5d7ae00a3b997`.
- caja: «Cube Crate» de Quaternius, CC0 1.0, https://poly.pizza/m/YAghI6GBls (GLB: https://static.poly.pizza/9b0c7d9b-344c-48d2-9a49-a59df0f4f838.glb). Original 12960 B, SHA-256 `e0c4c5946b53ba314ec6e22bdb5d3329e4a2f0950b3c477a88e0d456d85baea8`.
- cristal-grande: «Big Crystal» de Quaternius, CC0 1.0, https://poly.pizza/m/pf5lzmgr2J (GLB: https://static.poly.pizza/f2bbae6a-f84c-493e-8a39-7498e90fbd49.glb). Original 33576 B, SHA-256 `4188382ed26aa578b59ed1e18b3a29febfb246904484a1a08ed237ce1c7beb7f`.
- mineral: «Mineral» de Quaternius, CC0 1.0, https://poly.pizza/m/STixpWYaTd (GLB: https://static.poly.pizza/0440888a-3aa3-4d44-94cd-be2beec1ee7d.glb). Original 90384 B, SHA-256 `2765cb07df13fad9d8a8e2194dd8446bc7afe098ae18097e58ae1059a855f715`.
- farol-kay: «Lantern» de Kay Lousberg, CC0 1.0, https://poly.pizza/m/CtHBJ1ufeW (GLB: https://static.poly.pizza/ecbc7b04-09ca-4068-bb3c-4e5ce1163c9a.glb). Original 29616 B, SHA-256 `24ee9e4b9e280023cbbaf9ff6284e7ba51a07753f8d5ec8690ecc61dd156981d`.
- farol-poste: «Post Lantern» de Kay Lousberg, CC0 1.0, https://poly.pizza/m/ZSQ65S4lEu (GLB: https://static.poly.pizza/41095798-4ff6-4567-8654-026703a51f32.glb). Original 44024 B, SHA-256 `709608a21d2abd373521cec841e972bf84619de38195970bdb121be3f9824637`.
- farol-colgante: «Hanging Lantern» de Kay Lousberg, CC0 1.0, https://poly.pizza/m/3jzk3YShv1 (GLB: https://static.poly.pizza/31b8c80d-3607-4f84-a857-749419e4742e.glb). Original 36684 B, SHA-256 `7e85a7265542f682bd1b954ec7e525b3edf473edb7f40303e315c93cc39bcf61`.
- cartel: «Signpost» de Kenney, CC0 1.0, https://poly.pizza/m/3U2lj1gpeH (GLB: https://static.poly.pizza/e9da3a7a-a1c1-4f58-84f5-67e4277a0d01.glb). Original 6428 B, SHA-256 `22dfa49158f1912622190d4e3c46d40f320e77fe742994e5b1f2839c75163697`.
- muelle: «Dock» de Quaternius, CC0 1.0, https://poly.pizza/m/XViKoBh2UN (GLB: https://static.poly.pizza/fad3fcb3-d174-469b-9f1c-a3ab00d74fb9.glb). Original 18520 B, SHA-256 `77449f8e456eb817f2ab3f15db1a5ceba5736b800fc1ea22da70d0221eb4296b`.
- caldero: «Cauldron» de Quaternius, CC0 1.0, https://poly.pizza/m/QaWJOPa6Gt (GLB: https://static.poly.pizza/8c6e4cbc-300b-4e73-b898-3ef4d0ca5672.glb). Original 46712 B, SHA-256 `3166371d72e4a35ca8dcb004f7eb858bf31f855657e75c1fcf425628fc65caf2`.
- foso-fuego: «Fire Pit 1» de CircuitZ, CC0 1.0, https://poly.pizza/m/DsQslCOoz0 (GLB: https://static.poly.pizza/95b40dfb-ff6c-446b-a348-725d9b9846f8.glb). Original 75412 B, SHA-256 `c47dbb08b075ca000a8ef41462ac9a5ccadf83da4bbbfe6362d28c5fe74a0e87`.
- puerta-arco: «Arch Door» de Quaternius, CC0 1.0, https://poly.pizza/m/MVVMLXOfg1 (GLB: https://static.poly.pizza/3076f55a-92d2-4ba7-a286-3e062e3dcea8.glb). Original 65996 B, SHA-256 `a5fd5c90a77eae1385e679540582e239c90eed2c9504654eff2f8f193a148352`.
- bambu: «Bamboo» de Quaternius, CC0 1.0, https://poly.pizza/m/FUgtfvqgMx (GLB: https://static.poly.pizza/7f76e9d4-49f0-4582-8da9-8141d9756058.glb). Original 26484 B, SHA-256 `dd50a4430d8e6cd26832862c35c1fe6c238a7456c30e2aacea5c65e91a33fbea`.
- seta: «Mushroom» de Quaternius, CC0 1.0, https://poly.pizza/m/db1tjMhmiA (GLB: https://static.poly.pizza/c30dcc3b-c43d-4ce8-9b2d-6dd942b81fd7.glb). Original 10288 B, SHA-256 `bd77010f2d3844ec82b9f026e576f53b5b0e4abadf3ec7c5cbadef5864ac7e71`.
- yunque: «Workbench Anvil» de Kenney, CC0 1.0, https://poly.pizza/m/bY1pp3kAAb (GLB: https://static.poly.pizza/41562ffa-83c1-4980-9237-1e4f54efc800.glb). Original 20532 B, SHA-256 `d48d0eb692f26c3788f227703bc3a0bf19d19f087790f56841eded079bc7263b`.
- pozo: «Well» de Quaternius, CC0 1.0, https://poly.pizza/m/QlqncKYxXb (GLB: https://static.poly.pizza/0e044203-f62e-4dad-ad3e-c3cb6cb393ac.glb). Original 110340 B, SHA-256 `8e5158984421cfd8ec5040a318a2627911a6dcd7e4b43172bdd7d36f367ad3db`.
- valla: «Fence» de Quaternius, CC0 1.0, https://poly.pizza/m/e02PFKKhbr (GLB: https://static.poly.pizza/ee42b0f4-fbcd-425f-804e-02d791bc35f6.glb). Original 10616 B, SHA-256 `0c35f9fb6b9ff69501463834e3f6cf7d565979aa4caae19445344d87400c70c8`.
- valla-metal: «Metal Fence» de Quaternius, CC0 1.0, https://poly.pizza/m/qWKhREFj7H (GLB: https://static.poly.pizza/94d06743-b682-4a86-9bba-499c351282b7.glb). Original 89540 B, SHA-256 `9b14012a4d2bd7e0702f4823e33907a672e417d2288e82b2dfdb5671039117ba`.
- montanas: «Mountains» de Quaternius, CC0 1.0, https://poly.pizza/m/w9VBrh7Nz0 (GLB: https://static.poly.pizza/37567fee-ed12-4122-a1ae-ffe14b378739.glb). Original 154432 B, SHA-256 `48d973fc0c74acad75c995d508be05408af10611afc6d6f8096abdf3e0642ce7`.

- hierba: «Grass_Common_Tall» del Stylized Nature MegaKit de
  Quaternius (misma prueba CC0 de la sección Naturaleza), convertido
  de glTF a GLB autocontenido y optimizado.
- Piezas Hanamori añadidas en esta ronda (mismo pack y prueba CC0 de
  la sección Aldea): `hana_stepping_stones`, `hana_nobori`,
  `hana_notice_board`, `hana_katana_rack`, `hana_lantern_string`,
  `hana_shishi_odoshi`, `hana_bridge_8m`, `hana_fence_gate`,
  `hana_engawa_steps`, `hana_floor_engawa`, `hana_wall_shoji`,
  `hana_roof_gable_slate`.
- Los GLB de `assets/nature/` se re-optimizaron en esta ronda
  (texturas ≤512, opacas a JPEG, fuera normal maps): mismo contenido
  CC0, menos peso.

## Texturas ronda 3 — `assets/mundo/tex-*.jpg.b64` (2026-12-26)

Texturas **CC0 1.0** de **Poly Haven** (https://polyhaven.com/license:
todos sus assets son CC0, redistribuibles sin crédito), descargadas
de su API pública el 2026-12-26, reducidas a 512×512 JPEG con un
ligero realce de color. Crédito de cortesía:

- tex-hierba (terreno): «grass_ground», CC0 1.0, https://polyhaven.com/a/grass_ground (diffuse 1k: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/grass_ground/grass_ground_diff_1k.jpg). Original 876584 B, SHA-256 `a79cc5ed65af0f80261b39a383b64a8c5272c5144d724deb43dbc29f0e4cd19b`.
- tex-adoquin (suelo del templo): «cobblestone_floor_01», CC0 1.0, https://polyhaven.com/a/cobblestone_floor_01 (diffuse 1k: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_floor_01/cobblestone_floor_01_diff_1k.jpg). Original 459525 B, SHA-256 `7630d6a59501cab4d2295b2be47bad892b8dae49895b4bee6bc26fd45c423e05`.
- tex-muro (muros del templo): «rustic_stone_wall», CC0 1.0, https://polyhaven.com/a/rustic_stone_wall (diffuse 1k: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rustic_stone_wall/rustic_stone_wall_diff_1k.jpg). Original 849830 B, SHA-256 `6e9ab9ab9a406f9d47efcf9224d09f06b3b22e88053d8eb6d0e8a78cf4ec66d9`.
- tex-madera (vigas del templo): «rough_wood», CC0 1.0, https://polyhaven.com/a/rough_wood (diffuse 1k: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_wood/rough_wood_diff_1k.jpg). Original 567074 B, SHA-256 `abc46d8e3163d911220f4ec3a4043b68d2b0c6d750513f80871211acfefb2a98`.
- tex-acantilado (techo del templo): «cliff_side», CC0 1.0, https://polyhaven.com/a/cliff_side (diffuse 1k: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cliff_side/cliff_side_diff_1k.jpg). Original 859756 B, SHA-256 `5c6858541108fc34e5726ecf4d8d942d6301155c489e7341619260f2909570c5`.

## Texturas PBR nivel DMC — `assets/mundo/pbr-*.jpg.b64` (2026-12-26)

Sets PBR **CC0 1.0** de **ambientCG** (https://docs.ambientcg.com/license/:
«All ambientCG assets are provided under the Creative Commons CC0 1.0
Universal License… You can include the raw files in your project, for
example a video game», verificado el 2026-12-26). Descargados en 1K JPG
desde ambientcg.com, reducidos a 512×512 JPEG (color/normalGL/
roughness/AO según set) y codificados base64. Crédito de cortesía:
creado usando assets de ambientCG.com, CC0 1.0.

- pbr-adoquin (suelo del templo): «PavingStones128»,
  https://ambientcg.com/view?id=PavingStones128
  (zip 1K-JPG SHA-256 `0a507f47fa86318ded7c128c1b7548ac5d6a50ae233905c2015dc2f704ac0d35`).
- pbr-roca (muros del templo): «Rock051»,
  https://ambientcg.com/view?id=Rock051
  (zip 1K-JPG SHA-256 `036c5c18beb3c63cca9411c898d3a42a6a0dd923b5672ee35b021cd81b888aa9`).
- pbr-tablones (vigas del templo): «Planks037A»,
  https://ambientcg.com/view?id=Planks037A
  (zip 1K-JPG SHA-256 `df255df16475bad251f194eb173017c46d5354d572348d435808717c478cf144`).
- pbr-teja (normal/roughness de tejados Hanamori): «RoofingTiles013A»,
  https://ambientcg.com/view?id=RoofingTiles013A
  (zip 1K-JPG SHA-256 `d2718f7b70f61b14ce68a8682f26ee9386223a530687d09428c6025fc4925101`).

## HDRI por zona nivel DMC-2 — `assets/mundo/hdri-*.jpg.b64` (2026-12-27)

HDRIs **CC0 1.0** de **Poly Haven** (https://polyhaven.com/license:
todos sus assets son CC0, redistribuibles sin crédito). Se usa el
JPEG tonemapped equirectangular oficial de cada HDRI, reducido a
1024×512 con ligero desenfoque (solo alimenta el IBL/PMREM, no se
muestra como fondo) y codificado base64. Crédito de cortesía:

- hdri-valle: «Meadow 2» de Sergej Majboroda, CC0 1.0,
  https://polyhaven.com/a/meadow_2 (tonemapped JPG 8192×4096,
  51148187 B, SHA-256 `c1ef3ab28fb1f127c54b8fdf2ea99ec43c033837c4517c74637a9897cfdfaa96`).
- hdri-aldea: «Bamboo Tunnel» de Dimitrios Savva y Jarod Guest,
  CC0 1.0, https://polyhaven.com/a/bamboo_tunnel (tonemapped JPG
  8192×4096, 63406032 B, SHA-256 `5d0c4822eabfa9dc333e0189e5c3065d33544f6df81967ea5540efa732129c18`).
- hdri-lago: «Lakeside Night» de Greg Zaal y Jarod Guest, CC0 1.0,
  https://polyhaven.com/a/lakeside_night (tonemapped JPG 8192×4096,
  37837303 B, SHA-256 `d2e7fa9569b5d9920b53476bce13d26ec7dc04a69ad099a9f941d0c3cf781fa5`).
- hdri-templo: «Forest Cave» de Andreas Mischok, CC0 1.0,
  https://polyhaven.com/a/forest_cave (tonemapped JPG 8192×4096,
  15719786 B, SHA-256 `c473c40444d8d814797c4af5d52a185205e0c92dde10551d494981a43423789a`).

## Propio

- `assets-ca.js`, `tools/optimizar-vrm.py` y los props procedurales
  (zanpakuto, sombrero, cola, arco, martillo, bastón, katana de Kaede,
  props rompibles farol/caja/estatua del nivel DMC-2)
  son código/modelado propio del proyecto.
