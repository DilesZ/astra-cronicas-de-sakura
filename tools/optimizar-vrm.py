#!/usr/bin/env python3
"""Optimiza un VRM 0.x (GLB) para servirlo en el juego sin romper skin ni extensión VRM.

Uso: optimizar-vrm.py entrada.vrm salida.vrm

Qué hace (y por qué):
- Texturas baseColor de cuerpo/ropa (Body/Tops) >1024 -> 1024.
- Resto de texturas baseColor -> máximo 512 en su lado mayor.
- Thumbnail -> 1x1 (solo la usa la meta VRM, no el render).
- Texturas que solo referencia la extensión MToon (normal/matcap/outline,
  no el material glTF baseColor) -> 1x1. El juego renderiza con
  MeshToonMaterial sin esos mapas; los índices de textura de la extensión
  VRM siguen siendo válidos porque la imagen sigue existiendo.
- Morph targets no referenciados por ningún blendShapeGroup -> fuera,
  remapeando los binds. Las expresiones declaradas se conservan enteras.
- Reconstruye el chunk BIN compactando bufferViews huérfanos y
  remapeando accesores/imágenes. No toca nodos, skins, huesos humanoid,
  materiales ni la extensión VRM (salvo índices de binds remapeados).
"""
import io
import json
import struct
import sys

from PIL import Image


def parse_glb(data):
    magic, version, length = struct.unpack('<III', data[:12])
    assert magic == 0x46546C67, 'no es GLB'
    off = 12
    gltf = None
    bin_data = b''
    while off < length:
        clen, ctype = struct.unpack('<II', data[off:off + 8])
        chunk = data[off + 8:off + 8 + clen]
        if ctype == 0x4E4F534A:  # JSON
            gltf = json.loads(chunk.decode('utf-8'))
        elif ctype == 0x004E4942:  # BIN
            bin_data = chunk
        off += 8 + clen
    assert gltf is not None
    return gltf, bin_data


def build_glb(gltf, bin_data):
    js = json.dumps(gltf, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    bin_data = bin_data + b'\x00' * ((4 - len(bin_data) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_data)
    out = struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(js), 0x4E4F534A) + js
    out += struct.pack('<II', len(bin_data), 0x004E4942) + bin_data
    return out


def bv_bytes(gltf, bin_data, idx):
    bv = gltf['bufferViews'][idx]
    start = bv.get('byteOffset', 0)
    return bin_data[start:start + bv['byteLength']]


def resize_png(data, cap):
    img = Image.open(io.BytesIO(data))
    orig = img.size
    if max(orig) > cap:
        scale = cap / max(orig)
        new = (max(1, round(orig[0] * scale)), max(1, round(orig[1] * scale)))
        img = img.resize(new, Image.LANCZOS)
    if img.mode == 'RGBA':
        alpha = img.getchannel('A')
        if alpha.getextrema()[0] == 255:
            img = img.convert('RGB')
    elif img.mode not in ('RGB', 'RGBA'):
        img = img.convert('RGBA')
    buf = io.BytesIO()
    img.save(buf, 'PNG', optimize=True)
    return buf.getvalue(), orig, img.size


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    src, dst = sys.argv[1], sys.argv[2]
    data = open(src, 'rb').read()
    gltf, bin_data = parse_glb(data)
    print(f'entrada: {len(data)} bytes')

    # --- imágenes: qué texturas usa de verdad el material glTF ---
    used_images = set()
    for mat in gltf.get('materials', []):
        pbr = mat.get('pbrMetallicRoughness', {})
        for key in ('baseColorTexture', 'metallicRoughnessTexture'):
            if key in pbr:
                tex = gltf['textures'][pbr[key]['index']]
                if 'source' in tex:
                    used_images.add(tex['source'])
        for key in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if key in mat:
                tex = gltf['textures'][mat[key]['index']]
                if 'source' in tex:
                    used_images.add(tex['source'])

    new_image_data = {}  # bufferView idx -> bytes
    for i, im in enumerate(gltf.get('images', [])):
        name = im.get('name', '')
        raw = bv_bytes(gltf, bin_data, im['bufferView'])
        if i not in used_images:
            cap, why = 1, 'solo-MToon/thumbnail -> 1x1'
        elif 'Body' in name or 'Tops' in name:
            cap, why = 1024, 'cuerpo/ropa -> <=1024'
        else:
            cap, why = 512, 'resto -> <=512'
        out, orig, new = resize_png(raw, cap)
        new_image_data[im['bufferView']] = out
        print(f'  img[{i}] {name}: {orig} {len(raw)}B -> {new} {len(out)}B ({why})')

    # --- morph targets: conservar solo los referenciados por blendshapes ---
    vrm = gltf.get('extensions', {}).get('VRM', {})
    groups = vrm.get('blendShapeMaster', {}).get('blendShapeGroups', [])
    keep = {}  # mesh idx -> set de índices de target a conservar
    for g in groups:
        for b in g.get('binds', []):
            keep.setdefault(b['mesh'], set()).add(b['index'])
    remap = {}  # (mesh, viejo) -> nuevo
    for mi, mesh in enumerate(gltf.get('meshes', [])):
        prims = mesh.get('primitives', [])
        n_targets = max((len(p.get('targets', [])) for p in prims), default=0)
        if not n_targets:
            continue
        keep_idx = sorted(keep.get(mi, set()))
        if len(keep_idx) == n_targets:
            for old in keep_idx:
                remap[(mi, old)] = old
            continue
        for new_i, old_i in enumerate(keep_idx):
            remap[(mi, old_i)] = new_i
        for p in prims:
            if 'targets' in p:
                p['targets'] = [p['targets'][old] for old in keep_idx]
        extras = mesh.get('extras', {})
        if 'targetNames' in extras:
            extras['targetNames'] = [extras['targetNames'][old] for old in keep_idx]
        print(f'  mesh[{mi}] {mesh.get("name")}: morphs {n_targets} -> {len(keep_idx)}')
    for g in groups:
        for b in g.get('binds', []):
            b['index'] = remap[(b['mesh'], b['index'])]

    # --- accesores referenciados tras la poda ---
    used_accessors = set()
    for mesh in gltf.get('meshes', []):
        for p in mesh.get('primitives', []):
            used_accessors.update(p.get('attributes', {}).values())
            if 'indices' in p:
                used_accessors.add(p['indices'])
            for t in p.get('targets', []):
                used_accessors.update(t.values())
    for skin in gltf.get('skins', []):
        if 'inverseBindMatrices' in skin:
            used_accessors.add(skin['inverseBindMatrices'])
    for anim in gltf.get('animations', []):
        for ch in anim.get('channels', []):
            used_accessors.add(ch['sampler'])
        for s in anim.get('samplers', []):
            used_accessors.add(s['input'])
            used_accessors.add(s['output'])

    # --- reconstruir BIN compactando bufferViews ---
    needed_bv = []
    seen = set()
    for ai in sorted(used_accessors):
        acc = gltf['accessors'][ai]
        if 'bufferView' in acc and acc['bufferView'] not in seen:
            seen.add(acc['bufferView'])
            needed_bv.append(acc['bufferView'])
    for im in gltf.get('images', []):
        if im['bufferView'] not in seen:
            seen.add(im['bufferView'])
            needed_bv.append(im['bufferView'])

    new_bin = bytearray()
    bv_remap = {}
    new_bvs = []
    for old_idx in needed_bv:
        bv = dict(gltf['bufferViews'][old_idx])
        raw = new_image_data.get(old_idx)
        if raw is None:
            raw = bv_bytes(gltf, bin_data, old_idx)
        while len(new_bin) % 4:
            new_bin.append(0)
        bv_remap[old_idx] = len(new_bvs)
        bv['byteOffset'] = len(new_bin)
        bv['byteLength'] = len(raw)
        bv['buffer'] = 0
        new_bvs.append(bv)
        new_bin += raw

    # accesores: compactar también (solo los usados), remapeando referencias
    acc_remap = {old: new for new, old in enumerate(sorted(used_accessors))}
    new_accessors = []
    for old in sorted(used_accessors):
        acc = dict(gltf['accessors'][old])
        if 'bufferView' in acc:
            acc['bufferView'] = bv_remap[acc['bufferView']]
        new_accessors.append(acc)
    gltf['accessors'] = new_accessors
    gltf['bufferViews'] = new_bvs
    for mesh in gltf.get('meshes', []):
        for p in mesh.get('primitives', []):
            p['attributes'] = {k: acc_remap[v] for k, v in p['attributes'].items()}
            if 'indices' in p:
                p['indices'] = acc_remap[p['indices']]
            if 'targets' in p:
                p['targets'] = [{k: acc_remap[v] for k, v in t.items()} for t in p['targets']]
    for skin in gltf.get('skins', []):
        if 'inverseBindMatrices' in skin:
            skin['inverseBindMatrices'] = acc_remap[skin['inverseBindMatrices']]
    for im in gltf.get('images', []):
        im['bufferView'] = bv_remap[im['bufferView']]
    gltf['buffers'] = [{'byteLength': len(new_bin)}]
    gen = gltf.get('asset', {}).get('generator', '')
    gltf.setdefault('asset', {})['generator'] = (gen + ' + optimizar-vrm.py').strip()

    out = build_glb(gltf, bytes(new_bin))

    # --- verificación: reparsear y comprobar referencias ---
    g2, b2 = parse_glb(out)
    assert g2['buffers'][0]['byteLength'] <= len(b2)
    for acc in g2['accessors']:
        if 'bufferView' in acc:
            assert 0 <= acc['bufferView'] < len(g2['bufferViews'])
    for im in g2['images']:
        assert 0 <= im['bufferView'] < len(g2['bufferViews'])
        Image.open(io.BytesIO(bv_bytes(g2, b2, im['bufferView']))).verify()
    hb = g2['extensions']['VRM']['humanoid']['humanBones']
    assert len(hb) >= 50, 'humanoid perdido'
    for skin in g2['skins']:
        assert len(skin['joints']) > 50
    open(dst, 'wb').write(out)
    print(f'salida: {dst} {len(out)} bytes ({len(out)/1048576:.2f} MiB), '
          f'humanoid {len(hb)} huesos, skins {[len(s["joints"]) for s in g2["skins"]]}, '
          f'prims {[len(m["primitives"]) for m in g2["meshes"]]}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
