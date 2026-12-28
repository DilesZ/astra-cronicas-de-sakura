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
    ["caja","caja.glb",.95],["fence","hana_bamboo_fence.glb",1.6],
    ["bambu","bambu.glb",5.2],["cartel","cartel.glb",1.7],["seta","seta.glb",.55],
    ["valla","valla.glb",1.15]]},
  {id:"aldea", name:"Aldea Hanamori", assets:[
    ["machiya","hana_machiya.glb",6.4],["tea","hana_tea_house.glb",5.6],
    ["dojo","hana_dojo.glb",7],["kura","hana_kura.glb",5.8],
    ["shrine","hana_shrine.glb",7.6],["stall","hana_market_stall.glb",3.2],
    ["well","hana_well.glb",2.6],["paperLantern","hana_paper_lantern_post.glb",3.4],
    ["farol","farol-poste.glb",3.6],["farolColgante","farol-colgante.glb",.85],
    ["farolKay","farol-kay.glb",.8],
    /* densidad Hanamori CC0 ya publicada sin cargar (assets-aaa2 INVENTARIO) */
    ["nobori","hana_nobori.glb",3.4],["shishi","hana_shishi_odoshi.glb",1.1],
    ["katanaRack","hana_katana_rack.glb",1.2],
    ["lanternString","hana_lantern_string.glb",1.1],
    ["noticeBoard","hana_notice_board.glb",1.9],
    ["stepping","hana_stepping_stones.glb",.28],
    ["bench","hana_bench.glb",.75],["sakeBarrel","hana_sake_barrel.glb",.95],
    ["koiPond","hana_koi_pond.glb",.5],["wisteria","hana_wisteria.glb",3.6]]},
  {id:"lago", name:"Lago de la Luna y templo", assets:[
    ["montanas","montanas.glb",26],
    ["barca","barca-vela.glb",4.6],["zorroEstatua","zorro-estatua.glb",1.9],
    ["cristal","cristal-grande.glb",1.6],["columna","columna.glb",4.2]]}
];
ASTRA.buildEnvironment = function(G){
  var B=BABYLON, scene=G.scene;
  scene.clearColor=new B.Color4(.55,.75,.95,1);
  scene.fogMode=B.Scene.FOGMODE_EXP2;
  scene.fogColor=new B.Color3(.68,.80,.94); scene.fogDensity=.0042;
  scene.ambientColor=new B.Color3(.16,.17,.22);
  /* IBL/HDRI real por zona (Poly Haven CC0 ya publicados; applyDay rota) */
  G.envTex={};
  ["valle","aldea","lago","templo"].forEach(function(zone){
    try{
      G.envTex[zone]=new B.EquiRectangularCubeTexture(
        (G.texURI&&G.texURI["hdri-"+zone+".jpg"])||("assets/hdri-"+zone+".jpg"),
        scene,256);
    }catch(e){ G.errors.push("IBL "+zone+": "+e.message); }
  });
  if(G.envTex.valle){ scene.environmentTexture=G.envTex.valle;
    scene.environmentIntensity=.62; G.ibl="hdri por zona (valle/aldea/lago/templo)"; }
  else G.ibl="sin IBL";
  G.envZone="valle";
  var sun=new B.DirectionalLight("sun",new B.Vector3(-.55,-1,-.35),scene);
  sun.position=new B.Vector3(30,46,20); sun.intensity=3.1;
  sun.diffuse=new B.Color3(1,.93,.82);
  sun.specular=new B.Color3(1,.96,.88);
  var hemi=new B.HemisphericLight("hemi",new B.Vector3(0,1,0),scene);
  hemi.intensity=.42; hemi.diffuse=new B.Color3(.72,.84,1);
  hemi.groundColor=new B.Color3(.40,.36,.26);
  G.sun=sun; G.hemi=hemi; G.pointLights=[];
  var cfg=G.tierCfg, shadow=null;
  try{
    if(cfg.csm && B.CascadedShadowGenerator){
      shadow=new B.CascadedShadowGenerator(cfg.shadow,sun);
      shadow.numCascades=3; shadow.lambda=.72; shadow.shadowMaxZ=95;
      shadow.autoCalcDepthBounds=true;
      G.shadowKind="cascada CSM "+cfg.shadow;
    }else{
      shadow=new B.ShadowGenerator(cfg.shadow,sun);
      G.shadowKind="PCF "+cfg.shadow;
    }
    shadow.usePercentageCloserFiltering=true;
    shadow.filteringQuality=B.ShadowGenerator.QUALITY_MEDIUM;
    shadow.bias=.00035; shadow.normalBias=.035;
    shadow.darkness=.32;
    sun.autoUpdateExtends=false;
    sun.orthoLeft=-40;sun.orthoRight=40;sun.orthoTop=40;sun.orthoBottom=-40;
    sun.shadowMinZ=1; sun.shadowMaxZ=160;
  }catch(e){ G.errors.push("sombras: "+e.message); }
  G.shadow=shadow;
  /* cielo shader con nubes, sol con halo y estrellas */
  try{ ASTRA.gfxSky(G); }
  catch(e){ G.errors.push("cielo: "+e.message); }
  /* montañas en dos capas con silueta irregular (parallax + niebla) */
  G.envRoots=[];
  function mountainRing(list,matName,color,snow){
    var mat=new B.PBRMaterial(matName,scene);
    mat.albedoColor=B.Color3.FromHexString(color); mat.roughness=1;
    mat.metallic=0; mat.environmentIntensity=.35;
    var snowMat=null;
    if(snow){
      snowMat=new B.PBRMaterial(matName+"Snow",scene);
      snowMat.albedoColor=new B.Color3(.96,.97,1); snowMat.roughness=.85;
      snowMat.metallic=0; snowMat.environmentIntensity=.5;
    }
    list.forEach(function(a,idx){
      var m=B.MeshBuilder.CreateCylinder("mtn",{diameterTop:a[2]*.12,
        diameterBottom:a[2]*2,height:a[3],tessellation:9},scene);
      /* jitter de vértices: silueta de roca, no cono perfecto */
      var pos=m.getVerticesData(B.VertexBuffer.PositionKind);
      var seed=idx*37+11;
      for(var i=0;i<pos.length;i+=3){
        var hgt=(pos[i+1]+a[3]/2)/a[3];
        var j=Math.sin(seed+i*1.7)*a[2]*.10*(1-hgt*.6);
        pos[i]+=j; pos[i+2]+=Math.cos(seed+i*2.3)*a[2]*.10*(1-hgt*.6);
      }
      m.setVerticesData(B.VertexBuffer.PositionKind,pos);
      m.position.set(a[0],a[3]/2-2,a[1]);
      m.material=mat; m.rotation.y=a[0]*.7;
      m.isPickable=false; G.envRoots.push(m);
      if(snowMat){
        var s2=B.MeshBuilder.CreateCylinder("snow",{diameterTop:a[2]*.10,
          diameterBottom:a[2]*.66,height:a[3]*.34,tessellation:9},scene);
        s2.position.set(a[0],a[3]-2-a[3]*.17,a[1]);
        s2.material=snowMat; s2.rotation.y=a[0]*.7;
        s2.isPickable=false; G.envRoots.push(s2);
      }
    });
  }
  mountainRing([[-120,-140,58,44],[-40,-155,66,52],[55,-150,60,46],
    [130,-95,54,40],[-145,-40,52,36],[145,10,56,38],[-135,80,54,36],
    [105,105,58,40],[0,145,68,46]],"mtnFar","#7d97b8",true);
  mountainRing([[-78,-88,36,25],[-28,-98,42,31],[34,-94,38,27],
    [84,-58,34,23],[-94,-26,32,20],[94,6,36,22],[-86,48,34,21],
    [66,66,38,24],[2,90,44,27]],"mtnNear","#4d6a72",true);
  /* colinas suaves intermedias */
  var hillMat=new B.PBRMaterial("hill",scene);
  hillMat.albedoColor=new B.Color3(.30,.48,.30); hillMat.roughness=1;
  hillMat.metallic=0; hillMat.environmentIntensity=.5;
  [[-58,-30,30,7],[62,-18,34,8],[-52,34,36,7],[58,40,32,6],[-8,-78,44,8],
   [76,-66,30,7]].forEach(function(a){
    var hill=B.MeshBuilder.CreateSphere("hill",{diameter:a[2],segments:18},scene);
    hill.scaling.y=a[3]/a[2]*2;
    hill.position.set(a[0],-a[3]*.35,a[1]);
    hill.material=hillMat; hill.isPickable=false; hill.receiveShadows=true;
    G.envRoots.push(hill);
  });
  /* suelo: hierba PBR con variación macro por vertex colors
     (parches secos, tierra junto al camino, orilla húmeda) */
  var ground=B.MeshBuilder.CreateGround("ground",
    {width:210,height:230,subdivisions:72},scene);
  ground.position.z=-22;
  var gMat=new B.PBRMaterial("grass",scene);
  var gTex=ASTRA.tex(G,"tex-hierba.jpg");
  gTex.uScale=gTex.vScale=42; gMat.albedoTexture=gTex;
  gMat.albedoColor=new B.Color3(1.55,1.72,1.32); gMat.roughness=1;
  gMat.metallic=0; gMat.environmentIntensity=.65;
  ground.material=gMat; ground.receiveShadows=true;
  (function paintGround(){
    var pos=ground.getVerticesData(B.VertexBuffer.PositionKind);
    var colors=new Float32Array(pos.length/3*4);
    function noise(x,z){
      return Math.sin(x*.11+z*.07)*.5+Math.sin(x*.031-z*.043)*.35+
             Math.sin((x+z)*.19)*.15;
    }
    for(var i=0,j=0;i<pos.length;i+=3,j+=4){
      var x=pos[i], z=pos[i+2]-22;
      var n=noise(x,z);
      var r=1,g=1,b=1;
      /* parches secos/amarillentos */
      var dry=Math.max(0,n-.25);
      r+=dry*.35; g+=dry*.12; b-=dry*.30;
      /* verde oscuro en vaguadas */
      var lush=Math.max(0,-n-.3);
      r-=lush*.25; g+=lush*.08; b-=lush*.18;
      /* tierra pisada junto al camino central y la plaza */
      var pathD=Math.abs(x);
      if(pathD<4.2&&z>-50&&z<36){
        var f=(1-pathD/4.2)*.55;
        r=r*(1-f)+.78*f; g=g*(1-f)+.64*f; b=b*(1-f)+.42*f;
      }
      /* orilla húmeda del río y del lago */
      var riverD=Math.abs(z+6);
      var lakeD=Math.abs(Math.hypot(x-32,z+36)-11.6);
      var wet=Math.max(riverD<4.6?(1-riverD/4.6):0,
                       lakeD<2.6?(1-lakeD/2.6):0);
      if(wet>0){
        var wf=wet*.6;
        r=r*(1-wf)+.42*wf; g=g*(1-wf)+.40*wf; b=b*(1-wf)+.30*wf;
      }
      colors[j]=r; colors[j+1]=g; colors[j+2]=b; colors[j+3]=1;
    }
    ground.setVerticesData(B.VertexBuffer.ColorKind,colors);
    ground.useVertexColors=true;
  })();
  /* plaza adoquín PBR completo (color/normal/rough/AO) */
  function pbrPlane(w,h,x,z,ry,set,rep,tint){
    var p=B.MeshBuilder.CreateGround("plane",{width:w,height:h},scene);
    p.position.set(x,.03,z); p.rotation.y=ry||0;
    p.material=ASTRA.gfxPBR(G,"pbr"+set+x+"_"+z,set,rep,
      rep*Math.max(1,h/w),tint,1);
    p.receiveShadows=true; p.isPickable=false; return p;
  }
  pbrPlane(26,26,0,-30,0,"pbr-adoquin",6,"#cfc4b4");   /* plaza aldea */
  /* camino de losas: adoquín cálido estrecho + bordes de piedra */
  pbrPlane(3.1,60,0,3,0,"pbr-adoquin",1.6,"#b8a888");
  pbrPlane(30,3.0,15,-34,Math.PI/2,"pbr-adoquin",1.6,"#b8a888");
  pbrPlane(13,13,32,-52,0,"pbr-adoquin",3.4,"#c4b8a4"); /* atrio templo */
  /* río + lago: PBR con bump animado, espuma y orilla húmeda */
  G.waterMats=[]; G.waterBumps=[]; G.foamMats=[];
  function waterMat(name,tint){
    var m=new B.PBRMaterial(name,scene);
    m.albedoColor=B.Color3.FromHexString(tint);
    m.metallic=0; m.roughness=.035;
    m.emissiveColor=new B.Color3(.008,.03,.055);
    m.alpha=.93; m.specularIntensity=1.5;
    m.environmentIntensity=.85;
    try{
      var bump=ASTRA.tex(G,"pbr-roca-normalgl.jpg");
      bump.uScale=9; bump.vScale=9; bump.level=.55;
      m.bumpTexture=bump; G.waterBumps.push(bump);
    }catch(e){}
    G.waterMats.push(m); return m;
  }
  var river=B.MeshBuilder.CreateGround("water",{width:170,height:5.6},scene);
  river.position.set(0,.05,-6);
  river.material=waterMat("riverM","#0d3d66");
  river.receiveShadows=true; river.isPickable=false;
  var shore=B.MeshBuilder.CreateDisc("shore",{radius:12.6,tessellation:48},scene);
  shore.rotation.x=Math.PI/2; shore.position.set(32,.02,-36);
  shore.material=ASTRA.gfxPBR(G,"shoreSand","pbr-roca",7,7,"#d8c096",1);
  shore.receiveShadows=true; shore.isPickable=false;
  var wetRing=B.MeshBuilder.CreateDisc("wetRing",{radius:11.9,tessellation:48},scene);
  wetRing.rotation.x=Math.PI/2; wetRing.position.set(32,.04,-36);
  var wetMat=new B.PBRMaterial("wetSand",scene);
  wetMat.albedoColor=new B.Color3(.48,.42,.30); wetMat.roughness=.35;
  wetMat.metallic=0; wetMat.environmentIntensity=.9;
  wetRing.material=wetMat; wetRing.receiveShadows=true; wetRing.isPickable=false;
  var lake=B.MeshBuilder.CreateDisc("lake",{radius:11.2,tessellation:56},scene);
  lake.rotation.x=Math.PI/2; lake.position.set(32,.07,-36);
  lake.material=waterMat("lakeM","#092e50");
  lake.receiveShadows=true; lake.isPickable=false;
  /* espuma animada en orillas */
  function foamRing(radius,x,z,scaleZ){
    var t=new B.DynamicTexture("foam",{width:256,height:32},scene,false);
    var g=t.getContext();
    for(var i=0;i<190;i++){
      g.fillStyle="rgba(240,250,255,"+(.25+Math.random()*.6)+")";
      g.beginPath();
      g.ellipse(Math.random()*256,6+Math.random()*20,
        2+Math.random()*7,1+Math.random()*2.6,0,0,7);
      g.fill();
    }
    t.update(); t.hasAlpha=true; t.wrapU=B.Texture.WRAP_ADDRESSMODE;
    var m=new B.StandardMaterial("foamM",scene);
    m.diffuseTexture=t; m.disableLighting=true;
    m.useAlphaFromDiffuseTexture=true;
    m.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
    m.backFaceCulling=false; m.alpha=.45; m.zOffset=-2;
    G.foamMats.push(m);
    var ring=B.MeshBuilder.CreateTorus("foamRing",
      {diameter:radius*2,thickness:.34,tessellation:64},scene);
    ring.rotation.x=Math.PI/2;
    ring.position.set(x,.085,z);
    ring.scaling.set(1,scaleZ||1,.16);
    ring.material=m; ring.isPickable=false;
    return ring;
  }
  foamRing(11.05,32,-36,1);
  foamRing(10.4,32,-36,1);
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
  /* capas extra: niebla suave, pájaros */
  try{ ASTRA.gfxFogPlanes(G); }catch(e){ G.errors.push("niebla: "+e.message); }
  try{ ASTRA.gfxBirds(G); }catch(e){ G.errors.push("pajaros: "+e.message); }
  try{ if(ASTRA.saltoBuild)ASTRA.saltoBuild(G); }
  catch(e){ G.errors.push("salto: "+e.message); }
};
ASTRA.groundHeight = function(x,z){
  /* puente sobre el río */
  if(Math.abs(x)<2.3 && z>-10 && z<-2){
    var t=(z+10)/8; return .18+Math.sin(t*Math.PI)*.62;
  }
  if(z>-8.7 && z<-3.3) return -.28;                    /* cauce: se vadea */
  var ld=Math.hypot(x-32,z+36);
  if(ld<11.2) return -.32*(1-ld/11.2)-.05;             /* lago somero */
  return ASTRA.saltoHeight?ASTRA.saltoHeight(x,z):0;   /* relieve salto */
};
ASTRA.REPO_ASSET_MAP = function(file){
  if(file==="zeta.vrm") return ["assets/zeta.vrm.b64.part1","assets/zeta.vrm.b64.part2"];
  if(file==="kaede.vrm") return ["assets/personajes/kaede.vrm.b64"];
  if(file.indexOf("hana_")===0) return ["assets/hanamori/"+file+".b64"];
  if(/^(SakuraTree|Pine_|Rock_|Bush_|CommonTree)/.test(file)) return ["assets/nature/"+file+".b64"];
  if(file==="zorro-estatua.glb") return ["assets/mundo/"+file+".b64"];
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
/* Assets AAA2 (Blender, assets-aaa2/README.md): mismo nombre = sustitucion
   directa mejorada (bevel/PBR/AO vertex colors; rigados parche materiales).
   Local assets-aaa2/, produccion assets/babylon-aaa2/*.glb.b64. M0 usa
   LOD1 donde existe. NPC yuna/ren/goro no entregados (parche al publicar)
   y katana-jugador sin adoptar aun: quedan fuera de esta lista. */
ASTRA.AAA2_FILES = {};
["SakuraTree_1.glb","SakuraTree_3.glb","hana_sakura.glb","Pine_1.glb",
 "Rock_Medium_1.glb","Rock_Medium_2.glb","Bush_Common_Flowers.glb",
 "CommonTree_3.glb","hana_torii_large.glb","hana_bridge_8m.glb",
 "hana_stone_lantern.glb","hana_bamboo_fence.glb","bambu.glb","cartel.glb",
 "seta.glb","valla.glb","hana_machiya.glb","hana_tea_house.glb",
 "hana_dojo.glb","hana_kura.glb","hana_shrine.glb","hana_market_stall.glb",
 "hana_well.glb","hana_paper_lantern_post.glb","farol-poste.glb",
 "farol-colgante.glb","farol-kay.glb","barca-vela.glb","zorro-estatua.glb",
 "cristal-grande.glb","columna.glb","slime.glb","slime-rosa.glb",
 "goblin.glb","esqueleto.glb","mago.glb","lobo.glb","oni.glb","zorro.glb",
 "hana_dojo-lod1.glb","hana_shrine-lod1.glb","SakuraTree_1-lod1.glb",
 "Pine_1-lod1.glb"].forEach(function(f){ ASTRA.AAA2_FILES[f]=true; });
ASTRA.AAA2_LOD = {"hana_dojo.glb":"hana_dojo-lod1.glb",
  "hana_shrine.glb":"hana_shrine-lod1.glb",
  "SakuraTree_1.glb":"SakuraTree_1-lod1.glb","Pine_1.glb":"Pine_1-lod1.glb"};
ASTRA.loadTemplate = async function(G,file,target,mode){
  var B=BABYLON, r;
  var useFile=(G.tier==="M0"&&ASTRA.AAA2_LOD[file])||file;
  /* naturaleza AAA2 repetida dispara tris en M1 (medido valle 443k->675k):
     arboles/arbusto/rocas/bambu AAA2 solo M2/D; M0/M1 original + AAA
     Poly Haven de cerca. Arquitectura/props/actores AAA2 en todos. */
  /* medido M1: AAA2 completo valle 474 calls/629k tris (bevel x2-3,5):
     en M0/M1 solo actores parche (mismos tris) y props pequenos;
     arquitectura/naturaleza AAA2 en M2/D. */
  var alwaysAAA2=/^(slime|goblin|esqueleto|mago|lobo|oni|zorro\.glb|farol-|barca|zorro-estatua|cristal|columna|cartel|seta|valla)/.test(file);
  var highTier=(G.tier==="M2"||G.tier==="D1"||G.tier==="D2");
  if(ASTRA.AAA2_FILES[useFile]&&(alwaysAAA2||highTier)){
    if(G.repoAssets){
      var b64a=await ASTRA.fetchB64(G,["assets/babylon-aaa2/"+useFile+".b64"]);
      r=await B.SceneLoader.ImportMeshAsync(null,"data:base64,",b64a,G.scene,null,".glb");
    }else{
      r=await B.SceneLoader.ImportMeshAsync(null,"assets-aaa2/",useFile,G.scene,null,".glb");
    }
  }else if(G.repoAssets){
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
  /* PBR extra sobre plantillas CC0: teja en tejados, roca en piedras */
  try{
    var seen={};
    r.meshes.forEach(function(m){
      var mat=m.material; if(!mat||seen[mat.uniqueId])return;
      seen[mat.uniqueId]=true;
      var n=(mat.name||"").toLowerCase();
      if(mat.environmentIntensity!==undefined)mat.environmentIntensity=.8;
      if(n.indexOf("roof")>=0&&mat.bumpTexture===null){
        var tn=ASTRA.tex(G,"pbr-teja-normalgl.jpg");
        tn.uScale=tn.vScale=3; tn.level=.7; mat.bumpTexture=tn;
        var tr=ASTRA.tex(G,"pbr-teja-roughness.jpg");
        tr.uScale=tr.vScale=3;
        mat.metallicTexture=tr;
        mat.useRoughnessFromMetallicTextureGreen=true;
        mat.useMetallnessFromMetallicTextureBlue=false;
      }
      if(/rock|stone|boulder/.test(n)&&mat.bumpTexture===null&&
         /Rock/.test(file)){
        var rn=ASTRA.tex(G,"pbr-roca-normalgl.jpg");
        rn.uScale=rn.vScale=2; rn.level=.8; mat.bumpTexture=rn;
      }
    });
  }catch(e){}
  r.animationGroups.forEach(function(a){ a.stop(); });
  wrap.setEnabled(false);
  return {file:file,wrap:wrap,root:root,meshes:r.meshes,anims:r.animationGroups,
    skeletons:r.skeletons,h:h*s,w:(bb.max.x-bb.min.x)*s,d:(bb.max.z-bb.min.z)*s};
};
ASTRA.place = function(G,tpl,x,z,ry,scale,collideR){
  if(!tpl) return null;
  var B=BABYLON, w=new B.TransformNode("inst",G.scene);
  var c=tpl.root.clone("clone",null);
  c.parent=w; w.position.set(x,ASTRA.groundHeight(x,z),z);
  w.rotation.y=ry||0; w.scaling.setAll(scale||1);
  var cast=((collideR||0)>=.5||tpl.h>3)&&!/bambu|seta|valla|cartel|muelle|barca|cristal/.test(tpl.file||"");
  w.metadata={cast:cast};
  c.getChildMeshes(false).concat([c]).forEach(function(m){
    m.receiveShadows=true; m.isPickable=false;
  });
  (G.staticRoots=G.staticRoots||[]).push(w);
  if(collideR) G.colliders.push({x:x,z:z,r:collideR*(scale||1)});
  /* sombra de contacto blob + copa volumétrica sakura */
  if((collideR||0)>=.4||tpl.h>3.2){
    var br=Math.max(.7,Math.min(3.4,
      Math.max(tpl.w||1,tpl.d||1)*(scale||1)*.46));
    (G.blobPts=G.blobPts||[]).push([x,z,br]);
  }
  if(tpl.file&&/sakura/i.test(tpl.file)){
    try{ ASTRA.gfxCanopy(G,x,z,tpl.h,scale||1,
      (function(seed){ var v=seed; return function(){
        v=(v*16807)%2147483647; return v/2147483647; }; })(
        Math.abs(Math.floor(x*131+z*17))+7)); }catch(e){}
  }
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
    /* densidad: bambú junto al río, carteles, setas, vallas, decals */
    [[-17,-11],[15,-11],[-21,6],[24,10],[-26,-19],[28,-20]].forEach(function(p){
      for(var k=0;k<3;k++)
        ASTRA.place(G,A.bambu,p[0]+(rnd()-.5)*2.4,p[1]+(rnd()-.5)*2.4,
          rnd()*6.28,.85+rnd()*.4,.35);
    });
    ASTRA.place(G,A.cartel,2.6,14,-.5,.75,.3);
    ASTRA.place(G,A.cartel,-2.6,-13,.6,.75,.3);
    ASTRA.place(G,A.cartel,4.2,-31,-1.2,1,.3);
    for(var si=0;si<Math.round(22*cfg.density);si++){
      var sx=-30+rnd()*66, sz=-46+rnd()*76;
      if(Math.abs(sx)<3||(sz>-9.5&&sz<-2.5))continue;
      ASTRA.place(G,A.seta,sx,sz,rnd()*6.28,.8+rnd()*1.1,0);
    }
    [[-5.6,24,0],[5.6,24,0],[-5.6,-2,0],[5.6,-2,0],[-5.6,-14,0],[5.6,-14,0]
    ].forEach(function(p){ ASTRA.place(G,A.valla,p[0],p[1],p[2],1.5,.4); });
    for(var di=0;di<26;di++){
      var dx=-34+rnd()*76, dz=-52+rnd()*86;
      if(Math.abs(dx)<3.4&&dz>-48&&dz<34)continue;
      ASTRA.gfxDecal(G,dx,dz,1.6+rnd()*2.2,di%3?"leaf":"dirt");
    }
    /* bordes de piedra del camino (thin instances, 1 call) */
    (function(){
      var B=BABYLON;
      var stone=B.MeshBuilder.CreateIcoSphere("pathStone",
        {radius:.19,subdivisions:1,flat:true},G.scene);
      stone.material=ASTRA.gfxPBR(G,"pathStoneM","pbr-roca",1,1,"#b5aea2",1);
      stone.isPickable=false; stone.receiveShadows=true;
      var pts=[];
      for(var z=30;z>-17;z-=2.5){
        if(z>-10&&z<-2)continue;
        pts.push([-1.95+(rnd()-.5)*.2,z+(rnd()-.5)*.6]);
        pts.push([1.95+(rnd()-.5)*.2,z+(rnd()-.5)*.6]);
      }
      var mats=new Float32Array(pts.length*16);
      var tmp=new B.Matrix(),q=new B.Quaternion(),pos=new B.Vector3(),sc=new B.Vector3();
      pts.forEach(function(p,i){
        pos.set(p[0],.10,p[1]);
        B.Quaternion.RotationYawPitchRollToRef(rnd()*6.28,rnd()*.6,0,q);
        var ss=.7+rnd()*.7; sc.set(ss,ss*.62,ss);
        B.Matrix.ComposeToRef(sc,q,pos,tmp);
        tmp.copyToArray(mats,i*16);
      });
      stone.thinInstanceSetBuffer("matrix",mats,16);
      stone.thinInstanceCount=pts.length;
      stone.freezeWorldMatrix();
      (G.densityMeshes=G.densityMeshes||[]).push(stone);
    })();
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
    /* densidad aldea: pilas de cajas/barriles, faroles colgantes,
       noren en entradas y tendederos entre casas (fusionados) */
    [[-8.6,-25.5],[8.8,-29.5],[-5.4,-38.5],[5.6,-40.5]].forEach(function(p){
      ASTRA.place(G,A.caja,p[0],p[1],rnd(),1,.6);
      ASTRA.place(G,A.caja,p[0]+.15,p[1]+.1,rnd()+.4,.82,0)
        .position.y=.92;
      ASTRA.place(G,A.barril,p[0]+1.15,p[1]+.3,rnd(),1,.55);
    });
    [[-6.5,-27.6],[6.5,-29.6],[0,-46.5],[-3,-20.5],[3,-20.5]].forEach(function(p){
      ASTRA.place(G,A.farolColgante,p[0],p[1],rnd()*6.28,1,0)
        .position.y=2.55;
      ASTRA.lanternGlow(G,p[0],2.45,p[1]);
    });
    [[-6.5,-28.2],[6.5,-30.2]].forEach(function(p){
      ASTRA.place(G,A.farolKay,p[0]+1.3,p[1],rnd()*6.28,1,0).position.y=1.05;
      ASTRA.lanternGlow(G,p[0]+1.3,1.35,p[1]);
    });
    (function(){
      var B=BABYLON;
      function clothMat(name,draw){
        var t=new B.DynamicTexture(name,{width:128,height:128},G.scene,false);
        draw(t.getContext()); t.update();
        var m=new B.PBRMaterial(name+"M",G.scene);
        m.albedoTexture=t; m.roughness=.95; m.metallic=0;
        m.backFaceCulling=false; m.environmentIntensity=.6;
        return m;
      }
      var norenM=clothMat("noren",function(g){
        g.fillStyle="#274b73"; g.fillRect(0,0,128,128);
        g.fillStyle="#1d3a5c";
        for(var i=0;i<4;i++)g.fillRect(i*32,0,3,128);
        g.strokeStyle="#f5e9d0"; g.lineWidth=5;
        g.beginPath(); g.arc(64,52,26,0,7); g.stroke();
        g.fillStyle="#f5e9d0";
        g.beginPath(); g.arc(64,52,9,0,7); g.fill();
        g.fillRect(0,0,128,10);
      });
      [[-9.2,-26.8,.5],[9.4,-28.6,-.55],[-10.4,-36.4,.9],[10.6,-39.2,-.9]
      ].forEach(function(p){
        var plane=B.MeshBuilder.CreatePlane("noren",
          {width:2.1,height:1.25},G.scene);
        plane.position.set(p[0],1.85,p[1]); plane.rotation.y=p[2];
        plane.material=norenM; plane.isPickable=false;
        var wrap=new B.TransformNode("norenW",G.scene);
        plane.parent=wrap; wrap.metadata={cast:false,cellKey:"aldeaProps"};
        (G.staticRoots=G.staticRoots||[]).push(wrap);
      });
      /* tendederos: cuerda + ropa de colores */
      var ropeM=new B.PBRMaterial("ropeM",G.scene);
      ropeM.albedoColor=new B.Color3(.35,.28,.20); ropeM.roughness=1;
      var clothCols=["#e8e2d4","#7fb2d9","#e58aa5","#9fc98f","#f2d38a"];
      [[-8,-31.5,0],[8.5,-34.5,.4],[-4,-41.5,-.3]].forEach(function(p,li){
        var rope=B.MeshBuilder.CreateCylinder("rope",
          {diameter:.035,height:5.4,tessellation:5},G.scene);
        rope.rotation.z=Math.PI/2; rope.rotation.y=p[2];
        rope.position.set(p[0],3.05,p[1]); rope.material=ropeM;
        rope.isPickable=false;
        var wrap=new B.TransformNode("ropeW",G.scene);
        rope.parent=wrap; wrap.metadata={cast:false};
        (G.staticRoots=G.staticRoots||[]).push(wrap);
        for(var ci=0;ci<4;ci++){
          var cname="clothM"+((li+ci)%5);
          var cm=G.scene.getMaterialByName(cname);
          if(!cm){
            cm=new B.PBRMaterial(cname,G.scene);
            cm.albedoColor=B.Color3.FromHexString(clothCols[(li+ci)%5]);
            cm.roughness=.95; cm.metallic=0; cm.backFaceCulling=false;
          }
          var cloth=B.MeshBuilder.CreatePlane("cloth",
            {width:.85,height:1.05},G.scene);
          var off=-1.9+ci*1.25;
          cloth.position.set(p[0]+Math.cos(p[2])*off,2.5,
            p[1]-Math.sin(p[2])*off);
          cloth.rotation.y=p[2];
          cloth.material=cm; cloth.isPickable=false;
          var cw=new B.TransformNode("clothW",G.scene);
          cloth.parent=cw; cw.metadata={cast:false};
          (G.staticRoots=G.staticRoots||[]).push(cw);
        }
      });
    })();
    /* densidad aldea: nobori, shishi-odoshi, tablon, banco, sake, koi.
       Sin caster de sombra: el pase de sombras desde el valle los contaba
       y rompia el gate M1 (medido 436 calls/508k tris). */
    var _rootsDens=(G.staticRoots||[]).length;
    ASTRA.place(G,A.nobori,-4.6,-21.5,.3,1,.35);
    ASTRA.place(G,A.nobori,4.6,-21.5,-.3,1,.35);
    ASTRA.place(G,A.nobori,-4.8,-39,.2,1,.35);
    ASTRA.place(G,A.shishi,-8.8,-33.8,.8,1,.5);
    ASTRA.place(G,A.katanaRack,8.9,-27.8,-.55,1,.4);
    ASTRA.place(G,A.noticeBoard,4.4,-26.2,-.4,1,.4);
    ASTRA.place(G,A.bench,-4.2,-32.5,1.2,1,.5);
    ASTRA.place(G,A.bench,4.6,-44.5,-.3,1,.5);
    ASTRA.place(G,A.sakeBarrel,-8.9,-36.5,.5,1,.55);
    ASTRA.place(G,A.sakeBarrel,9.1,-40.5,1.4,1,.55);
    ASTRA.place(G,A.koiPond,-9.5,-45.5,.4,1,.9);
    ASTRA.place(G,A.wisteria,9.8,-34.5,-.6,1,.5);
    ASTRA.place(G,A.stepping,2.8,-36.5,.3,1,0);
    ASTRA.place(G,A.stepping,-2.8,-42.5,-.2,1,0);
    [[-6.5,-29.8],[6.5,-31.8]].forEach(function(p){
      var ls=ASTRA.place(G,A.lanternString,p[0],p[1],0,2.6,0);
      if(ls)ls.position.y=2.7;
    });
    (G.staticRoots||[]).slice(_rootsDens).forEach(function(w){
      w.metadata=w.metadata||{};
      w.metadata.cast=false;
      w.metadata.cellKey="aldeaDensidad"; w.metadata.cellDist=44;
    });
    /* luces puntuales cálidas (pocas, según tier) */
    var n=G.tierCfg.pointLights;
    [[0,-30],[-9,-24],[9,-26],[0,-50]].slice(0,n).forEach(function(p){
      var pl=new BABYLON.PointLight("pl",new BABYLON.Vector3(p[0],3,p[1]),G.scene);
      pl.diffuse=new BABYLON.Color3(1,.72,.42); pl.intensity=14; pl.range=13;
      (G.pointLights=G.pointLights||[]).push(pl);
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
    /* muelle, barca, estatuas zorro, cristales y columnas del templo */
    var barca=ASTRA.place(G,A.barca,35.5,-31,2.4,1,0);
    if(barca)barca.position.y=-.12;
    ASTRA.place(G,A.zorroEstatua,28.6,-54.5,.35,1,.7);
    ASTRA.place(G,A.zorroEstatua,35.4,-54.5,-.35,1,.7);
    [[24,-52],[40,-52],[25,-58],[39,-58]].forEach(function(p){
      ASTRA.place(G,A.columna,p[0],p[1],rnd()*6.28,1,.8);
    });
    [[21.5,-44],[43,-40],[28,-24.5],[37,-47.5]].forEach(function(p){
      var cr=ASTRA.place(G,A.cristal,p[0],p[1],rnd()*6.28,.5+rnd()*.3,.5);
      if(cr)cr.getChildMeshes(false).forEach(function(m){
        if(m.material&&m.material.emissiveColor)
          m.material.emissiveColor=new BABYLON.Color3(.10,.22,.34);
      });
    });
    for(var di2=0;di2<10;di2++)
      ASTRA.gfxDecal(G,18+rnd()*28,-58+rnd()*34,1.8+rnd()*2,
        di2%2?"leaf":"petal");
    ASTRA.reeds(G);
  }
};
ASTRA.lanternGlow = function(G,x,y,z){
  /* faroles: núcleo emisivo (bloom) + halo suave, 2 draw calls totales */
  var B=BABYLON;
  if(!G.glowMesh){
    G.glowMat=new B.StandardMaterial("glowM",G.scene);
    G.glowMat.emissiveColor=new B.Color3(2.3,1.35,.55);
    G.glowMat.disableLighting=true; G.glowMat.alpha=.92;
    G.glowMesh=B.MeshBuilder.CreateSphere("glow",{diameter:.34,segments:10},G.scene);
    G.glowMesh.material=G.glowMat; G.glowMesh.isPickable=false;
    G.haloMat=new B.StandardMaterial("haloM",G.scene);
    G.haloMat.emissiveColor=new B.Color3(1.5,.85,.38);
    G.haloMat.disableLighting=true; G.haloMat.alpha=.14;
    G.haloMat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
    G.haloMesh=B.MeshBuilder.CreateSphere("halo",{diameter:1.25,segments:12},G.scene);
    G.haloMesh.material=G.haloMat; G.haloMesh.isPickable=false;
    G.glowPts=[];
  }
  G.glowPts.push([x,y,z]);
  var mats=new Float32Array(G.glowPts.length*16);
  var tmp=new B.Matrix();
  G.glowPts.forEach(function(p,i){
    B.Matrix.TranslationToRef(p[0],p[1],p[2],tmp);
    tmp.copyToArray(mats,i*16);
  });
  [G.glowMesh,G.haloMesh].forEach(function(mesh){
    mesh.thinInstanceSetBuffer("matrix",mats,16);
    mesh.thinInstanceCount=G.glowPts.length;
  });
};
ASTRA.addProp = function(G,tpl,x,z){
  var w=ASTRA.place(G,tpl,x,z,Math.random()*6.28,1,.55);
  if(w)w.metadata={cast:false,prop:true};
  if(w) G.props.push({wrap:w,x:x,z:z,hp:30,alive:true,respawnT:0});
};
ASTRA.grassField = function(G){
  /* hierba/flores/helechos instanciados con viento (graficos.js) */
  try{ ASTRA.gfxVegetation(G,_rand(777)); }
  catch(e){ G.errors.push("vegetacion: "+e.message); }
};
ASTRA.reeds = function(G){
  var B=BABYLON, rnd=_rand(31337);
  var reed=B.MeshBuilder.CreateCylinder("reed",
    {diameterTop:.015,diameterBottom:.07,height:1.25,tessellation:5},G.scene);
  reed.position.y=.45;
  var m=new B.PBRMaterial("reedM",G.scene);
  m.albedoColor=new B.Color3(.24,.50,.26); m.roughness=1;
  m.emissiveColor=new B.Color3(.015,.04,.015); reed.material=m;
  var count=Math.round(300*G.tierCfg.density), mats=new Float32Array(count*16);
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
      var cell=(root.metadata&&root.metadata.cellKey)||
        (Math.floor(wp.x/64)+":"+Math.floor(wp.z/64));
      /* firma de material: las casas Hanamori comparten hm_* entre
         plantillas distintas (instancias de material separadas) */
      var tex=m.material.albedoTexture;
      /* AAA2: texturas embebidas unicas por archivo rompen la fusion entre
         plantillas Hanamori (hm_* compartidos): firma por nombre+vertex
         colors, la textura del primer material del grupo vale para todos */
      var vc=(m.isVerticesDataPresent&&
        m.isVerticesDataPresent(B.VertexBuffer.ColorKind))?"vc":"";
      var sig=/^hm_/.test(m.material.name||"")
        ? m.material.name+"|"+vc
        : m.material.name+"|"+(tex?(tex.name||tex.url||""):"")+
          "|"+(m.material.alpha!==undefined?m.material.alpha:1)+"|"+vc;
      var key=sig+"|"+cell;
      if(!groups[key])groups[key]={mat:m.material,meshes:[],cast:false,
        cx:Math.floor(wp.x/64)*64+32,cz:Math.floor(wp.z/64)*64+32,
        dist:(root.metadata&&root.metadata.cellDist)||100,
        sx:0,sz:0,n:0};
      groups[key].sx+=wp.x; groups[key].sz+=wp.z; groups[key].n++;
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
      var bb=m.getBoundingInfo&&m.getBoundingInfo().boundingBox;
      var rad=bb?Math.hypot(bb.maximumWorld.x-bb.minimumWorld.x,
        bb.maximumWorld.z-bb.minimumWorld.z)/2:0;
      G.mergedMeshes.push({mesh:m,cx:g.n?g.sx/g.n:g.cx,cz:g.n?g.sz/g.n:g.cz,
        dist:Math.min(g.dist,100)===100?Math.max(100,rad+70):g.dist});
      var big=bb&&(bb.maximumWorld.y-bb.minimumWorld.y)>3.4;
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
    var mbb=merged.getBoundingInfo().boundingBox;
    if(g.cast&&G.shadow&&(mbb.maximumWorld.y-mbb.minimumWorld.y)>2.0&&
       !/leaves|canopy|decal|cloth|noren|flower|grass/i.test(g.mat.name||""))
      G.shadow.addShadowCaster(merged);
    var mrad=Math.hypot(mbb.maximumWorld.x-mbb.minimumWorld.x,
      mbb.maximumWorld.z-mbb.minimumWorld.z)/2;
    G.mergedMeshes.push({mesh:merged,cx:g.n?g.sx/g.n:g.cx,cz:g.n?g.sz/g.n:g.cz,
      dist:g.dist===100?Math.max(100,mrad+70):g.dist});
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
      e.mesh.setEnabled(!inDungeon&&d<(e.dist||100));
    }
  }
  if(G.densityMeshes)G.densityMeshes.forEach(function(m){
    if(m._watchdogOff)return;
    m.setEnabled(!inDungeon);
  });
  if(G.glowMesh)G.glowMesh.setEnabled(!inDungeon);
  if(G.haloMesh)G.haloMesh.setEnabled(!inDungeon);
  if(G.staticBlobs)G.staticBlobs.setEnabled(!inDungeon);
  if(G.fogPlanes)G.fogPlanes.forEach(function(p){ p.setEnabled(!inDungeon); });
  if(G.birds&&inDungeon)G.birds.setEnabled(false);
  /* en la mazmorra el sol no pinta: fuera su pase de sombras (78 casters) */
  if(G.sun)G.sun.shadowEnabled=!inDungeon&&G.watchdogStage<2;
  if(ASTRA.saltoCulling)ASTRA.saltoCulling(G,inDungeon);
};
