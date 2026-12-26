/* ================================================================
   ASTRA — ruta C+A: protagonista VRM anime + mundo GLB CC0
   Carga en caliente sobre el juego procedural: si un asset falla,
   se queda el visual clásico (fallback) y el juego sigue igual.
   No toca gameplay, timings, combate ni guardado: solo lee
   player/state a través de window.__astraBridge.
   Assets CC0: ver LICENSES.md. Zeta: HairSample_Male (VRoid, CC0)
   optimizado con tools/optimizar-vrm.py. Mundo: Hanamori Village
   Kit (BennyTheHeal, CC0) + Stylized Nature MegaKit (Quaternius, CC0).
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
  version: 'ruta-ca-2-b64', ready: false, phase: 'inicio',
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
  bush: 'assets/nature/Bush_Common_Flowers.glb.b64'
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
  if (vrmRoot && dt > 0) {
    var info = computeTarget(dt, state.time);
    var rate = info.attacking ? 34 : 18;
    CHANNELS.forEach(function (k) { P[k] = damp(P[k], info.T[k], rate, dt); });
    applyPose(dt, state.time, info);
  }
  /* lazy por cercanía: acercarse a aldea/lago adelanta la fase 2 */
  if (!phase2Started && (player.pos.x > 28 || player.pos.x < -24)) startPhase2();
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
    /* colliders caja solo si el edificio llegó a cargar */
    var keys = ['dojo', 'kura', 'stall', 'fence'];
    BOX_COLLIDERS.forEach(function (box, i) {
      if (CA.loaded[keys[i]]) {
        B.colliders.push({ box: true, minX: box.minX, maxX: box.maxX, minZ: box.minZ, maxZ: box.maxZ });
      }
    });
    return placeZone(LAGO, 'Cargando el lago…');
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

progress.total = 1 + countAssets(VALLE) + countAssets(ALDEA) + countAssets(LAGO);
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
  CA.ready = true;
  CA.phase = 'valle listo';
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
