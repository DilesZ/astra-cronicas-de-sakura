"use strict";
/* Mundo Fase 1: valle + aldea Hanamori jugables, lago y puerta del templo
   como zona 3 (arquitectura por zonas lista para jefes en Fase 2).
   Assets CC0 decodificados de repo/assets/*.b64 (ver LICENSES.md del repo). */
ASTRA.ZONES = [
  {id:"valle", name:"Valle de Sakura", assets:[
    ["sakura1","SakuraTree_1.glb",7.4],["sakura3","SakuraTree_3.glb",6.8],
    ["sakuraH","hana_sakura.glb",6.4],["pine","Pine_1.glb",8.5],
    ["rock1","Rock_Medium_1.glb",1.5],["rock2","Rock_Medium_2.glb",1.3],
    ["bush","Bush_Common_Flowers.glb",1.1],["tree","CommonTree_3.glb",7],
    ["torii","hana_torii_large.glb",7.2],["bridge","hana_bridge_8m.glb",8.6,"len"],
    ["stoneLantern","hana_stone_lantern.glb",1.9],["barril","barril.glb",1.05],
    ["caja","caja.glb",.95],["fence","hana_bamboo_fence.glb",1.6]]},
  {id:"aldea", name:"Aldea Hanamori", assets:[
    ["machiya","hana_machiya.glb",6.4],["tea","hana_tea_house.glb",5.6],
    ["dojo","hana_dojo.glb",7],["kura","hana_kura.glb",5.8],
    ["shrine","hana_shrine.glb",7.6],["stall","hana_market_stall.glb",3.2],
    ["well","hana_well.glb",2.6],["paperLantern","hana_paper_lantern_post.glb",3.4],
    ["farol","farol-poste.glb",3.6]]},
  {id:"lago", name:"Lago de la Luna y templo", assets:[
    ["montanas","montanas.glb",26]]}
];
ASTRA.buildEnvironment = function(G){
  var B=BABYLON, scene=G.scene;
  scene.clearColor=new B.Color4(.62,.80,.96,1);
  scene.fogMode=B.Scene.FOGMODE_EXP2;
  scene.fogColor=new B.Color3(.80,.87,.96); scene.fogDensity=.0048;
  scene.ambientColor=new B.Color3(.20,.21,.26);
  /* IBL desde el HDRI equirectangular existente (jpg 1024x512) */
  try{
    var env=new B.EquiRectangularCubeTexture((G.texURI&&G.texURI["hdri-valle.jpg"])||"assets/hdri-valle.jpg",scene,256);
    scene.environmentTexture=env; scene.environmentIntensity=.55;
    G.ibl="hdri-valle.jpg";
  }catch(e){ G.errors.push("IBL: "+e.message); G.ibl="sin IBL"; }
  var sun=new B.DirectionalLight("sun",new B.Vector3(-.55,-1,-.35),scene);
  sun.position=new B.Vector3(30,46,20); sun.intensity=3.0;
  sun.diffuse=new B.Color3(1,.93,.82);
  var hemi=new B.HemisphericLight("hemi",new B.Vector3(0,1,0),scene);
  hemi.intensity=.5; hemi.diffuse=new B.Color3(.75,.85,1);
  hemi.groundColor=new B.Color3(.45,.38,.30);
  G.sun=sun; G.hemi=hemi;
  var cfg=G.tierCfg, shadow=null;
  try{
    if(cfg.csm && B.CascadedShadowGenerator){
      shadow=new B.CascadedShadowGenerator(cfg.shadow,sun);
      shadow.numCascades=3; shadow.lambda=.7; shadow.shadowMaxZ=90;
      G.shadowKind="cascada CSM "+cfg.shadow;
    }else{
      shadow=new B.ShadowGenerator(cfg.shadow,sun);
      G.shadowKind="PCF "+cfg.shadow;
    }
    shadow.usePercentageCloserFiltering=true;
    shadow.filteringQuality=B.ShadowGenerator.QUALITY_MEDIUM;
    shadow.bias=.0006; shadow.normalBias=.02;
    sun.autoUpdateExtends=false;
    sun.orthoLeft=-42;sun.orthoRight=42;sun.orthoTop=42;sun.orthoBottom=-42;
    sun.shadowMinZ=1; sun.shadowMaxZ=130;
  }catch(e){ G.errors.push("sombras: "+e.message); }
  G.shadow=shadow;
  /* cielo degradado */
  var skyTex=new B.DynamicTexture("sky",{width:16,height:256},scene,false);
  var g=skyTex.getContext(), gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,"#4f9fe8");gr.addColorStop(.55,"#a8d8f8");
  gr.addColorStop(.8,"#ffe3ef");gr.addColorStop(1,"#fff3e2");
  g.fillStyle=gr;g.fillRect(0,0,16,256);skyTex.update();
  var sky=B.MeshBuilder.CreateSphere("sky",{diameter:420,segments:24},scene);
  var skyMat=new B.StandardMaterial("skyM",scene);
  skyMat.emissiveTexture=skyTex; skyMat.disableLighting=true;
  skyMat.backFaceCulling=false; skyMat.fogEnabled=false;
  sky.material=skyMat; sky.isPickable=false;
  /* montañas procedurales de fondo (anillo) */
  var mtnMat=new B.PBRMaterial("mtn",scene);
  mtnMat.albedoColor=new B.Color3(.34,.46,.60); mtnMat.roughness=1;
  var snowMat=new B.PBRMaterial("snow",scene);
  snowMat.albedoColor=new B.Color3(.95,.97,1); snowMat.roughness=.9;
  G.envRoots=[];
  [[-70,-80,34,24],[-25,-92,40,30],[30,-88,36,26],[78,-55,32,22],
   [-88,-25,30,19],[88,5,34,21],[-80,45,32,20],[60,62,36,23],[0,84,42,26]
  ].forEach(function(a){
    var m=B.MeshBuilder.CreateCylinder("mtn",{diameterTop:0,diameterBottom:a[2]*2,
      height:a[3],tessellation:7},scene);
    m.position.set(a[0],a[3]/2-1.5,a[1]); m.material=mtnMat; m.rotation.y=a[0]*.7; G.envRoots.push(m);
    var s=B.MeshBuilder.CreateCylinder("snow",{diameterTop:0,diameterBottom:a[2]*.62,
      height:a[3]*.32,tessellation:7},scene);
    s.position.set(a[0],a[3]-1.5-a[3]*.16,a[1]); s.material=snowMat; s.rotation.y=a[0]*.7; G.envRoots.push(s);
  });
  /* suelo hierba PBR + plaza adoquín PBR + camino */
  var ground=B.MeshBuilder.CreateGround("ground",{width:190,height:210,subdivisions:8},scene);
  ground.position.z=-22;
  var gMat=new B.PBRMaterial("grass",scene);
  var gTex=ASTRA.tex(G,"tex-hierba.jpg");
  gTex.uScale=gTex.vScale=34; gMat.albedoTexture=gTex;
  gMat.albedoColor=new B.Color3(1.75,1.9,1.5); gMat.roughness=1;
  ground.material=gMat; ground.receiveShadows=true;
  function pbrPlane(w,h,x,z,ry,texSet,rep){
    var p=B.MeshBuilder.CreateGround("plane",{width:w,height:h},scene);
    p.position.set(x,.025,z); p.rotation.y=ry||0;
    var m=new B.PBRMaterial("pbr"+x+"_"+z,scene);
    var t=ASTRA.tex(G,texSet+"-color.jpg");
    t.uScale=rep; t.vScale=rep*Math.max(1,h/w); m.albedoTexture=t;
    try{ var n=ASTRA.tex(G,texSet+"-normalgl.jpg");
      n.uScale=t.uScale; n.vScale=t.vScale; m.bumpTexture=n;
      var r=ASTRA.tex(G,texSet+"-roughness.jpg");
      r.uScale=t.uScale; r.vScale=t.vScale; m.metallicTexture=r;
      m.useRoughnessFromMetallicTextureGreen=true; m.useMetallnessFromMetallicTextureBlue=false;
    }catch(e){}
    m.roughness=1; p.material=m; p.receiveShadows=true; return p;
  }
  pbrPlane(26,26,0,-30,0,"pbr-adoquin",7);          /* plaza aldea */
  pbrPlane(3.4,58,0,4,0,"pbr-adoquin",2);           /* camino valle-aldea */
  pbrPlane(30,3.2,15,-34,Math.PI/2,"pbr-adoquin",2);/* camino al lago (rotado) */
  /* río este-oeste en z=-6 + lago al este */
  G.waterMats=[];
  function water(w,h,x,z,ry){
    var p=B.MeshBuilder.CreateGround("water",{width:w,height:h},scene);
    p.position.set(x,.06,z); p.rotation.y=ry||0;
    var m=new B.PBRMaterial("waterM"+x,scene);
    m.albedoColor=new B.Color3(.04,.20,.38); m.metallic=0; m.roughness=.05;
    m.emissiveColor=new B.Color3(.01,.04,.07); m.alpha=.94;
    m.specularIntensity=1.3; p.material=m; p.receiveShadows=true;
    G.waterMats.push(m); return p;
  }
  water(150,5.4,0,-6,0);
  var shore=B.MeshBuilder.CreateDisc("shore",{radius:12.4,tessellation:44},scene);
  shore.rotation.x=Math.PI/2; shore.position.set(32,.02,-36);
  var sMat=new B.PBRMaterial("sand",scene);
  sMat.albedoColor=new B.Color3(.88,.79,.60); sMat.roughness=1;
  shore.material=sMat; shore.receiveShadows=true;
  var lake=B.MeshBuilder.CreateDisc("lake",{radius:11.2,tessellation:48},scene);
  lake.rotation.x=Math.PI/2; lake.position.set(32,.07,-36);
  var lm=new B.PBRMaterial("lakeM",scene);
  lm.albedoColor=new B.Color3(.03,.18,.36); lm.metallic=0; lm.roughness=.04;
  lm.emissiveColor=new B.Color3(.01,.04,.08); lm.alpha=.94; lm.specularIntensity=1.4;
  lake.material=lm; lake.receiveShadows=true; G.waterMats.push(lm);
  /* pétalos sakura */
  var petalTex=new B.DynamicTexture("petal",{width:32,height:32},scene,false);
  var pg=petalTex.getContext(); pg.fillStyle="rgba(255,170,205,.95)";
  pg.beginPath(); pg.ellipse(16,16,11,7,.6,0,7); pg.fill(); petalTex.update();
  var petals=new B.ParticleSystem("petals",cfg.petals,scene);
  petals.particleTexture=petalTex;
  petals.emitter=new B.Vector3(0,10,-10);
  petals.minEmitBox=new B.Vector3(-26,0,-34); petals.maxEmitBox=new B.Vector3(26,2,26);
  petals.color1=new B.Color4(1,.72,.85,.9); petals.color2=new B.Color4(1,.85,.92,.7);
  petals.minSize=.09; petals.maxSize=.2; petals.minLifeTime=4; petals.maxLifeTime=7;
  petals.emitRate=cfg.petals/6;
  petals.direction1=new B.Vector3(.4,-.55,.1); petals.direction2=new B.Vector3(1,-.9,.5);
  petals.minEmitPower=.6; petals.maxEmitPower=1.1;
  petals.gravity=new B.Vector3(.25,-.35,0);
  petals.blendMode=B.ParticleSystem.BLENDMODE_STANDARD; petals.start();
  G.petals=petals;
};
ASTRA.groundHeight = function(x,z){
  /* puente sobre el río */
  if(Math.abs(x)<2.3 && z>-10 && z<-2){
    var t=(z+10)/8; return .18+Math.sin(t*Math.PI)*.62;
  }
  if(z>-8.7 && z<-3.3) return -.28;                    /* cauce: se vadea */
  var ld=Math.hypot(x-32,z+36);
  if(ld<11.2) return -.32*(1-ld/11.2)-.05;             /* lago somero */
  return 0;
};
ASTRA.REPO_ASSET_MAP = function(file){
  if(file==="zeta.vrm") return ["assets/zeta.vrm.b64.part1","assets/zeta.vrm.b64.part2"];
  if(file==="kaede.vrm") return ["assets/personajes/kaede.vrm.b64"];
  if(file.indexOf("hana_")===0) return ["assets/hanamori/"+file+".b64"];
  if(/^(SakuraTree|Pine_|Rock_|Bush_|CommonTree)/.test(file)) return ["assets/nature/"+file+".b64"];
  if(/^(slime|goblin|esqueleto|mago|lobo|yuna|ren|goro|zorro|oni)/.test(file))
    return ["assets/personajes/"+file+".b64"];
  return ["assets/mundo/"+file+".b64"];
};
ASTRA.fetchB64 = async function(G,paths){
  var out="";
  for(var i=0;i<paths.length;i++){
    var url=(G.assetsBase||"..")+"/"+paths[i];
    var r=await fetch(url);
    if(!r.ok) throw new Error("fetch "+url+" "+r.status);
    out+=(await r.text()).replace(/\s/g,"");
  }
  return out;
};
ASTRA.tex = function(G,name){
  return new BABYLON.Texture((G.texURI&&G.texURI[name])||("assets/"+name),G.scene);
};
ASTRA.loadTemplate = async function(G,file,target,mode){
  var B=BABYLON, r;
  if(G.repoAssets){
    var b64=await ASTRA.fetchB64(G,ASTRA.REPO_ASSET_MAP(file));
    r=await B.SceneLoader.ImportMeshAsync(null,"data:base64,",b64,G.scene,null,".glb");
  }else{
    r=await B.SceneLoader.ImportMeshAsync(null,"assets/",file,G.scene,null,".glb");
  }
  var root=r.meshes[0];
  root.computeWorldMatrix(true);
  var bb=root.getHierarchyBoundingVectors(true);
  var h=Math.max(bb.max.y-bb.min.y,.001);
  var len=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z,.001);
  var s=(mode==="len"?target/len:target/h);
  var wrap=new B.TransformNode("tpl_"+file,G.scene);
  root.parent=wrap; root.scaling.scaleInPlace(s);
  root.position.y=-bb.min.y*s;
  root.position.x=-(bb.min.x+bb.max.x)/2*s;
  root.position.z=-(bb.min.z+bb.max.z)/2*s;
  r.meshes.forEach(function(m){ m.receiveShadows=true; });
  r.animationGroups.forEach(function(a){ a.stop(); });
  wrap.setEnabled(false);
  return {wrap:wrap,root:root,meshes:r.meshes,anims:r.animationGroups,
    skeletons:r.skeletons,h:h*s,w:(bb.max.x-bb.min.x)*s,d:(bb.max.z-bb.min.z)*s};
};
ASTRA.place = function(G,tpl,x,z,ry,scale,collideR){
  if(!tpl) return null;
  var B=BABYLON, w=new B.TransformNode("inst",G.scene);
  var c=tpl.root.clone("clone",null);
  c.parent=w; w.position.set(x,ASTRA.groundHeight(x,z),z);
  w.rotation.y=ry||0; w.scaling.setAll(scale||1);
  var cast=(collideR||0)>=.5||tpl.h>3;
  w.metadata={cast:cast};
  c.getChildMeshes(false).concat([c]).forEach(function(m){
    m.receiveShadows=true; m.isPickable=false;
  });
  (G.staticRoots=G.staticRoots||[]).push(w);
  if(collideR) G.colliders.push({x:x,z:z,r:collideR*(scale||1)});
  return w;
};
function _rand(seed){ var s=seed; return function(){ s=(s*16807)%2147483647; return s/2147483647; }; }
ASTRA.buildZone = function(G,zoneId){
  var A=G.assets, rnd=_rand(zoneId==="valle"?12345:zoneId==="aldea"?6789:4242);
  var cfg=G.tierCfg;
  if(zoneId==="valle"){
    ASTRA.place(G,A.torii,0,-16.5,0,1,0);
    var br=ASTRA.place(G,A.bridge,0,-6,Math.PI/2,1,0);
    if(br) br.position.y=.1;
    /* arboleda sakura oeste + dispersos (instancias clonadas, geometría compartida) */
    var spots=[[-14,16],[-19,8],[-12,2],[-22,-1],[-9,22],[10,20],[16,12],
      [13,2],[-16,-16],[18,-18],[-24,20],[22,22],[-7,10],[8,8]];
    spots.forEach(function(p,i){
      var t=[A.sakura1,A.sakura3,A.sakuraH][i%3];
      ASTRA.place(G,t,p[0],p[1],rnd()*6.28,.9+rnd()*.35,.55);
    });
    [[-28,4],[28,-2],[-26,-22],[26,16],[-30,26],[30,28],[-18,30],[20,-26]
    ].forEach(function(p,i){ ASTRA.place(G,A.pine,p[0],p[1],rnd()*6.28,.95+rnd()*.4,.6); });
    [[-6,18],[6,14],[-20,26],[24,6],[-11,-2],[12,-16],[-26,-10],[40,-28],[22,-44]
    ].forEach(function(p,i){
      ASTRA.place(G,i%2?A.rock1:A.rock2,p[0],p[1],rnd()*6.28,.8+rnd()*.9,.8); });
    var nb=Math.round(26*cfg.density);
    for(var i=0;i<nb;i++){
      var x=-34+rnd()*76, z=-52+rnd()*84;
      if(Math.abs(x)<3.4&&z>-46&&z<34) continue;
      if(z>-9.5&&z<-2.5) continue;
      if(Math.hypot(x-32,z+36)<13) continue;
      ASTRA.place(G,A.bush,x,z,rnd()*6.28,.8+rnd()*.7,0);
    }
    [[-4.5,18],[4.5,18],[-4.5,2],[4.5,2],[-4.5,-11],[4.5,-11]
    ].forEach(function(p){ ASTRA.place(G,A.stoneLantern,p[0],p[1],0,1,.4);
      ASTRA.lanternGlow(G,p[0],1.55,p[1]); });
    [[-8,24,0],[8,24,0],[-8,-12,0],[8,-12,0]].forEach(function(p){
      ASTRA.place(G,A.fence,p[0],p[1],p[2],1.6,.5); });
    ASTRA.addProp(G,A.barril,-5.5,12); ASTRA.addProp(G,A.caja,-4.6,12.4);
    ASTRA.addProp(G,A.barril,7,16); ASTRA.addProp(G,A.caja,12,-12);
    ASTRA.addProp(G,A.barril,-13,-14);
    ASTRA.grassField(G);
  }
  if(zoneId==="aldea"){
    ASTRA.place(G,A.machiya,-11,-24,.5,1.15,3.6);
    ASTRA.place(G,A.tea,-12,-34,.9,1.1,3.4);
    ASTRA.place(G,A.dojo,11,-26,-.55,1.15,3.8);
    ASTRA.place(G,A.kura,12,-37,-.9,1.1,3.2);
    ASTRA.place(G,A.machiya,-6,-44,.15,1,3.4);
    ASTRA.place(G,A.tea,7,-45,-.2,.95,3.2);
    ASTRA.place(G,A.shrine,0,-56,0,1.25,4.2);
    ASTRA.place(G,A.torii,0,-48,0,.8,0);
    ASTRA.place(G,A.stall,-6.5,-29,.7,1,1.6);
    ASTRA.place(G,A.stall,6.5,-31,-.7,1,1.6);
    ASTRA.place(G,A.well,3.5,-27,0,1,1.2);
    [[-5,-20],[5,-20],[-5,-40],[5,-40],[-9,-30],[9,-30]].forEach(function(p,i){
      ASTRA.place(G,i%2?A.paperLantern:A.farol,p[0],p[1],0,1,.35);
      ASTRA.lanternGlow(G,p[0],2.9,p[1]); });
    [[-16,-28],[16,-32],[-15,-42],[15,-44],[-4,-50],[5,-52]].forEach(function(p,i){
      ASTRA.place(G,[A.sakura1,A.sakuraH,A.sakura3][i%3],p[0],p[1],rnd()*6.28,1,.55); });
    ASTRA.addProp(G,A.barril,-8,-27); ASTRA.addProp(G,A.caja,8.4,-28.6);
    ASTRA.addProp(G,A.barril,4.8,-42); ASTRA.addProp(G,A.caja,-4.8,-43);
    /* luces puntuales cálidas (pocas, según tier) */
    var n=G.tierCfg.pointLights;
    [[0,-30],[-9,-24],[9,-26],[0,-50]].slice(0,n).forEach(function(p){
      var pl=new BABYLON.PointLight("pl",new BABYLON.Vector3(p[0],3,p[1]),G.scene);
      pl.diffuse=new BABYLON.Color3(1,.72,.42); pl.intensity=14; pl.range=13;
    });
  }
  if(zoneId==="lago"){
    ASTRA.place(G,A.torii,32,-50,0,1.05,0);
    ASTRA.place(G,A.shrine,32,-60,0,1.35,4.4);
    [[22,-46],[42,-46],[24,-56],[40,-56]].forEach(function(p){
      ASTRA.place(G,A.stoneLantern,p[0],p[1],0,1.15,.4);
      ASTRA.lanternGlow(G,p[0],1.8,p[1]); });
    [[18,-30],[20,-42],[44,-30],[45,-43],[26,-24],[38,-24]].forEach(function(p,i){
      ASTRA.place(G,i%2?A.pine:A.sakura3,p[0],p[1],rnd()*6.28,1,.55); });
    /* montanas.glb queda sin colocar: a escala útil tapaba el templo (QA) */
    ASTRA.addProp(G,A.barril,25,-48); ASTRA.addProp(G,A.caja,39,-48.5);
    /* juncos del lago: conos finos instanciados */
    ASTRA.reeds(G);
  }
};
ASTRA.lanternGlow = function(G,x,y,z){
  /* 1 draw call para todos los faroles: thin instances + material compartido
     (alpha sube de noche vía ambience) */
  var B=BABYLON;
  if(!G.glowMesh){
    G.glowMat=new B.StandardMaterial("glowM",G.scene);
    G.glowMat.emissiveColor=new B.Color3(1,.66,.30);
    G.glowMat.disableLighting=true; G.glowMat.alpha=.6;
    G.glowMesh=B.MeshBuilder.CreateSphere("glow",{diameter:.36,segments:10},G.scene);
    G.glowMesh.material=G.glowMat; G.glowMesh.isPickable=false;
    G.glowPts=[];
  }
  G.glowPts.push([x,y,z]);
  var mats=new Float32Array(G.glowPts.length*16);
  var tmp=new B.Matrix();
  G.glowPts.forEach(function(p,i){
    B.Matrix.TranslationToRef(p[0],p[1],p[2],tmp);
    tmp.copyToArray(mats,i*16);
  });
  G.glowMesh.thinInstanceSetBuffer("matrix",mats,16);
  G.glowMesh.thinInstanceCount=G.glowPts.length;
};
ASTRA.addProp = function(G,tpl,x,z){
  var w=ASTRA.place(G,tpl,x,z,Math.random()*6.28,1,.55);
  if(w)w.metadata={cast:false,prop:true};
  if(w) G.props.push({wrap:w,x:x,z:z,hp:30,alive:true,respawnT:0});
};
ASTRA.grassField = function(G){
  /* hierba + flores con thin instances (1 draw call cada una) */
  var B=BABYLON, cfg=G.tierCfg, rnd=_rand(777);
  function field(geo,count,color,area,scaleFn){
    var m=new B.PBRMaterial("field"+color,G.scene);
    m.albedoColor=B.Color3.FromHexString(color); m.roughness=1;
    geo.material=m; geo.isPickable=false;
    var mats=new Float32Array(count*16), placed=0, guard=0;
    var tmp=new B.Matrix(), q=new B.Quaternion(), pos=new B.Vector3(), sc=new B.Vector3();
    while(placed<count && guard<count*4){
      guard++;
      var x=area[0]+rnd()*(area[2]-area[0]), z=area[1]+rnd()*(area[3]-area[1]);
      if(Math.abs(x)<2.6&&z>-48&&z<34) continue;
      if(z>-9.5&&z<-2.5) continue;
      if(Math.hypot(x-32,z+36)<12.6) continue;
      if(Math.abs(x)<13&&z<-17&&z>-43) continue; /* plaza */
      pos.set(x,ASTRA.groundHeight(x,z),z);
      B.Quaternion.RotationYawPitchRollToRef(rnd()*6.28,(rnd()-.5)*.35,0,q);
      var s=scaleFn(); sc.set(s,s*(0.8+rnd()*.7),s);
      B.Matrix.ComposeToRef(sc,q,pos,tmp);
      tmp.copyToArray(mats,placed*16); placed++;
    }
    geo.thinInstanceSetBuffer("matrix",mats.subarray(0,placed*16),16);
    geo.thinInstanceCount=placed;
    G.densityCount=(G.densityCount||0)+placed;
    (G.densityMeshes=G.densityMeshes||[]).push(geo); geo.freezeWorldMatrix();
    return geo;
  }
  var blade=B.MeshBuilder.CreateCylinder("grassBlade",
    {diameterTop:.02,diameterBottom:.24,height:.42,tessellation:5},G.scene);
  blade.position.y=.27;
  field(blade,cfg.grass,"#6fae4e",[-40,-58,52,36],function(){return .8+rnd()*.9;});
  var flower=B.MeshBuilder.CreateSphere("flower",{diameter:.17,segments:6},G.scene);
  flower.position.y=.3;
  field(flower,cfg.flowers,"#ffb7d5",[-34,-50,46,32],function(){return .7+rnd()*.8;});
};
ASTRA.reeds = function(G){
  var B=BABYLON, rnd=_rand(31337);
  var reed=B.MeshBuilder.CreateCylinder("reed",
    {diameterTop:.03,diameterBottom:.11,height:1.0,tessellation:5},G.scene);
  reed.position.y=.35;
  var m=new B.PBRMaterial("reedM",G.scene);
  m.albedoColor=new B.Color3(.30,.52,.30); m.roughness=1; reed.material=m;
  var count=Math.round(160*G.tierCfg.density), mats=new Float32Array(count*16);
  var tmp=new B.Matrix(), q=new B.Quaternion(), pos=new B.Vector3(), sc=new B.Vector3();
  for(var i=0;i<count;i++){
    var a=rnd()*Math.PI*2, r=10.6+rnd()*1.6;
    pos.set(32+Math.cos(a)*r,-.1,-36+Math.sin(a)*r);
    B.Quaternion.RotationYawPitchRollToRef(rnd()*6.28,(rnd()-.5)*.3,0,q);
    var s=.8+rnd()*.7; sc.set(s,s,s);
    B.Matrix.ComposeToRef(sc,q,pos,tmp); tmp.copyToArray(mats,i*16);
  }
  reed.thinInstanceSetBuffer("matrix",mats,16);
  (G.densityMeshes=G.densityMeshes||[]).push(reed); reed.freezeWorldMatrix();
};
/* ---------- optimización Fase 2: fusión de estáticos ----------
   Agrupa meshes estáticos por material compartido + celda espacial (26 m)
   y los fusiona (Mesh.MergeMeshes hornea matrices mundo). Resultado:
   cientos de submeshes de árboles/casas → decenas de meshes fusionados,
   con culling por celda y 1 caster de sombra por fusionado. Los props
   rompibles y actores quedan fuera. Densidad visible intacta. */
ASTRA.mergeStatics = function(G,roots){
  var B=BABYLON, groups={}, singles=0, mergedCount=0, sourceCount=0;
  G.mergedMeshes=G.mergedMeshes||[];
  var propWraps={};
  (G.props||[]).forEach(function(p){ if(p.wrap)propWraps[p.wrap.uniqueId]=true; });
  (roots||[]).forEach(function(root){
    if(!root||propWraps[root.uniqueId])return;
    if(root.metadata&&root.metadata.prop)return;
    var cast=!!(root.metadata&&root.metadata.cast);
    var meshes=root.getChildMeshes?root.getChildMeshes(false):[];
    if(root.getTotalVertices)meshes=meshes.concat([root]);
    meshes.forEach(function(m){
      if(!m.geometry||!m.material||m.skeleton)return;
      if(!m.getTotalVertices||m.getTotalVertices()===0)return;
      m.computeWorldMatrix(true);
      var wp=m.getAbsolutePosition();
      var cell=Math.floor(wp.x/64)+":"+Math.floor(wp.z/64);
      /* firma de material: las casas Hanamori comparten hm_* entre
         plantillas distintas (instancias de material separadas) */
      var tex=m.material.albedoTexture;
      var sig=m.material.name+"|"+(tex?(tex.name||tex.url||""):"")+
        "|"+(m.material.alpha!==undefined?m.material.alpha:1);
      var key=sig+"|"+cell;
      if(!groups[key])groups[key]={mat:m.material,meshes:[],cast:false,
        cx:Math.floor(wp.x/64)*64+32,cz:Math.floor(wp.z/64)*64+32};
      groups[key].meshes.push(m);
      if(cast)groups[key].cast=true;
      sourceCount++;
    });
  });
  Object.keys(groups).forEach(function(key){
    var g=groups[key];
    if(g.meshes.length===1){
      var m=g.meshes[0];
      m.freezeWorldMatrix(); singles++;
      G.mergedMeshes.push({mesh:m,cx:g.cx,cz:g.cz});
      var bb=m.getBoundingInfo&&m.getBoundingInfo().boundingBox;
      var big=bb&&(bb.maximumWorld.y-bb.minimumWorld.y)>2.6;
      if(g.cast&&big&&G.shadow)G.shadow.addShadowCaster(m);
      return;
    }
    var merged=null;
    try{
      merged=B.Mesh.MergeMeshes(g.meshes,true,true,undefined,false,false);
    }catch(e){ G.errors.push("merge: "+e.message); }
    if(!merged){ g.meshes.forEach(function(m){ m.freezeWorldMatrix(); }); return; }
    merged.material=g.mat;
    merged.receiveShadows=true; merged.isPickable=false;
    merged.freezeWorldMatrix();
    if(g.cast&&G.shadow)G.shadow.addShadowCaster(merged);
    G.mergedMeshes.push({mesh:merged,cx:g.cx,cz:g.cz});
    mergedCount++;
  });
  G.mergeStats={sources:(G.mergeStats?G.mergeStats.sources:0)+sourceCount,
    merged:(G.mergeStats?G.mergeStats.merged:0)+mergedCount,
    singles:(G.mergeStats?G.mergeStats.singles:0)+singles};
  return G.mergeStats;
};
/* culling por celda/zona: fusionados lejanos y superficie en mazmorra */
ASTRA.cullingTick = function(G){
  var s=G.state, inDungeon=s.pos.z<-80;
  if(G.mergedMeshes){
    for(var i=0;i<G.mergedMeshes.length;i++){
      var e=G.mergedMeshes[i];
      var d=Math.hypot(e.cx-s.pos.x,e.cz-s.pos.z);
      e.mesh.setEnabled(!inDungeon&&d<120);
    }
  }
  if(G.densityMeshes)G.densityMeshes.forEach(function(m){
    if(m._watchdogOff)return;
    m.setEnabled(!inDungeon);
  });
  if(G.glowMesh)G.glowMesh.setEnabled(!inDungeon);
};
