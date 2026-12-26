/* ================================================================
   ASTRA — ruta C+A: protagonista VRM anime + mundo GLB CC0
   Carga en caliente sobre el juego procedural: si un asset falla,
   se queda el visual clásico (fallback) y el juego sigue igual.
   No toca gameplay, timings, combate ni guardado: solo lee
   player/state a través de window.__astraBridge.
   Assets CC0: ver LICENSES.md. Zeta: HairSample_Male (VRoid, CC0)
   optimizado con tools/optimizar-vrm.py. Mundo: Hanamori Village
   Kit (BennyTheHeal, CC0) + Stylized Nature MegaKit (Quaternius, CC0).
   Personajes (rondas 1-2): enemigos/jefes/NPCs/Kitsu GLB CC0 de
   Quaternius vía Poly Pizza + Kaede HairSample_Female VRM CC0,
   en assets/personajes/*.b64, carga lazy por fases tras el valle.
   Mundo (ronda 3): templo y lago completos + props en las 4 zonas
   con GLB CC0 (Poly Pizza/Hanamori/Nature) y texturas CC0 de
   Poly Haven en assets/mundo/*.b64; sustituye u oculta el
   procedural equivalente conservando colliders/misiones/puzle/
   pesca/duelo/hogueras/cofres/minimapa/guardados. Carga lazy por
   zona (templo al acercarse a la entrada), instancing y materiales
   compartidos; si un asset falla queda el procedural (fallback).
   Los modelos viajan como texto base64 (archivos .b64) porque el
   conector de publicación a GitHub solo acepta UTF-8 (≤16 MiB en
   total, sin binarios): fetch .b64 -> atob -> ArrayBuffer ->
   GLTFLoader.parse. Los nature son GLB autocontenidos (el .bin y
   los PNG van embebidos). Licencias CC0 igual: ver LICENSES.md.
   ================================================================ */
(function () {
'use strict';
var B = window.__astraBridge;
if (!B || typeof THREE === 'undefined' || !THREE.GLTFLoader) {
  if (window.console) console.warn('[ruta C+A] sin puente o sin GLTFLoader: se queda el visual clásico');
  return;
}
var scene = B.scene, camera = B.camera, renderer = B.renderer;
var hero = B.hero, player = B.player, state = B.state;

var CA = {
  version: 'ruta-ca-5-vfx-r4', ready: false, phase: 'inicio',
  loaded: {}, errors: [], placed: 0, hiddenMeshes: 0,
  vrm: null, bloomMode: 'auto', bloomOn: false,
  stats: {}, pose: {}, startedAt: performance.now()
};
window.__astraCA = CA;
try {
  var q = new URLSearchParams(window.location.search);
  if (q.get('bloom') === '0') CA.bloomMode = 'off';
  if (q.get('bloom') === '1') CA.bloomMode = 'on';
  if (q.get('ca') === '0') { CA.phase = 'desactivado por ?ca=0'; return; }
} catch (e) { /* sin query: auto */ }

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function damp(cur, target, rate, dt) { return lerp(cur, target, 1 - Math.exp(-rate * dt)); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeIn(t) { t = clamp(t, 0, 1); return t * t * t; }
function easeOutBack(t, s) {
  t = clamp(t, 0, 1); var u = t - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

/* ---------- overlay de carga honesto (no bloquea el juego) ---------- */
var overlay = document.createElement('div');
overlay.id = 'caOverlay';
overlay.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:60;pointer-events:none;' +
  'background:rgba(16,12,32,.78);color:#ffe9f4;border:1px solid rgba(255,183,213,.45);' +
  'border-radius:10px;padding:8px 11px;font:12px/1.45 system-ui,sans-serif;max-width:min(320px,72vw);' +
  'transition:opacity .6s ease;backdrop-filter:blur(3px)';
overlay.innerHTML = '<div id="caOverlayText">Cargando el nuevo Zeta y el valle…</div>' +
  '<div style="height:5px;background:rgba(255,255,255,.18);border-radius:3px;margin-top:5px;overflow:hidden">' +
  '<div id="caOverlayBar" style="height:100%;width:0%;background:#ff8fb8;border-radius:3px;transition:width .25s ease"></div></div>';
document.body.appendChild(overlay);
var overlayText = overlay.querySelector('#caOverlayText');
var overlayBar = overlay.querySelector('#caOverlayBar');
var progress = { done: 0, total: 1 };
function setProgress(text) {
  overlayText.textContent = text;
  overlayBar.style.width = Math.round(100 * progress.done / Math.max(1, progress.total)) + '%';
}
function fadeOverlay(delay) {
  setTimeout(function () {
    overlay.style.opacity = '0';
    setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 700);
  }, delay || 900);
}

/* ---------- carga GLB/VRM base64 con caché ----------
   fetch del .b64 -> atob -> ArrayBuffer -> GLTFLoader.parse.
   El progreso del overlay sigue contando por asset (placeZone/loadVrm)
   y cualquier fallo rechaza igual que antes: queda el visual clásico. */
var loader = new THREE.GLTFLoader();
var templates = {};
function b64ToBuffer(text) {
  var bin = atob(text.replace(/\s+/g, ''));
  var bytes = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
function loadTemplate(key, url) {
  if (templates[key]) return templates[key];
  var urls = Array.isArray(url) ? url : [url];
  templates[key] = Promise.all(urls.map(function (u) {
    return fetch(u).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' en ' + u);
      return res.text();
    });
  })).then(function (parts) {
    var text = parts.join('');
    return new Promise(function (resolve, reject) {
      loader.parse(b64ToBuffer(text), '', resolve, reject);
    });
  }).then(function (gltf) {
    try { prepareWorldMaterials(gltf.scene); } catch (e) { /* material raro: se usa tal cual */ }
    CA.loaded[key] = url;
    return gltf;
  }).catch(function (err) {
    CA.errors.push(key + ': ' + (err && err.message ? err.message : 'error de carga'));
    throw err;
  });
  return templates[key];
}
function prepareWorldMaterials(root) {
  var maxAniso = 1;
  try { maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  root.traverse(function (o) {
    if (!o.isMesh || !o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
      if (m.map) m.map.anisotropy = maxAniso;
      if ('roughness' in m) m.roughness = Math.max(m.roughness || 0, 0.85);
      if ('metalness' in m) m.metalness = 0;
      var n = m.name || '';
      if (n === 'hm_roof_teal' && m.color) m.color.setRGB(0.52, 0.64, 0.88); /* teal -> pizarra azulada */
      if ((n === 'hm_lamp_glow' || n === 'hm_paper_white') && m.emissive) {
        m.emissive.setHex(0xffaa33); m.emissiveIntensity = 0.85;
        if (m.map) m.emissiveMap = m.map;
      }
      if (n === 'hm_shoji_paper' && m.emissive) {
        m.emissive.setHex(0xffb35c); m.emissiveIntensity = 0.32;
        if (m.map) m.emissiveMap = m.map;
      }
      if (n === 'hm_water' && m.emissive) { m.emissive.setHex(0x155e86); m.emissiveIntensity = 0.45; }
    });
  });
}

/* Oculta las primitivas procedurales que ocupan el mismo sitio que un GLB
   (casa/santuario/torii base + su capa de detalle, que comparten posición).
   Solo se ocultan meshes hijos: el grupo sigue en el culling del juego,
   las luces y sprites de resplandor se conservan. */
function hideProceduralAt(x, z) {
  var hidden = 0;
  scene.children.slice().forEach(function (ch) {
    if (ch.userData && ch.userData.ca) return;
    if (Math.abs(ch.position.x - x) > 0.6 || Math.abs(ch.position.z - z) > 0.6) return;
    ch.traverse(function (o) {
      if (o.isMesh && o.visible) { o.visible = false; hidden++; }
    });
  });
  CA.hiddenMeshes += hidden;
  return hidden;
}

var ASSETS = {
  machiya: 'assets/hanamori/hana_machiya.glb.b64',
  teaHouse: 'assets/hanamori/hana_tea_house.glb.b64',
  shrine: 'assets/hanamori/hana_shrine.glb.b64',
  dojo: 'assets/hanamori/hana_dojo.glb.b64',
  kura: 'assets/hanamori/hana_kura.glb.b64',
  toriiL: 'assets/hanamori/hana_torii_large.glb.b64',
  toriiS: 'assets/hanamori/hana_torii_small.glb.b64',
  hanaSakura: 'assets/hanamori/hana_sakura.glb.b64',
  wisteria: 'assets/hanamori/hana_wisteria.glb.b64',
  well: 'assets/hanamori/hana_well.glb.b64',
  koi: 'assets/hanamori/hana_koi_pond.glb.b64',
  bridge: 'assets/hanamori/hana_bridge_4m.glb.b64',
  stoneLantern: 'assets/hanamori/hana_stone_lantern.glb.b64',
  paperLantern: 'assets/hanamori/hana_paper_lantern_post.glb.b64',
  hanaPine: 'assets/hanamori/hana_pine.glb.b64',
  hanaBush: 'assets/hanamori/hana_bush.glb.b64',
  hanaRockL: 'assets/hanamori/hana_rock_large.glb.b64',
  hanaRockS: 'assets/hanamori/hana_rock_small.glb.b64',
  fox: 'assets/hanamori/hana_fox_statue.glb.b64',
  bench: 'assets/hanamori/hana_bench.glb.b64',
  sake: 'assets/hanamori/hana_sake_barrel.glb.b64',
  rice: 'assets/hanamori/hana_rice_barrel_stack.glb.b64',
  fence: 'assets/hanamori/hana_bamboo_fence.glb.b64',
  stall: 'assets/hanamori/hana_market_stall.glb.b64',
  sakuraTree1: 'assets/nature/SakuraTree_1.glb.b64',
  sakuraTree3: 'assets/nature/SakuraTree_3.glb.b64',
  commonTree3: 'assets/nature/CommonTree_3.glb.b64',
  pine: 'assets/nature/Pine_1.glb.b64',
  rock1: 'assets/nature/Rock_Medium_1.glb.b64',
  rock2: 'assets/nature/Rock_Medium_2.glb.b64',
  bush: 'assets/nature/Bush_Common_Flowers.glb.b64',
  /* ronda 3: Hanamori sin usar hasta ahora + mundo Poly Pizza/Nature */
  steppingStones: 'assets/hanamori/hana_stepping_stones.glb.b64',
  nobori: 'assets/hanamori/hana_nobori.glb.b64',
  noticeBoard: 'assets/hanamori/hana_notice_board.glb.b64',
  katanaRack: 'assets/hanamori/hana_katana_rack.glb.b64',
  lanternString: 'assets/hanamori/hana_lantern_string.glb.b64',
  shishi: 'assets/hanamori/hana_shishi_odoshi.glb.b64',
  bridge8: 'assets/hanamori/hana_bridge_8m.glb.b64',
  fenceGate: 'assets/hanamori/hana_fence_gate.glb.b64',
  engawaSteps: 'assets/hanamori/hana_engawa_steps.glb.b64',
  floorEngawa: 'assets/hanamori/hana_floor_engawa.glb.b64',
  wallShoji: 'assets/hanamori/hana_wall_shoji.glb.b64',
  roofSlate: 'assets/hanamori/hana_roof_gable_slate.glb.b64',
  cofreBase: 'assets/mundo/cofre-base.glb.b64',
  cofreTapa: 'assets/mundo/cofre-tapa.glb.b64',
  columna: 'assets/mundo/columna.glb.b64',
  pedestal: 'assets/mundo/pedestal.glb.b64',
  arco: 'assets/mundo/arco.glb.b64',
  zorroEstatua: 'assets/mundo/zorro-estatua.glb.b64',
  barcaVela: 'assets/mundo/barca-vela.glb.b64',
  antorcha: 'assets/mundo/antorcha.glb.b64',
  hoguera: 'assets/mundo/hoguera2.glb.b64',
  barril: 'assets/mundo/barril.glb.b64',
  caja: 'assets/mundo/caja.glb.b64',
  cristalGrande: 'assets/mundo/cristal-grande.glb.b64',
  mineral: 'assets/mundo/mineral.glb.b64',
  farolKay: 'assets/mundo/farol-kay.glb.b64',
  farolPoste: 'assets/mundo/farol-poste.glb.b64',
  farolColgante: 'assets/mundo/farol-colgante.glb.b64',
  cartel: 'assets/mundo/cartel.glb.b64',
  muelle: 'assets/mundo/muelle.glb.b64',
  caldero: 'assets/mundo/caldero.glb.b64',
  fosoFuego: 'assets/mundo/foso-fuego.glb.b64',
  puertaArco: 'assets/mundo/puerta-arco.glb.b64',
  bambu: 'assets/mundo/bambu.glb.b64',
  seta: 'assets/mundo/seta.glb.b64',
  yunque: 'assets/mundo/yunque.glb.b64',
  pozo: 'assets/mundo/pozo.glb.b64',
  valla: 'assets/mundo/valla.glb.b64',
  vallaMetal: 'assets/mundo/valla-metal.glb.b64',
  montanas: 'assets/mundo/montanas.glb.b64',
  hierba: 'assets/mundo/hierba.glb.b64'
};

/* Colocaciones fijas: [asset, x, z, rotY, escala, colliderR, cullR, yOff, ocultarEn]
   escala número o [x,y,z]; colliderR 0 = sin collider nuevo (ya existe el
   del juego o es decorado atravesable); ocultarEn = [x,z] de la primitiva
   procedural que sustituye. Posiciones elegidas fuera de caminos
   (x≈0 valle, z≈18 corredores), plaza, estanque, muelle y arena. */
var HOUSE_SCALE = [6.5 / 5.88, 0.82, 5.3 / 6.43]; /* huella collider 6,5×5,3, puerta +Z */
var VALLE = [
  ['shrine', 0, -31, 0, [1.55, 1.45, 1.35], 0, 88, 0, [0, -31]],
  ['fox', -4.8, -25.6, 0.3, 1.3, 0.5, 68], ['fox', 4.8, -25.6, -0.3, 1.3, 0.5, 68],
  ['stoneLantern', -3.2, -24.6, 0, 1.1, 0.45, 68], ['stoneLantern', 3.2, -24.6, 0, 1.1, 0.45, 68],
  ['toriiL', 0, 22, 0, 1.35, 0, 88, 0, [0, 22]],
  ['toriiL', 0, -16, 0, 1.45, 0, 88, 0, [0, -16]],
  ['sakuraTree1', -8.5, 10, 0.7, 0.85, 0.55, 76],
  ['sakuraTree3', -9, -14, 2.1, 0.72, 0.55, 76], ['sakuraTree3', 11, 2, 4.0, 0.66, 0.55, 76],
  ['commonTree3', -14, 2, 1.2, 0.78, 0.55, 76],
  ['pine', -16, -24, 0.4, 0.9, 0.55, 76], ['pine', 27, -2, 2.8, 0.85, 0.55, 76],
  ['hanaSakura', -7, 20.5, 0.9, 1.15, 0.5, 72], ['hanaSakura', 7.5, -24, 2.4, 1.1, 0.5, 72],
  ['wisteria', 12.5, -14, 1.1, 1.1, 0.5, 72], ['wisteria', -13, 8, 3.3, 1.05, 0.5, 72],
  ['koi', -9.5, -19, 0.4, 1, 1.8, 68],
  ['rock1', -10, 26, 1.0, 0.9, 1.1, 60], ['rock2', -18, -8, 2.2, 1.0, 1.0, 60],
  ['rock2', 22, -14, 0.5, 0.9, 0.95, 60],
  ['hanaRockL', 6.5, 12.5, 1.4, 1.4, 0.9, 60],
  ['bush', -6, 24, 0.8, 1.0, 0, 60], ['bush', 8, -18, 2.0, 0.9, 0, 60],
  ['bush', -15, 13.5, 4.1, 1.1, 0, 60],
  ['paperLantern', -3.4, 18, 0.4, 1, 0.35, 68], ['paperLantern', 3.4, -2, -0.4, 1, 0.35, 68],
  ['hanaBush', 5.2, 22, 1.0, 1.3, 0, 56], ['hanaBush', -5.4, -10, 2.6, 1.2, 0, 56]
];
var ALDEA = [
  ['machiya', 63, 0, 0.1, HOUSE_SCALE, 0, 88, 0, [63, 0]],
  ['teaHouse', 76, -5, 0, [HOUSE_SCALE[0], 1.0, HOUSE_SCALE[2]], 0, 88, 0, [76, -5]],
  ['machiya', 89, 0, -0.1, HOUSE_SCALE, 0, 88, 0, [89, 0]],
  ['dojo', 63, 26, -0.15, [1.05, 0.95, 0.9], 0, 88],
  ['kura', 92, -9, 0.2, [1.0, 0.95, 1.0], 0, 88],
  ['toriiL', 52, 18, Math.PI / 2, 1.3, 0, 88, 0, [52, 18]],
  ['well', 71, 6.5, 0.3, 0.9, 1.5, 72],
  ['koi', 85, 12, 0.2, 0.9, 1.7, 72],
  ['bridge', 81, 24.2, 0.32, 1, 0, 72, -0.18],
  ['wisteria', 58, 8, 0.8, 1.1, 0.5, 72],
  ['hanaSakura', 95, 4, 2.0, 1.2, 0.5, 72],
  ['sakuraTree3', 60, -6, 1.5, 0.68, 0.55, 76],
  ['commonTree3', 68, -12, 3.1, 0.72, 0.55, 76],
  ['pine', 94, 31, 1.9, 0.8, 0.55, 76],
  ['stall', 79, 20.5, Math.PI, 0.95, 0, 72],
  ['bench', 74, 19.8, Math.PI, 1, 0.6, 60],
  ['sake', 65, 11, 0.7, 1.1, 0.5, 56], ['rice', 88, 4.5, 1.8, 1.1, 0.7, 56],
  ['fence', 69, 21.8, 0, 1, 0, 64],
  ['stoneLantern', 56, 15, 0, 1.1, 0.45, 68], ['stoneLantern', 56, 21, 0, 1.1, 0.45, 68],
  ['paperLantern', 80, 17.5, -0.5, 1, 0.35, 68],
  ['bush', 58, 24, 1.2, 1.0, 0, 60], ['bush', 90, 8, 3.0, 0.95, 0, 60],
  ['hanaRockS', 73, 3, 0.9, 1.6, 0.6, 56], ['hanaBush', 83, 16, 2.2, 1.3, 0, 56]
];
var LAGO = [
  ['toriiL', -46, 18, Math.PI / 2, 1.3, 0, 88, 0, [-46, 18]],
  ['sakuraTree1', -57, 22, 1.8, 0.8, 0.55, 76],
  ['pine', -73, 15, 0.6, 0.9, 0.55, 76],
  ['commonTree3', -88, 52, 2.6, 0.78, 0.55, 76],
  ['sakuraTree3', -56, 50, 4.4, 0.68, 0.55, 76],
  ['wisteria', -67, 22, 1.0, 1.05, 0.5, 72],
  ['hanaSakura', -52, 28, 2.8, 1.15, 0.5, 72],
  ['rock1', -62, 13.5, 0.4, 0.8, 1.0, 60],
  ['rock2', -90, 20, 1.7, 1.0, 1.1, 60],
  ['hanaRockL', -54, 40, 2.9, 1.3, 0.9, 60],
  ['bush', -60, 24.5, 0.5, 1.0, 0, 60], ['bush', -75, 50, 2.4, 1.05, 0, 60],
  ['stoneLantern', -63.5, 28, 0, 1.1, 0.45, 68],
  ['fox', -48, 14.8, 0.8, 1.2, 0.5, 68],
  ['bench', -59, 25.8, -0.6, 1, 0.6, 60],
  ['hanaPine', -70, 52, 1.3, 1.15, 0.5, 72]
];
/* colliders caja para edificios extra y puesto (huella aproximada) */
var BOX_COLLIDERS = [
  { minX: 59.7, maxX: 66.3, minZ: 22.9, maxZ: 29.1 },   /* dojo */
  { minX: 88.8, maxX: 95.2, minZ: -12.0, maxZ: -6.0 },  /* kura */
  { minX: 77.3, maxX: 80.7, minZ: 19.1, maxZ: 21.9 },   /* puesto */
  { minX: 67.1, maxX: 70.9, minZ: 21.5, maxZ: 22.1 }    /* valla */
];

function placeOne(gltf, p) {
  var key = p[0], x = p[1], z = p[2], rotY = p[3] || 0, scale = p[4] == null ? 1 : p[4];
  var colliderR = p[5] || 0, cullR = p[6] || 80, yOff = p[7] || 0, hideAt = p[8];
  var obj = gltf.scene.clone(true);
  var g = new THREE.Group();
  g.userData.ca = key;
  g.position.set(x, B.groundH(x, z) + yOff, z);
  g.rotation.y = rotY;
  if (Array.isArray(scale)) g.scale.set(scale[0], scale[1], scale[2]);
  else g.scale.setScalar(scale);
  g.add(obj);
  var maxScale = Array.isArray(scale) ? Math.max(scale[0], scale[1], scale[2]) : scale;
  obj.traverse(function (o) {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    var r = 0;
    try {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius * maxScale : 0;
    } catch (e) { r = 0; }
    o.castShadow = r > 0.75; /* selectivo: props pequeños no proyectan */
  });
  scene.add(g);
  B.registerCull(g, x, z, cullR);
  if (colliderR > 0) B.colliders.push({ x: x, z: z, r: colliderR });
  if (hideAt) hideProceduralAt(hideAt[0], hideAt[1]);
  CA.placed++;
  return g;
}

function placeZone(list, label) {
  var byAsset = {}, order = [];
  list.forEach(function (p) {
    if (!byAsset[p[0]]) { byAsset[p[0]] = []; order.push(p[0]); }
    byAsset[p[0]].push(p);
  });
  /* secuencial: un GLB cada vez reparte el jank y no satura el parseo */
  var chain = Promise.resolve();
  order.forEach(function (key) {
    chain = chain.then(function () {
      return loadTemplate(key, ASSETS[key]).then(function (gltf) {
        byAsset[key].forEach(function (p) { placeOne(gltf, p); });
      }).catch(function () { /* fallback: queda lo procedural */ })
      .then(function () {
        progress.done++;
        setProgress(label + ' (' + progress.done + '/' + progress.total + ')');
      });
    });
  });
  return chain;
}
function countAssets(list) {
  var seen = {};
  list.forEach(function (p) { seen[p[0]] = 1; });
  return Object.keys(seen).length;
}


/* ================================================================
   RONDA 3 — mundo completo CC0: templo, lago, terreno/caminos/
   agua/cielo coherentes y props en valle/aldea/lago/templo.
   Cosecha las posiciones del procedural (árboles, faroles, piedras
   del camino, rocas, montañas…) y lo sustituye por GLB CC0
   instanciados o clonados con materiales compartidos, ocultando
   solo las mallas primitivas equivalentes. Colliders, misiones,
   puzle de braseros, pesca, duelo, hogueras, cofres, minimapa y
   guardados no se tocan: luces, llamas, anillos de telegraph,
   sprites y pivotes de tapa se conservan. Si un asset falla, su
   procedural queda visible (fallback) y se anota en CA.world.
   ================================================================ */
var WORLD = {
  hidden: 0, instanced: 0, placed: 0, fallback: [],
  templeStarted: false, templeLoaded: false, zones: {}
};
CA.world = WORLD;

function wMeshes(root) {
  var a = [];
  if (root) root.traverse(function (o) { if (o.isMesh) a.push(o); });
  return a;
}
function wHide(root, pred) {
  var n = 0;
  wMeshes(root).forEach(function (o) {
    if (o.visible && (!pred || pred(o))) { o.visible = false; n++; }
  });
  WORLD.hidden += n; CA.hiddenMeshes += n;
  return n;
}
function wZoneOf(x, z) {
  if (Math.hypot(x + 80, z - 34) <= 32 || x < -44) return 'lago';
  if (x > 50) return 'aldea';
  return 'valle';
}
function wLoad(key) {
  return loadTemplate(key, ASSETS[key]).catch(function (err) {
    WORLD.fallback.push(key);
    throw err;
  });
}
function wStep(label, fn) {
  return Promise.resolve().then(fn).catch(function () {
    /* fallback: queda el procedural de este paso */
  }).then(function () {
    progress.done++;
    setProgress(label + ' (' + progress.done + '/' + progress.total + ')');
  });
}
/* clon GLB en coordenadas explícitas (padre opcional: templo) */
function wClone(gltf, x, y, z, rotY, scale, parent, tint) {
  var obj = gltf.scene.clone(true);
  var g = new THREE.Group();
  g.userData.ca = 'mundo-r3';
  g.position.set(x, y, z);
  g.rotation.y = rotY || 0;
  if (Array.isArray(scale)) g.scale.set(scale[0], scale[1], scale[2]);
  else g.scale.setScalar(scale == null ? 1 : scale);
  if (tint) {
    obj.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      o.material = o.material.clone();
      if (o.material.color) o.material.color.multiply(new THREE.Color(tint));
    });
  }
  obj.traverse(function (o) {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    var r = 0;
    try {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
    } catch (e) { r = 0; }
    o.castShadow = r > 0.95;
  });
  g.add(obj);
  (parent || scene).add(g);
  WORLD.placed++;
  return g;
}
function wPlace(gltf, x, z, rotY, scale, cullR, yOff, tint) {
  var g = wClone(gltf, x, B.groundH(x, z) + (yOff || 0), z, rotY, scale, scene, tint);
  B.registerCull(g, x, z, cullR || 72);
  return g;
}
/* Instancia todas las primitivas de un GLB con la misma lista de
   transformadas: 1 draw call por primitiva y trozo (culling por
   trozo), geometría/material compartidos con la plantilla. */
function wInstanced(gltf, transforms, opts) {
  opts = opts || {};
  if (!transforms.length) return 0;
  gltf.scene.updateMatrixWorld(true);
  var prims = [];
  gltf.scene.traverse(function (o) { if (o.isMesh) prims.push(o); });
  var dummy = new THREE.Object3D(), m4 = new THREE.Matrix4();
  var made = 0;
  prims.forEach(function (src) {
    var mat = src.material;
    if (opts.tint && mat && mat.color) {
      mat = mat.clone();
      mat.color.multiply(new THREE.Color(opts.tint));
    }
    var inst = new THREE.InstancedMesh(src.geometry, mat, transforms.length);
    inst.userData.ca = 'mundo-r3';
    transforms.forEach(function (t, i) {
      dummy.position.set(t[0], t[1], t[2]);
      dummy.rotation.set(t[6] || 0, t[3] || 0, t[7] || 0);
      var s = t[4] == null ? 1 : t[4];
      if (Array.isArray(s)) dummy.scale.set(s[0], s[1], s[2]);
      else dummy.scale.set(s, t[5] == null ? s : t[5], s);
      dummy.updateMatrix();
      m4.multiplyMatrices(dummy.matrix, src.matrixWorld);
      inst.setMatrixAt(i, m4);
    });
    inst.castShadow = !!opts.shadow;
    inst.receiveShadow = true;
    inst.frustumCulled = !!opts.frustum; /* si no, el culling lo hace el trozo */
    if (opts.frustum && inst.computeBoundingSphere) inst.computeBoundingSphere();
    (opts.parent || scene).add(inst);
    if (opts.cull) B.registerCull(inst, opts.cull[0], opts.cull[1], opts.cull[2]);
    made++;
  });
  WORLD.instanced += transforms.length;
  return made;
}
/* trocea transformadas en rejilla para culling por distancia */
function wChunks(transforms, cell, cullR) {
  var map = {}, out = [];
  transforms.forEach(function (t) {
    var k = Math.floor(t[0] / cell) + ':' + Math.floor(t[2] / cell);
    if (!map[k]) { map[k] = []; out.push(map[k]); }
    map[k].push(t);
  });
  return out.map(function (list) {
    var cx = 0, cz = 0;
    list.forEach(function (t) { cx += t[0]; cz += t[2]; });
    return { list: list, cull: [cx / list.length, cz / list.length, cullR] };
  });
}
function wInstancedChunked(gltf, transforms, cell, cullR, opts) {
  opts = opts || {};
  wChunks(transforms, cell, cullR).forEach(function (ch) {
    var o = { shadow: opts.shadow, tint: opts.tint, parent: opts.parent, cull: ch.cull, frustum: opts.frustum };
    wInstanced(gltf, ch.list, o);
  });
}

/* ---------- cosecha del procedural (antes de colocar nada) ---------- */
var HARVEST = (function () {
  var H = { trees: [], lanterns: [], pathStones: [], slabs: [], rocks: [],
    waterfallRocks: [], mountains: [], mountainCaps: [], clouds: [],
    branches: [], leafCards: [], floraCones: [], floraFlowers: [],
    bambooLeaves: [], bambooStalks: [], ground: null, sky: null };
  scene.children.slice().forEach(function (ch) {
    if (ch.userData && ch.userData.ca) return;
    if (ch.isMesh && ch.geometry) {
      var p = ch.geometry.parameters || {};
      if (ch.geometry.type === 'PlaneGeometry' && p.width === 240) H.ground = ch;
      else if (ch.geometry.type === 'SphereGeometry' && p.radius === 300) H.sky = ch;
      else if (ch.geometry.type === 'CylinderGeometry' && Math.abs(p.height - 0.14) < 0.01 && p.radiusTop > 0.7)
        H.pathStones.push(ch);
      else if (ch.geometry.type === 'DodecahedronGeometry' && p.radius < 2.2)
        H.rocks.push(ch);
      else if (ch.geometry.type === 'DodecahedronGeometry' && p.radius >= 2.2 && ch.position.x > 88)
        H.waterfallRocks.push(ch);
      else if (ch.geometry.type === 'ConeGeometry' && p.radius > 20)
        H.mountains.push(ch);
      else if (ch.geometry.type === 'ConeGeometry' && p.radius > 7.5 && p.radius <= 20 && ch.position.y > 7)
        H.mountainCaps.push(ch);
      else if (ch.geometry.type === 'TubeGeometry') H.branches.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'CylinderGeometry' &&
               Math.abs(p.height - 0.12) < 0.01 && Math.abs(p.radiusTop - 0.85) < 0.01)
        H.slabs.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'PlaneGeometry' && Math.abs(p.width - 1.55) < 0.01)
        H.leafCards.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'ConeGeometry' && p.radius < 0.16)
        H.floraCones.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'IcosahedronGeometry' && Math.abs(p.radius - 0.11) < 0.01)
        H.floraFlowers.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'IcosahedronGeometry' && Math.abs(p.radius - 0.58) < 0.01)
        H.bambooLeaves.push(ch);
      else if (ch.isInstancedMesh && ch.geometry.type === 'CylinderGeometry' &&
               Math.abs(p.radiusTop - 0.07) < 0.01 && ch.count > 80)
        H.bambooStalks.push(ch);
      return;
    }
    if (!ch.isGroup) return;
    var ms = wMeshes(ch);
    var types = {};
    ms.forEach(function (o) { types[o.geometry.type] = (types[o.geometry.type] || 0) + 1; });
    var trunk = ms.some(function (o) {
      return o.geometry.type === 'CylinderGeometry' &&
        Math.abs((o.geometry.parameters || {}).height - 1.9) < 0.01;
    });
    if (trunk && (ms.length === 4 || ms.length === 6) &&
        ms.every(function (o) {
          return ['ConeGeometry', 'CylinderGeometry', 'IcosahedronGeometry'].indexOf(o.geometry.type) >= 0;
        })) {
      H.trees.push({ group: ch, x: ch.position.x, y: ch.position.y, z: ch.position.z,
        rotY: ch.rotation.y, scale: ch.scale.x, sakura: (types.IcosahedronGeometry || 0) >= 3 });
    } else if (types.BoxGeometry === 1 && types.ConeGeometry === 1 &&
               (types.CylinderGeometry || 0) >= 2 && ms.length <= 5) {
      H.lanterns.push({ group: ch, x: ch.position.x, z: ch.position.z });
    } else if (ms.length >= 3 && ms.every(function (o) {
                 return o.geometry.type === 'IcosahedronGeometry';
               }) && ch.position.y > 24) {
      H.clouds.push(ch);
    }
  });
  return H;
})();

/* ---------- texturas CC0 (Poly Haven) como .jpg.b64 ---------- */
var TEX_ASSETS = {
  texHierba: 'assets/mundo/tex-hierba.jpg.b64',
  texAdoquin: 'assets/mundo/tex-adoquin.jpg.b64',
  texMuro: 'assets/mundo/tex-muro.jpg.b64',
  texMadera: 'assets/mundo/tex-madera.jpg.b64',
  texAcantilado: 'assets/mundo/tex-acantilado.jpg.b64'
};
var texCache = {};
function wTexture(key, repeat) {
  if (texCache[key]) return texCache[key];
  texCache[key] = fetch(TEX_ASSETS[key]).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.text();
  }).then(function (text) {
    var bin = atob(text.replace(/\s+/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    return new Promise(function (resolve, reject) {
      new THREE.TextureLoader().load(url, function (tex) {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        if (repeat) tex.repeat.set(repeat, repeat);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        try { tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
        CA.loaded[key] = TEX_ASSETS[key];
        resolve(tex);
      }, undefined, reject);
    });
  }).catch(function (err) {
    WORLD.fallback.push(key);
    CA.errors.push(key + ': ' + (err && err.message ? err.message : 'error de textura'));
    throw err;
  });
  return texCache[key];
}
function wApplyTex(mesh, tex, colorMul) {
  if (!mesh || !mesh.material) return;
  mesh.material = mesh.material.clone();
  mesh.material.map = tex;
  if (colorMul && mesh.material.color) mesh.material.color.setRGB(colorMul, colorMul, colorMul);
  mesh.material.needsUpdate = true;
}

/* ---------- pasos por zona ---------- */
function wTerrainSky() {
  return Promise.all([
    wTexture('texHierba', 64).then(function (tex) {
      /* terreno: foto CC0 de hierba × color por vértice (arena,
         plaza y caminos conservan su tinte de zona) */
      if (HARVEST.ground) wApplyTex(HARVEST.ground, tex, 1.9);
    }),
    wLoad('montanas').then(function (gltf) {
      var tr = HARVEST.mountains.map(function (m, i) {
        var r = m.geometry.parameters.radius, h = m.geometry.parameters.height;
        return [m.position.x, -3, m.position.z, i * 1.37, [r / 2.1, h / 2.35, r / 2.1]];
      });
      wInstanced(gltf, tr, { tint: 0xaebfe0, frustum: true });
      HARVEST.mountains.forEach(function (m) { wHide(m); });
      HARVEST.mountainCaps.forEach(function (m) { wHide(m); });
    })
  ]).then(function () {
    /* cielo: degradado + sprites de nube del juego; fuera las
       nubes-icosaedro primitivas */
    HARVEST.clouds.forEach(function (g) { wHide(g); });
  });
}
function wForest(zone) {
  var trees = HARVEST.trees.filter(function (t) { return wZoneOf(t.x, t.z) === zone; });
  if (!trees.length) return Promise.resolve();
  return Promise.all([wLoad('hanaSakura'), wLoad('hanaPine')]).then(function (g) {
    var sakura = trees.filter(function (t) { return t.sakura; }).map(function (t) {
      return [t.x, t.y - 0.05, t.z, t.rotY, t.scale * 0.82];
    });
    var pine = trees.filter(function (t) { return !t.sakura; }).map(function (t) {
      return [t.x, t.y - 0.05, t.z, t.rotY, t.scale * 0.95];
    });
    wInstancedChunked(g[0], sakura, 48, 56, {});
    wInstancedChunked(g[1], pine, 48, 56, {});
    trees.forEach(function (t) { wHide(t.group); });
    if (zone === 'valle') {
      /* ramas-tubo y leaf-cards de la capa visual: su copa ya es GLB */
      HARVEST.branches.forEach(function (m) { wHide(m); });
      HARVEST.leafCards.forEach(function (m) { wHide(m); });
      HARVEST.floraCones.forEach(function (m) { wHide(m); });
      HARVEST.floraFlowers.forEach(function (m) { wHide(m); });
    }
  });
}
function wPath(zone) {
  var stones = HARVEST.pathStones.filter(function (m) {
    return wZoneOf(m.position.x, m.position.z) === zone;
  });
  if (!stones.length && zone !== 'valle') return Promise.resolve();
  return wLoad('steppingStones').then(function (gltf) {
    var tr = stones.map(function (m) {
      return [m.position.x, B.groundH(m.position.x, m.position.z) + 0.02, m.position.z,
        m.rotation.y, 1.15];
    });
    wInstancedChunked(gltf, tr, 36, 54, {});
    stones.forEach(function (m) { wHide(m); });
    if (zone === 'valle') HARVEST.slabs.forEach(function (m) { wHide(m); });
  });
}
function wRocks(zone) {
  var rocks = HARVEST.rocks.filter(function (m) {
    return wZoneOf(m.position.x, m.position.z) === zone;
  });
  var falls = zone === 'aldea' ? HARVEST.waterfallRocks : [];
  if (!rocks.length && !falls.length) return Promise.resolve();
  return Promise.all([wLoad('hanaRockL'), wLoad('rock1'), wLoad('rock2')]).then(function (g) {
    var tr = rocks.map(function (m) {
      var r = m.geometry.parameters.radius;
      return [m.position.x, B.groundH(m.position.x, m.position.z) - 0.08, m.position.z,
        m.rotation.y, Math.max(0.55, r * 1.25)];
    });
    wInstancedChunked(g[0], tr, 48, 56, {});
    rocks.forEach(function (m) { wHide(m); });
    if (falls.length) {
      var tr1 = [], tr2 = [];
      falls.forEach(function (m, i) {
        var r = m.geometry.parameters.radius;
        var t = [m.position.x, B.groundH(m.position.x, m.position.z) - r * 0.35, m.position.z,
          m.rotation.y, r / 1.45];
        (i % 2 ? tr2 : tr1).push(t);
      });
      wInstanced(g[1], tr1, { cull: [97, 18, 72] });
      wInstanced(g[2], tr2, { cull: [97, 18, 72] });
      falls.forEach(function (m) { wHide(m); });
    }
  });
}
function wLanterns(zone) {
  var list = HARVEST.lanterns.filter(function (l) { return wZoneOf(l.x, l.z) === zone; });
  if (!list.length) return Promise.resolve();
  return wLoad('stoneLantern').then(function (gltf) {
    var tr = list.map(function (l) {
      return [l.x, B.groundH(l.x, l.z), l.z, 0, 1.18];
    });
    wInstancedChunked(gltf, tr, 48, 60, {});
    /* se ocultan las primitivas; el sprite de resplandor se queda */
    list.forEach(function (l) { wHide(l.group); });
  });
}
function wGroupAt(x, z, parent) {
  var found = null;
  (parent || scene).children.forEach(function (ch) {
    if (ch.isGroup && Math.abs(ch.position.x - x) < 0.3 && Math.abs(ch.position.z - z) < 0.3)
      found = ch;
  });
  return found;
}
function wSignsChestsCampfires(zone) {
  var signs = (B.signs || []).filter(function (s) {
    return Math.abs(s.z + 170) > 30 && wZoneOf(s.x, s.z) === zone &&
      !(s.x === 5.3 && s.z === -27.2); /* entrada del templo: fase templo */
  });
  var chests = (B.chests || []).filter(function (c) {
    return !c.dungeon && wZoneOf(c.x, c.z) === zone;
  });
  var fires = (B.campfires || []).filter(function (c) { return wZoneOf(c.x, c.z) === zone; });
  var jobs = [];
  if (signs.length) jobs.push(Promise.all([wLoad('noticeBoard'), wLoad('cartel')]).then(function (gl) {
    signs.forEach(function (s) {
      var g = wGroupAt(s.x, s.z);
      var rotY = g ? g.rotation.y : 0;
      wPlace(gl[0], s.x, s.z, rotY, 0.92, 72);
      wPlace(gl[1], s.x + Math.cos(rotY) * 1.35, s.z - Math.sin(rotY) * 1.35, rotY, 3.4, 64);
      if (g) wHide(g);
    });
  }));
  if (chests.length) jobs.push(Promise.all([wLoad('cofreBase'), wLoad('cofreTapa')]).then(function (g) {
    chests.forEach(function (c) { wChest(g[0], g[1], c, 1.02, null); });
  }));
  if (fires.length) jobs.push(Promise.all([wLoad('fosoFuego'), wLoad('bench'), wLoad('hoguera')]).then(function (g) {
    fires.forEach(function (cf) {
      var grp = wGroupAt(cf.x, cf.z);
      wPlace(g[0], cf.x, cf.z, 0, 2.25, 76, -0.04);
      wPlace(g[2], cf.x, cf.z, 0.7, 1.05, 76, 0.02);
      [-1, 1].forEach(function (sd) {
        wPlace(g[1], cf.x, cf.z + sd * 2.15, sd > 0 ? Math.PI : 0, 1.35, 68);
      });
      /* piedras/troncos/bancos primitivos fuera; llamas, luz y
         resplandor (refs del juego) se conservan */
      if (grp) wHide(grp, function (o) { return cf.flames.indexOf(o) < 0; });
    });
  }));
  return Promise.all(jobs);
}
/* cofre GLB partido en base/tapa: la tapa cuelga del lidPivot del
   juego, así la animación de apertura y el guardado no cambian */
function wChest(baseGltf, lidGltf, chest, scale, tint) {
  var grp = chest.group;
  if (!grp) return;
  var base = wClone(baseGltf, 0, 0.02, 0, 0, scale, grp, tint);
  base.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  if (chest.lidPivot) {
    var lid = wClone(lidGltf, 0, -0.84 * scale + 0.02, 0.48 * scale, 0, scale,
      chest.lidPivot, tint);
    lid.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  }
  wHide(grp, function (o) {
    var p = o, isNew = false;
    while (p) { if (p.userData && p.userData.ca) { isNew = true; break; } p = p.parent; }
    return !isNew;
  });
}
function wPropsValle() {
  var jobs = [];
  jobs.push(placeZone([
    ['nobori', -6.2, -25.8, 0.25, 1.05, 0.4, 68], ['nobori', 6.2, -25.8, -0.25, 1.05, 0.4, 68],
    ['shishi', -7.4, -22.8, 0.7, 1.1, 0.6, 64],
    ['engawaSteps', 0, -25.4, 0, 1.5, 0, 68],
    ['cristalGrande', 6.5, -25.5, 0.4, 1.15, 0.7, 68],
    ['mineral', -6.6, -27.5, 1.2, 2.4, 0.6, 64],
    ['seta', -8.8, 16.5, 0.5, 1.5, 0, 56], ['seta', 9.4, -8.5, 2.1, 1.3, 0, 56],
    ['seta', -11.5, -17, 1.0, 1.7, 0, 56],
    ['barril', 7.8, 23.5, 0.4, 1.35, 0.5, 60], ['caja', 8.9, 22.6, 0.7, 0.5, 0.55, 60],
    ['farolPoste', -3.6, 25.5, 0.9, 0.95, 0.4, 68], ['farolPoste', 3.6, -13.5, -0.9, 0.95, 0.4, 68],
    ['valla', -4.6, 8, Math.PI / 2, 0.95, 0, 64], ['valla', 4.6, -4, Math.PI / 2, 0.95, 0, 64]
  ], 'Cargando props del valle…'));
  /* el cristal decorativo procedural del santuario deja paso al GLB */
  var cg = wGroupAt(6.5, -25.5);
  if (cg) wHide(cg);
  jobs.push(wLoad('hierba').then(function (gltf) {
    var spots = [[-7, 12], [8, 4], [-12, -6], [13, -16], [-5, -24], [6, 20],
      [-16, 18], [18, 12], [-20, -14], [22, -20], [4, -28], [-9, 26]];
    var tr = spots.map(function (s, i) {
      return [s[0], B.groundH(s[0], s[1]) - 0.04, s[1], i * 1.13, 1.15];
    });
    wInstancedChunked(gltf, tr, 40, 54, {});
  }));
  return Promise.all(jobs);
}
function wPropsAldea() {
  var jobs = [];
  jobs.push(placeZone([
    ['lanternString', 76, 9.5, 0, 1.7, 0, 76], ['lanternString', 76, 20.5, 0, 1.7, 0, 76],
    ['nobori', 53.5, 14.6, Math.PI / 2, 1.05, 0.4, 68], ['nobori', 53.5, 21.4, Math.PI / 2, 1.05, 0.4, 68],
    ['shishi', 85.5, 8.5, -0.6, 1.1, 0.6, 64],
    ['barril', 61.5, 12.5, 0.3, 1.35, 0.5, 60], ['barril', 62.4, 13.4, 1.1, 1.2, 0.5, 60],
    ['caja', 90.5, 15.5, 0.4, 0.55, 0.6, 60], ['caja', 90.4, 16.7, 1.0, 0.45, 0.5, 60],
    ['seta', 58.5, 27.5, 0.8, 1.5, 0, 56], ['seta', 94.5, 4.5, 2.0, 1.3, 0, 56],
    ['floorEngawa', 74, 14, 0, 1.15, 0, 72, -0.42],
    ['fenceGate', 68, 30.5, 0.2, 1.0, 0, 68],
    ['bridge8', 84.5, 24.5, 1.15, 0.85, 0, 72, -0.55]
  ], 'Cargando props de la aldea…'));
  /* pozo GLB sobre el pozo procedural de la plaza */
  jobs.push(wLoad('pozo').then(function (gltf) {
    wPlace(gltf, 72.5, 17.5, 0.4, 2.7, 72);
    var well = wGroupAt(72.5, 17.5);
    if (well) wHide(well);
  }));
  /* carro procedural -> cajas/barriles GLB */
  jobs.push(Promise.all([wLoad('caja'), wLoad('barril')]).then(function (g) {
    wPlace(g[0], 84, 17, -0.5, 0.62, 68);
    wPlace(g[0], 84.9, 17.8, 0.3, 0.5, 68);
    wPlace(g[1], 83.1, 16.2, 0.8, 1.3, 68);
    var cart = wGroupAt(84, 17);
    if (cart) wHide(cart);
  }));
  /* faroles de misión: base de piedra GLB, llama/voluta/luz quedan */
  jobs.push(wLoad('stoneLantern').then(function (gltf) {
    (B.questLanterns || []).forEach(function (q) {
      wPlace(gltf, q.x, q.z, 0, 1.38, 76, 0, 0xb9a8e8);
      if (q.group) wHide(q.group, function (o) { return o !== q.flame; });
    });
  }));
  /* bambú: fuera las copas-icosaedro; racimos GLB en los centros
     de mata cosechados de los tallos instanciados (que se quedan
     como fondo con su textura de nudos) */
  jobs.push(wLoad('bambu').then(function (gltf) {
    HARVEST.bambooLeaves.forEach(function (m) { wHide(m); });
    var centers = {};
    HARVEST.bambooStalks.forEach(function (inst) {
      var m4 = new THREE.Matrix4(), v = new THREE.Vector3();
      for (var i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m4);
        v.setFromMatrixPosition(m4);
        var k = Math.round(v.x / 5) + ':' + Math.round(v.z / 5);
        if (!centers[k]) centers[k] = [v.x, v.z];
      }
    });
    var tr = Object.keys(centers).slice(0, 18).map(function (k, i) {
      var c = centers[k];
      return [c[0], B.groundH(c[0], c[1]) - 0.05, c[1], i * 0.97, 1.7];
    });
    wInstancedChunked(gltf, tr, 48, 64, {});
  }));
  /* forja de Goro: yunque, armero de katanas, caldero, barril y
     cajas GLB; brasas/llama/luz/hoja caliente se conservan */
  jobs.push(Promise.all([wLoad('yunque'), wLoad('katanaRack'), wLoad('caldero'),
    wLoad('barril'), wLoad('caja'), wLoad('stall')]).then(function (g) {
    var fx = 66.5, fz = 14.6, gy = B.groundH(fx, fz);
    var stall = wClone(g[5], fx, gy, fz - 0.6, Math.PI, 1.25, scene);
    B.registerCull(stall, fx, fz, 80);
    wPlace(g[0], fx + 0.55, fz + 0.85, -0.4, 3.4, 68);
    wPlace(g[1], fx - 1.85, fz + 1.05, 0, 1.05, 68);
    wPlace(g[2], fx - 1.35, fz - 0.55, 0.3, 2.6, 68, 1.55);
    wPlace(g[3], fx + 1.9, fz + 0.9, 0.5, 1.35, 68);
    wPlace(g[4], fx + 2.2, fz - 1.1, 0.8, 0.5, 68);
    var fp = B.forgeParts;
    if (fp && fp.group) {
      wHide(fp.group, function (o) {
        return o !== fp.coals && o !== fp.flame && o !== fp.hotBlade;
      });
    }
  }));
  return Promise.all(jobs);
}
function wPropsLago() {
  var jobs = [];
  jobs.push(placeZone([
    ['nobori', -63.8, 29.2, 0.7, 1.05, 0.4, 68], ['nobori', -63.8, 38.8, -0.7, 1.05, 0.4, 68],
    ['shishi', -66.5, 24.5, 1.2, 1.1, 0.6, 64],
    ['cristalGrande', -92.5, 24, 0.8, 1.3, 0.8, 68, 0, [-92.5, 24]],
    ['mineral', -70.5, 48.5, 2.0, 2.6, 0.6, 64],
    ['seta', -60.5, 20.5, 0.4, 1.6, 0, 56], ['seta', -88, 47, 1.7, 1.4, 0, 56],
    ['farolPoste', -64.6, 36.8, -0.8, 0.95, 0.4, 68],
    ['koi', -66, 43.5, 0.5, 0.9, 1.6, 64]
  ], 'Cargando props del lago…'));
  /* muelle: segmentos GLB + vallas laterales; tablones, postes y
     barandillas-cilindro primitivos fuera (colliders intactos) */
  jobs.push(Promise.all([wLoad('muelle'), wLoad('valla'), wLoad('barril'), wLoad('caja')]).then(function (g) {
    var tr = [];
    for (var i = 0; i < 4; i++)
      tr.push([-66.9 - i * 1.95, 0.08, 34, Math.PI / 2, [4.1, 1.25, 1.62]]);
    wInstanced(g[0], tr, { cull: [-70, 34, 68] });
    [-1, 1].forEach(function (sd) {
      var rail = wClone(g[1], -70.05, 0.52, 34 + sd * 1.02, 0, [1.02, 0.82, 1], scene);
      B.registerCull(rail, -70, 34, 76);
    });
    var end = wClone(g[1], -72.85, 0.52, 34, Math.PI / 2, [0.38, 0.82, 1], scene);
    B.registerCull(end, -72.85, 34, 76);
    wPlace(g[2], -65.1, 36.4, 0.4, 1.3, 64);
    wPlace(g[3], -64.2, 36.6, 0.7, 0.48, 64);
    if (B.lakeGroup) {
      wHide(B.lakeGroup, function (o) {
        var p = o.geometry.parameters || {};
        if (o.geometry.type === 'BoxGeometry' && Math.abs(p.height - 0.14) < 0.01) return true;
        if (o.geometry.type === 'CylinderGeometry' && p.height > 0.8) return true;
        if (o.geometry.type === 'CylinderGeometry' && Math.abs(p.radiusTop - 0.34) < 0.01) return true;
        if (o.geometry.type === 'BoxGeometry' && Math.abs(p.width - 0.85) < 0.01) return true;
        return false;
      });
    }
  }));
  /* juncos-cono fuera; hierba GLB instanciada en la orilla */
  jobs.push(wLoad('hierba').then(function (gltf) {
    var tr = [];
    for (var i = 0; i < 40; i++) {
      var a = i / 40 * Math.PI * 2 + (i % 5) * 0.07;
      if (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.34) continue;
      var r = 14.1 + (i % 4) * 0.45;
      var x = -80 + Math.cos(a) * r, z = 34 + Math.sin(a) * r;
      tr.push([x, -0.06, z, i * 1.31, 0.95 + (i % 3) * 0.22]);
    }
    wInstanced(gltf, tr, { cull: [-80, 34, 72], frustum: true });
    scene.children.slice().forEach(function (ch) {
      if (ch.isInstancedMesh && ch.geometry.type === 'ConeGeometry' &&
          Math.abs(ch.geometry.parameters.radius - 0.09) < 0.01 &&
          Math.abs(ch.geometry.parameters.height - 1.5) < 0.01) wHide(ch);
    });
    if (B.lakeGroup) wHide(B.lakeGroup, function (o) { return !!o.isInstancedMesh; });
  }));
  /* rocas de la orilla (dodecaedros del grupo del lago) */
  jobs.push(wLoad('hanaRockL').then(function (gltf) {
    if (!B.lakeGroup) return;
    var tr = [];
    wMeshes(B.lakeGroup).forEach(function (o) {
      if (o.geometry.type === 'DodecahedronGeometry') {
        var wp = new THREE.Vector3();
        o.getWorldPosition(wp);
        var r = o.geometry.parameters.radius;
        tr.push([wp.x, B.groundH(wp.x, wp.z) - 0.1, wp.z, o.rotation.y, r * 1.5]);
      }
    });
    wInstanced(gltf, tr, { cull: [-80, 34, 72] });
    wHide(B.lakeGroup, function (o) { return o.geometry.type === 'DodecahedronGeometry'; });
  }));
  /* barca de vela GLB sobre el grupo animado de la barca */
  jobs.push(wLoad('barcaVela').then(function (gltf) {
    var boat = wGroupAt(-68.5, 39.5);
    if (!boat) return;
    wClone(gltf, 0, -0.12, 0, Math.PI / 2, 4.4, boat);
    wHide(boat, function (o) {
      var p = o, isNew = false;
      while (p) { if (p.userData && p.userData.ca) { isNew = true; break; } p = p.parent; }
      return !isNew;
    });
  }));
  /* claro del duelo: faroles de piedra + nobori; anillos y
     pétalos (telegraph del duelo) se quedan */
  jobs.push(Promise.all([wLoad('stoneLantern'), wLoad('nobori')]).then(function (g) {
    var da = B.duelArena;
    if (da && da.group) {
      da.group.children.slice().forEach(function (ch) {
        if (ch.isGroup && wMeshes(ch).length >= 3) {
          var wp = new THREE.Vector3();
          ch.getWorldPosition(wp);
          wPlace(g[0], wp.x, wp.z, 0, 1.15, 76);
          wHide(ch);
        }
      });
    }
    wPlace(g[1], -55.5, 39.5, 0.8, 1.05, 68);
    wPlace(g[1], -66.5, 48.5, -0.8, 1.05, 68);
  }));
  return Promise.all(jobs);
}
function wZoneWorld(zone, label) {
  WORLD.zones[zone] = 'cargando';
  var chain = Promise.resolve();
  if (zone === 'valle') {
    chain = chain.then(function () { return wStep(label, wTerrainSky); });
  }
  chain = chain.then(function () { return wStep(label, function () { return wForest(zone); }); });
  chain = chain.then(function () { return wStep(label, function () { return wPath(zone); }); });
  chain = chain.then(function () { return wStep(label, function () { return wRocks(zone); }); });
  chain = chain.then(function () { return wStep(label, function () { return wLanterns(zone); }); });
  chain = chain.then(function () { return wStep(label, function () { return wSignsChestsCampfires(zone); }); });
  chain = chain.then(function () {
    return wStep(label, function () {
      return zone === 'valle' ? wPropsValle() :
        zone === 'aldea' ? wPropsAldea() : wPropsLago();
    });
  });
  return chain.then(function () { WORLD.zones[zone] = 'listo'; });
}

/* ---------- templo subterráneo + entrada (lazy por cercanía) ---------- */
function wTemple() {
  var D = B.dungeon;
  if (!D || !D.group) return Promise.resolve();
  var g = D.group, DZ = -170;
  var jobs = [];
  /* suelo/muros/techo con texturas CC0 de piedra */
  jobs.push(Promise.all([wTexture('texAdoquin', 7), wTexture('texMuro', 3),
    wTexture('texAcantilado', 5), wTexture('texMadera', 4)]).then(function (tex) {
    wMeshes(g).forEach(function (o) {
      var p = o.geometry.parameters || {};
      if (o.geometry.type === 'PlaneGeometry' && p.width > 20 && o.position.y < 1)
        wApplyTex(o, tex[0], 0.85);
      else if (o.geometry.type === 'PlaneGeometry' && p.width > 20)
        wApplyTex(o, tex[2], 0.4);
      else if (o.geometry.type === 'BoxGeometry' && Math.abs(p.height - 5.2) < 0.01)
        wApplyTex(o, tex[1], 0.72);
      else if (o.geometry.type === 'BoxGeometry' && p.width > 20 && Math.abs(p.height - 0.38) < 0.01)
        wApplyTex(o, tex[3], 0.62);
    });
  }));
  /* pilares -> columnas GLB instanciadas (18, 2 draw calls) */
  jobs.push(wLoad('columna').then(function (gltf) {
    var pillars = [[-6.2, 10], [6.2, 10], [-6.2, 18], [6.2, 18], [-2.45, 9], [2.45, 9],
      [-11.2, 8], [11.2, 8], [-11.2, -3], [11.2, -3], [-11.2, 2.5], [11.2, 2.5],
      [-2.65, -4], [2.65, -4], [-7.2, -5], [7.2, -5], [-7.2, -18], [7.2, -18]];
    var tr = pillars.map(function (p) {
      return [p[0], 0, p[1], 0, [0.88, 1.28, 0.88]];
    });
    wInstanced(gltf, tr, { parent: g, tint: 0x9a8fc0, frustum: true });
    wHide(g, function (o) {
      var p = o.geometry.parameters || {};
      if (o.geometry.type === 'CylinderGeometry' && Math.abs(p.height - 5.2) < 0.01) return true;
      if (o.geometry.type === 'TorusGeometry' && Math.abs(p.radius - 0.47) < 0.01) return true;
      if (o.geometry.type === 'BoxGeometry' && Math.abs(p.width - 1.05) < 0.01 &&
          (Math.abs(p.height - 0.4) < 0.01 || Math.abs(p.height - 0.45) < 0.01)) return true;
      return false;
    });
  }));
  /* braseros del puzle: foso de piedra + caldero GLB; llamas,
     resplandor, anillo de aviso y luz se conservan */
  jobs.push(Promise.all([wLoad('fosoFuego'), wLoad('caldero')]).then(function (gl) {
    (D.braseros || []).forEach(function (b) {
      var lz = b.z - DZ;
      wClone(gl[0], b.x, -0.02, lz, 0, 2.0, g);
      wClone(gl[1], b.x, 1.02, lz, 0.4, 3.1, g);
    });
    wHide(g, function (o) {
      var p = o.geometry.parameters || {};
      /* pedestal y cuenco del brasero (no pilares ni antorchas) */
      if (o.geometry.type === 'CylinderGeometry' && Math.abs(p.height - 1.05) < 0.01) return true;
      if (o.geometry.type === 'CylinderGeometry' && Math.abs(p.height - 0.48) < 0.01) return true;
      if (o.geometry.type === 'TorusGeometry' && Math.abs(p.radius - 0.6) < 0.01) return true;
      if (o.geometry.type === 'DodecahedronGeometry' && Math.abs(p.radius - 0.17) < 0.01) return true;
      return false;
    });
  }));
  /* reja del guardián: valla metálica GLB colgando del grupo que
     el juego hunde al abrir; emblema-runa se queda */
  jobs.push(wLoad('vallaMetal').then(function (gltf) {
    if (!D.gateGroup) return;
    wClone(gltf, 0, 0.02, 0, 0, [1.32, 1.52, 1], D.gateGroup, 0x8a7fb8);
    wHide(D.gateGroup, function (o) {
      var p = o, isNew = false;
      while (p) { if (p.userData && p.userData.ca) { isNew = true; break; } p = p.parent; }
      return !isNew && o.geometry.type !== 'OctahedronGeometry';
    });
  }));
  /* antorchas de pared GLB; llamas y resplandor quedan */
  jobs.push(wLoad('antorcha').then(function (gltf) {
    var torches = [[-6.35, 14, Math.PI / 2], [6.35, 14, -Math.PI / 2],
      [-11.35, 5.5, Math.PI / 2], [11.35, 5.5, -Math.PI / 2],
      [-11.35, -1.5, Math.PI / 2], [11.35, -1.5, -Math.PI / 2],
      [-7.35, -8, Math.PI / 2], [7.35, -8, -Math.PI / 2],
      [-7.35, -15, Math.PI / 2], [7.35, -15, -Math.PI / 2]];
    torches.forEach(function (t) {
      var grp = null;
      g.children.forEach(function (ch) {
        if (ch.isGroup && Math.abs(ch.position.x - t[0]) < 0.2 &&
            Math.abs(ch.position.z - t[1]) < 0.2) grp = ch;
      });
      var holder = wClone(gltf, t[0], 2.35, t[1], t[2], 1.5, g);
      holder.rotation.z = 0.18;
      if (grp) {
        var flames = [];
        (D.torches || []).forEach(function (dt) { flames = flames.concat(dt.flames || []); });
        wHide(grp, function (o) { return flames.indexOf(o) < 0; });
      }
    });
  }));
  /* estandartes -> nobori GLB; faroles colgantes GLB */
  jobs.push(Promise.all([wLoad('nobori'), wLoad('farolColgante')]).then(function (gl) {
    [[-11.0, 2.5, Math.PI / 2], [11.0, 2.5, -Math.PI / 2], [0, -18.1, 0],
     [-4.5, 18.1, Math.PI], [4.5, 18.1, Math.PI],
     [-8.6, 4, Math.PI / 2], [8.6, 4, -Math.PI / 2],
     [-8.6, -1, Math.PI / 2], [8.6, -1, -Math.PI / 2]].forEach(function (b) {
      wClone(gl[0], b[0], 0.55, b[1], b[2], 1.12, g, 0xcbb8ff);
    });
    /* estandartes-planos y su barra/emblema primitivos fuera */
    wHide(g, function (o) {
      var p = o.geometry.parameters || {};
      if (o.geometry.type === 'PlaneGeometry' && Math.abs(p.width - 1.6) < 0.01) return true;
      if (o.geometry.type === 'CylinderGeometry' && Math.abs(p.height - 2.0) < 0.01 &&
          Math.abs(p.radiusTop - 0.05) < 0.01) return true;
      return false;
    });
    [[0, 14], [-6, 2.5], [6, 2.5], [0, -11.5]].forEach(function (L) {
      wClone(gl[1], L[0], 5.15, L[1], 0, 1.05, g);
    });
    wHide(g, function (o) {
      return o.geometry.type === 'OctahedronGeometry' &&
        Math.abs((o.geometry.parameters || {}).radius - 0.34) < 0.01;
    });
  }));
  /* estatuas guardianas + cristales + cofre del templo */
  jobs.push(Promise.all([wLoad('zorroEstatua'), wLoad('pedestal'),
    wLoad('cristalGrande'), wLoad('mineral')]).then(function (gl) {
    [-5.6, 5.6].forEach(function (px) {
      wClone(gl[1], px, 0, -16.6, 0, 0.85, g, 0x9a8fc0);
      wClone(gl[0], px, 1.55, -16.6, px < 0 ? 0.25 : -0.25, 0.72, g, 0xb9a8e8);
      var st = null;
      g.children.forEach(function (ch) {
        if (ch.isGroup && Math.abs(ch.position.x - px) < 0.2 &&
            Math.abs(ch.position.z + 16.6) < 0.2) st = ch;
      });
      if (st) wHide(st);
    });
    [[-6, 18.1], [6, 18.1], [-10.8, -3.1], [10.8, -3.1], [-7, -18.1], [7, -18.1]]
      .forEach(function (p, i) {
        wClone(i % 2 ? gl[3] : gl[2], p[0], 0, p[1], i * 1.1,
          i % 2 ? 2.6 : 1.05, g, i % 2 ? 0x9fd8ff : 0xd8b8ff);
      });
    wHide(g, function (o) {
      var p = o.geometry.parameters || {};
      return o.geometry.type === 'OctahedronGeometry' && p.radius >= 0.18 && p.radius <= 0.34 &&
        o.position.y < 1.6 && Math.abs(o.position.z) > 2.5;
    });
  }));
  jobs.push(Promise.all([wLoad('cofreBase'), wLoad('cofreTapa')]).then(function (gl) {
    var chest = (B.chests || []).filter(function (c) { return c.dungeon; })[0];
    if (chest) wChest(gl[0], gl[1], chest, 1.18, 0xc9a8ff);
  }));
  /* props de sala: armero, cajas, barriles, faroles de suelo */
  jobs.push(Promise.all([wLoad('katanaRack'), wLoad('caja'), wLoad('barril'),
    wLoad('farolKay'), wLoad('arco'), wLoad('puertaArco')]).then(function (gl) {
    wClone(gl[0], -5.2, 0, 12.5, 0.9, 1.05, g);
    wClone(gl[1], 5.4, 0, 12.8, 0.4, 0.55, g);
    wClone(gl[2], 6.3, 0, 11.8, 0.8, 1.35, g);
    wClone(gl[1], -10.2, 0, -2.2, 1.1, 0.5, g);
    wClone(gl[2], 10.2, 0, 6.8, 0.2, 1.3, g);
    [[-3.4, 10.5], [3.4, 10.5], [-3.4, -5.5], [3.4, -5.5]].forEach(function (p) {
      wClone(gl[3], p[0], 0, p[1], 0.5, 1.25, g);
    });
    /* arcos GLB en los vanos de puerta (sin collider nuevo: el
       vano sigue libre, el arco abraza los pilares existentes) */
    wClone(gl[4], 0, 0, 9, 0, [1.45, 1.42, 1], g, 0x9a8fc0);
    wClone(gl[5], 0, 0, -4, 0, [1.85, 1.5, 1], g, 0x8a7fb8);
    wClone(gl[5], 0, 0, 18.05, Math.PI, [1.6, 1.45, 1], g, 0x9fd8ff);
  }));
  /* cartel interior -> tablón GLB */
  jobs.push(wLoad('noticeBoard').then(function (gltf) {
    wClone(gltf, -5.7, 0, 16.9, 0.9, 0.92, g, 0xcbb8ff);
    var sg = null;
    g.children.forEach(function (ch) {
      if (ch.isGroup && Math.abs(ch.position.x + 5.7) < 0.2 &&
          Math.abs(ch.position.z - 16.9) < 0.2) sg = ch;
    });
    if (sg) wHide(sg);
  }));
  return Promise.all(jobs);
}
function wTempleEntrance() {
  var jobs = [];
  jobs.push(Promise.all([wLoad('arco'), wLoad('columna'), wLoad('cristalGrande'),
    wLoad('farolKay'), wLoad('noticeBoard'), wLoad('nobori')]).then(function (gl) {
    var ex = 8, ez = -31;
    wPlace(gl[0], ex, ez + 1.15, 0, [1.55, 1.25, 1], 80, 0, 0x9a8fc0);
    wPlace(gl[1], ex - 2.9, ez + 1.6, 0, [0.8, 0.72, 0.8], 76, 0, 0x9a8fc0);
    wPlace(gl[1], ex + 2.9, ez + 1.6, 0, [0.8, 0.72, 0.8], 76, 0, 0x9a8fc0);
    wPlace(gl[2], ex - 3.9, ez - 0.6, 0.6, 1.2, 72, 0, 0xd8b8ff);
    wPlace(gl[2], ex + 3.9, ez - 0.6, 2.2, 1.0, 72, 0, 0x9fd8ff);
    wPlace(gl[3], ex - 2.9, ez + 2.6, 0.4, 1.3, 72);
    wPlace(gl[3], ex + 2.9, ez + 2.6, -0.4, 1.3, 72);
    wPlace(gl[5], ex - 4.6, ez + 2.2, 0.35, 1.05, 72, 0, 0xcbb8ff);
    wPlace(gl[5], ex + 4.6, ez + 2.2, -0.35, 1.05, 72, 0, 0xcbb8ff);
    /* cartel de la entrada -> tablón GLB */
    var sg = wGroupAt(5.3, -27.2);
    wPlace(gl[4], 5.3, -27.2, 0.55, 0.92, 72);
    if (sg) wHide(sg);
    /* faroles de llama azul: primitivas fuera, llama queda */
    [-2.9, 2.9].forEach(function (px) {
      var lg = wGroupAt(ex + px, ez + 1.6);
      if (lg) {
        var flames = [];
        (B.dungeon.torches || []).forEach(function (dt) { flames = flames.concat(dt.flames || []); });
        wHide(lg, function (o) { return flames.indexOf(o) < 0; });
      }
    });
  }));
  return Promise.all(jobs);
}
var templePromise = null;
function startTemple() {
  if (templePromise) return templePromise;
  WORLD.templeStarted = true;
  progress.total += 2;
  templePromise = wStep('Cargando el Templo Subterráneo…', wTemple)
    .then(function () { return wStep('Cargando el Templo Subterráneo…', wTempleEntrance); })
    .then(function () {
      WORLD.templeLoaded = true;
      WORLD.zones.templo = 'listo';
    });
  return templePromise;
}
CA.forceTemple = startTemple;


/* ================================================================
   ZETA VRM — carga, fusión de primitivas, materiales, attachments
   ================================================================ */
var VRM_SCALE = 1.78; /* 1,81 m de modelo -> ~3,2 m, a la altura de los NPC */
var vrmRoot = null, bones = {}, springBones = [], faceMeshes = [];
var tailSegs = [], swordMount = null, hatGroup = null;
var morphIndex = {}; /* preset -> índice de morph tras la poda del optimizador */

function mergeSkinned(root) {
  /* Las primitivas VRoid comparten accesores de vértice y se diferencian
     solo por índices (pelo: 114 prims, mismo material). Fusionar =
     atributos compartidos una vez + índices concatenados. Si los
     atributos no son idénticos, se intenta mergeGeometries y si no,
     se dejan las primitivas como están (fallback documentado). */
  var meshes = [];
  root.traverse(function (o) { if (o.isSkinnedMesh) meshes.push(o); });
  var before = meshes.length;
  var groups = {};
  meshes.forEach(function (m) {
    var morphSig = m.geometry.morphAttributes && m.geometry.morphAttributes.position
      ? m.geometry.morphAttributes.position.length : 0;
    var key = (m.parent ? m.parent.uuid : '') + '|' +
      (m.material ? m.material.uuid : '') + '|' +
      (m.skeleton ? m.skeleton.uuid : '') + '|' + morphSig;
    (groups[key] = groups[key] || []).push(m);
  });
  var merged = 0;
  Object.keys(groups).forEach(function (key) {
    var list = groups[key];
    if (list.length < 2) return;
    var first = list[0];
    var shared = list.every(function (m) {
      return m.geometry.attributes.position === first.geometry.attributes.position &&
        m.geometry.attributes.normal === first.geometry.attributes.normal &&
        m.geometry.index;
    });
    var geo = null;
    if (shared) {
      var total = 0;
      list.forEach(function (m) { total += m.geometry.index.count; });
      var idx = new Uint32Array(total), off = 0;
      list.forEach(function (m) {
        idx.set(m.geometry.index.array, off);
        off += m.geometry.index.count;
      });
      geo = first.geometry.clone();
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
    } else if (THREE.BufferGeometryUtils && THREE.BufferGeometryUtils.mergeGeometries) {
      try { geo = THREE.BufferGeometryUtils.mergeGeometries(list.map(function (m) { return m.geometry; }), false); }
      catch (e) { geo = null; }
    }
    if (!geo) return; /* fallback: primitivas sin fusionar */
    var mesh = new THREE.SkinnedMesh(geo, first.material);
    mesh.name = first.name + '-fusionado';
    mesh.frustumCulled = false;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = false;
    if (first.morphTargetInfluences) {
      mesh.morphTargetInfluences = first.morphTargetInfluences.slice();
      if (first.morphTargetDictionary) mesh.morphTargetDictionary = first.morphTargetDictionary;
    }
    first.parent.add(mesh);
    mesh.bind(first.skeleton, first.bindMatrix);
    list.forEach(function (m) { m.parent.remove(m); });
    merged += list.length - 1;
  });
  var after = 0;
  root.traverse(function (o) { if (o.isSkinnedMesh) after++; });
  CA.stats.vrmMeshesBefore = before;
  CA.stats.vrmMeshesAfter = after;
  CA.stats.vrmMergedPrims = merged;
  return after;
}

function tuneVrmMaterials(root) {
  var maxAniso = 1;
  try { maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  var seen = {};
  root.traverse(function (o) {
    if (!o.isMesh || !o.material) return;
    var src = o.material;
    if (seen[src.uuid]) { o.material = seen[src.uuid]; return; }
    /* MToon no viene en el bundle; MeshToonMaterial da el sombreado anime
       suave y responde a sol/rim/noche, a diferencia del unlit del VRM. */
    var m = new THREE.MeshToonMaterial({
      name: src.name, map: src.map || null,
      color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
      transparent: !!src.transparent, alphaTest: src.alphaTest || 0,
      side: src.side
    });
    if (m.map) m.map.anisotropy = maxAniso;
    var n = src.name || '';
    /* setRGB sin espacio = lineal (se ve mucho más claro); SRGB = el tono pensado */
    if (n.indexOf('Tops') >= 0) m.color.setRGB(0.10, 0.13, 0.28, THREE.SRGBColorSpace); /* hoodie blanco -> kimono oscuro azul/negro */
    else if (n.indexOf('Bottoms') >= 0) m.color.setRGB(0.55, 0.60, 0.78, THREE.SRGBColorSpace);
    else if (n.indexOf('Shoes') >= 0) m.color.setRGB(0.65, 0.45, 0.45, THREE.SRGBColorSpace);
    else if (n.indexOf('Hair') >= 0) m.color.setRGB(0.92, 0.96, 1.12);  /* pelo negro con brillo azulado */
    else if (n.indexOf('EyeIris') >= 0) { m.emissive = new THREE.Color(0x1d4ed8); m.emissiveIntensity = 0.35; }
    if (src.transparent) { m.depthWrite = false; o.renderOrder = 3; }
    seen[src.uuid] = m;
    o.material = m;
  });
}

function buildZanpakuto() {
  /* Hoja curva simple + tsuba. El grupo ES hero.sword: el smear del juego
     muestrea hero.sword y su punta local (0,1.72,0), y animateHero le pone
     rotation.x (swX) cada frame, así que la estela sigue la hoja real. */
  var g = new THREE.Group();
  g.name = 'zanpakuto';
  g.scale.setScalar(0.58); /* punta 1.72 local -> ~1.78 m en mundo */
  var shape = new THREE.Shape();
  shape.moveTo(-0.038, 0.10);
  shape.quadraticCurveTo(-0.030, 0.95, 0.055, 1.66);
  shape.quadraticCurveTo(0.075, 1.72, 0.045, 1.72);
  shape.quadraticCurveTo(-0.005, 0.95, 0.038, 0.10);
  shape.closePath();
  var bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false });
  bladeGeo.translate(0, 0, -0.008);
  var blade = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({
    color: 0xdff4ff, metalness: 0.85, roughness: 0.22,
    emissive: 0x67e8f9, emissiveIntensity: 0.05
  }));
  blade.castShadow = false;
  g.add(blade);
  var edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.45, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.55 }));
  edge.position.set(0.028, 0.88, 0); edge.rotation.z = -0.045;
  g.add(edge);
  var tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.028, 18),
    new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.8, roughness: 0.35 }));
  tsuba.position.y = 0.085; g.add(tsuba);
  var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.44, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e2a4a, roughness: 0.85 }));
  grip.position.y = -0.14; g.add(grip);
  for (var i = 0; i < 3; i++) {
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.7 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.26 + i * 0.13;
    g.add(ring);
  }
  var pommel = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.3 }));
  pommel.position.y = -0.38; g.add(pommel);
  hero.blade = blade; /* animateHero regula su emissiveIntensity al cargar */
  return g;
}

function buildHat() {
  var g = new THREE.Group();
  g.name = 'sombrero-paja';
  var straw = new THREE.MeshStandardMaterial({ color: 0xd9b36a, roughness: 1, side: THREE.DoubleSide });
  var brim = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.10, 20, 1, true), straw);
  brim.castShadow = true;
  g.add(brim);
  var crown = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), straw);
  crown.scale.set(1, 0.55, 1); crown.position.y = 0.045;
  g.add(crown);
  var band = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.018, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xc22e2e, roughness: 0.8 }));
  band.rotation.x = Math.PI / 2; band.position.y = 0.02;
  g.add(band);
  return g;
}

function buildTail() {
  /* Cola marrón segmentada (identidad Zeta), oscila con spring simple. */
  var root = new THREE.Group();
  root.name = 'cola';
  var mat = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.95 });
  var matTip = new THREE.MeshStandardMaterial({ color: 0xa9743c, roughness: 0.95 });
  var parent = root;
  tailSegs = [];
  for (var i = 0; i < 5; i++) {
    var seg = new THREE.Group();
    seg.position.y = i === 0 ? 0 : -0.15;
    var r = 0.05 - i * 0.006;
    var ball = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i === 4 ? matTip : mat);
    ball.scale.set(1, 1.7, 1);
    ball.position.y = -0.075;
    ball.castShadow = true;
    seg.add(ball);
    parent.add(seg);
    tailSegs.push(seg);
    parent = seg;
  }
  return root;
}

function ghostProxy() {
  /* Silueta barata para la esquiva: spawnGhost clona hero.group y pinta
     todo con un material fantasma. Clonar el SkinnedMesh rompería el
     esqueleto (bind pose compartida) y costaría por esquiva. */
  var g = new THREE.Group();
  g.name = 'ghost-proxy';
  var body = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 1.55, 4, 10),
    new THREE.MeshBasicMaterial());
  body.position.y = 1.62;
  var head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10),
    new THREE.MeshBasicMaterial());
  head.position.y = 2.86;
  var sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.12),
    new THREE.MeshBasicMaterial());
  sword.position.set(-0.62, 1.9, 0.25);
  sword.rotation.z = 0.7;
  g.add(body); g.add(head); g.add(sword);
  return g;
}

function loadVrm() {
  return loadTemplate('zeta', ['assets/zeta.vrm.b64.part1', 'assets/zeta.vrm.b64.part2']).then(function (gltf) {
    var json = gltf.parser.json;
    var vrmExt = json.extensions && json.extensions.VRM;
    if (!vrmExt || !vrmExt.humanoid) throw new Error('sin extensión VRM humanoid');
    var root = gltf.scene;
    root.traverse(function (o) {
      if (o.isSkinnedMesh) {
        o.frustumCulled = false;
        var n = (o.material && o.material.name) || '';
        o.castShadow = /Body|Tops|Bottoms|Hair/.test(n); /* selectivo */
        o.receiveShadow = false;
      }
    });
    tuneVrmMaterials(root);
    mergeSkinned(root);
    faceMeshes = [];
    root.traverse(function (o) {
      if (o.isSkinnedMesh && o.morphTargetInfluences && o.morphTargetInfluences.length) faceMeshes.push(o);
    });
    /* índices de expresión tras la poda de morphs del optimizador */
    var groups = (vrmExt.blendShapeMaster && vrmExt.blendShapeMaster.blendShapeGroups) || [];
    groups.forEach(function (gr) {
      if (gr.binds && gr.binds.length) morphIndex[gr.presetName || gr.name] = gr.binds[0].index;
    });
    CA.stats.morphs = morphIndex;
    CA.stats.faceMeshes = faceMeshes.length;

    /* huesos humanoid por índice de nodo */
    var nodePromises = vrmExt.humanoid.humanBones.map(function (hb) {
      return gltf.parser.getDependency('node', hb.node).then(function (node) {
        bones[hb.bone] = node;
      });
    });
    /* huesos spring (pelo/capucha/cordones) de secondaryAnimation */
    var springIdx = [];
    var sec = vrmExt.secondaryAnimation || {};
    (sec.boneGroups || []).forEach(function (bg) {
      (bg.bones || []).forEach(function (idx) { springIdx.push(idx); });
    });
    springIdx.forEach(function (idx) {
      nodePromises.push(gltf.parser.getDependency('node', idx).then(function (node) {
        springBones.push({ node: node, phase: springBones.length * 1.37, x: 0, z: 0, vx: 0, vz: 0 });
        node.children.forEach(function (ch) {
          springBones.push({ node: ch, phase: springBones.length * 1.37 + 0.6, x: 0, z: 0, vx: 0, vz: 0 });
        });
      }));
    });
    return Promise.all(nodePromises).then(function () {
      CA.stats.bones = Object.keys(bones).length;
      CA.stats.springBones = springBones.length;
      attachVrm(root);
    });
  });
}

function attachVrm(root) {
  vrmRoot = new THREE.Group();
  vrmRoot.name = 'zeta-vrm';
  vrmRoot.userData.ca = 'zeta';
  vrmRoot.rotation.y = Math.PI; /* el modelo mira a -Z; el juego, a +Z */
  vrmRoot.add(root);

  /* ocultar visual procedural conservando blob de sombra y luz rim */
  var keep = [];
  hero.group.children.slice().forEach(function (ch) {
    var isBlob = ch.isMesh && ch.geometry && ch.geometry.type === 'CircleGeometry' && ch.renderOrder === 1;
    if (ch.isPointLight || isBlob) { keep.push(ch); return; }
    ch.visible = false;
    /* el clon de la esquiva no debe arrastrar todo el subárbol procedural */
    ch.clone = function () { return new THREE.Group(); };
  });
  CA.stats.heroKept = keep.length;
  hero.group.add(vrmRoot);
  vrmRoot.clone = function () { return ghostProxy(); };

  /* attachments */
  if (bones.rightHand) {
    swordMount = new THREE.Group();
    /* hoja a lo largo de la mano (+X en T-pose); compensa el swX=0.5 idle */
    swordMount.quaternion.setFromEuler(new THREE.Euler(-0.5, 0, -Math.PI / 2, 'ZXY'));
    bones.rightHand.add(swordMount);
    var sword = buildZanpakuto();
    swordMount.add(sword);
    hero.sword = sword;
  }
  if (bones.upperChest) {
    hatGroup = buildHat();
    hatGroup.position.set(0, 0.10, 0.16); /* espalda = +Z en espacio modelo */
    hatGroup.rotation.x = 1.35;
    bones.upperChest.add(hatGroup);
  }
  if (bones.hips) {
    var tail = buildTail();
    tail.position.set(0, -0.03, 0.13);
    tail.rotation.x = -0.55;
    bones.hips.add(tail);
  }
  /* cinta del duelo (cosmético de Kaede): pasa a la cabeza VRM */
  if (hero.ribbon && bones.head) {
    if (hero.ribbon.parent) hero.ribbon.parent.remove(hero.ribbon);
    hero.ribbon.position.set(0.13, 0.17, 0.03);
    hero.ribbon.scale.setScalar(0.55);
    bones.head.add(hero.ribbon);
  }
  /* dedos de la mano derecha cerrados sobre la empuñadura */
  ['rightIndex', 'rightMiddle', 'rightRing', 'rightLittle'].forEach(function (f) {
    [['Proximal', 0.95], ['Intermediate', 1.15], ['Distal', 0.85]].forEach(function (part) {
      var b = bones[f + part[0]];
      if (b) b.rotation.z = -part[1];
    });
  });
  ['leftIndex', 'leftMiddle', 'leftRing', 'leftLittle'].forEach(function (f) {
    [['Proximal', 0.38], ['Intermediate', 0.45], ['Distal', 0.35]].forEach(function (part) {
      var b = bones[f + part[0]];
      if (b) b.rotation.z = part[1];
    });
  });
  if (bones.rightThumbProximal) bones.rightThumbProximal.rotation.z = -0.5;
  if (bones.leftThumbProximal) bones.leftThumbProximal.rotation.z = 0.35;

  CA.vrm = { root: vrmRoot, bones: bones, scale: VRM_SCALE };
  initPose();
}

/* ================================================================
   ANIMACIÓN POR HUESOS — lee player, no altera timings de combate
   Canales en espacio del cuerpo: fwd = hacia el frente del modelo
   (-Z local), out = hacia fuera del costado, up = arriba.
   ================================================================ */
var CHANNELS = ['hipsY', 'hipsYaw', 'hipsRoll', 'spinePitch', 'chestPitch', 'chestYaw',
  'neckPitch', 'headYaw', 'headPitch', 'headRoll',
  'aRf', 'aRo', 'aRu', 'faRf', 'faRo', 'faRu', 'aLf', 'aLo', 'aLu', 'faLf', 'faLo', 'faLu',
  'lRf', 'lRo', 'shinRf', 'footR', 'lLf', 'lLo', 'shinLf', 'footL'];
var POSE_IDLE = {
  hipsY: 0, hipsYaw: 0, hipsRoll: 0, spinePitch: 0.04, chestPitch: 0.03, chestYaw: 0,
  neckPitch: 0, headYaw: 0, headPitch: 0.02, headRoll: 0,
  aRf: 0.02, aRo: 0.20, aRu: -1, faRf: 0.16, faRo: 0.17, faRu: -0.92,
  aLf: 0.02, aLo: 0.20, aLu: -1, faLf: 0.16, faLo: 0.17, faLu: -0.92,
  lRf: 0, lRo: 0.07, shinRf: -0.03, footR: -0.12,
  lLf: 0, lLo: 0.07, shinLf: -0.03, footL: -0.12
};
var POSE_GUARD = Object.assign({}, POSE_IDLE, {
  hipsY: -0.035, spinePitch: 0.10, chestPitch: 0.08, chestYaw: -0.22,
  aRf: 0.52, aRo: 0.34, aRu: -0.52, faRf: 0.78, faRo: 0.22, faRu: -0.10,
  aLf: 0.34, aLo: 0.42, aLu: -0.68, faLf: 0.55, faLo: 0.34, faLu: -0.42,
  lRf: -0.28, lRo: 0.12, shinRf: -0.34, lLf: 0.32, lLo: 0.10, shinLf: 0.10
});
function poseWith(base, over) { return Object.assign({}, base, over); }
/* poses clave por familia de MOVES: w=anticipación, s=impacto, f=follow/overshoot */
var ATTACK_POSES = {
  corte1: { hitT: 0.36,
    w: poseWith(POSE_GUARD, { aRf: -0.38, aRo: 1.02, aRu: 0.28, faRf: -0.22, faRo: 0.92, faRu: 0.48, chestYaw: 0.58, spinePitch: 0.05, aLf: 0.55, aLo: 0.55, aLu: -0.35 }),
    s: poseWith(POSE_GUARD, { aRf: 0.88, aRo: -0.58, aRu: 0.16, faRf: 0.98, faRo: -0.36, faRu: 0.10, chestYaw: -0.58, spinePitch: 0.18, hipsY: -0.05 }),
    f: poseWith(POSE_GUARD, { aRf: 0.72, aRo: -0.84, aRu: 0.02, faRf: 0.82, faRo: -0.62, faRu: -0.08, chestYaw: -0.78, spinePitch: 0.24, hipsY: -0.07 }) },
  corte2: { hitT: 0.36,
    w: poseWith(POSE_GUARD, { aRf: 0.82, aRo: -0.62, aRu: 0.10, faRf: 0.92, faRo: -0.40, faRu: 0.04, chestYaw: -0.58, spinePitch: 0.16 }),
    s: poseWith(POSE_GUARD, { aRf: 0.52, aRo: 0.98, aRu: 0.32, faRf: 0.42, faRo: 0.95, faRu: 0.42, chestYaw: 0.58, spinePitch: 0.12, hipsY: -0.05 }),
    f: poseWith(POSE_GUARD, { aRf: 0.30, aRo: 1.16, aRu: 0.42, faRf: 0.18, faRo: 1.05, faRu: 0.58, chestYaw: 0.78, spinePitch: 0.08, hipsY: -0.04 }) },
  giro: { hitT: 0.35,
    w: poseWith(POSE_GUARD, { hipsY: -0.09, chestYaw: 0.62, aRf: -0.3, aRo: 0.85, aRu: -0.25, aLf: 0.4, aLo: 0.85, aLu: -0.25 }),
    s: poseWith(POSE_GUARD, { hipsY: -0.04, chestYaw: 0, spinePitch: 0.12, aRf: 0, aRo: 1.08, aRu: 0.12, faRf: 0, faRo: 1.05, faRu: 0.14, aLf: 0, aLo: 1.08, aLu: 0.12, faLf: 0, faLo: 1.05, faLu: 0.14 }),
    f: poseWith(POSE_GUARD, { hipsY: -0.06, chestYaw: -0.4, aRf: 0.45, aRo: -0.3, aRu: -0.5, aLf: -0.3, aLo: 0.7, aLu: -0.4 }) },
  remate: { hitT: 0.44,
    w: poseWith(POSE_GUARD, { aRf: -0.55, aRo: 0.32, aRu: 1.18, faRf: -0.78, faRo: 0.22, faRu: 1.02, aLf: 0.2, aLo: 0.52, aLu: 0.82, faLf: 0.1, faLo: 0.4, faLu: 0.95, spinePitch: -0.16, chestPitch: -0.10, hipsY: 0.02, headPitch: -0.18 }),
    s: poseWith(POSE_GUARD, { aRf: 0.78, aRo: 0.16, aRu: -0.88, faRf: 0.58, faRo: 0.10, faRu: -0.98, aLf: 0.3, aLo: 0.6, aLu: -0.7, spinePitch: 0.42, chestPitch: 0.30, hipsY: -0.13, headPitch: 0.22, lLf: 0.58, shinLf: 0.12, lRf: -0.62, shinRf: -0.55 }),
    f: poseWith(POSE_GUARD, { aRf: 0.62, aRo: 0.10, aRu: -1.02, faRf: 0.42, faRo: 0.05, faRu: -1.08, spinePitch: 0.52, chestPitch: 0.36, hipsY: -0.17, headPitch: 0.30 }) },
  estocada: { hitT: 0.34,
    w: poseWith(POSE_GUARD, { aRf: -0.72, aRo: 0.42, aRu: -0.08, faRf: -0.45, faRo: 0.38, faRu: 0.22, chestYaw: 0.52, spinePitch: -0.04, hipsY: -0.03 }),
    s: poseWith(POSE_GUARD, { aRf: 1.16, aRo: 0.06, aRu: 0.06, faRf: 1.22, faRo: 0.03, faRu: 0.06, aLf: -0.72, aLo: 0.62, aLu: -0.35, faLf: -0.55, faLo: 0.55, faLu: -0.55, chestYaw: -0.48, spinePitch: 0.34, hipsY: -0.07, lLf: 0.62, shinLf: 0.18, lRf: -0.68, shinRf: -0.42 }),
    f: poseWith(POSE_GUARD, { aRf: 1.10, aRo: 0.02, aRu: 0.0, faRf: 1.16, faRo: 0.0, faRu: 0.0, chestYaw: -0.58, spinePitch: 0.42, hipsY: -0.09 }) },
  lanzador: { hitT: 0.35,
    w: poseWith(POSE_GUARD, { aRf: -0.42, aRo: 0.38, aRu: -0.92, faRf: -0.25, faRo: 0.30, faRu: -0.85, spinePitch: 0.32, hipsY: -0.12, headPitch: 0.18 }),
    s: poseWith(POSE_GUARD, { aRf: 0.48, aRo: 0.30, aRu: 1.22, faRf: 0.30, faRo: 0.22, faRu: 1.18, aLf: -0.4, aLo: 0.7, aLu: -0.6, spinePitch: -0.20, hipsY: 0.03, headPitch: -0.22 }),
    f: poseWith(POSE_GUARD, { aRf: -0.28, aRo: 0.34, aRu: 1.16, faRf: -0.45, faRo: 0.26, faRu: 1.05, spinePitch: -0.26, hipsY: 0.02, headPitch: -0.26 }) }
};
ATTACK_POSES.martillo = Object.assign({}, ATTACK_POSES.remate, { hitT: 0.47 });
ATTACK_POSES.caida = Object.assign({}, ATTACK_POSES.remate, { hitT: 0.60 });
ATTACK_POSES.estocadaPesada = Object.assign({}, ATTACK_POSES.estocada, { hitT: 0.36 });
ATTACK_POSES.cargado = Object.assign({}, ATTACK_POSES.estocada, { hitT: 0.31 });
ATTACK_POSES.rafaga = Object.assign({}, ATTACK_POSES.corte1, { hitT: 0.29, rafaga: true });
var AIR_LEGS = { lLf: 0.55, lLo: 0.14, shinLf: -0.55, footL: -0.35, lRf: -0.38, lRo: 0.14, shinRf: -0.18, footR: -0.4 };
['aire1', 'aire2', 'aire3'].forEach(function (k, i) {
  var src = ATTACK_POSES[['corte1', 'corte2', 'giro'][i]];
  ATTACK_POSES[k] = { hitT: src.hitT,
    w: poseWith(src.w, AIR_LEGS), s: poseWith(src.s, AIR_LEGS), f: poseWith(src.f, AIR_LEGS) };
});

var P = Object.assign({}, POSE_IDLE);      /* pose actual (amortiguada) */
var prevPos = null, speedSm = 0, velSm = { x: 0, z: 0 }, accSm = { x: 0, z: 0 };
var actW = 0, blinkT = 0, nextBlink = 2.4, exprSm = { angry: 0, joy: 0 };
var dashSpin = 0;
function initPose() {
  P = Object.assign({}, POSE_IDLE);
  prevPos = player.pos.clone();
  speedSm = 0; actW = 0;
}

function sampleAttack(kind, at, out) {
  var def = ATTACK_POSES[kind];
  if (!def) return false;
  var hitT = def.hitT;
  var windT = Math.min(0.30, hitT * 0.58);
  var followT = Math.min(0.92, hitT + 0.30);
  var a, b, f;
  if (at < windT) { a = POSE_GUARD; b = def.w; f = smooth(at / Math.max(0.001, windT)); }
  else if (at < hitT) { a = def.w; b = def.s; f = easeIn((at - windT) / Math.max(0.001, hitT - windT)); }
  else if (at < followT) { a = def.s; b = def.f; f = easeOutBack((at - hitT) / Math.max(0.001, followT - hitT), 1.35); }
  else { a = def.f; b = POSE_GUARD; f = smooth((at - followT) / Math.max(0.001, 1 - followT)); }
  CHANNELS.forEach(function (k) { out[k] = a[k] + (b[k] - a[k]) * f; });
  if (def.rafaga && at > windT && at < followT) {
    var ph = (at - windT) / Math.max(0.001, followT - windT) * Math.PI * 6;
    out.aRf = 0.85 + Math.sin(ph) * 0.45;
    out.aRo = -0.1 + Math.cos(ph) * 0.65;
    out.faRf = 0.95 + Math.cos(ph) * 0.3;
    out.chestYaw = Math.sin(ph + 0.9) * 0.5;
  }
  return true;
}

var _atkPose = Object.assign({}, POSE_GUARD);
function computeTarget(dt, t) {
  var T = Object.assign({}, POSE_IDLE);
  var inGame = state.playing && !state.over;
  /* velocidad real desde el desplazamiento (anti foot-sliding) */
  var vx = 0, vz = 0;
  if (prevPos && dt > 0) {
    vx = (player.pos.x - prevPos.x) / dt;
    vz = (player.pos.z - prevPos.z) / dt;
    if (Math.abs(vx) > 60) vx = velSm.x;
    if (Math.abs(vz) > 60) vz = velSm.z;
  }
  accSm.x = damp(accSm.x, dt > 0 ? (vx - velSm.x) / dt : 0, 6, dt);
  accSm.z = damp(accSm.z, dt > 0 ? (vz - velSm.z) / dt : 0, 6, dt);
  velSm.x = vx; velSm.z = vz;
  if (!prevPos) prevPos = player.pos.clone(); else prevPos.copy(player.pos);
  var speed = Math.hypot(vx, vz);
  speedSm = damp(speedSm, speed, 10, dt);
  var f = player.facing;
  var fwdX = Math.sin(f), fwdZ = Math.cos(f), rgtX = Math.cos(f), rgtZ = -Math.sin(f);
  var velF = vx * fwdX + vz * fwdZ, velR = vx * rgtX + vz * rgtZ;
  var moving = inGame && speed > 0.45;
  var grounded = player.grounded;
  var wp = player.walkPhase || 0;
  var breath = Math.sin(t * 2.1);

  /* --- base: idle / guardia / correr --- */
  var combatIdle = inGame && grounded && !moving &&
    (player.comboStep > 0 || t - (player.lastSwing || -9) < 2.6);
  if (combatIdle) {
    T = Object.assign({}, POSE_GUARD);
    var gb = Math.sin(t * 5.2);
    T.hipsY += Math.abs(gb) * 0.012;
    T.aRf += gb * 0.05; T.aLf -= gb * 0.05;
  } else if (!moving && grounded) {
    T.chestPitch += breath * 0.022;
    T.hipsY += breath * 0.004;
    T.aRu += breath * 0.03; T.aLu += Math.sin(t * 2.1 + 0.5) * 0.03;
    T.aRo += breath * 0.015; T.aLo -= breath * 0.015;
    if (!inGame) { T.headYaw = Math.sin(t * 0.5) * 0.42; T.headPitch = Math.sin(t * 0.83) * 0.07; }
    else if (state.dlgIdx >= 0) {
      T.aLf = 0.55 + Math.sin(t * 3.4) * 0.22; T.aLu = -0.55;
      T.faLf = 0.75; T.faLu = -0.25; T.headYaw = Math.sin(t * 0.9) * 0.18;
    } else {
      T.headYaw = Math.sin(t * 0.45) * 0.30 + Math.sin(t * 1.13) * 0.07;
      T.headPitch += Math.sin(t * 0.8) * 0.04;
    }
  }
  if (moving && grounded) {
    var strideF = clamp(speedSm / 7.2, 0, 1.3);
    var amp = clamp(0.32 + speedSm * 0.075, 0.32, 0.95);
    var sL = Math.sin(wp), sR = Math.sin(wp + Math.PI);
    T.lLf = sL * amp; T.lRf = sR * amp;
    T.shinLf = T.lLf - (0.10 + Math.max(0, Math.cos(wp)) * 0.95 * strideF);
    T.shinRf = T.lRf - (0.10 + Math.max(0, Math.cos(wp + Math.PI)) * 0.95 * strideF);
    T.footL = -0.12 + Math.max(0, -sL) * 0.35;
    T.footR = -0.12 + Math.max(0, -sR) * 0.35;
    T.lLo = 0.08; T.lRo = 0.08;
    /* brazos contrarios a las piernas, codos flexionados al correr */
    T.aRf = -sL * 0.72 * strideF + 0.10; T.aRu = -0.58; T.aRo = 0.30;
    T.faRf = T.aRf * 0.35 + 0.72; T.faRu = -0.22; T.faRo = 0.24;
    T.aLf = -sR * 0.72 * strideF + 0.10; T.aLu = -0.58; T.aLo = 0.30;
    T.faLf = T.aLf * 0.35 + 0.72; T.faLu = -0.22; T.faLo = 0.24;
    T.hipsY = Math.abs(Math.sin(wp)) * 0.038 * strideF - 0.018;
    T.hipsYaw = sL * 0.09 * strideF + clamp(velR * 0.028, -0.30, 0.30);
    T.chestYaw = -sL * 0.12 * strideF;
    T.spinePitch = clamp(0.08 + velF * 0.020, -0.05, 0.30);
    T.chestPitch = 0.06;
    T.hipsRoll = clamp(-velR * 0.020, -0.20, 0.20) + sL * 0.035 * strideF;
    T.headYaw = clamp(Math.atan2(velR, Math.abs(velF) + 0.001), -0.5, 0.5) * 0.4;
  }
  /* --- aire: salto / caída / slam --- */
  if (!grounded) {
    if (player.slamming) {
      T = poseWith(T, { spinePitch: 0.34, chestPitch: 0.2, hipsY: 0.01,
        aRf: 0.35, aRo: 0.35, aRu: 1.1, faRf: 0.2, faRo: 0.3, faRu: 1.05,
        aLf: 0.2, aLo: 0.7, aLu: 0.7, lLf: 0.3, shinLf: -0.5, lRf: -0.45, shinRf: -0.2 });
    } else if (player.velY > 2.2) {
      T = poseWith(T, { spinePitch: 0.06, aRf: 0.25, aRo: 0.78, aRu: 0.55, faRf: 0.45, faRo: 0.7, faRu: 0.35,
        aLf: 0.25, aLo: 0.82, aLu: 0.72, faLf: 0.45, faLo: 0.72, faLu: 0.5,
        lLf: 0.58, shinLf: -0.55, footL: -0.4, lRf: -0.36, shinRf: -0.16, footR: -0.42 });
    } else if (player.velY > -2) {
      T = poseWith(T, { spinePitch: 0.12, aRo: 0.95, aRu: 0.25, aLo: 0.95, aLu: 0.4,
        faRo: 0.9, faRu: 0.1, faLo: 0.9, faLu: 0.2,
        lLf: 0.45, shinLf: -0.35, lRf: -0.45, shinRf: -0.3, footL: -0.3, footR: -0.3 });
    } else {
      var windmill = Math.sin(t * 9) * 0.22;
      T = poseWith(T, { spinePitch: 0.22, aRf: 0.4, aRo: 0.85, aRu: 0.1 + windmill,
        aLf: 0.4, aLo: 0.85, aLu: 0.35 - windmill, faRf: 0.6, faLf: 0.6,
        lLf: 0.22, shinLf: -0.12, lRf: 0.48, shinRf: -0.25, footL: -0.15, footR: -0.15 });
    }
  }
  /* --- esquiva con giro --- */
  dashSpin = 0;
  if (player.dashT > 0) {
    var dprog = clamp(1 - player.dashT / 0.24, 0, 1);
    dashSpin = smooth(dprog) * Math.PI * 2;
    T = poseWith(T, { spinePitch: 0.44, chestPitch: 0.24, hipsY: -0.06,
      aRf: -0.78, aRo: 0.52, aRu: -0.18, faRf: -0.42, faRo: 0.45, faRu: -0.5,
      aLf: -0.68, aLo: 0.62, aLu: -0.3, faLf: -0.4, faLo: 0.55, faLu: -0.6,
      lLf: 0.82, shinLf: -0.72, lRf: -0.78, shinRf: -0.2, headPitch: 0.12 });
  }
  /* --- cargando golpe --- */
  if (player.charging) {
    var cs = clamp(player.chargeT / 0.34, 0, 1);
    var tremor = Math.sin(t * 46) * 0.025 * cs;
    T = poseWith(T, { hipsY: -0.10, spinePitch: -0.06, chestYaw: 0.58 * cs,
      aRf: -0.88 + tremor, aRo: 0.46, aRu: 0.18, faRf: -0.58, faRo: 0.4, faRu: 0.58,
      aLf: 0.48, aLo: 0.52, aLu: -0.5, faLf: 0.7, faLo: 0.42, faLu: -0.2,
      lLf: 0.38, lLo: 0.2, shinLf: 0.05, lRf: -0.42, lRo: 0.2, shinRf: -0.5,
      headYaw: -0.3 * cs });
  }
  /* --- daño --- */
  if (player.hurtT > 0) {
    var hf = Math.sin(clamp(player.hurtT / 0.38, 0, 1) * Math.PI);
    T.spinePitch -= 0.34 * hf;
    T.headPitch -= 0.28 * hf;
    T.aRf -= 0.4 * hf; T.aLf -= 0.4 * hf;
    T.aRu += 0.55 * hf; T.aLu += 0.55 * hf;
    T.hipsY -= 0.03 * hf;
  }
  /* --- ataque: capa de poses clave sobre la base --- */
  var attacking = player.atkAnim > 0 && ATTACK_POSES[player.atkKind];
  if (attacking) {
    var at = clamp(1 - player.atkAnim / (player.atkAnimDur || 0.32), 0, 1);
    if (player.atkKind === 'caida' && !grounded) at = Math.min(at, 0.62);
    sampleAttack(player.atkKind, at, _atkPose);
  }
  actW = damp(actW, attacking ? 1 : 0, attacking ? 30 : 12, dt);
  if (actW > 0.003) {
    CHANNELS.forEach(function (k) { T[k] = lerp(T[k], _atkPose[k], actW); });
  }
  CA.pose = { speed: Math.round(speedSm * 100) / 100, velF: Math.round(velF * 100) / 100,
    velR: Math.round(velR * 100) / 100, atkKind: player.atkKind || '',
    attacking: !!attacking, dashT: player.dashT, grounded: grounded, actW: Math.round(actW * 100) / 100 };
  return { T: T, velF: velF, velR: velR, accF: accSm.x * fwdX + accSm.z * fwdZ,
    accR: accSm.x * rgtX + accSm.z * rgtZ, attacking: attacking };
}

var _v1 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
var _e1 = new THREE.Euler();
var MQ = {}; /* cuaterniones en espacio modelo por hueso */
function setBoneDir(name, parentName, restDir, dirVec, roll) {
  var bone = bones[name];
  if (!bone) return;
  _q1.setFromUnitVectors(restDir, dirVec.normalize());
  if (roll) {
    _q2.setFromAxisAngle(restDir, roll);
    _q1.multiply(_q2);
  }
  MQ[name] = (MQ[name] || new THREE.Quaternion()).copy(_q1);
  if (parentName && MQ[parentName]) {
    _q2.copy(MQ[parentName]).invert();
    bone.quaternion.copy(_q2).multiply(_q1);
  } else {
    bone.quaternion.copy(_q1);
  }
}
function setBoneEuler(name, parentName, pitch, yaw, roll) {
  var bone = bones[name];
  if (!bone) return;
  /* pitch+ = inclinarse al frente (-Z modelo); yaw+ = girar a su derecha;
     roll+ = inclinarse a su derecha */
  _e1.set(-pitch, -yaw, -roll, 'YXZ');
  _q1.setFromEuler(_e1);
  MQ[name] = (MQ[name] || new THREE.Quaternion()).copy(_q1);
  if (parentName && MQ[parentName]) {
    _q2.copy(MQ[parentName]).invert();
    bone.quaternion.copy(_q2).multiply(_q1);
  } else {
    bone.quaternion.copy(_q1);
  }
}
var REST = {
  armR: new THREE.Vector3(1, 0, 0), armL: new THREE.Vector3(-1, 0, 0),
  leg: new THREE.Vector3(0, -1, 0),
  foot: new THREE.Vector3(0, -0.49, -0.87).normalize()
};
function applyPose(dt, t, info) {
  if (!vrmRoot || !bones.hips) return;
  /* contra-escala: neutraliza el squash de hero.group */
  var gs = hero.group.scale;
  vrmRoot.scale.set(VRM_SCALE / gs.x, VRM_SCALE / gs.y, VRM_SCALE / gs.z);
  vrmRoot.rotation.y = Math.PI + dashSpin;

  var hipsRestY = 1.008;
  bones.hips.position.y = hipsRestY + P.hipsY;
  setBoneEuler('hips', null, P.spinePitch * 0.25, P.hipsYaw, P.hipsRoll);
  setBoneEuler('spine', 'hips', P.spinePitch * 0.75, P.chestYaw * 0.35, P.hipsRoll * 0.4);
  setBoneEuler('chest', 'spine', P.chestPitch * 0.6 + P.spinePitch * 0.2, P.chestYaw * 0.75, 0);
  setBoneEuler('upperChest', 'chest', P.chestPitch + P.spinePitch * 0.35, P.chestYaw, 0);
  setBoneEuler('neck', 'upperChest', P.neckPitch + P.headPitch * 0.35, P.headYaw * 0.35, P.headRoll * 0.4);
  setBoneEuler('head', 'neck', P.headPitch, P.headYaw, P.headRoll);
  if (bones.leftShoulder) bones.leftShoulder.quaternion.identity();
  if (bones.rightShoulder) bones.rightShoulder.quaternion.identity();
  MQ.leftShoulder = MQ.upperChest; MQ.rightShoulder = MQ.upperChest;

  /* brazos: dir = (costado*out, up, -fwd) en espacio modelo */
  setBoneDir('rightUpperArm', 'rightShoulder', REST.armR,
    _v1.set(P.aRo, P.aRu, -P.aRf), -0.35);
  setBoneDir('rightLowerArm', 'rightUpperArm', REST.armR,
    _v1.set(P.faRo, P.faRu, -P.faRf), -0.2);
  setBoneDir('leftUpperArm', 'leftShoulder', REST.armL,
    _v1.set(-P.aLo, P.aLu, -P.aLf), 0.35);
  setBoneDir('leftLowerArm', 'leftUpperArm', REST.armL,
    _v1.set(-P.faLo, P.faLu, -P.faLf), 0.2);
  if (bones.rightHand && MQ.rightLowerArm) {
    _q2.copy(MQ.rightLowerArm).invert();
    bones.rightHand.quaternion.copy(_q2).multiply(MQ.rightLowerArm);
  }
  if (bones.leftHand && MQ.leftLowerArm) {
    _q2.copy(MQ.leftLowerArm).invert();
    bones.leftHand.quaternion.copy(_q2).multiply(MQ.leftLowerArm);
  }
  /* piernas */
  setBoneDir('rightUpperLeg', 'hips', REST.leg, _v1.set(P.lRo, -1, -P.lRf), 0);
  setBoneDir('rightLowerLeg', 'rightUpperLeg', REST.leg, _v1.set(P.lRo * 0.6, -1, -P.shinRf), 0);
  setBoneDir('leftUpperLeg', 'hips', REST.leg, _v1.set(-P.lLo, -1, -P.lLf), 0);
  setBoneDir('leftLowerLeg', 'leftUpperLeg', REST.leg, _v1.set(-P.lLo * 0.6, -1, -P.shinLf), 0);
  setBoneDir('rightFoot', 'rightLowerLeg', REST.foot, _v1.set(0, P.footR, -1), 0);
  setBoneDir('leftFoot', 'leftLowerLeg', REST.foot, _v1.set(0, P.footL, -1), 0);

  /* ojos */
  if (bones.leftEye) { bones.leftEye.rotation.y = -P.headYaw * 0.45; bones.leftEye.rotation.x = -P.headPitch * 0.35; }
  if (bones.rightEye) { bones.rightEye.rotation.y = -P.headYaw * 0.45; bones.rightEye.rotation.x = -P.headPitch * 0.35; }

  /* spring pelo/capucha/cordones: oscilador amortiguado hacia un objetivo
     que depende de velocidad/aceleración (verlet simplificado) */
  var springTargetX = clamp(info.velF * 0.028 - info.accF * 0.006, -0.32, 0.5);
  var springTargetZ = clamp(-info.velR * 0.022, -0.28, 0.28);
  springBones.forEach(function (sb) {
    var tx = springTargetX + Math.sin(t * 2.3 + sb.phase) * 0.035;
    var tz = springTargetZ + Math.cos(t * 1.9 + sb.phase) * 0.035;
    sb.vx += ((tx - sb.x) * 95 - sb.vx * 9.5) * dt;
    sb.vz += ((tz - sb.z) * 95 - sb.vz * 9.5) * dt;
    sb.x += sb.vx * dt; sb.z += sb.vz * dt;
    sb.node.rotation.x = clamp(sb.x, -0.7, 0.7);
    sb.node.rotation.z = clamp(sb.z, -0.6, 0.6);
  });
  /* cola + sombrero */
  tailSegs.forEach(function (seg, i) {
    seg.rotation.x = -0.16 + Math.sin(t * 3.1 - i * 0.75) * 0.10 +
      clamp(info.velF * 0.018, -0.05, 0.22);
    seg.rotation.z = Math.sin(t * 2.5 - i * 0.65) * 0.15 +
      clamp(-info.velR * 0.028, -0.22, 0.22);
  });
  if (hatGroup) {
    hatGroup.rotation.x = 1.35 + Math.sin(t * 2.1) * 0.03 +
      clamp(info.velF * 0.014, -0.04, 0.16);
    hatGroup.rotation.z = clamp(-info.velR * 0.02, -0.15, 0.15);
  }
  /* expresiones morph: parpadeo + enfado al atacar/daño */
  if (t > nextBlink) { blinkT = 0.16; nextBlink = t + 2.2 + Math.random() * 2.4; }
  var blinkVal = 0;
  if (blinkT > 0) { blinkT -= dt; blinkVal = Math.sin(clamp(1 - blinkT / 0.16, 0, 1) * Math.PI); }
  exprSm.angry = damp(exprSm.angry, (info.attacking || player.hurtT > 0) ? 0.7 : 0, 14, dt);
  exprSm.joy = damp(exprSm.joy, player.charging ? 0.35 : (!state.playing ? 0.3 : 0), 6, dt);
  faceMeshes.forEach(function (m) {
    var inf = m.morphTargetInfluences;
    for (var i = 0; i < inf.length; i++) inf[i] = 0;
    if (morphIndex.blink != null && inf[morphIndex.blink] != null) inf[morphIndex.blink] = blinkVal;
    if (morphIndex.angry != null && inf[morphIndex.angry] != null) inf[morphIndex.angry] = exprSm.angry;
    if (morphIndex.joy != null && inf[morphIndex.joy] != null) inf[morphIndex.joy] = exprSm.joy;
  });
}

/* ================================================================
   PERSONAJES CC0 (rondas 1-2 mejora total) — enemigos, jefes, NPCs
   y Kitsu con modelos GLB CC0 de Quaternius (Poly Pizza) + Kaede
   VRM CC0 (HairSample_Female). Ver LICENSES.md.
   Se cuelgan del grupo procedural existente: barra de vida,
   telegraphs (teleRing/aura/anillos), marcador de misión, blob de
   sombra y luces se conservan; el resto de primitivas se oculta.
   Si un asset falla, queda el visual procedural (fallback).
   Animación: clips del modelo según estado real (velocidad,
   windup/telegraph, daño, muerte); Kaede por huesos humanoid.
   No toca gameplay, timings, combate, autofijado ni guardado.
   ================================================================ */
var CHAR_ASSETS = {
  slime: 'assets/personajes/slime.glb.b64',
  slimeRosa: 'assets/personajes/slime-rosa.glb.b64',
  slimeSombra: 'assets/personajes/slime-sombra.glb.b64',
  fantasma: 'assets/personajes/fantasma-lago.glb.b64',
  goblin: 'assets/personajes/goblin.glb.b64',
  esqueleto: 'assets/personajes/esqueleto.glb.b64',
  mago: 'assets/personajes/mago.glb.b64',
  lobo: 'assets/personajes/lobo.glb.b64',
  zorro: 'assets/personajes/zorro.glb.b64',
  arquera: 'assets/personajes/arquera.glb.b64',
  yuna: 'assets/personajes/yuna.glb.b64',
  ren: 'assets/personajes/ren.glb.b64',
  goro: 'assets/personajes/goro.glb.b64',
  oni: 'assets/personajes/oni.glb.b64',
  guardian: 'assets/personajes/guardian.glb.b64',
  kaede: 'assets/personajes/kaede.vrm.b64'
};
/* Por tipo: asset, escala objetivo (altura en mundo aprox. = escala x
   altura del modelo), rotY extra, yOff, tinte por material y clips.
   Alturas de modelo medidas: monstruos ~3, humanoides 1,82, lobo/
   zorro ~2,8 de alto y ~5,3 de largo, slimes ~2, fantasma 3,1. */
var CHAR_DEF = {
  slime:        { asset: 'slime',      shadow: true, shadow: true, shadow: true, shadow: true, scale: 0.62, clips: { idle: 'Slime_Idle', move: 'Slime_Walk', attack: 'Slime_Attack', death: 'Slime_Death' } },
  slimePink:    { asset: 'slimeRosa',  scale: 0.66, clips: { idle: 'Idle', move: 'Walk', attack: 'Bite_Front', hit: 'HitRecieve', death: 'Death' } },
  sombra:       { asset: 'slimeSombra', scale: 0.78, tint: { Main: [0.55, 0.35, 1.5], Main_Dark: [0.5, 0.3, 1.4], Horns: [0.35, 0.25, 0.7] },
                  clips: { idle: 'Idle', move: 'Walk', attack: 'Bite_Front', hit: 'HitRecieve', death: 'Death' } },
  goblin:       { asset: 'goblin',     scale: 0.78, clips: { idle: 'Idle', move: 'Walk', run: 'Run', attack: 'Attack', hit: 'HitRecieve', death: 'Death' } },
  esqueleto:    { asset: 'esqueleto',  scale: 0.52, clips: { idle: 'Skeleton_Idle', move: 'Skeleton_Running', attack: 'Skeleton_Attack', death: 'Skeleton_Death' } },
  mage:         { asset: 'mago',       scale: 0.92, clips: { idle: 'Idle', move: 'Walk', attack: 'Bite_Front', hit: 'HitRecieve', death: 'Death' } },
  cultista:     { asset: 'mago',       scale: 0.98, tint: { Wizard_Main: [1.6, 0.35, 0.9], Wizard_Secondary: [0.7, 0.25, 0.5] },
                  clips: { idle: 'Idle', move: 'Walk', attack: 'Bite_Front', hit: 'HitRecieve', death: 'Death' } },
  wolf:         { asset: 'lobo',       scale: 0.42, tint: { Main: [0.75, 0.95, 1.35], Main_Light: [0.8, 1.0, 1.3] },
                  clips: { idle: 'Idle', move: 'Walk', run: 'Gallop', attack: 'Attack', hit: 'Idle_HitReact_Left', death: 'Death' } },
  arquero:      { asset: 'arquera',    shadow: true, scale: 1.72, tintAll: [0.55, 0.5, 0.85], prop: 'bow',
                  clips: { idle: 'Idle_Sword', move: 'Run', attack: 'Sword_Slash', hit: 'HitRecieve', death: 'Death' } },
  espirituLago: { asset: 'fantasma',   scale: 0.82, yOff: 0.55, ghost: true,
                  tint: { Ghost_Main: [0.25, 1.4, 3.2] },
                  clips: { idle: 'Flying_Idle', move: 'Fast_Flying', attack: 'Headbutt', hit: 'HitReact', death: 'Death' } },
  guardian:     { asset: 'guardian',   scale: 1.02, tintAll: [0.62, 0.72, 1.05],
                  clips: { idle: 'Idle', move: 'Walk', run: 'Run', attack: 'Attack', hit: 'HitRecieve', death: 'Death' } },
  boss:         { asset: 'oni',        shadow: true, scale: 1.42, clips: { idle: 'Idle', move: 'Walk', run: 'Run', attack: 'Punch', attack2: 'Weapon', hit: 'HitReact', death: 'Death' } },
  yuna:         { asset: 'yuna',       scale: 1.74, tint: { LimeGreen: [4.8, 0.38, 0.38], Red: [1.5, 0.8, 0.8] },
                  clips: { idle: 'Idle_Neutral', talk: 'Interact', wave: 'Wave' } },
  ren:          { asset: 'ren',        scale: 1.74, tint: { Green: [0.5, 1.9, 1.5], LightGreen: [0.5, 1.8, 1.4], Brown: [0.7, 0.9, 0.8] }, prop: 'staff',
                  clips: { idle: 'Idle_Neutral', talk: 'Interact', wave: 'Wave' } },
  goro:         { asset: 'goro',       scale: 1.78, wide: 1.18, tint: { Worker_Vest: [0.85, 0.62, 0.45], Worker_Yellow: [1.25, 0.72, 0.3] }, prop: 'hammer',
                  clips: { idle: 'Idle_Neutral', talk: 'Interact', work: 'Punch_Right', wave: 'Wave' } },
  kitsu:        { asset: 'zorro',      scale: 0.34, tint: { Main: [1.15, 0.95, 0.8] },
                  clips: { idle: 'Idle', move: 'Walk', run: 'Gallop', attack: 'Attack', hit: 'Idle_HitReact_Left', death: 'Death' } }
};
var actors = [];           /* {kind, ref, def, root, mixer, actions, cur, prevPos, ...} */
var charTemplates = {};    /* asset -> gltf (tras merge) */
CA.characters = { done: false, attached: 0, failed: [], byType: {} };

function cloneSkinned(root) {
  /* Clon con esqueleto propio (SkeletonUtils no viene en el bundle):
     clonar el árbol, mapear origen->clon por orden de traversal y
     rebind de cada SkinnedMesh a los huesos clonados. */
  var clone = root.clone(true);
  var srcNodes = [], dstNodes = [];
  root.traverse(function (o) { srcNodes.push(o); });
  clone.traverse(function (o) { dstNodes.push(o); });
  var map = new Map();
  srcNodes.forEach(function (o, i) { map.set(o, dstNodes[i]); });
  srcNodes.forEach(function (o, i) {
    var c = dstNodes[i];
    if (o.isSkinnedMesh && c.isSkinnedMesh && o.skeleton) {
      var bones = o.skeleton.bones.map(function (b) { return map.get(b) || b; });
      c.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix);
    }
  });
  return clone;
}

function prepareCharTemplate(gltf, key) {
  /* Fusionar primitivas por material+esqueleto (menos draw calls) y
     sombras selectivas: el cuerpo proyecta, lo demás no. mergeSkinned
     escribe stats del VRM: se restauran para no pisarlas. */
  var savedStats = { a: CA.stats.vrmMeshesBefore, b: CA.stats.vrmMeshesAfter, c: CA.stats.vrmMergedPrims };
  try { mergeSkinned(gltf.scene); } catch (e) { /* sin fusionar: sigue válido */ }
  CA.stats.vrmMeshesBefore = savedStats.a; CA.stats.vrmMeshesAfter = savedStats.b;
  CA.stats.vrmMergedPrims = savedStats.c;
  /* Sombra real solo en jefes/NPCs/arquero (def.shadow); los comunes
     conservan su blob de sombra del juego y no pagan pase de sombras.
     Frustum culling con esfera expandida (la animación desplaza
     vértices fuera del bind pose): sin esto cada actor dentro de 62 m
     se dibujaba aunque estuviera fuera de cámara. */
  var wantShadow = false;
  Object.keys(CHAR_DEF).forEach(function (t) {
    if (CHAR_DEF[t].asset === key && CHAR_DEF[t].shadow) wantShadow = true;
  });
  gltf.scene.traverse(function (o) {
    if (!o.isMesh) return;
    if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (o.geometry && o.geometry.boundingSphere && !o.geometry.userData.caExpanded) {
      o.geometry.boundingSphere.radius =
        o.geometry.boundingSphere.radius * 1.6 + 1.4;
      o.geometry.userData.caExpanded = true;
    }
    o.frustumCulled = true;
    o.castShadow = wantShadow;
    o.receiveShadow = false;
  });
  return gltf;
}

var charTintCache = {};
function tintMaterials(root, def, defKey) {
  if (!def.tint && !def.tintAll && !def.ghost) return;
  var seen = charTintCache;
  root.traverse(function (o) {
    if (!o.isMesh || !o.material) return;
    var src = o.material;
    var t = (def.tint && def.tint[src.name]) || def.tintAll;
    if (!t && !def.ghost) return;
    var key = defKey + '|' + src.uuid + '|' + (t ? t.join(',') : '') + (def.ghost ? '|ghost' : '');
    if (!seen[key]) {
      var m = src.clone();
      if (t && m.color) m.color.setRGB(
        Math.min(1.6, m.color.r * t[0]), Math.min(1.6, m.color.g * t[1]),
        Math.min(1.6, m.color.b * t[2]));
      if (def.ghost) {
        m.transparent = true; m.opacity = 0.82; m.depthWrite = false;
        if (m.emissive) { m.emissive.setRGB(0.05, 0.22, 0.38); m.emissiveIntensity = 0.9; }
      }
      seen[key] = m;
    }
    o.material = seen[key];
  });
}

/* props propios (procedurales, coste cero): arco, martillo, bastón */
function buildProp(kind) {
  var g = new THREE.Group(); g.name = 'prop-' + kind;
  function std(c, r) { return new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.85 : r }); }
  if (kind === 'bow') {
    var arc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 20, Math.PI * 1.15), std(0x4a2c14));
    arc.rotation.z = Math.PI * 0.92; arc.castShadow = true; g.add(arc);
    var str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.18, 4),
      new THREE.MeshBasicMaterial({ color: 0xe8e0cc }));
    str.position.x = -0.30; g.add(str);
    var glow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff416c, transparent: true, opacity: 0.85 }));
    glow.position.set(-0.30, 0, 0); g.add(glow);
    g.rotation.set(0, 0, 0.2);
  } else if (kind === 'hammer') {
    var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), std(0x6b4226));
    handle.position.y = 0.18; handle.castShadow = true; g.add(handle);
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.17), std(0x8a8f98, 0.45));
    head.position.y = 0.55; head.castShadow = true; g.add(head);
    g.rotation.x = Math.PI / 2.4;
  } else if (kind === 'staff') {
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.9, 8), std(0x5a3a1e));
    pole.position.y = 0.55; pole.castShadow = true; g.add(pole);
    var gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 0.9, roughness: 0.3 }));
    gem.position.y = 1.58; g.add(gem);
    g.rotation.x = 0.12;
  }
  return g;
}
function findBone(root, names) {
  var found = null;
  root.traverse(function (o) {
    if (!found && o.isBone && names.indexOf(o.name) >= 0) found = o;
  });
  return found;
}

/* Oculta las primitivas procedurales del grupo conservando barra de
   vida, telegraphs, marcador, blob de sombra, auras y luces. */
function hideProceduralParts(group, keepExtra) {
  var keep = new Set(keepExtra || []);
  group.children.slice().forEach(function (ch) {
    if (ch.userData && ch.userData.caChar) return;
    if (keep.has(ch)) return;
    if (ch.isPointLight || ch.isSprite) return;
    var isBlob = ch.isMesh && ch.geometry && ch.geometry.type === 'CircleGeometry' && ch.renderOrder === 1;
    if (isBlob) return;
    ch.visible = false;
  });
}

function attachActor(kind, ref, group, defKey, keepExtra) {
  var def = CHAR_DEF[defKey];
  var gltf = charTemplates[def.asset];
  if (!def || !gltf) return null;
  var root = new THREE.Group();
  root.name = 'ca-' + defKey;
  root.userData.caChar = defKey;
  var model = cloneSkinned(gltf.scene);
  tintMaterials(model, def, defKey);
  root.add(model);
  root.scale.set(def.scale * (def.wide || 1), def.scale, def.scale * (def.wide || 1));
  if (kind === 'npc') {
    /* el grupo NPC lleva escala estática (0,97/1,12/0,97) de
       proportionNPC: neutralizarla para no estirar el modelo */
    var gs = group.scale;
    root.scale.set(root.scale.x / gs.x, root.scale.y / gs.y, root.scale.z / gs.z);
  }
  if (def.rotY) root.rotation.y = def.rotY;
  if (def.yOff) root.position.y = def.yOff;
  if (def.prop) {
    var bone = findBone(model, def.prop === 'bow' ? ['WristL', 'LowerArmL'] : ['WristR', 'LowerArmR']);
    if (bone) {
      var prop = buildProp(def.prop);
      prop.scale.setScalar(1 / def.scale * 1.55);
      bone.add(prop);
    }
  }
  group.add(root);
  hideProceduralParts(group, keepExtra);
  var mixer = new THREE.AnimationMixer(model);
  var actions = {};
  (gltf.animations || []).forEach(function (clip) {
    actions[clip.name] = mixer.clipAction(clip);
  });
  var actor = { kind: kind, ref: ref, defKey: defKey, def: def, root: root, model: model,
    mixer: mixer, actions: actions, cur: '', prevX: null, prevZ: null,
    speed: 0, attackEdge: false, wasDead: false, phase: Math.random() * 10 };
  /* arrancar en idle con fase aleatoria: no todos sincronizados */
  playClip(actor, 'idle', true);
  if (actor.curAction) actor.curAction.time = Math.random() * 1.5;
  actors.push(actor);
  CA.characters.attached++;
  CA.characters.byType[defKey] = (CA.characters.byType[defKey] || 0) + 1;
  return actor;
}

function playClip(actor, slot, force) {
  var name = actor.def.clips[slot];
  if (!name || !actor.actions[name]) {
    if (slot !== 'idle') return playClip(actor, 'idle', force);
    return false;
  }
  if (actor.cur === slot && !force) return true;
  var next = actor.actions[name];
  var once = slot === 'attack' || slot === 'attack2' || slot === 'hit' || slot === 'death';
  next.reset();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = once;
  next.enabled = true;
  if (actor.curAction && actor.curAction !== next) {
    next.crossFadeFrom(actor.curAction, slot === 'death' ? 0.08 : 0.16, false);
  }
  next.play();
  actor.cur = slot;
  actor.curAction = next;
  return true;
}

function actorSpeed(actor, pos, dt) {
  if (actor.prevX == null || dt <= 0) { actor.prevX = pos.x; actor.prevZ = pos.z; return 0; }
  var dx = pos.x - actor.prevX, dz = pos.z - actor.prevZ;
  actor.prevX = pos.x; actor.prevZ = pos.z;
  var sp = Math.hypot(dx, dz) / dt;
  if (sp > 30) sp = actor.speed; /* teletransporte/respawn */
  actor.speed = actor.speed * 0.65 + sp * 0.35;
  return actor.speed;
}

function updateEnemyActor(actor, dt) {
  var e = actor.ref;
  if (!e.parts.group.visible && !e.dead) { actor.mixer.update(0); return; }
  var sp = actorSpeed(actor, e.pos, dt);
  var attacking = e.windup > 0 || e.telegraphT > 0 || e.fanWindup > 0 ||
    e.ringWindup > 0 || e.slamT > 0 || e.chargeT > 0 || e.lungeT > 0;
  if (e.dead) {
    if (!actor.wasDead) { playClip(actor, 'death', true); actor.wasDead = true; }
  } else {
    if (actor.wasDead) { actor.wasDead = false; actor.cur = ''; }
    if (attacking && !actor.attackEdge) {
      playClip(actor, (e.type === 'boss' && e.ringWindup > 0) ? 'attack2' : 'attack', true);
      if (actor.curAction) {
        var wind = Math.max(e.windup, e.telegraphT, e.fanWindup, e.ringWindup, 0.35);
        actor.curAction.timeScale = clamp(actor.curAction.getClip().duration / (wind + 0.45), 0.7, 2.2);
      }
    } else if (!attacking && actor.cur !== 'hit') {
      if (sp > 3.4 && actor.def.clips.run) playClip(actor, 'run');
      else if (sp > 0.45) playClip(actor, 'move');
      else playClip(actor, 'idle');
      if (actor.curAction && (actor.cur === 'move' || actor.cur === 'run')) {
        actor.curAction.timeScale = clamp(sp / (actor.cur === 'run' ? 4.6 : 2.2), 0.55, 1.9);
      } else if (actor.curAction) actor.curAction.timeScale = 1;
    }
    if (e.flash > 0.10 && actor.def.clips.hit && !attacking) {
      playClip(actor, 'hit', true);
    } else if (actor.cur === 'hit' && actor.curAction && !actor.curAction.isRunning()) {
      actor.cur = '';
    }
  }
  actor.attackEdge = attacking;
  actor.mixer.update(dt);
}

function updateNpcActor(actor, dt) {
  var t = state.time;
  var talking = state.dlgIdx >= 0 && state.dlgKind === actor.defKey;
  var pos = actor.ref.group.position;
  var d = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
  if (actor.defKey === 'goro' && !talking && d > 4.5) playClip(actor, 'work');
  else if (talking) playClip(actor, 'talk');
  else if (d < 8 && state.playing && actor.def.clips.wave &&
           (actor.defKey === 'yuna')) playClip(actor, 'wave');
  else playClip(actor, 'idle');
  if (actor.curAction) actor.curAction.timeScale = actor.cur === 'work' ? 1.15 : 1;
  actor.mixer.update(dt);
}

function updateKitsuActor(actor, dt) {
  var c = actor.ref;
  var sp = actorSpeed(actor, c.pos, dt);
  if (c.attackT > 0) {
    if (!actor.attackEdge) playClip(actor, 'attack', true);
  } else if (sp > 3.2) playClip(actor, 'run');
  else if (sp > 0.45) playClip(actor, 'move');
  else playClip(actor, 'idle');
  actor.attackEdge = c.attackT > 0;
  if (actor.curAction && (actor.cur === 'move' || actor.cur === 'run')) {
    actor.curAction.timeScale = clamp(sp / (actor.cur === 'run' ? 4.2 : 2.0), 0.55, 2.0);
  }
  actor.mixer.update(dt);
}

var charSweepT = 0;
function charTick(dt) {
  if (!actors.length && !kaedeActor) return;
  /* enemigos invocados en caliente (slimes del Oni): adjuntar al
     aparecer si su plantilla ya cargó */
  charSweepT -= dt;
  if (charSweepT <= 0) {
    charSweepT = 1.2;
    if (B.enemies) {
      var pending = {};
      B.enemies.forEach(function (e) {
        if (!e._caAttached && CHAR_DEF[e.type] && charTemplates[CHAR_DEF[e.type].asset]) {
          pending[e.type] = true;
        }
      });
      var types = Object.keys(pending);
      if (types.length) attachEnemiesOfTypes(types);
    }
  }
  var px = player.pos.x, pz = player.pos.z;
  for (var i = 0; i < actors.length; i++) {
    var a = actors[i];
    /* LOD de animación: lejos no se actualiza el mixer (sigue visible
       en bind/idle congelado, como el LOD procedural M0 del juego) */
    var pos = a.kind === 'enemy' ? a.ref.pos :
      (a.kind === 'kitsu' ? a.ref.pos : a.ref.group.position);
    var d2 = (pos.x - px) * (pos.x - px) + (pos.z - pz) * (pos.z - pz);
    /* LOD de visibilidad: a >48 m el modelo es unos píxeles; quedan
       barra/telegraph/marcador del juego, que cuelgan del grupo */
    if (a.kind === 'enemy') a.root.visible = d2 < 48 * 48;
    if (d2 > 55 * 55 && a.kind === 'enemy') continue;
    if (a.kind === 'enemy') updateEnemyActor(a, dt);
    else if (a.kind === 'kitsu') updateKitsuActor(a, dt);
    else updateNpcActor(a, dt);
  }
  if (kaedeActor) updateKaede(dt);
}

/* ---------- Kaede VRM (huesos humanoid, poses propias) ---------- */
var kaedeActor = null;
var KAEDE_SCALE = 1.83; /* 1,67 m -> ~3,05 m, bajo su barra (3,4) */
function attachKaede(gltf, enemy) {
  var json = gltf.parser.json;
  var vrmExt = json.extensions && json.extensions.VRM;
  if (!vrmExt || !vrmExt.humanoid) throw new Error('kaede sin humanoid VRM');
  var root = gltf.scene;
  root.traverse(function (o) {
    if (o.isSkinnedMesh) {
      o.frustumCulled = false;
      var n = (o.material && o.material.name) || '';
      o.castShadow = /Body|Tops|Hair/.test(n);
      o.receiveShadow = false;
    }
  });
  /* materiales toon con su identidad: hakama verde azulado, pelo
     plateado (multiplicador >1 sobre el pelo oscuro), ojos ámbar */
  var seen = {};
  root.traverse(function (o) {
    if (!o.isMesh || !o.material) return;
    var src = o.material;
    if (seen[src.uuid]) { o.material = seen[src.uuid]; return; }
    var m = new THREE.MeshToonMaterial({
      name: src.name, map: src.map || null,
      color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
      transparent: !!src.transparent, alphaTest: src.alphaTest || 0, side: src.side
    });
    var n = src.name || '';
    if (n.indexOf('Tops') >= 0) m.color.setRGB(0.10, 0.42, 0.48, THREE.SRGBColorSpace);
    else if (n.indexOf('Shoes') >= 0) m.color.setRGB(0.25, 0.18, 0.14, THREE.SRGBColorSpace);
    else if (n.indexOf('Hair') >= 0) m.color.setRGB(4.6, 5.0, 5.8); /* pelo oscuro -> plateado */
    else if (n.indexOf('EyeIris') >= 0) { m.emissive = new THREE.Color(0xd97706); m.emissiveIntensity = 0.4; }
    if (src.transparent) { m.depthWrite = false; o.renderOrder = 3; }
    seen[src.uuid] = m;
    o.material = m;
  });
  try { mergeSkinned(root); } catch (e) { /* primitivas sin fusionar */ }
  var kbones = {};
  var promises = vrmExt.humanoid.humanBones.map(function (hb) {
    return gltf.parser.getDependency('node', hb.node).then(function (node) { kbones[hb.bone] = node; });
  });
  var springIdx = [];
  var sec = vrmExt.secondaryAnimation || {};
  (sec.boneGroups || []).forEach(function (bg) {
    (bg.bones || []).forEach(function (idx) { springIdx.push(idx); });
  });
  var kspring = [];
  springIdx.forEach(function (idx) {
    promises.push(gltf.parser.getDependency('node', idx).then(function (node) {
      kspring.push({ node: node, phase: kspring.length * 1.37, x: 0, z: 0, vx: 0, vz: 0 });
      node.children.forEach(function (ch) {
        kspring.push({ node: ch, phase: kspring.length * 1.37 + 0.6, x: 0, z: 0, vx: 0, vz: 0 });
      });
    }));
  });
  return Promise.all(promises).then(function () {
    var wrap = new THREE.Group();
    wrap.name = 'ca-kaede';
    wrap.userData.caChar = 'kaede';
    wrap.rotation.y = Math.PI; /* VRM mira a -Z; el juego, a +Z */
    wrap.add(root);
    enemy.parts.group.add(wrap);
    var keep = [enemy.bar.group];
    if (enemy.parts.marker) keep.push(enemy.parts.marker);
    if (enemy.parts.guardRing) keep.push(enemy.parts.guardRing);
    hideProceduralParts(enemy.parts.group, keep);
    if (kbones.rightHand) {
      var mount = new THREE.Group();
      mount.quaternion.setFromEuler(new THREE.Euler(-0.5, 0, -Math.PI / 2, 'ZXY'));
      kbones.rightHand.add(mount);
      var sword = buildZanpakuto();
      sword.traverse(function (o) {
        if (o.isMesh && o.material && o.material.emissive) {
          o.material = o.material.clone();
          o.material.color.set(0xffe9c4);
          o.material.emissive.set(0xf59e0b);
          o.material.emissiveIntensity = 0.25;
        }
      });
      mount.add(sword);
    }
    kaedeActor = { enemy: enemy, root: wrap, bones: kbones, spring: kspring,
      pose: Object.assign({}, POSE_IDLE), prevX: null, prevZ: null, speed: 0, mq: {} };
    CA.characters.attached++;
    CA.characters.byType.duelista = 1;
  });
}
var _kv1 = new THREE.Vector3(), _kq1 = new THREE.Quaternion(), _kq2 = new THREE.Quaternion();
var _ke1 = new THREE.Euler();
function kSetDir(name, parentName, restDir, dirVec, roll) {
  var bone = kaedeActor.bones[name];
  if (!bone) return;
  _kq1.setFromUnitVectors(restDir, dirVec.normalize());
  if (roll) { _kq2.setFromAxisAngle(restDir, roll); _kq1.multiply(_kq2); }
  kaedeActor.mq[name] = (kaedeActor.mq[name] || new THREE.Quaternion()).copy(_kq1);
  if (parentName && kaedeActor.mq[parentName]) {
    _kq2.copy(kaedeActor.mq[parentName]).invert();
    bone.quaternion.copy(_kq2).multiply(_kq1);
  } else bone.quaternion.copy(_kq1);
}
function kSetEuler(name, parentName, pitch, yaw, roll) {
  var bone = kaedeActor.bones[name];
  if (!bone) return;
  _ke1.set(-pitch, -yaw, -roll, 'YXZ');
  _kq1.setFromEuler(_ke1);
  kaedeActor.mq[name] = (kaedeActor.mq[name] || new THREE.Quaternion()).copy(_kq1);
  if (parentName && kaedeActor.mq[parentName]) {
    _kq2.copy(kaedeActor.mq[parentName]).invert();
    bone.quaternion.copy(_kq2).multiply(_kq1);
  } else bone.quaternion.copy(_kq1);
}
function updateKaede(dt) {
  var e = kaedeActor.enemy, P = kaedeActor.pose, t = state.time;
  var gs = e.parts.group.scale;
  kaedeActor.root.scale.set(KAEDE_SCALE / gs.x, KAEDE_SCALE / gs.y, KAEDE_SCALE / gs.z);
  var sp = actorSpeed(kaedeActor, e.pos, dt);
  var mode = e.mode || 'idle';
  var T;
  if (mode === 'bow') {
    T = poseWith(POSE_IDLE, { spinePitch: 0.62, chestPitch: 0.3, headPitch: 0.25,
      aRf: 0.1, aRo: 0.25, aRu: -0.9, aLf: 0.1, aLo: 0.25, aLu: -0.9, hipsY: -0.02 });
  } else if (mode === 'slash' || mode === 'dash' || mode === 'counterTele') {
    T = ATTACK_POSES.corte1.s;
  } else if (mode === 'windup' || mode === 'specialTele' || mode === 'dashTele') {
    T = ATTACK_POSES.remate.w;
  } else if (mode === 'evade') {
    T = poseWith(POSE_GUARD, { spinePitch: 0.4, hipsY: -0.08, aRf: -0.6, aLf: -0.6 });
  } else if (mode === 'guard') {
    T = poseWith(POSE_GUARD, { aRf: 0.75, faRf: 0.9, chestYaw: -0.35 });
  } else if (sp > 0.6) {
    /* carrera por velocidad real, piernas/brazos contrarios */
    var wp = t * (4 + sp * 1.15);
    var amp = clamp(0.35 + sp * 0.09, 0.35, 0.85);
    var sL = Math.sin(wp), sR = Math.sin(wp + Math.PI);
    T = poseWith(POSE_GUARD, {
      lLf: sL * amp, lRf: sR * amp,
      shinLf: sL * amp - (0.1 + Math.max(0, Math.cos(wp)) * 0.8),
      shinRf: sR * amp - (0.1 + Math.max(0, Math.cos(wp + Math.PI)) * 0.8),
      hipsY: Math.abs(Math.sin(wp)) * 0.03 - 0.02, spinePitch: 0.16,
      aRf: 0.45 + sR * 0.25, aLf: -sR * 0.6 + 0.1, aLu: -0.55 });
  } else if (mode === 'idle') {
    T = poseWith(POSE_IDLE, { chestPitch: 0.03 + Math.sin(t * 1.9) * 0.02,
      headYaw: Math.sin(t * 0.4) * 0.25, aRf: 0.3, faRf: 0.5 });
  } else {
    T = POSE_GUARD;
  }
  if (e.flash > 0) {
    var hf = Math.sin(clamp(e.flash / 0.14, 0, 1) * Math.PI);
    T = poseWith(T, { spinePitch: T.spinePitch - 0.3 * hf, headPitch: T.headPitch - 0.25 * hf });
  }
  var rate = (mode === 'slash' || mode === 'dash') ? 30 : 16;
  CHANNELS.forEach(function (k) { P[k] = damp(P[k], T[k], rate, dt); });
  var b = kaedeActor.bones;
  if (!b.hips) return;
  b.hips.position.y = 0.944 + P.hipsY;
  kSetEuler('hips', null, P.spinePitch * 0.25, P.hipsYaw, P.hipsRoll);
  kSetEuler('spine', 'hips', P.spinePitch * 0.75, P.chestYaw * 0.35, P.hipsRoll * 0.4);
  kSetEuler('chest', 'spine', P.chestPitch * 0.6 + P.spinePitch * 0.2, P.chestYaw * 0.75, 0);
  kSetEuler('upperChest', 'chest', P.chestPitch + P.spinePitch * 0.35, P.chestYaw, 0);
  kSetEuler('neck', 'upperChest', P.neckPitch + P.headPitch * 0.35, P.headYaw * 0.35, P.headRoll * 0.4);
  kSetEuler('head', 'neck', P.headPitch, P.headYaw, P.headRoll);
  if (b.leftShoulder) b.leftShoulder.quaternion.identity();
  if (b.rightShoulder) b.rightShoulder.quaternion.identity();
  kaedeActor.mq.leftShoulder = kaedeActor.mq.upperChest;
  kaedeActor.mq.rightShoulder = kaedeActor.mq.upperChest;
  kSetDir('rightUpperArm', 'rightShoulder', REST.armR, _kv1.set(P.aRo, P.aRu, -P.aRf), -0.35);
  kSetDir('rightLowerArm', 'rightUpperArm', REST.armR, _kv1.set(P.faRo, P.faRu, -P.faRf), -0.2);
  kSetDir('leftUpperArm', 'leftShoulder', REST.armL, _kv1.set(-P.aLo, P.aLu, -P.aLf), 0.35);
  kSetDir('leftLowerArm', 'leftUpperArm', REST.armL, _kv1.set(-P.faLo, P.faLu, -P.faLf), 0.2);
  kSetDir('rightUpperLeg', 'hips', REST.leg, _kv1.set(P.lRo, -1, -P.lRf), 0);
  kSetDir('rightLowerLeg', 'rightUpperLeg', REST.leg, _kv1.set(P.lRo * 0.6, -1, -P.shinRf), 0);
  kSetDir('leftUpperLeg', 'hips', REST.leg, _kv1.set(-P.lLo, -1, -P.lLf), 0);
  kSetDir('leftLowerLeg', 'leftUpperLeg', REST.leg, _kv1.set(-P.lLo * 0.6, -1, -P.shinLf), 0);
  kSetDir('rightFoot', 'rightLowerLeg', REST.foot, _kv1.set(0, P.footR, -1), 0);
  kSetDir('leftFoot', 'leftLowerLeg', REST.foot, _kv1.set(0, P.footL, -1), 0);
  kaedeActor.spring.forEach(function (sb) {
    var tx = clamp(sp * 0.03, 0, 0.4) + Math.sin(t * 2.2 + sb.phase) * 0.04;
    var tz = Math.cos(t * 1.8 + sb.phase) * 0.04;
    sb.vx += ((tx - sb.x) * 95 - sb.vx * 9.5) * dt;
    sb.vz += ((tz - sb.z) * 95 - sb.vz * 9.5) * dt;
    sb.x += sb.vx * dt; sb.z += sb.vz * dt;
    sb.node.rotation.x = clamp(sb.x, -0.7, 0.7);
    sb.node.rotation.z = clamp(sb.z, -0.6, 0.6);
  });
}

/* ---------- carga por fases de personajes ---------- */
function loadCharAsset(key) {
  return loadTemplate('char-' + key, CHAR_ASSETS[key]).then(function (gltf) {
    charTemplates[key] = prepareCharTemplate(gltf, key);
    return gltf;
  });
}
function attachEnemiesOfTypes(types) {
  if (!B.enemies) return;
  B.enemies.forEach(function (e) {
    if (types.indexOf(e.type) < 0 || e._caAttached) return;
    var keep = [e.bar.group];
    if (e.teleRing) keep.push(e.teleRing);
    ['aura', 'auraRing1', 'auraRing2', 'eliteRing', 'foam', 'guardRing', 'marker'].forEach(function (k) {
      if (e.parts[k]) keep.push(e.parts[k]);
    });
    if (attachActor('enemy', e, e.parts.group, e.type, keep)) e._caAttached = true;
  });
}
function loadCharactersPhase(keys, label) {
  var chain = Promise.resolve();
  keys.forEach(function (key) {
    chain = chain.then(function () {
      return loadCharAsset(key).then(function () {
        if (key === 'kaede') {
          var e = B.enemies && B.enemies.filter(function (en) { return en.type === 'duelista'; })[0];
          if (e && !e._caAttached) {
            return attachKaede(charTemplates.kaede, e).then(function () { e._caAttached = true; });
          }
          return null;
        }
        var types = Object.keys(CHAR_DEF).filter(function (t) { return CHAR_DEF[t].asset === key; });
        attachEnemiesOfTypes(types);
        if (key === 'yuna' && B.npc) attachActor('npc', B.npc, B.npc.group, 'yuna', [B.npc.marker]);
        if (key === 'ren' && B.ren) attachActor('npc', B.ren, B.ren.group, 'ren', [B.ren.marker]);
        if (key === 'goro' && B.goro) attachActor('npc', B.goro, B.goro.group, 'goro', [B.goro.marker]);
        if (key === 'zorro' && B.companion) {
          attachActor('kitsu', B.companion, B.companion.parts.group, 'kitsu', []);
        }
        return null;
      }).catch(function (err) {
        CA.characters.failed.push(key + ': ' + (err && err.message ? err.message : err));
      }).then(function () {
        progress.done++;
        setProgress(label + ' (' + progress.done + '/' + progress.total + ')');
      });
    });
  });
  return chain;
}
var CHAR_PHASE_A = ['slime', 'slimeRosa', 'goblin', 'mago', 'lobo', 'arquera', 'yuna', 'zorro', 'oni'];
var CHAR_PHASE_B = ['ren', 'goro', 'fantasma', 'esqueleto', 'slimeSombra', 'guardian', 'kaede'];
var charPromiseA = null, charPromiseB = null;
function startCharactersA() {
  if (charPromiseA) return charPromiseA;
  charPromiseA = (criticalPromise || Promise.resolve()).then(function () {
    return loadCharactersPhase(CHAR_PHASE_A, 'Cargando criaturas del valle…');
  });
  return charPromiseA;
}
/* Puerta de la fase B: la abre startPhase2 al terminar el lago, para
   no competir con la carga de aldea/lago ni crear un ciclo de promesas
   (phase2 espera a B y B no puede esperar a phase2). */
var charGateResolve = null;
var charGate = new Promise(function (res) { charGateResolve = res; });
function startCharactersB() {
  if (charPromiseB) return charPromiseB;
  charPromiseB = startCharactersA()
    .then(function () { return charGate; })
    .then(function () {
      return loadCharactersPhase(CHAR_PHASE_B, 'Cargando personajes de la aldea y el lago…');
    }).then(function () {
      CA.characters.done = true;
      CA.stats.charactersAttached = CA.characters.attached;
    });
  return charPromiseB;
}
CA.forceCharacters = function () { startPhase2(); return startCharactersB(); };

/* ================================================================
   BLOOM — solo escritorio calidad alta (D2) o móvil M2.
   El RenderPass llama a renderer.render envuelto por perf (luces,
   sombras espaciadas y adaptativo siguen funcionando); un watchdog
   con el intervalo real entre frames apaga el bloom si cuesta caro.
   ================================================================ */
var composer = null, bloomPass = null, bloomActive = false, inComposer = false;
var origRender = renderer.render.bind(renderer);
var bloomFailed = false, bloomWatchdogOff = false, frameEmaMs = 16.7, slowMs = 0, lastTickT = 0;
var lastPixelRatio = renderer.getPixelRatio();
function createComposer() {
  if (composer) return true;
  try {
    if (!THREE.EffectComposer || !THREE.RenderPass || !THREE.UnrealBloomPass || !THREE.OutputPass) {
      CA.errors.push('bloom: pases no disponibles en el bundle');
      return false;
    }
    var isMobile = !!(window.__astraPerf && window.__astraPerf.isMobile);
    var w = window.innerWidth, h = window.innerHeight;
    var rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: isMobile ? 0 : 4 /* MSAA en escritorio; en móvil manda el presupuesto */
    });
    composer = new THREE.EffectComposer(renderer, rt);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.addPass(new THREE.RenderPass(scene, camera));
    bloomPass = new THREE.UnrealBloomPass(
      new THREE.Vector2(Math.max(2, w / 2), Math.max(2, h / 2)), 0.38, 0.55, 0.82);
    composer.addPass(bloomPass);
    composer.addPass(new THREE.OutputPass());
    CA.stats.bloomSamples = isMobile ? 0 : 4;
    return true;
  } catch (e) {
    CA.errors.push('bloom: ' + (e && e.message ? e.message : e));
    composer = null;
    return false;
  }
}
/* Ojo: WebGLRenderer.render es propiedad de instancia (no del prototipo) y
   perf ya lo envolvió, así que los pases internos del composer también pasan
   por el wrapper de perf. Eso abarata su EMA (mide entre pases), por lo que
   hay un watchdog propio con el intervalo real entre frames: si el bloom
   hace que el frame real pase de ~45 ms sostenidos, se apaga solo. */
renderer.render = function (sc, cam) {
  if (inComposer) return origRender(sc, cam);
  if (bloomActive && composer) {
    inComposer = true;
    try {
      composer.render();
    } catch (e) {
      bloomActive = false;
      CA.bloomOn = false;
      if (!bloomFailed) {
        bloomFailed = true;
        CA.errors.push('bloom desactivado tras error: ' + (e && e.message ? e.message : e));
      }
      inComposer = false;
      renderer.setRenderTarget(null); /* si no, el frame se queda en el RT del composer */
      return origRender(sc, cam);
    }
    inComposer = false;
    return;
  }
  return origRender(sc, cam);
};
window.addEventListener('resize', function () {
  if (!composer) return;
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
});
CA.setBloom = function (mode) {
  CA.bloomMode = mode;
  bloomFailed = false;
  bloomWatchdogOff = false;
  slowMs = 0;
  tierTimer = 99; /* reevaluar en el siguiente frame */
};

/* ---------- tick por frame (hook del puente) ---------- */
var tierTimer = 99, phase2Started = false, phase2Promise = null, criticalPromise = null;
function caTick(dt) {
  var nowT = performance.now();
  if (lastTickT) {
    var frameMs = nowT - lastTickT;
    /* frames >2 s = pestaña en segundo plano: no cuentan. El resto se
       capa a 250 ms para que un frame lentísimo también alimente la EMA
       (antes frameMs>=1000 quedaba fuera y el watchdog nunca actuaba). */
    if (frameMs < 2000) frameEmaMs = frameEmaMs * 0.92 + Math.min(frameMs, 250) * 0.08;
    if (bloomActive && frameMs < 2000 && frameEmaMs > 45) {
      slowMs += Math.min(frameMs, 1000);
      if (slowMs > 3000 && !bloomWatchdogOff) {
        bloomWatchdogOff = true;
        bloomActive = false;
        CA.bloomOn = false;
        CA.stats.bloomWatchdogOff = true;
      }
    } else slowMs = 0;
  }
  lastTickT = nowT;
  CA.stats.frameEmaMs = Math.round(frameEmaMs * 10) / 10;
  if (dt > 0) { try { charTick(dt); } catch (e) { /* personajes: no romper el frame */ } }
  if (vrmRoot && dt > 0) {
    var info = computeTarget(dt, state.time);
    var rate = info.attacking ? 34 : 18;
    CHANNELS.forEach(function (k) { P[k] = damp(P[k], info.T[k], rate, dt); });
    applyPose(dt, state.time, info);
  }
  /* lazy por cercanía: acercarse a aldea/lago adelanta la fase 2 */
  if (!phase2Started && (player.pos.x > 28 || player.pos.x < -24)) startPhase2();
  /* templo lazy: al acercarse a la entrada o ya dentro */
  if (!WORLD.templeStarted && (state.inDungeon ||
      Math.hypot(player.pos.x - 8, player.pos.z + 31) < 38)) startTemple();
  /* bloom según tier, reevaluado 2 veces por segundo */
  tierTimer += dt;
  if (tierTimer > 0.5) {
    tierTimer = 0;
    var tier = null;
    try { tier = window.__astraPerf && window.__astraPerf.snapshot().tier; } catch (e) {}
    CA.stats.tier = tier;
    var want = !bloomFailed && !bloomWatchdogOff && (CA.bloomMode === 'on' ||
      (CA.bloomMode === 'auto' && (tier === 'D2' || tier === 'M2')));
    if (want && !composer) want = createComposer();
    bloomActive = !!(want && composer);
    CA.bloomOn = bloomActive;
    if (composer && renderer.getPixelRatio() !== lastPixelRatio) {
      lastPixelRatio = renderer.getPixelRatio();
      composer.setPixelRatio(lastPixelRatio);
      composer.setSize(window.innerWidth, window.innerHeight);
    }
  }
}
B.onFrame.push(caTick);

/* ---------- fases de carga ---------- */
function startPhase2() {
  if (phase2Started) return phase2Promise;
  phase2Started = true;
  /* La fase 2 espera a la crítica (Zeta+valle): si el jugador corre hacia
     la aldea/lago antes de que el valle acabe, no compiten dos cadenas de
     carga ni la fase 'completo' se pisa con 'valle listo'. */
  phase2Promise = (criticalPromise || Promise.resolve()).then(function () {
    CA.phase = 'aldea+lago';
    setProgress('Cargando la aldea y el lago en segundo plano… (' +
      progress.done + '/' + progress.total + ')');
    return placeZone(ALDEA, 'Cargando la aldea…');
  }).then(function () {
    return wZoneWorld('aldea', 'Cargando la aldea…');
  }).then(function () {
    /* colliders caja solo si el edificio llegó a cargar */
    var keys = ['dojo', 'kura', 'stall', 'fence'];
    BOX_COLLIDERS.forEach(function (box, i) {
      if (CA.loaded[keys[i]]) {
        B.colliders.push({ box: true, minX: box.minX, maxX: box.maxX, minZ: box.minZ, maxZ: box.maxZ });
      }
    });
    return placeZone(LAGO, 'Cargando el lago…');
  }).then(function () {
    return wZoneWorld('lago', 'Cargando el lago…');
  }).then(function () {
    charGateResolve();
    return startCharactersB();
  }).then(function () {
    CA.phase = 'completo';
    CA.stats.loadMs = Math.round(performance.now() - CA.startedAt);
    if (CA.errors.length) {
      setProgress('Mundo nuevo cargado con avisos: ' + CA.errors.length +
        ' asset(s) no cargaron y se queda su versión clásica.');
      fadeOverlay(2600);
    } else {
      setProgress('Mundo nuevo cargado. ¡A explorar, Zeta!');
      fadeOverlay(1100);
    }
  });
  return phase2Promise;
}
CA.forcePhase2 = startPhase2;

progress.total = 1 + countAssets(VALLE) + countAssets(ALDEA) + countAssets(LAGO) +
  CHAR_PHASE_A.length + CHAR_PHASE_B.length + 45; /* ronda 3: pasos+props de mundo */
setProgress('Cargando el nuevo Zeta… (0/' + progress.total + ')');
CA.phase = 'zeta+valle';
criticalPromise = loadVrm().then(function () {
  progress.done++;
  setProgress('Zeta listo. Cargando el valle… (' + progress.done + '/' + progress.total + ')');
}).catch(function (err) {
  progress.done++;
  CA.errors.push('zeta.vrm: ' + (err && err.message ? err.message : err));
  setProgress('No se pudo cargar el modelo nuevo; se queda el Zeta clásico. Cargando el valle…');
}).then(function () {
  return placeZone(VALLE, 'Cargando el valle…');
}).then(function () {
  return wZoneWorld('valle', 'Cargando el valle…');
}).then(function () {
  CA.ready = true;
  CA.phase = 'valle listo';
  startCharactersA(); /* criaturas del valle en segundo plano */
  CA.stats.criticalMs = Math.round(performance.now() - CA.startedAt);
  setProgress('Zeta y el valle listos. Aldea y lago en segundo plano… (' +
    progress.done + '/' + progress.total + ')');
  if (window.requestIdleCallback) {
    window.requestIdleCallback(function () { startPhase2(); }, { timeout: 2500 });
  } else {
    setTimeout(startPhase2, 1200);
  }
}).catch(function (err) {
  CA.errors.push('fase crítica: ' + (err && err.message ? err.message : err));
  setProgress('Algo falló cargando el mundo nuevo; el juego sigue con el visual clásico.');
  fadeOverlay(3000);
});
})();

/* ================================================================
   RONDA 4 — VFX y sensación + HUD/título pulidos (2026-12-26)
   Capa visual pooled sobre el puente: observa HP/cooldowns/
   proyectiles y añade impactos, estelas, columnas de curación,
   motas ambientales y micro-cámara. No toca gameplay, daño,
   timings de combate ni guardado; hitstop/shake/FOV solo se
   refuerzan con mesura en remates/muertes (topes bajos).
   Todo procedural (canvas), coste cero, sin assets nuevos.
   Presupuesto móvil: 2 Points (partículas+ambiente) + pools
   acotados de sprites/anillos visibles solo al activarse
   (≤10 flashes y ≤10 anillos a la vez). ?vfx=0 lo desactiva.
   ================================================================ */
(function () {
'use strict';
var B = window.__astraBridge;
if (!B || typeof THREE === 'undefined') return;
try {
  if (new URLSearchParams(window.location.search).get('vfx') === '0') return;
} catch (e) { /* sin query */ }
var scene = B.scene, camera = B.camera, player = B.player, state = B.state;
var reduced = !!(window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function qualityScale() {
  var q = B.settings && B.settings.quality;
  var s = q === 'baja' ? 0.4 : (q === 'media' ? 0.7 : 1);
  if (window.innerWidth < 640) s *= 0.85;
  if (reduced) s *= 0.4;
  return s;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }

/* ---------- texturas procedurales ---------- */
function makeTex(draw) {
  var c = document.createElement('canvas'); c.width = c.height = 128;
  draw(c.getContext('2d'), 128);
  var t = new THREE.CanvasTexture(c); return t;
}
var softTex = makeTex(function (g, S) {
  var gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,.75)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
});
var starTex = makeTex(function (g, S) {
  g.translate(64, 64);
  var gr = g.createRadialGradient(0, 0, 2, 0, 0, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath();
  for (var i = 0; i < 8; i++) {
    var a = i * Math.PI / 4, r = i % 2 ? 16 : 62;
    var x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.fill();
});

/* ---------- partículas pooled (1 draw call) ---------- */
var PMAX = 900;
var pGeo = new THREE.BufferGeometry();
var pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3);
var parts = [], pCursor = 0;
for (var pi = 0; pi < PMAX; pi++) {
  parts.push({ life: 0, max: 1, x: 0, y: -60, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0 });
  pPos[pi * 3 + 1] = -60;
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
var points = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.30, map: softTex, vertexColors: true, transparent: true,
  opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
points.frustumCulled = false; points.renderOrder = 9; scene.add(points);
var _col = new THREE.Color();
function emit(x, y, z, color, count, speed, life, up, grav, dirX, dirZ, spread) {
  count = Math.max(1, Math.round(count * qualityScale()));
  _col.set(color);
  for (var i = 0; i < count; i++) {
    var p = parts[pCursor], idx = pCursor; pCursor = (pCursor + 1) % PMAX;
    var a = Math.atan2(dirX || 0, dirZ || 0) + rand(-1, 1) * (spread == null ? Math.PI : spread);
    var sp = rand(0.25, 1) * (speed || 4);
    p.x = x; p.y = y; p.z = z;
    p.vx = Math.sin(a) * sp; p.vz = Math.cos(a) * sp;
    p.vy = rand(-0.3, 1) * sp * 0.7 + (up || 1.5);
    p.life = p.max = rand(0.5, 1) * (life || 0.7);
    p.g = grav == null ? -6 : grav; p.drag = 1.6;
    var v = rand(0.8, 1.35);
    pCol[idx * 3] = Math.min(1.6, _col.r * v);
    pCol[idx * 3 + 1] = Math.min(1.6, _col.g * v);
    pCol[idx * 3 + 2] = Math.min(1.6, _col.b * v);
  }
  pGeo.attributes.color.needsUpdate = true;
}
function updateParts(dt) {
  for (var i = 0; i < PMAX; i++) {
    var p = parts[i];
    if (p.life > 0) {
      p.life -= dt;
      var d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.life <= 0) p.y = -60;
    }
    pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
  }
  pGeo.attributes.position.needsUpdate = true;
}

/* ---------- flashes y anillos pooled ---------- */
function makePool(n, make) {
  var arr = [];
  for (var i = 0; i < n; i++) { var o = make(); o.mesh.visible = false; scene.add(o.mesh); arr.push(o); }
  arr.cursor = 0;
  return arr;
}
var flashes = makePool(14, function () {
  var m = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starTex, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending }));
  m.renderOrder = 10;
  return { mesh: m, t: 0, dur: 0.2, size: 1 };
});
function flash(x, y, z, color, size, dur) {
  var f = flashes[flashes.cursor]; flashes.cursor = (flashes.cursor + 1) % flashes.length;
  f.mesh.position.set(x, y, z);
  f.mesh.material.color.set(color);
  f.mesh.material.rotation = rand(0, Math.PI);
  f.t = 0; f.dur = dur || 0.22; f.size = size || 1.6;
  f.mesh.visible = true;
}
var ringGeo = new THREE.RingGeometry(0.78, 1, 44);
var rings = makePool(14, function () {
  var m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 8;
  return { mesh: m, t: 0, dur: 0.5, maxR: 3, pulse: false };
});
function ring(x, y, z, color, maxR, dur, pulse) {
  var r = rings[rings.cursor]; rings.cursor = (rings.cursor + 1) % rings.length;
  r.mesh.position.set(x, y, z);
  r.mesh.material.color.set(color);
  r.t = 0; r.dur = dur || 0.55; r.maxR = maxR || 3; r.pulse = !!pulse;
  r.mesh.visible = true;
  return r;
}
/* columnas de luz (curación / nivel) */
var colGeo = new THREE.CylinderGeometry(0.85, 1.15, 3.4, 20, 1, true);
var columns = makePool(4, function () {
  var m = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    blending: THREE.AdditiveBlending }));
  m.renderOrder = 8;
  return { mesh: m, t: 0, dur: 0.9 };
});
function column(x, y, z, color, dur) {
  var c = columns[columns.cursor]; columns.cursor = (columns.cursor + 1) % columns.length;
  c.mesh.position.set(x, y + 1.7, z);
  c.mesh.material.color.set(color);
  c.t = 0; c.dur = dur || 0.9; c.mesh.visible = true;
}
function updatePools(dt) {
  var i, o, k;
  for (i = 0; i < flashes.length; i++) {
    o = flashes[i]; if (!o.mesh.visible) continue;
    o.t += dt; k = o.t / o.dur;
    if (k >= 1) { o.mesh.visible = false; continue; }
    var s = o.size * (0.55 + 0.9 * k);
    o.mesh.scale.set(s, s, 1);
    o.mesh.material.opacity = 0.95 * (1 - k) * (1 - k);
  }
  for (i = 0; i < rings.length; i++) {
    o = rings[i]; if (!o.mesh.visible) continue;
    o.t += dt; k = o.t / o.dur;
    if (k >= 1) { o.mesh.visible = false; continue; }
    var e = o.pulse ? (0.82 + 0.18 * Math.sin(o.t * 22)) : (1 - Math.pow(1 - k, 3));
    var r = Math.max(0.05, o.maxR * e);
    o.mesh.scale.set(r, r, 1);
    o.mesh.material.opacity = (o.pulse ? 0.6 : 0.62 * (1 - k));
  }
  for (i = 0; i < columns.length; i++) {
    o = columns[i]; if (!o.mesh.visible) continue;
    o.t += dt; k = o.t / o.dur;
    if (k >= 1) { o.mesh.visible = false; continue; }
    o.mesh.material.opacity = 0.34 * Math.sin(Math.PI * Math.min(1, k));
    o.mesh.rotation.y += dt * 2.4;
    var cs = 1 + 0.35 * k; o.mesh.scale.set(cs, 1, cs);
  }
}

/* ---------- motas ambientales alrededor de Zeta (1 draw call) ---------- */
var AMAX = 170;
var aGeo = new THREE.BufferGeometry();
var aPos = new Float32Array(AMAX * 3), aSeed = [];
for (var ai = 0; ai < AMAX; ai++) {
  aPos[ai * 3] = rand(-20, 20); aPos[ai * 3 + 1] = rand(0.3, 7); aPos[ai * 3 + 2] = rand(-20, 20);
  aSeed.push(rand(0, 10));
}
aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
var aMat = new THREE.PointsMaterial({ size: 0.16, map: softTex, color: 0xffc2dc,
  transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
var ambient = new THREE.Points(aGeo, aMat);
ambient.frustumCulled = false; ambient.renderOrder = 7; scene.add(ambient);
var ZONE_COLORS = { valle: 0xffc2dc, aldea: 0xa7f3a0, lago: 0x9be7ff, templo: 0xc4b5fd };
var aColor = new THREE.Color(0xffc2dc), aTarget = new THREE.Color(0xffc2dc);
function updateAmbient(dt, t) {
  var n = Math.round(AMAX * qualityScale());
  aGeo.setDrawRange(0, n);
  aTarget.set(state.inDungeon ? ZONE_COLORS.templo : (ZONE_COLORS[state.zone] || ZONE_COLORS.valle));
  aColor.lerp(aTarget, 1 - Math.exp(-1.5 * dt));
  aMat.color.copy(aColor);
  aMat.opacity = state.inDungeon ? 0.7 : 0.5;
  for (var i = 0; i < n; i++) {
    var x = aPos[i * 3], y = aPos[i * 3 + 1], z = aPos[i * 3 + 2];
    x += Math.sin(t * 0.7 + aSeed[i]) * dt * 0.55;
    z += Math.cos(t * 0.55 + aSeed[i] * 1.7) * dt * 0.55;
    y += Math.sin(t * 0.9 + aSeed[i] * 2.3) * dt * 0.35;
    /* caja que sigue a Zeta: al salir por un lado entra por el otro */
    if (x < player.pos.x - 20) x += 40; else if (x > player.pos.x + 20) x -= 40;
    if (z < player.pos.z - 20) z += 40; else if (z > player.pos.z + 20) z -= 40;
    var gy = B.groundH(x, z);
    if (y < gy + 0.25) y = gy + rand(2.5, 6.5);
    if (y > gy + 8) y = gy + 0.6;
    aPos[i * 3] = x; aPos[i * 3 + 1] = y; aPos[i * 3 + 2] = z;
  }
  aGeo.attributes.position.needsUpdate = true;
}

/* ---------- HUD / título: CSS inyectado (sin crecer en móvil) ---------- */
var css = document.createElement('style');
css.id = 'astraVfxCss';
css.textContent = [
  '#hpFill{background:linear-gradient(90deg,#f43f5e,#fb7185 55%,#fda4af);transition:width .18s ease}',
  '#mpFill{background:linear-gradient(90deg,#2563eb,#38bdf8 60%,#a5f3fc);transition:width .18s ease}',
  '#xpFill{background:linear-gradient(90deg,#d97706,#fbbf24 60%,#fde68a);transition:width .25s ease}',
  '#playerCard.vfxLowHp{border-color:rgba(244,63,94,.95);box-shadow:0 0 0 1px rgba(244,63,94,.5),0 8px 28px rgba(244,63,94,.35)}',
  '@media (prefers-reduced-motion:no-preference){#playerCard.vfxLowHp #hpFill{animation:vfxLowPulse .8s ease-in-out infinite}}',
  '@keyframes vfxLowPulse{50%{filter:brightness(1.55)}}',
  '.skill.vfxReady{border-color:rgba(255,209,102,.9);box-shadow:0 0 12px rgba(255,183,213,.55),0 8px 20px rgba(0,0,0,.4)}',
  '#bossFill{background:linear-gradient(90deg,#7c3aed,#e11d48 55%,#fb923c);transition:width .22s ease}',
  '#dialogue{box-shadow:0 14px 40px rgba(0,0,0,.5),0 0 24px rgba(255,143,184,.18)}',
  '@media (prefers-reduced-motion:no-preference){#dialogue:not(.hidden){animation:vfxDlgIn .28s cubic-bezier(.2,1.4,.4,1)}}',
  '@keyframes vfxDlgIn{from{transform:translateX(-50%) translateY(14px);opacity:0}}',
  '.lootMsg{backdrop-filter:blur(4px)}',
  '#minimapWrap{box-shadow:0 8px 24px rgba(0,0,0,.45),0 0 16px rgba(255,209,102,.35)}',
  /* título y carga */
  '#startScreen .card{position:relative;overflow:hidden;background:linear-gradient(165deg,rgba(26,14,54,.93),rgba(44,16,64,.88) 55%,rgba(24,12,48,.93));border:1px solid rgba(255,183,213,.55);box-shadow:0 24px 70px rgba(0,0,0,.6),0 0 44px rgba(255,143,184,.16);backdrop-filter:blur(8px)}',
  '#startScreen h1.title{letter-spacing:.14em;filter:drop-shadow(0 3px 14px rgba(255,143,184,.45))}',
  '#startScreen .subtitle{letter-spacing:.34em;color:#ffd9e8}',
  '#startScreen .kicker{color:#f9a8d4;letter-spacing:.3em}',
  '#btnStart,#btnContinue{background:linear-gradient(180deg,#ff8fb8,#e11d63);border:1px solid rgba(255,255,255,.55);box-shadow:0 10px 26px rgba(225,29,99,.45);transition:transform .15s ease,filter .15s ease}',
  '#btnStart:active,#btnContinue:active{transform:scale(.96);filter:brightness(1.15)}',
  '.vfxPetal{position:absolute;top:-4%;width:11px;height:8px;border-radius:80% 4px 80% 4px;background:linear-gradient(135deg,#ffd9e8,#ff8fb8);opacity:.75;pointer-events:none}',
  '@media (prefers-reduced-motion:no-preference){.vfxPetal{animation:vfxFall linear infinite}}',
  '@keyframes vfxFall{to{transform:translate3d(-46px,560px,0) rotate(560deg)}}',
  '#caOverlay{background:linear-gradient(160deg,rgba(26,14,54,.9),rgba(44,16,64,.85))!important;border-color:rgba(255,183,213,.6)!important;box-shadow:0 10px 30px rgba(0,0,0,.45)}',
  '#caOverlayBar{background:linear-gradient(90deg,#ff8fb8,#ffd166,#ff8fb8)!important;background-size:200% 100%!important}',
  '@media (prefers-reduced-motion:no-preference){#caOverlayBar{animation:vfxShine 1.4s linear infinite}}',
  '@keyframes vfxShine{to{background-position:-200% 0}}',
  '#vfxHurt{position:fixed;inset:0;pointer-events:none;z-index:6;opacity:0;transition:opacity .45s ease}'
].join('\n');
document.head.appendChild(css);
/* pétalos CSS en la tarjeta de título */
(function titlePetals() {
  var card = document.querySelector('#startScreen .card');
  if (!card || reduced) return;
  for (var i = 0; i < 16; i++) {
    var p = document.createElement('span');
    p.className = 'vfxPetal';
    p.style.left = (4 + Math.random() * 92) + '%';
    p.style.animationDuration = (5.5 + Math.random() * 5) + 's';
    p.style.animationDelay = (-Math.random() * 8) + 's';
    p.style.opacity = String(0.35 + Math.random() * 0.45);
    card.appendChild(p);
  }
})();
/* viñeta direccional de daño */
var hurtEl = document.createElement('div');
hurtEl.id = 'vfxHurt';
document.body.appendChild(hurtEl);
function hurtFlash(dirAngle) {
  if (reduced) return;
  /* gradiente desde el lado del atacante respecto a la cámara */
  var rel = dirAngle - Math.atan2(camera.position.x - player.pos.x,
    camera.position.z - player.pos.z);
  var sx = 50 + Math.sin(rel) * 62, sy = 50 - Math.cos(rel) * 62;
  hurtEl.style.background = 'radial-gradient(circle at ' + sx + '% ' + sy +
    '%, rgba(244,63,94,.42), rgba(244,63,94,0) 55%)';
  hurtEl.style.transition = 'none'; hurtEl.style.opacity = '1';
  requestAnimationFrame(function () {
    hurtEl.style.transition = 'opacity .5s ease'; hurtEl.style.opacity = '0';
  });
}

/* ---------- observación de estado ---------- */
var stats = { impacts: 0, kills: 0, fires: 0, heals: 0, meteors: 0, trails: 0,
  hurt: 0, levelUps: 0, dashes: 0, version: 'vfx-r4-1' };
var enemyPrev = new Map();
var projPrev = new Map();
var prev = null;
var camKick = { x: 0, z: 0 };
var healFxT = 0, comboMilestone = 0;
function enemyColor(e) {
  if (e.type === 'boss' || e.type === 'guardian') return 0xc084fc;
  if (e.type === 'duelista') return 0xfbbf24;
  if (e.type === 'espirituLago' || e.type === 'wolf') return 0x9be7ff;
  if (e.type === 'slimePink') return 0xff8fb8;
  return 0xffd166;
}
function onImpact(e, dmg, killed) {
  stats.impacts++;
  var big = killed || dmg >= 70 || e.type === 'boss' || e.type === 'guardian' || e.type === 'duelista';
  var y = e.pos.y + (e.t && e.t.barY ? e.t.barY * 0.55 : 1.15);
  var col = enemyColor(e);
  flash(e.pos.x, y, e.pos.z, killed ? 0xffffff : col,
    clamp(1.3 + dmg / 55, 1.3, 3.4) * (killed ? 1.5 : 1), killed ? 0.34 : 0.2);
  /* chispas en cono desde Zeta hacia el enemigo (direccionales) */
  emit(e.pos.x, y, e.pos.z, col, big ? 26 : 13, big ? 5.2 : 3.8, 0.5, 1.6, -7,
    Math.sin(player.facing), Math.cos(player.facing), 0.85);
  emit(e.pos.x, y, e.pos.z, 0xffffff, big ? 10 : 5, 2.6, 0.35, 1.2, -4,
    Math.sin(player.facing), Math.cos(player.facing), 1.4);
  if (big) ring(e.pos.x, e.pos.y + 0.22, e.pos.z, col, killed ? 3.0 : 2.3, 0.5);
  if (killed) {
    stats.kills++;
    emit(e.pos.x, y, e.pos.z, 0xffb7d5, 30, 4.6, 0.95, 3.2, -3.5, 0, 0, Math.PI);
    ring(e.pos.x, e.pos.y + 0.3, e.pos.z, 0xffd166, 2.2, 0.65);
    /* sensación con mesura: solo remate/muerte, topes bajos */
    if (!reduced && state.playing) {
      var d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
      if (d < 9) {
        state.hitStop = Math.max(state.hitStop || 0, 0.055);
        state.fovKick = Math.min(4.2, Math.max(state.fovKick || 0, 2.2));
        state.shake = Math.min(0.55, Math.max(state.shake || 0, 0.24));
        camKick.x = Math.sin(player.facing) * 0.16;
        camKick.z = Math.cos(player.facing) * 0.16;
      }
    }
  }
}
function tick(dt) {
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(dt, 0.05);
  var t = state.time || 0;
  updateParts(dt); updatePools(dt); updateAmbient(dt, t);
  /* micro-empuje de cámara tras remate (decae; no pelea con el lookAt) */
  if (!reduced && (camKick.x || camKick.z)) {
    camera.position.x += camKick.x; camera.position.z += camKick.z;
    var dec = Math.exp(-9 * dt); camKick.x *= dec; camKick.z *= dec;
    if (Math.abs(camKick.x) < 0.004) { camKick.x = 0; camKick.z = 0; }
  }
  if (!prev || !state.playing) {
    /* linea base sincronizada fuera de partida (titulo/carga): que la
       aplicacion del guardado no dispare VFX de nivel/impacto */
    prev = { hp: player.hp, fireCd: player.fireCd || 0, healCd: player.healCd || 0,
      ultCd: player.ultCd || 0, level: player.level, dashT: 0 };
    (B.enemies || []).forEach(function (e) { enemyPrev.set(e, { hp: e.hp, dead: e.dead }); });
    return;
  }
  /* enemigos: impactos y muertes */
  var enemies = B.enemies || [];
  for (var i = 0; i < enemies.length; i++) {
    var e = enemies[i], p = enemyPrev.get(e);
    if (!p) { enemyPrev.set(e, { hp: e.hp, dead: e.dead }); continue; }
    if (state.playing && e.hp < p.hp - 0.5 && !p.dead) {
      onImpact(e, p.hp - e.hp, e.dead || e.hp <= 0);
    } else if (state.playing && e.dead && !p.dead && e.hp <= 0) {
      onImpact(e, 40, true);
    }
    p.hp = e.hp; p.dead = e.dead;
  }
  /* jugador: daño, curación, nivel, dash */
  if (state.playing && player.hp < prev.hp - 0.5) {
    stats.hurt++;
    var near = null, nd = 1e9;
    for (var j = 0; j < enemies.length; j++) {
      var en = enemies[j]; if (en.dead) continue;
      var dd = Math.hypot(en.pos.x - player.pos.x, en.pos.z - player.pos.z);
      if (dd < nd) { nd = dd; near = en; }
    }
    hurtFlash(near ? Math.atan2(near.pos.x - player.pos.x, near.pos.z - player.pos.z)
      : player.facing + Math.PI);
    emit(player.pos.x, player.pos.y + 1.3, player.pos.z, 0xfb7185, 12, 3, 0.45, 1.4, -6, 0, 0, Math.PI);
    flash(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xfb7185, 1.7, 0.2);
  }
  if (player.level > prev.level) {
    stats.levelUps++;
    column(player.pos.x, player.pos.y, player.pos.z, 0xffd166, 1.3);
    ring(player.pos.x, player.pos.y + 0.25, player.pos.z, 0xffd166, 4.2, 0.9);
    emit(player.pos.x, player.pos.y + 0.4, player.pos.z, 0xffd166, 46, 3.4, 1.1, 4.2, -2, 0, 0, Math.PI);
    emit(player.pos.x, player.pos.y + 0.4, player.pos.z, 0xffb7d5, 30, 2.8, 1.2, 3.6, -1.5, 0, 0, Math.PI);
  }
  if (player.dashT > 0.12 && prev.dashT <= 0.12) {
    stats.dashes++;
    emit(player.pos.x, player.pos.y + 0.9, player.pos.z, 0x9be7ff, 14, 1.6, 0.4, 0.3, 0,
      -Math.sin(player.facing), -Math.cos(player.facing), 0.5);
  }
  /* magias por salto de cooldown */
  if (player.fireCd > prev.fireCd + 0.15) {
    stats.fires++;
    var fx = player.pos.x + Math.sin(player.facing) * 0.9;
    var fz = player.pos.z + Math.cos(player.facing) * 0.9;
    flash(fx, player.pos.y + 1.65, fz, 0xffa62b, 2.1, 0.24);
    emit(fx, player.pos.y + 1.65, fz, 0xff7a29, 18, 3.2, 0.45, 0.8, -2,
      Math.sin(player.facing), Math.cos(player.facing), 0.6);
    ring(player.pos.x, player.pos.y + 0.2, player.pos.z, 0xff7a29, 1.7, 0.45);
  }
  if (player.healCd > prev.healCd + 0.15) {
    stats.heals++; healFxT = 0.95;
    column(player.pos.x, player.pos.y, player.pos.z, 0x6ee7a0, 1.0);
    ring(player.pos.x, player.pos.y + 0.2, player.pos.z, 0x6ee7a0, 2.6, 0.8);
    flash(player.pos.x, player.pos.y + 1.5, player.pos.z, 0xa7f3a0, 2.4, 0.35);
  }
  if (healFxT > 0) {
    healFxT -= dt;
    var ha = t * 7;
    emit(player.pos.x + Math.cos(ha) * 0.85, player.pos.y + 0.25, player.pos.z + Math.sin(ha) * 0.85,
      0x6ee7a0, 3, 0.5, 0.85, 2.6, 1.8, 0, 0, Math.PI);
    emit(player.pos.x - Math.cos(ha) * 0.85, player.pos.y + 0.25, player.pos.z - Math.sin(ha) * 0.85,
      0xd9f99d, 3, 0.5, 0.85, 2.6, 1.8, 0, 0, Math.PI);
  }
  if (player.ultCd > prev.ultCd + 0.15) {
    stats.meteors++;
    column(player.pos.x, player.pos.y, player.pos.z, 0xc084fc, 0.8);
    ring(player.pos.x, player.pos.y + 0.2, player.pos.z, 0xc084fc, 3.2, 0.7);
    if (!reduced) state.fovKick = Math.min(4.6, Math.max(state.fovKick || 0, 3.4));
  }
  /* hitos de combo */
  var milestone = Math.floor((player.comboCount || 0) / 10);
  if (milestone > comboMilestone && milestone > 0) {
    ring(player.pos.x, player.pos.y + 0.25, player.pos.z, 0xffd166, 2.8, 0.6);
    emit(player.pos.x, player.pos.y + 1.4, player.pos.z, 0xffd166, 22, 3.4, 0.6, 2, -4, 0, 0, Math.PI);
  }
  comboMilestone = milestone;
  /* proyectiles: estelas + impacto al desaparecer + telégrafo de meteoro */
  var projs = B.projectiles || [];
  var seen = new Set();
  for (var k = 0; k < projs.length; k++) {
    var pr = projs[k]; seen.add(pr);
    var mp = pr.mesh.position;
    var known = projPrev.get(pr);
    if (!known) {
      known = { x: mp.x, y: mp.y, z: mp.z, kind: pr.kind || '', friendly: pr.friendly, color: pr.color };
      projPrev.set(pr, known);
      if (pr.kind === 'meteor' && pr.dir && pr.dir.y < -0.05) {
        var gy2 = B.groundH(mp.x, mp.z);
        var tt = (mp.y - gy2) / Math.max(1, -pr.dir.y * (pr.speed || 21));
        var lx = mp.x + pr.dir.x * (pr.speed || 21) * tt;
        var lz = mp.z + pr.dir.z * (pr.speed || 21) * tt;
        ring(lx, B.groundH(lx, lz) + 0.22, lz, 0xc084fc, 2.6, Math.min(1.1, tt + 0.15), true);
        flash(mp.x, mp.y, mp.z, 0xc084fc, 3.2, 0.3);
      }
    }
    known.x = mp.x; known.y = mp.y; known.z = mp.z;
    if (pr.kind === 'fire') {
      stats.trails++;
      emit(mp.x, mp.y, mp.z, 0xff7a29, 3, 0.7, 0.42, 0.7, 1.2, 0, 0, Math.PI);
      emit(mp.x, mp.y, mp.z, 0xffd166, 1, 0.4, 0.3, 0.4, 0.5, 0, 0, Math.PI);
    } else if (pr.kind === 'meteor') {
      stats.trails++;
      emit(mp.x, mp.y, mp.z, 0xc084fc, 4, 0.9, 0.55, 0.6, 0.8, 0, 0, Math.PI);
      emit(mp.x, mp.y, mp.z, 0xffa62b, 2, 0.6, 0.45, 0.5, 0.5, 0, 0, Math.PI);
    } else if (!pr.friendly && !pr.arrow) {
      emit(mp.x, mp.y, mp.z, pr.color || 0xe879f9, 2, 0.5, 0.35, 0.3, 0, 0, 0, Math.PI);
    } else if (pr.arrow) {
      emit(mp.x, mp.y, mp.z, 0xffffff, 1, 0.25, 0.28, 0, 0, 0, 0, Math.PI);
    }
  }
  projPrev.forEach(function (known, pr) {
    if (seen.has(pr)) return;
    projPrev.delete(pr);
    if (!state.playing) return;
    if (known.kind === 'fire' || known.kind === 'meteor') {
      var big = known.kind === 'meteor';
      var col = big ? 0xc084fc : 0xff7a29;
      flash(known.x, known.y, known.z, 0xffffff, big ? 4.6 : 2.8, big ? 0.4 : 0.28);
      flash(known.x, known.y, known.z, col, big ? 6.5 : 4, big ? 0.5 : 0.34);
      emit(known.x, known.y, known.z, col, big ? 40 : 24, big ? 6 : 4.4, 0.7, 3, -6, 0, 0, Math.PI);
      emit(known.x, known.y, known.z, 0xffd166, big ? 20 : 10, 3.6, 0.55, 2.4, -5, 0, 0, Math.PI);
      ring(known.x, B.groundH(known.x, known.z) + 0.24, known.z, col, big ? 4.6 : 2.8, big ? 0.75 : 0.55);
      if (big && !reduced) {
        var d2 = Math.hypot(known.x - player.pos.x, known.z - player.pos.z);
        if (d2 < 14) {
          state.shake = Math.min(0.6, Math.max(state.shake || 0, 0.3));
          state.hitStop = Math.max(state.hitStop || 0, 0.04);
        }
      }
    } else if (!known.friendly) {
      flash(known.x, known.y, known.z, known.color || 0xe879f9, 2.2, 0.24);
      emit(known.x, known.y, known.z, known.color || 0xe879f9, 12, 3, 0.45, 1.4, -5, 0, 0, Math.PI);
    }
  });
  /* HUD: vida baja + habilidades listas (clases, sin tocar tamaños) */
  var card = document.getElementById('playerCard');
  if (card) card.classList.toggle('vfxLowHp',
    state.playing && player.hp > 0 && player.hp < player.maxHp * 0.3);
  var ready = [['btnFire', player.fireCd], ['btnHeal', player.healCd],
    ['btnUlt', player.ultCd], ['btnDash', player.dashCd]];
  for (var r = 0; r < ready.length; r++) {
    var btn = document.getElementById(ready[r][0]);
    if (btn) btn.classList.toggle('vfxReady', state.playing && !(ready[r][1] > 0));
  }
  prev.hp = player.hp; prev.fireCd = player.fireCd || 0;
  prev.healCd = player.healCd || 0; prev.ultCd = player.ultCd || 0;
  prev.level = player.level; prev.dashT = player.dashT || 0;
}
B.onFrame.push(tick);
window.__astraVFX = {
  version: stats.version,
  stats: function () {
    var active = 0;
    for (var i = 0; i < PMAX; i++) if (parts[i].life > 0) active++;
    var vis = 0;
    flashes.concat(rings, columns).forEach(function (o) { if (o.mesh.visible) vis++; });
    return { impacts: stats.impacts, kills: stats.kills, fires: stats.fires,
      heals: stats.heals, meteors: stats.meteors, trails: stats.trails,
      hurt: stats.hurt, levelUps: stats.levelUps, dashes: stats.dashes,
      activeParticles: active, poolVisible: vis, poolMax: flashes.length + rings.length + columns.length,
      ambient: Math.round(AMAX * qualityScale()), qualityScale: qualityScale() };
  }
};
})();
