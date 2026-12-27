# Astra — Crónicas de Sakura

RPG 3D de anime y fantasía en el navegador, construido con [Three.js](https://threejs.org/). Juega como Zeta en el valle de sakura: explora la Aldea del Bambú, el Templo Subterráneo y el Lago de la Luna, pesca, forja equipo, sube de nivel con árbol de habilidades y enfréntate al Guardián de Piedra, a Kaede en duelo y al Oni de la Sombra.

El juego vive en `index.html` (Three.js r186 embebido, sin build) más la
ruta C+A en `assets-ca.js`: protagonista VRM anime, mundo GLB CC0 (valle, aldea, Lago de la Luna y Templo Subterráneo
completos, con texturas CC0 de Poly Haven) y
personajes CC0 (enemigos, jefes, NPCs y Kitsu; Kaede VRM) que se
cargan en caliente desde `assets/` (si un asset falla, queda el visual
procedural clásico). Los modelos viajan como texto base64 (`.b64`) porque
el conector de publicación a GitHub solo acepta UTF-8 (≤16 MiB en total,
sin binarios); el navegador los decodifica antes de parsearlos. Licencias
CC0 de los modelos en `LICENSES.md`. La ronda 4 añade en el mismo
`assets-ca.js` una capa VFX pooled (impactos, estelas de fuego/meteoro,
columna de curación, motas ambientales por zona, viñeta direccional de
daño) y el pulido de HUD/título/carga, todo procedural y sin tocar
gameplay ni guardado (`?vfx=0` la desactiva). El nivel DMC añade pase
final fusionado (grading por zona, FXAA en móvil, aberración cromática,
viñeta, grano y radial blur de impacto), IBL PMREM, contraste PBR por
rol con sets CC0 de ambientCG en el templo y tejados, luz en cada
impacto, rango de estilo D–SSS, Sakura Trigger (tecla **T** o tocar el
medidor cuando está lleno) y finish cinematográfico en jefes/duelo
(`?dmc=0`, `?post=0/1`, `?bloom=0/1` como toggles); `tools/optimizar-vrm.py` regenera el
VRM optimizado desde el original (luego se codifica a
`assets/zeta.vrm.b64.part1 + zeta.vrm.b64.part2`). Se sirve como sitio estático.

## Controles

**Escritorio**

- **WASD** moverse · ratón arrastrando para girar la cámara · rueda para zoom
- **Clic / J** atacar (se autofija al enemigo más cercano) · **K** bola de fuego · **L** curar · **U** meteoro
- **Shift** esquivar · **Espacio** saltar · **H** poción
- **Tab** fijar objetivo · **F** interactuar / hablar / pescar
- **I** inventario · **B** árbol de habilidades · **M** registro de misiones
- **Esc / P** pausa y ajustes

**Combo estilo Devil May Cry** (clic / J / botón ATACAR)

- Pulsar seguido: **Danza Sakura** rápida (3 golpes, remate giratorio)
- Dos rápidos, esperar un instante y pulsar: **Remate Cargado**
- Uno, pausa, dos seguidos: **Estocada Relámpago**
- Pausa tras el 1º y tras el 2º: **Martillo de Astra** (el más fuerte)
- Mantener pulsado: **Embestida Cargada** · hacia el enemigo + atacar: **Estocada** · alejándose + atacar: **Lanzador** que eleva
- En el aire: 3 cortes + **Caída Rematadora** · esquiva/salto cancelan · variar de ruta sube el estilo D–S

**Móvil**

Joystick táctil para moverse y botones en pantalla para atacar, habilidades, interactuar, inventario, árbol y pausa.

## Guardado

La partida se guarda automáticamente en el navegador de cada dispositivo (`localStorage`). No hay cuenta ni sincronización entre dispositivos: cada navegador tiene su propia partida.

## Despliegue

Sitio estático sin paso de build. En Vercel: framework «Other», sin comando de build; los pushes a `main` despliegan solos.
