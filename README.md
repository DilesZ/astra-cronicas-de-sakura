# Astra — Crónicas de Sakura

RPG 3D de anime y fantasía en el navegador, construido con [Three.js](https://threejs.org/). Juega como Hikari en el valle de sakura: explora la Aldea del Bambú, el Templo Subterráneo y el Lago de la Luna, pesca, forja equipo, sube de nivel con árbol de habilidades y enfréntate al Guardián de Piedra, a Kaede en duelo y al Oni de la Sombra.

Todo el juego vive en un único `index.html` autocontenido, sin build. Se sirve como sitio estático.

## Controles

**Escritorio**

- **WASD** moverse · ratón arrastrando para girar la cámara · rueda para zoom
- **Clic / J** atacar · **K** bola de fuego · **L** curar · **U** meteoro
- **Shift** esquivar · **Espacio** saltar · **H** poción
- **Tab** fijar objetivo · **F** interactuar / hablar / pescar
- **I** inventario · **B** árbol de habilidades · **M** registro de misiones
- **Esc / P** pausa y ajustes

**Móvil**

Joystick táctil para moverse y botones en pantalla para atacar, habilidades, interactuar, inventario, árbol y pausa.

## Guardado

La partida se guarda automáticamente en el navegador de cada dispositivo (`localStorage`). No hay cuenta ni sincronización entre dispositivos: cada navegador tiene su propia partida.

## Despliegue

Sitio estático sin paso de build. En Vercel: framework «Other», sin comando de build; los pushes a `main` despliegan solos.
