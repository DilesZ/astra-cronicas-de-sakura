"use strict";
/* Assets AAA Poly Haven CC0 (2026-12-28, local sin publicar): 14 GLB
   fotogramétricos/PBR integrados donde se ven de cerca. Loader dual:
   local assets-aaa/*.glb; producción assets/babylon-aaa/*.glb.b64
   (mismo patrón repoPaths/fetchB64 que world.js). Clones fusionados
   por asset+zona+material (1 draw call por grupo), culling por
   distancia, LOD por tier (M0 usa LOD1 y solo esenciales; M2/D suma
   extras), sombras solo en piezas grandes. Ver salto-aaa.md y
   assets-aaa/LICENSES.md. */
ASTRA.AAA_DEFS = {
  rocaMusgo:   {file:"roca-musgo.glb",        h:.95, dist:62, tris:11993},
  rocaMusgoLod:{file:"roca-musgo-lod1.glb",   h:.95, dist:62, tris:2995},
  rocaGrande:  {file:"roca-grande.glb",       h:1.15,dist:72, tris:13793,cast:true},
  arbusto:     {file:"arbusto-sakura.glb",    h:1.15,dist:56, tris:7997, small:"arbusto"},
  helecho:     {file:"helecho.glb",           h:.55, dist:42, tris:6232, small:"helecho"},
  estatua:     {file:"estatua-gotica.glb",    h:2.7, dist:74, tris:16000,cast:true},
  estatuaLod:  {file:"estatua-gotica-lod1.glb",h:2.7,dist:74, tris:3999, cast:true},
  barril:      {file:"barril-vino.glb",       h:.92, dist:46, tris:5998},
  caja:        {file:"caja-madera.glb",       h:.55, dist:46, tris:5176},
  cofre:       {file:"cofre-tesoro.glb",      h:.62, dist:44, tris:9997},
  farol:       {file:"farol-madera.glb",      h:.62, dist:38, tris:8321, small:"farol"},
  katana:      {file:"katana-antigua.glb",    h:1.05,dist:40, tris:6670},
  soporte:     {file:"soporte-katana.glb",    h:.38, dist:40, tris:3780},
  puerta:      {file:"puerta-castillo.glb",   h:3.4, dist:66, tris:9999, cast:true}
};
/* Colocaciones [asset, zona, x, z, ry, escala, opts]
   opts: rank (0 esencial M0, 1 M1, 2 solo M2/D), y (altura extra sobre
   el suelo), sink (hundir), collide (radio), glow (halo farol),
   katana (tumbar sobre soporte), dungeon (y fija de mazmorra).
   Sets extendidos (roca-musgo 8x7 m, arbusto 6,6 m, helecho 2x1,7 m):
   se usan como cluster/seto/parche escalados, origen normalizado a
   centro XZ y minY=0 en el loader. */
ASTRA.AAA_PLACES = [
  /* valle: rocas junto a camino/río, seto y helechos de cerca */
  ["rocaGrande","valle",7.3,-1.4,.7,1.15,{rank:0,collide:1.05,sink:.10}],
  ["rocaMusgoLod","valle",-5.3,15.0,.4,1,{rank:0,collide:1.1,sink:.06}],
  ["rocaMusgoLod","valle",7.0,-13.5,2.1,.9,{rank:1,collide:1,sink:.06}],
  ["arbusto","valle",5.4,9.5,.15,1,{rank:0,sink:.05}],
  ["arbusto","valle",-7.6,-11,1.35,.9,{rank:2,sink:.05}],
  ["helecho","valle",-3.7,5.5,.8,1,{rank:0,sink:.03}],
  ["helecho","valle",5.7,-2.4,2.0,.9,{rank:1,sink:.03}],
  ["helecho","valle",-9.2,20.5,1.9,1.1,{rank:2,sink:.03}],
  /* aldea/camino: faroles, barriles/cajas de puestos, cofre tienda,
     katana+soporte sobre caja-banco frente al dojo */
  ["farol","aldea",-3.0,-20.6,.3,1,{rank:0,glow:true}],
  ["farol","aldea",3.0,-20.6,-.3,1,{rank:0,glow:true}],
  ["farol","aldea",-5.9,-29.6,.6,1,{rank:1,glow:true}],
  ["farol","aldea",6.2,-31.8,-.5,1,{rank:1,glow:true}],
  ["barril","aldea",-7.7,-28.1,.4,1,{rank:0,collide:.45}],
  ["barril","aldea",-6.8,-28.8,2.2,.92,{rank:1,collide:.45}],
  ["barril","aldea",8.0,-32.5,1.1,1,{rank:1,collide:.45}],
  ["caja","aldea",7.3,-30.1,.4,1,{rank:0,collide:.5}],
  ["caja","aldea",7.35,-30.05,.9,.85,{rank:1,y:.55}],
  ["caja","aldea",-8.0,-31.9,-.3,1,{rank:1,collide:.5}],
  ["caja","aldea",6.0,-35.3,.2,1,{rank:1,collide:.5}],
  ["cofre","aldea",6.5,-34.4,-.55,1,{rank:0,collide:.5}],
  ["caja","aldea",5.6,-22.1,-.55,1.05,{rank:0,collide:.55}],
  ["soporte","aldea",5.6,-22.1,-.55,1,{rank:0,y:.58}],
  ["katana","aldea",5.6,-22.1,-.55,1,{rank:0,y:1.02,katana:true}],
  ["arbusto","aldea",-6.9,-22.6,1.5,.95,{rank:1,sink:.05}],
  ["helecho","aldea",7.0,-21.4,.4,.9,{rank:1,sink:.03}],
  ["helecho","aldea",-8.6,-40.2,2.2,1,{rank:2,sink:.03}],
  ["rocaMusgoLod","aldea",-5.9,-46.6,1.0,.85,{rank:1,collide:.95,sink:.06}],
  /* lago/templo: estatuas góticas, puerta del templo, orilla */
  ["estatua","lago",26.8,-52.6,.25,1,{rank:0,collide:.85}],
  ["estatuaLod","lago",37.2,-52.6,-.25,1,{rank:0,collide:.85}],
  ["puerta","lago",32,-57.35,0,1,{rank:0,collide:1.1}],
  ["farol","lago",30.5,-53.5,.2,1,{rank:2,glow:true}],
  ["farol","lago",33.5,-53.5,-.2,1,{rank:2,glow:true}],
  ["rocaMusgo","lago",21.4,-40.8,.6,1.05,{rank:0,collide:1.1,sink:.07}],
  ["rocaMusgoLod","lago",43.2,-45.2,2.4,.95,{rank:1,collide:1,sink:.06}],
  ["arbusto","lago",26.1,-47.7,.1,1,{rank:1,sink:.05}],
  ["arbusto","lago",38.6,-48.6,1.4,.9,{rank:2,sink:.05}],
  ["helecho","lago",23.0,-37.4,1.2,1,{rank:0,sink:.03}],
  ["helecho","lago",40.6,-35.8,.3,.9,{rank:1,sink:.03}],
  ["helecho","lago",28.9,-50.6,2.6,.85,{rank:2,sink:.03}],
  ["barril","lago",24.5,-49.6,.8,1,{rank:1,collide:.45}],
  ["caja","lago",39.6,-50.6,.5,1,{rank:1,collide:.5}],
  ["cofre","lago",37.6,-55.7,-.4,1,{rank:2,collide:.5}],
  ["rocaGrande","lago",44.6,-52.2,1.9,1.35,{rank:2,collide:1.2,sink:.12}],
  /* mazmorra: estatuas de la reja, cofre de arena, katana en altar */
  ["estatuaLod","mazmorra",28.1,-106.7,.15,1.05,{rank:0,collide:.85,dungeon:true}],
  ["estatuaLod","mazmorra",35.9,-106.7,-.15,1.05,{rank:0,collide:.85,dungeon:true}],
  ["puerta","mazmorra",32,-86.35,Math.PI,1,{rank:1,dungeon:true}],
  ["cofre","mazmorra",38.6,-124.6,-.6,1.1,{rank:0,collide:.55,dungeon:true}],
  ["barril","mazmorra",20.6,-90.6,.5,1,{rank:1,collide:.45,dungeon:true}],
  ["barril","mazmorra",43.6,-103.2,1.8,1,{rank:1,collide:.45,dungeon:true}],
  ["caja","mazmorra",43.1,-90.9,.4,1,{rank:1,collide:.5,dungeon:true}],
  ["caja","mazmorra",20.9,-118.2,-.2,1,{rank:2,collide:.5,dungeon:true}],
  ["farol","mazmorra",28.5,-99.1,.3,1,{rank:0,dungeon:true}],
  ["farol","mazmorra",35.5,-99.1,-.3,1,{rank:0,dungeon:true}],
  ["soporte","mazmorra",32,-128,0,1,{rank:0,y:.72,dungeon:true}],
  ["katana","mazmorra",32,-128,0,1,{rank:0,y:1.16,katana:true,dungeon:true}],
  ["rocaMusgoLod","mazmorra",21.2,-127.2,.8,.9,{rank:1,collide:.95,sink:.05,dungeon:true}]
];
function aaaRank(G){
  if(G.tier==="M0")return 0;
  if(G.tier==="M1"||G.tier==="D0")return 1;
  return 2;
}
ASTRA.aaaLoadTemplate = async function(G,key){
  var B=BABYLON, def=ASTRA.AAA_DEFS[key], r;
  if(G.repoAssets){
    var b64=await ASTRA.fetchB64(G,["assets/babylon-aaa/"+def.file+".b64"]);
    r=await B.SceneLoader.ImportMeshAsync(null,"data:base64,",b64,G.scene,null,".glb");
  }else{
    r=await B.SceneLoader.ImportMeshAsync(null,"assets-aaa/",def.file,G.scene,null,".glb");
  }
  var root=r.meshes[0];
  root.computeWorldMatrix(true);
  var bb=root.getHierarchyBoundingVectors(true);
  var h=Math.max(bb.max.y-bb.min.y,.001), s=def.h/h;
  var wrap=new B.TransformNode("tpl_aaa_"+key,G.scene);
  root.parent=wrap; root.scaling.scaleInPlace(s);
  root.position.y=-bb.min.y*s;
  root.position.x=-(bb.min.x+bb.max.x)/2*s;
  root.position.z=-(bb.min.z+bb.max.z)/2*s;
  var seen={};
  r.meshes.forEach(function(m){
    m.receiveShadows=true; m.isPickable=false;
    var mat=m.material;
    if(mat&&!seen[mat.uniqueId]){
      seen[mat.uniqueId]=true;
      if(mat.environmentIntensity!==undefined)mat.environmentIntensity=.78;
      /* cristal del farol: emisivo cálido para bloom de noche */
      if(key==="arbusto"&&mat.albedoColor)
        mat.albedoColor=new B.Color3(1.18,.72,.84);
      if(/glass/i.test(mat.name||"")){
        mat.emissiveColor=new B.Color3(1.55,.82,.34);
        if(mat.albedoTexture&&!mat.emissiveTexture)
          mat.emissiveTexture=mat.albedoTexture;
        mat.alpha=.92;
      }
    }
  });
  r.animationGroups.forEach(function(a){ a.stop(); });
  wrap.setEnabled(false);
  return {key:key,wrap:wrap,root:root,h:def.h,
    w:(bb.max.x-bb.min.x)*s,d:(bb.max.z-bb.min.z)*s,
    rawH:h,rawW:bb.max.x-bb.min.x,rawD:bb.max.z-bb.min.z,rawMinY:bb.min.y};
};
ASTRA.loadAAA = async function(G){
  if(G.aaaInfo)return G.aaaInfo;
  var B=BABYLON, rank=aaaRank(G);
  var info={tier:G.tier,rank:rank,loaded:[],missing:[],placed:0,
    groups:0,trisPlaced:0,byZone:{},bounds:{}};
  G.aaaInfo=info; G.aaaMeshes=[];
  /* resolver LOD/rank y cargar solo plantillas necesarias, en paralelo */
  var places=[];
  ASTRA.AAA_PLACES.forEach(function(p){
    var key=p[0], opts=p[6]||{};
    if((opts.rank||0)>rank)return;
    if(rank===0){ /* M0: LOD1 en lo pesado */
      if(key==="rocaMusgo")key="rocaMusgoLod";
      if(key==="estatua")key="estatuaLod";
    }
    places.push([key,p[1],p[2],p[3],p[4],p[5],opts]);
  });
  var needed={};
  places.forEach(function(p){ needed[p[0]]=true; });
  var templates={};
  await Promise.all(Object.keys(needed).map(async function(key){
    try{
      templates[key]=await ASTRA.aaaLoadTemplate(G,key);
      info.loaded.push(ASTRA.AAA_DEFS[key].file);
      var t=templates[key];
      info.bounds[key]={raw:[+t.rawW.toFixed(2),+t.rawH.toFixed(2),
        +t.rawD.toFixed(2)],rawMinY:+t.rawMinY.toFixed(3),
        scaled:[+t.w.toFixed(2),+t.h.toFixed(2),+t.d.toFixed(2)]};
    }catch(e){
      info.missing.push(ASTRA.AAA_DEFS[key].file+": "+e.message);
      G.errors.push("asset AAA "+ASTRA.AAA_DEFS[key].file+": "+e.message);
    }
  }));
  /* clones -> grupos fusionables por asset+zona+material */
  var groups={};
  places.forEach(function(p){
    var key=p[0],zone=p[1],x=p[2],z=p[3],ry=p[4],scale=p[5]||1,opts=p[6]||{};
    var tpl=templates[key]; if(!tpl)return;
    var def=ASTRA.AAA_DEFS[key];
    var w=new B.TransformNode("aaa_"+key,G.scene);
    var c=tpl.root.clone("aaaClone",null);
    c.parent=w;
    if(opts.katana)c.position.y-=def.h/2; /* centro: tumbar sobre soporte */
    var gy=opts.dungeon?.02:ASTRA.groundHeight(x,z);
    w.position.set(x,gy+(opts.y||0)-(opts.sink||0),z);
    w.rotation.y=ry||0;
    if(opts.katana)w.rotation.z=1.40;
    w.scaling.setAll(scale);
    w.computeWorldMatrix(true);
    c.getChildMeshes(false).concat([c]).forEach(function(m){
      if(!m.geometry||!m.material||!m.getTotalVertices||!m.getTotalVertices())return;
      m.computeWorldMatrix(true);
      var gk=key+"|"+zone+"|"+m.material.name;
      if(!groups[gk])groups[gk]={key:key,zone:zone,meshes:[],mat:m.material,
        cx:0,cz:0,n:0,dist:def.dist,dungeon:!!opts.dungeon,
        cast:!!def.cast&&!opts.dungeon,small:def.small||null};
      groups[gk].meshes.push(m);
    });
    var g0=groups[key+"|"+zone+"|"+(c.material?c.material.name:"")];
    Object.keys(groups).forEach(function(gk){
      var g=groups[gk];
      if(g.key===key&&g.zone===zone&&g._lastPlace!==p){
        g._lastPlace=p; g.cx+=x; g.cz+=z; g.n++;
      }
    });
    if(opts.collide)G.colliders.push({x:x,z:z,r:opts.collide*scale,
      dungeon:!!opts.dungeon});
    if(opts.glow&&ASTRA.lanternGlow)
      ASTRA.lanternGlow(G,x,gy+(opts.y||0)+.42*scale,z);
    if(!opts.dungeon&&(def.cast||key==="barril"||key==="cofre"))
      (G.blobPts=G.blobPts||[]).push([x,z,
        Math.max(.55,Math.min(1.7,Math.max(tpl.w,tpl.d)*scale*.5))]);
    info.placed++; info.trisPlaced+=def.tris;
    info.byZone[zone]=(info.byZone[zone]||0)+1;
  });
  Object.keys(groups).forEach(function(gk){
    var g=groups[gk], merged=null;
    if(g.meshes.length===1)merged=g.meshes[0];
    else{
      try{ merged=B.Mesh.MergeMeshes(g.meshes,true,true,undefined,false,false); }
      catch(e){ G.errors.push("merge AAA "+gk+": "+e.message); }
    }
    if(!merged)return;
    merged.material=g.mat; merged.receiveShadows=true;
    merged.isPickable=false; merged.name="aaa_"+g.key+"_"+g.zone;
    merged.freezeWorldMatrix();
    if(g.cast&&G.shadow)G.shadow.addShadowCaster(merged);
    G.aaaMeshes.push({mesh:merged,cx:g.n?g.cx/g.n:0,cz:g.n?g.cz/g.n:0,
      dist:g.dist,dungeon:g.dungeon,small:g.small,key:g.key,zone:g.zone});
    info.groups++;
  });
  /* plantillas fuera de escena: los clones fusionados ya hornearon */
  Object.keys(templates).forEach(function(k){
    templates[k].wrap.setEnabled(false);
  });
  if(window.__ASTRA){ window.__ASTRA.aaa=info; window.__ASTRA.aaaReady=true; }
  ASTRA.aaaCulling(G,G.state.pos.z<-80);
  return info;
};
ASTRA.aaaCulling = function(G,inDungeon){
  if(!G.aaaMeshes)return;
  var s=G.state, stage=G.watchdogStage||0;
  G.aaaMeshes.forEach(function(e){
    if(e.dungeon){ e.mesh.setEnabled(!!inDungeon); return; }
    if(inDungeon){ e.mesh.setEnabled(false); return; }
    if(stage>=2&&(e.small==="helecho"||e.small==="farol")){
      e.mesh.setEnabled(false); return;
    }
    if(stage>=3&&e.small==="arbusto"){ e.mesh.setEnabled(false); return; }
    var d=Math.hypot(e.cx-s.pos.x,e.cz-s.pos.z);
    e.mesh.setEnabled(d<e.dist);
  });
};
/* enganche en el culling existente sin tocar world.js */
if(ASTRA.saltoCulling&&!ASTRA._aaaCullingHooked){
  ASTRA._aaaCullingHooked=true;
  var _prevSaltoCulling=ASTRA.saltoCulling;
  ASTRA.saltoCulling=function(G,inDungeon){
    _prevSaltoCulling(G,inDungeon);
    ASTRA.aaaCulling(G,inDungeon);
  };
}
