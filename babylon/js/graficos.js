"use strict";
/* Overhaul gráfico Babylon (2026-12-28): cielo shader con nubes/sol/
   estrellas, vegetación instanciada con viento (1 draw call por campo),
   sombras de contacto blob, copa sakura volumétrica, decals de suelo,
   niebla por planos, pájaros, rim light anime y partículas de impacto.
   Todo reutiliza assets CC0 ya publicados en ../assets (ver graficos.md);
   lo procedural es código propio. Presupuesto: instancing/fusión, sin
   luces puntuales nuevas. */
ASTRA.gfx = { time:0 };

/* ---------- material PBR texturizado (sets CC0 ya publicados) ---------- */
ASTRA.gfxPBR = function(G,name,set,repX,repY,tint,rough){
  var B=BABYLON, m=new B.PBRMaterial(name,G.scene);
  function tex(suffix,srgb){
    var t=ASTRA.tex(G,set+"-"+suffix+".jpg");
    t.uScale=repX; t.vScale=repY;
    if(srgb===false)t.gammaSpace=false;
    return t;
  }
  try{ m.albedoTexture=tex("color",true); }catch(e){}
  try{ m.bumpTexture=tex("normalgl",false); m.bumpTexture.level=.85; }catch(e){}
  try{
    var r=tex("roughness",false);
    m.metallicTexture=r;
    m.useRoughnessFromMetallicTextureGreen=true;
    m.useMetallnessFromMetallicTextureBlue=false;
    m.useAmbientOcclusionFromMetallicTextureRed=false;
  }catch(e){}
  try{
    var ao=tex("ambientocclusion",false);
    m.ambientTexture=ao; m.ambientTextureStrength=.85;
    m.useAmbientInGrayScale=true;
  }catch(e){}
  if(tint)m.albedoColor=B.Color3.FromHexString(tint);
  m.metallic=0; m.roughness=rough!==undefined?rough:1;
  m.environmentIntensity=.75;
  return m;
};
ASTRA.gfxTexMat = function(G,name,file,repX,repY,tint,rough){
  var B=BABYLON, m=new B.PBRMaterial(name,G.scene);
  var t=ASTRA.tex(G,file); t.uScale=repX; t.vScale=repY;
  m.albedoTexture=t;
  if(tint)m.albedoColor=B.Color3.FromHexString(tint);
  m.metallic=0; m.roughness=rough!==undefined?rough:1;
  m.environmentIntensity=.75;
  return m;
};

/* ---------- cielo shader: degradado + sol con halo + nubes + estrellas ---------- */
ASTRA.gfxSky = function(G){
  var B=BABYLON, scene=G.scene;
  B.Effect.ShadersStore["astraSkyVertexShader"]=[
    "precision highp float;",
    "attribute vec3 position;",
    "uniform mat4 worldViewProjection;",
    "varying vec3 vDir;",
    "void main(){ vDir=position;",
    " vec4 p=worldViewProjection*vec4(position,1.0);",
    " gl_Position=p; }"
  ].join("\n");
  B.Effect.ShadersStore["astraSkyFragmentShader"]=[
    "precision highp float;",
    "varying vec3 vDir;",
    "uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom;",
    "uniform vec3 uSunDir; uniform vec3 uSunColor;",
    "uniform float uTime; uniform float uNight; uniform float uCloud;",
    "float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }",
    "float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);",
    " return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),",
    "            mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }",
    "float fbm(vec2 p){ float v=0.0,a=0.55;",
    " for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; }",
    " return v; }",
    "void main(){",
    " vec3 d=normalize(vDir);",
    " float h=clamp(d.y,-1.0,1.0);",
    " vec3 col=h>0.0?mix(uHorizon,uTop,pow(h,0.62))",
    "               :mix(uHorizon,uBottom,pow(-h,0.7));",
    /* resplandor cálido junto al horizonte en dirección al sol */
    " float sd=max(dot(d,normalize(uSunDir)),0.0);",
    " col+=uSunColor*pow(sd,6.0)*(1.0-abs(h))*0.35;",
    /* nubes falsas volumétricas: fbm proyectado, dos capas */
    " if(d.y>0.015&&uCloud>0.01){",
    "   vec2 uv=d.xz/(d.y+0.18);",
    "   float c1=fbm(uv*1.35+vec2(uTime*0.006,uTime*0.002));",
    "   float c2=fbm(uv*3.1-vec2(uTime*0.010,0.0)+4.7);",
    "   float cov=smoothstep(0.60,0.86,c1*0.72+c2*0.38);",
    "   float fade=smoothstep(0.015,0.16,d.y);",
    "   vec3 cloudCol=mix(vec3(0.82,0.86,0.94),vec3(1.06,1.02,0.98),c2);",
    "   cloudCol=mix(cloudCol,uSunColor*1.15,pow(sd,3.0)*0.45);",
    "   cloudCol=mix(cloudCol,vec3(0.10,0.12,0.22),uNight*0.85);",
    "   col=mix(col,cloudCol,cov*fade*uCloud*0.68);",
    " }",
    /* sol: disco + halo (alimenta el bloom) */
    " col+=uSunColor*(smoothstep(0.9993,0.9997,sd)*3.2",
    "       +pow(sd,350.0)*1.4+pow(sd,24.0)*0.28);",
    /* estrellas de noche */
    " if(uNight>0.02&&d.y>0.02){",
    "   vec2 sp=d.xz/(d.y+0.35)*38.0;",
    "   vec2 cell=floor(sp); float star=step(0.992,hash(cell));",
    "   float tw=0.6+0.4*sin(uTime*2.4+hash(cell+7.0)*40.0);",
    "   col+=vec3(0.9,0.94,1.0)*star*tw*uNight*smoothstep(0.02,0.25,d.y);",
    " }",
    " gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");
  var mat=new B.ShaderMaterial("skyShader",scene,
    {vertex:"astraSky",fragment:"astraSky"},
    {attributes:["position"],
     uniforms:["worldViewProjection","uTop","uHorizon","uBottom",
       "uSunDir","uSunColor","uTime","uNight","uCloud"]});
  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  if(B.Engine&&B.Engine.LEQUAL!==undefined)mat.depthFunction=B.Engine.LEQUAL;
  var sky=B.MeshBuilder.CreateSphere("sky",{diameter:430,segments:28},scene);
  sky.material=mat; sky.isPickable=false; sky.infiniteDistance=true;
  sky.renderingGroupId=0;
  G.skyMat=mat; G.skyMesh=sky;
  mat.setColor3("uTop",new B.Color3(.16,.42,.86));
  mat.setColor3("uHorizon",new B.Color3(.74,.86,.97));
  mat.setColor3("uBottom",new B.Color3(.42,.52,.55));
  mat.setVector3("uSunDir",new B.Vector3(.45,.75,.3));
  mat.setColor3("uSunColor",new B.Color3(1,.9,.75));
  mat.setFloat("uTime",0); mat.setFloat("uNight",0); mat.setFloat("uCloud",.85);
  return sky;
};

/* ---------- vegetación instanciada con viento (shader propio) ---------- */
function gfxFieldShader(G,name,fragBody,extraUniforms){
  var B=BABYLON;
  B.Effect.ShadersStore[name+"VertexShader"]=[
    "precision highp float;",
    "attribute vec3 position; attribute vec2 uv;",
    "#include<instancesDeclaration>",
    "uniform mat4 viewProjection; uniform float uTime;",
    "varying vec2 vUv; varying float vRand; varying float vDist;",
    "varying vec3 vWorld;",
    "void main(){",
    " #include<instancesVertex>",
    " vec4 wp=finalWorld*vec4(position,1.0);",
    " float sway=sin(uTime*1.9+wp.x*0.38+wp.z*0.30)*0.085*uv.y;",
    " wp.x+=sway; wp.z+=sway*0.55;",
    " vUv=uv; vWorld=wp.xyz;",
    " vRand=fract(sin(dot(floor(wp.xz*7.0),vec2(12.9898,78.233)))*43758.5453);",
    " vec4 clip=viewProjection*wp;",
    " vDist=clip.w;",
    " gl_Position=clip;",
    "}"
  ].join("\n");
  B.Effect.ShadersStore[name+"FragmentShader"]=[
    "precision highp float;",
    "varying vec2 vUv; varying float vRand; varying float vDist;",
    "varying vec3 vWorld;",
    "uniform vec3 uFogColor; uniform float uFogDensity;",
    "uniform float uLight; uniform vec3 uTint;",
    extraUniforms||"",
    "void main(){",
    fragBody,
    " float fogF=1.0-exp(-uFogDensity*uFogDensity*vDist*vDist);",
    " col=mix(col,uFogColor,clamp(fogF,0.0,1.0));",
    " gl_FragColor=vec4(col,alpha);",
    "}"
  ].join("\n");
  var mat=new B.ShaderMaterial(name,G.scene,{vertex:name,fragment:name},
    {attributes:["position","uv","world0","world1","world2","world3"],
     uniforms:["viewProjection","uTime","uFogColor","uFogDensity",
       "uLight","uTint","uTex"],
     defines:["INSTANCES","THIN_INSTANCES"],
     needAlphaBlending:false});
  mat.backFaceCulling=false;
  mat.setFloat("uTime",0);
  mat.setColor3("uFogColor",new B.Color3(.8,.87,.96));
  mat.setFloat("uFogDensity",.0048);
  mat.setFloat("uLight",1);
  mat.setColor3("uTint",new B.Color3(1,1,1));
  (G.gfxFieldMats=G.gfxFieldMats||[]).push(mat);
  return mat;
}
/* geometría de hierba: 3 triángulos cruzados afilados, uv.y = altura */
function gfxBladeGeo(G,w,h){
  var B=BABYLON, pos=[],uv=[],idx=[];
  for(var k=0;k<3;k++){
    var a=k*Math.PI/3, dx=Math.cos(a)*w, dz=Math.sin(a)*w, base=k*3;
    pos.push(-dx,0,-dz, dx,0,dz, dx*.18,h,dz*.18);
    uv.push(0,0, 1,0, .5,1);
    idx.push(base,base+1,base+2);
  }
  var mesh=new B.Mesh("gfxBlade",G.scene);
  var vd=new B.VertexData();
  vd.positions=pos; vd.uvs=uv; vd.indices=idx;
  var n=[]; for(var i=0;i<9;i++)n.push(0,1,0);
  vd.normals=n;
  vd.applyToMesh(mesh);
  return mesh;
}
function gfxCrossGeo(G,w,h){
  var B=BABYLON, pos=[],uv=[],idx=[];
  for(var k=0;k<2;k++){
    var a=k*Math.PI/2, dx=Math.cos(a)*w/2, dz=Math.sin(a)*w/2, base=k*4;
    pos.push(-dx,0,-dz, dx,0,dz, dx,h,dz, -dx,h,-dz);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(base,base+1,base+2, base,base+2,base+3);
  }
  var mesh=new B.Mesh("gfxCross",G.scene);
  var vd=new B.VertexData();
  vd.positions=pos; vd.uvs=uv; vd.indices=idx;
  var n=[]; for(var i=0;i<8;i++)n.push(0,1,0);
  vd.normals=n;
  vd.applyToMesh(mesh);
  return mesh;
}
function gfxScatter(G,mesh,count,area,rnd,scaleFn,accept){
  var B=BABYLON, mats=new Float32Array(count*16), placed=0, guard=0;
  var tmp=new B.Matrix(), q=new B.Quaternion(),
      pos=new B.Vector3(), sc=new B.Vector3();
  while(placed<count&&guard<count*5){
    guard++;
    var x=area[0]+rnd()*(area[2]-area[0]);
    var z=area[1]+rnd()*(area[3]-area[1]);
    if(accept&&!accept(x,z))continue;
    pos.set(x,ASTRA.groundHeight(x,z)-.02,z);
    B.Quaternion.RotationYawPitchRollToRef(rnd()*6.28,(rnd()-.5)*.22,0,q);
    var s=scaleFn(); sc.set(s,s*(0.8+rnd()*.65),s);
    B.Matrix.ComposeToRef(sc,q,pos,tmp);
    tmp.copyToArray(mats,placed*16); placed++;
  }
  mesh.thinInstanceSetBuffer("matrix",mats.subarray(0,placed*16),16);
  mesh.thinInstanceCount=placed;
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mesh.freezeWorldMatrix();
  G.densityCount=(G.densityCount||0)+placed;
  (G.densityMeshes=G.densityMeshes||[]).push(mesh);
  return placed;
}
ASTRA.gfxVegetation = function(G,rnd){
  var B=BABYLON, cfg=G.tierCfg;
  function accept(x,z){
    if(Math.abs(x)<2.5&&z>-48&&z<34)return false;      /* camino */
    if(z>-9.6&&z<-2.4)return false;                    /* río */
    if(Math.hypot(x-32,z+36)<12.4)return false;        /* lago */
    if(Math.abs(x)<13&&z<-17&&z>-43)return false;      /* plaza */
    return true;
  }
  /* hierba densa con degradado y variación por instancia */
  var grassMat=gfxFieldShader(G,"astraGrass",[
    " vec3 base=mix(vec3(0.10,0.24,0.07),vec3(0.16,0.32,0.09),vRand);",
    " vec3 tip=mix(vec3(0.54,0.80,0.30),vec3(0.74,0.88,0.40),vRand);",
    " vec3 col=mix(base,tip,pow(vUv.y,1.3))*uLight*uTint;",
    " float alpha=1.0;"
  ].join("\n"));
  var grass=gfxBladeGeo(G,.42,.86);
  grass.material=grassMat; grass.name="grassField";
  gfxScatter(G,grass,cfg.grass,[-36,-56,48,36],rnd,
    function(){return 1.0+rnd()*1.15;},
    function(x,z){ return accept(x,z)&&
      (rnd()<.22||Math.abs(x)<15||Math.hypot(x-32,z+36)<20); });
  /* flores: sprite canvas con pétalos, paleta por hash */
  var fTex=new B.DynamicTexture("flowerSpr",{width:64,height:64},G.scene,false);
  var fg=fTex.getContext(); fg.clearRect(0,0,64,64);
  fg.strokeStyle="#2e6b2e"; fg.lineWidth=4;
  fg.beginPath(); fg.moveTo(32,64); fg.quadraticCurveTo(28,44,32,30); fg.stroke();
  fg.fillStyle="#ffffff";
  for(var i=0;i<6;i++){
    var a=i*Math.PI/3;
    fg.beginPath();
    fg.ellipse(32+Math.cos(a)*11,24+Math.sin(a)*11,9,6,a,0,7); fg.fill();
  }
  fg.fillStyle="#ffd23c";
  fg.beginPath(); fg.arc(32,24,6,0,7); fg.fill();
  fTex.update(); fTex.hasAlpha=true;
  var flowerMat=gfxFieldShader(G,"astraFlower",[
    " vec4 tex=texture2D(uTex,vUv);",
    " if(tex.a<0.45)discard;",
    " vec3 petal=vRand<0.45?vec3(1.0,0.62,0.78)",
    "   :vRand<0.72?vec3(1.0,0.92,0.96)",
    "   :vRand<0.88?vec3(0.78,0.62,1.0):vec3(1.0,0.82,0.35);",
    " vec3 col=tex.rgb*mix(vec3(1.0),petal,step(0.55,tex.r)*step(0.55,tex.g));",
    " col*=uLight*uTint;",
    " float alpha=1.0;"
  ].join("\n"),"uniform sampler2D uTex;");
  flowerMat.setTexture("uTex",fTex);
  var flowers=gfxCrossGeo(G,.58,.66);
  flowers.material=flowerMat; flowers.name="flowerField";
  gfxScatter(G,flowers,cfg.flowers,[-32,-50,44,32],rnd,
    function(){return .9+rnd()*.9;},
    function(x,z){ return accept(x,z)&&(rnd()<.4||Math.abs(x)<18); });
  /* helechos junto al río, lago y arboledas */
  var fernTex=new B.DynamicTexture("fernSpr",{width:128,height:128},G.scene,false);
  var ng=fernTex.getContext(); ng.clearRect(0,0,128,128);
  for(var f=0;f<7;f++){
    var fa=-1.1+f*.37, fx=64+Math.sin(fa)*52, fy=128-Math.cos(fa)*104;
    ng.strokeStyle=f%2?"#2f7a34":"#3f9142"; ng.lineWidth=5;
    ng.beginPath(); ng.moveTo(64,128);
    ng.quadraticCurveTo(64+Math.sin(fa)*30,128-Math.cos(fa)*62,fx,fy); ng.stroke();
    ng.lineWidth=3;
    for(var s2=1;s2<7;s2++){
      var t=s2/7, px=64+Math.sin(fa)*52*t, py=128-Math.cos(fa)*104*t;
      ng.beginPath(); ng.moveTo(px,py);
      ng.lineTo(px-13*(1-t),py-6); ng.moveTo(px,py);
      ng.lineTo(px+13*(1-t),py-6); ng.stroke();
    }
  }
  fernTex.update(); fernTex.hasAlpha=true;
  var fernMat=gfxFieldShader(G,"astraFern",[
    " vec4 tex=texture2D(uTex,vUv);",
    " if(tex.a<0.4)discard;",
    " vec3 col=tex.rgb*(0.75+0.45*vUv.y)*uLight*uTint;",
    " float alpha=1.0;"
  ].join("\n"),"uniform sampler2D uTex;");
  fernMat.setTexture("uTex",fernTex);
  var ferns=gfxCrossGeo(G,1.25,1.0);
  ferns.material=fernMat; ferns.name="fernField";
  gfxScatter(G,ferns,Math.round(340*cfg.density),[-40,-58,52,36],rnd,
    function(){return .5+rnd()*.55;},
    function(x,z){
      if(!accept(x,z))return false;
      var nearRiver=Math.abs(z+6)<7, nearLake=Math.hypot(x-32,z+36)<19;
      return nearRiver||nearLake||rnd()<.3;
    });
};

/* ---------- sombras de contacto blob (estáticas + actores) ---------- */
function gfxBlobTexture(G){
  if(G.blobTex)return G.blobTex;
  var B=BABYLON;
  var t=new B.DynamicTexture("blob",{width:128,height:128},G.scene,false);
  var g=t.getContext();
  var gr=g.createRadialGradient(64,64,4,64,64,62);
  gr.addColorStop(0,"rgba(8,12,10,0.46)");
  gr.addColorStop(.55,"rgba(8,12,10,0.24)");
  gr.addColorStop(1,"rgba(8,12,10,0)");
  g.fillStyle=gr; g.fillRect(0,0,128,128); t.update(); t.hasAlpha=true;
  G.blobTex=t; return t;
}
ASTRA.gfxBlobMaterial = function(G){
  if(G.blobMat)return G.blobMat;
  var B=BABYLON, m=new B.StandardMaterial("blobM",G.scene);
  m.diffuseTexture=gfxBlobTexture(G);
  m.diffuseColor=new B.Color3(0,0,0);
  m.emissiveColor=new B.Color3(0,0,0);
  m.disableLighting=true; m.backFaceCulling=false;
  m.alpha=1; m.useAlphaFromDiffuseTexture=true;
  m.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
  m.zOffset=-2;
  G.blobMat=m; return m;
};
/* blobs estáticos recogidos en place(): 1 draw call total */
ASTRA.gfxBuildStaticBlobs = function(G){
  var B=BABYLON, pts=G.blobPts||[];
  if(!pts.length)return;
  if(G.staticBlobs){ G.staticBlobs.dispose(); G.staticBlobs=null; }
  var disc=B.MeshBuilder.CreateDisc("staticBlobs",
    {radius:1,tessellation:20},G.scene);
  disc.rotation.x=Math.PI/2;
  disc.material=ASTRA.gfxBlobMaterial(G);
  disc.isPickable=false; disc.receiveShadows=false;
  var mats=new Float32Array(pts.length*16);
  var tmp=new B.Matrix(), q=B.Quaternion.RotationAxis(
        new B.Vector3(1,0,0),Math.PI/2),
      pos=new B.Vector3(), sc=new B.Vector3();
  pts.forEach(function(p,i){
    pos.set(p[0],ASTRA.groundHeight(p[0],p[1])+.03,p[1]);
    sc.set(p[2],p[2],1);
    B.Matrix.ComposeToRef(sc,q,pos,tmp);
    tmp.copyToArray(mats,i*16);
  });
  disc.thinInstanceSetBuffer("matrix",mats,16);
  disc.thinInstanceCount=pts.length;
  disc.freezeWorldMatrix();
  G.staticBlobs=disc;
  (G.densityMeshes=G.densityMeshes||[]).push(disc);
};
/* blobs dinámicos de actores: jugador, enemigos, NPC, Kitsu (1 call) */
ASTRA.gfxActorBlobs = function(G){
  var B=BABYLON;
  if(!G.actorBlobs){
    var disc=B.MeshBuilder.CreateDisc("actorBlobs",
      {radius:1,tessellation:18},G.scene);
    disc.rotation.x=Math.PI/2;
    disc.material=ASTRA.gfxBlobMaterial(G);
    disc.isPickable=false;
    disc.thinInstanceSetBuffer("matrix",new Float32Array(64*16),16);
    G.actorBlobs=disc;
  }
  var pts=[[G.state.pos.x,G.state.pos.z,.62]];
  G.enemies.forEach(function(e){
    if(e.alive&&e.actor.node.isEnabled()){
      var p=e.actor.node.position;
      pts.push([p.x,p.z,e.def.boss?1.5:.72]);
    }
  });
  G.npcs.forEach(function(n){ pts.push([n.x,n.z,.58]); });
  if(G.kitsu)pts.push([G.kitsu.node.position.x,G.kitsu.node.position.z,.45]);
  if(G.kaede&&G.kaede.node.isEnabled())
    pts.push([G.kaede.node.position.x,G.kaede.node.position.z,.58]);
  pts=pts.slice(0,64);
  var mats=new Float32Array(pts.length*16);
  var tmp=new B.Matrix(), q=B.Quaternion.RotationAxis(
        new B.Vector3(1,0,0),Math.PI/2),
      pos=new B.Vector3(), sc=new B.Vector3();
  pts.forEach(function(p,i){
    var y=ASTRA.groundHeight(p[0],p[1]);
    if(G.state.pos.z<-80)y=0;
    pos.set(p[0],y+.035,p[1]);
    sc.set(p[2],p[2],1);
    B.Matrix.ComposeToRef(sc,q,pos,tmp);
    tmp.copyToArray(mats,i*16);
  });
  G.actorBlobs.thinInstanceSetBuffer("matrix",mats,16);
  G.actorBlobs.thinInstanceCount=pts.length;
};

/* ---------- copa sakura volumétrica + decals de pétalos ---------- */
ASTRA.gfxCanopy = function(G,x,z,h,scale,rnd){
  var B=BABYLON;
  if(!G.canopyMat){
    var m=new B.PBRMaterial("canopyM",G.scene);
    m.albedoColor=new B.Color3(.96,.62,.78);
    m.roughness=1; m.metallic=0;
    m.emissiveColor=new B.Color3(.16,.045,.08); /* SSS falso rosado */
    m.environmentIntensity=.8;
    G.canopyMat=m;
    G.canopyMat2=new B.PBRMaterial("canopyM2",G.scene);
    G.canopyMat2.albedoColor=new B.Color3(.99,.74,.86);
    G.canopyMat2.roughness=1; G.canopyMat2.metallic=0;
    G.canopyMat2.emissiveColor=new B.Color3(.18,.06,.09);
    G.canopyMat2.environmentIntensity=.8;
  }
  var roots=G.staticRoots=G.staticRoots||[];
  var cy=h*scale*.80;
  var n=6;
  for(var i=0;i<n;i++){
    var a=i/n*Math.PI*2+rnd(), r=(i===0?0:1.15+rnd()*.8)*scale;
    var blob=B.MeshBuilder.CreateIcoSphere("canopy",
      {radius:(1.15+rnd()*.65)*scale,subdivisions:1,flat:true},G.scene);
    blob.position.set(x+Math.cos(a)*r,cy+(rnd()-.5)*1.1*scale+(i===0?.55*scale:0),
      z+Math.sin(a)*r);
    blob.scaling.y=.72;
    blob.rotation.set(rnd()*3,rnd()*3,rnd()*3);
    blob.material=i%2?G.canopyMat:G.canopyMat2;
    blob.isPickable=false; blob.receiveShadows=true;
    blob.metadata={cast:false};
    var wrap=new B.TransformNode("canopyW",G.scene);
    blob.parent=wrap; wrap.metadata={cast:false,cellKey:"canopy"};
    roots.push(wrap);
  }
  /* alfombra de pétalos bajo el árbol (decal fusionado) */
  ASTRA.gfxDecal(G,x,z,2.6*scale,"petal");
};
ASTRA.gfxDecal = function(G,x,z,r,kind){
  var B=BABYLON;
  if(!G.decalMats){
    G.decalMats={};
    function make(name,draw){
      var t=new B.DynamicTexture(name,{width:128,height:128},G.scene,false);
      var g=t.getContext(); draw(g); t.update(); t.hasAlpha=true;
      var m=new B.StandardMaterial(name+"M",G.scene);
      m.diffuseTexture=t; m.disableLighting=true;
      m.useAlphaFromDiffuseTexture=true;
      m.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
      m.backFaceCulling=false; m.zOffset=-1;
      G.decalMats[name]=m;
    }
    make("petal",function(g){
      for(var i=0;i<260;i++){
        var a=Math.random()*6.28, d=Math.pow(Math.random(),.6)*58;
        g.fillStyle="rgba(255,"+(150+Math.random()*60|0)+","+
          (185+Math.random()*45|0)+","+(.35+Math.random()*.5)+")";
        g.beginPath();
        g.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,
          2.4+Math.random()*3,1.4+Math.random()*2,a,0,7);
        g.fill();
      }
    });
    make("dirt",function(g){
      for(var i=0;i<200;i++){
        var a=Math.random()*6.28, d=Math.pow(Math.random(),.55)*58;
        g.fillStyle="rgba("+(88+Math.random()*40|0)+","+
          (66+Math.random()*28|0)+",40,"+(.16+Math.random()*.30)+")";
        g.beginPath();
        g.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,
          4+Math.random()*9,3+Math.random()*6,a,0,7);
        g.fill();
      }
    });
    make("leaf",function(g){
      for(var i=0;i<220;i++){
        var a=Math.random()*6.28, d=Math.pow(Math.random(),.6)*58;
        g.fillStyle="rgba("+(52+Math.random()*50|0)+","+
          (105+Math.random()*55|0)+",44,"+(.14+Math.random()*.26)+")";
        g.beginPath();
        g.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,
          2.6+Math.random()*3.4,1.3+Math.random()*1.8,a,0,7);
        g.fill();
      }
    });
  }
  var disc=B.MeshBuilder.CreateDisc("decal_"+kind,
    {radius:r,tessellation:22},G.scene);
  disc.rotation.x=Math.PI/2;
  disc.rotation.z=Math.random()*6.28;
  disc.position.set(x,ASTRA.groundHeight(x,z)+.028,z);
  disc.material=G.decalMats[kind];
  disc.isPickable=false;
  var wrap=new B.TransformNode("decalW",G.scene);
  disc.parent=wrap; wrap.metadata={cast:false,cellKey:"decal"};
  (G.staticRoots=G.staticRoots||[]).push(wrap);
};

/* ---------- niebla por capas: planos suaves sobre río/lago ---------- */
ASTRA.gfxFogPlanes = function(G){
  var B=BABYLON;
  var t=new B.DynamicTexture("fogSpr",{width:256,height:64},G.scene,false);
  var g=t.getContext();
  for(var i=0;i<46;i++){
    var x=Math.random()*256, y=18+Math.random()*30, r=22+Math.random()*44;
    var gr=g.createRadialGradient(x,y,2,x,y,r);
    gr.addColorStop(0,"rgba(235,242,252,0.20)");
    gr.addColorStop(1,"rgba(235,242,252,0)");
    g.fillStyle=gr;
    g.beginPath(); g.ellipse(x,y,r,r*.34,0,0,7); g.fill();
  }
  t.update(); t.hasAlpha=true;
  var m=new B.StandardMaterial("fogPlaneM",G.scene);
  m.diffuseTexture=t; m.disableLighting=true;
  m.useAlphaFromDiffuseTexture=true;
  m.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
  m.backFaceCulling=false; m.alpha=.5;
  m.fogEnabled=false;
  G.fogPlaneMat=m;
  G.fogPlanes=[];
  var fogMeshes=[];
  [[0,.75,-6,64,7,0],[32,.8,-36,30,8,.6],[32,.65,-36,24,6,2.2],
   [-14,.6,-24,30,6,1.1],[10,.6,-46,34,6,.3]].forEach(function(p){
    var plane=B.MeshBuilder.CreatePlane("fogPlane",
      {width:p[3],height:p[4]},G.scene);
    plane.position.set(p[0],p[1],p[2]);
    plane.rotation.y=p[5];
    plane.material=m; plane.isPickable=false;
    fogMeshes.push(plane);
  });
  try{
    var mergedFog=B.Mesh.MergeMeshes(fogMeshes,true,true,undefined,false,false);
    if(mergedFog){ mergedFog.material=m; mergedFog.isPickable=false;
      G.fogPlanes=[mergedFog]; }
    else G.fogPlanes=fogMeshes;
  }catch(e){ G.fogPlanes=fogMeshes; }
};

/* ---------- pájaros (1 call, matrices por frame) ---------- */
ASTRA.gfxBirds = function(G){
  var B=BABYLON;
  var pos=[-.5,0,0, 0,.12,0, 0,0,.16,  .5,0,0, 0,.12,0, 0,0,.16];
  var mesh=new B.Mesh("birds",G.scene);
  var vd=new B.VertexData();
  vd.positions=pos; vd.indices=[0,1,2, 3,5,4];
  vd.normals=[0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0];
  vd.uvs=[0,0,.5,1,.5,0, 1,0,.5,1,.5,0];
  vd.applyToMesh(mesh);
  var m=new B.StandardMaterial("birdM",G.scene);
  m.diffuseColor=new B.Color3(.16,.20,.30);
  m.emissiveColor=new B.Color3(.05,.06,.10);
  m.disableLighting=true; m.backFaceCulling=false;
  mesh.material=m; mesh.isPickable=false;
  mesh.thinInstanceSetBuffer("matrix",new Float32Array(14*16),16);
  G.birds=mesh;
};
ASTRA.gfxBirdsTick = function(G,t){
  if(!G.birds)return;
  var B=BABYLON, mats=new Float32Array(14*16);
  var tmp=new B.Matrix(), q=new B.Quaternion(),
      pos=new B.Vector3(), sc=new B.Vector3(1.6,1.6,1.6);
  for(var i=0;i<14;i++){
    var a=t*.045+i*.55, r=52+(i%4)*7;
    pos.set(Math.cos(a)*r,26+Math.sin(t*.7+i)*2.2+(i%3)*2.4,
      -18+Math.sin(a)*r*.8);
    B.Quaternion.RotationYawPitchRollToRef(-a,0,Math.sin(t*7+i*1.7)*.55,q);
    B.Matrix.ComposeToRef(sc,q,pos,tmp);
    tmp.copyToArray(mats,i*16);
  }
  G.birds.thinInstanceSetBuffer("matrix",mats,16);
  G.birds.thinInstanceCount=14;
  G.birds.setEnabled(!G.isNight&&G.state.pos.z>-80);
};

/* ---------- rim light anime + pulido de materiales de personaje ---------- */
ASTRA.gfxRim = function(G){
  var B=BABYLON;
  if(G.rimLight)return G.rimLight;
  var rim=new B.DirectionalLight("rim",new B.Vector3(.55,-.35,.8),G.scene);
  rim.intensity=1.15;
  rim.diffuse=new B.Color3(.72,.86,1);
  rim.specular=new B.Color3(.9,.95,1);
  rim.includedOnlyMeshes=[];
  G.rimLight=rim;
  return rim;
};
ASTRA.gfxPolishActor = function(G,meshes,warm){
  var B=BABYLON, rim=ASTRA.gfxRim(G);
  (meshes||[]).forEach(function(m){
    if(!m.material||!m.getTotalVertices||m.getTotalVertices()===0)return;
    if(rim.includedOnlyMeshes.indexOf(m)<0)rim.includedOnlyMeshes.push(m);
    var mat=m.material, n=(mat.name||"").toLowerCase();
    if(mat.environmentIntensity!==undefined)mat.environmentIntensity=.85;
    if(mat.roughness!==undefined&&mat.roughness<.32)mat.roughness=.32;
    /* SSS falso: emisivo cálido sutil en piel/pelo */
    if(mat.emissiveColor&&(n.indexOf("skin")>=0||n.indexOf("face")>=0||
       n.indexOf("body")>=0)){
      mat.emissiveColor=new B.Color3(.10,.045,.03).scale(warm||1);
    }else if(mat.emissiveColor&&(n.indexOf("hair")>=0)){
      mat.emissiveColor=new B.Color3(.045,.035,.07).scale(warm||1);
    }
  });
};

/* ---------- partículas de impacto compartidas ---------- */
ASTRA.gfxImpact = function(G,pos,color,count,power){
  var B=BABYLON;
  if(!G.impactPs){
    var t=new B.DynamicTexture("spark",{width:32,height:32},G.scene,false);
    var g=t.getContext();
    var gr=g.createRadialGradient(16,16,1,16,16,15);
    gr.addColorStop(0,"rgba(255,255,255,1)");
    gr.addColorStop(.4,"rgba(255,255,255,.75)");
    gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr; g.fillRect(0,0,32,32); t.update(); t.hasAlpha=true;
    var ps=new B.ParticleSystem("impact",420,G.scene);
    ps.particleTexture=t;
    ps.emitter=new B.Vector3(0,-50,0);
    ps.minEmitBox=new B.Vector3(-.15,-.15,-.15);
    ps.maxEmitBox=new B.Vector3(.15,.15,.15);
    ps.minSize=.07; ps.maxSize=.2;
    ps.minLifeTime=.22; ps.maxLifeTime=.5;
    ps.emitRate=0; ps.manualEmitCount=0;
    ps.direction1=new B.Vector3(-1,-.25,-1);
    ps.direction2=new B.Vector3(1,1,1);
    ps.minEmitPower=2.2; ps.maxEmitPower=5.2;
    ps.gravity=new B.Vector3(0,-7,0);
    ps.blendMode=B.ParticleSystem.BLENDMODE_ADD;
    ps.start();
    G.impactPs=ps;
  }
  var ps2=G.impactPs;
  ps2.emitter.copyFrom(pos);
  var c=color||new B.Color3(1,.75,.45);
  ps2.color1=new B.Color4(c.r*1.6,c.g*1.6,c.b*1.6,1);
  ps2.color2=new B.Color4(c.r,c.g,c.b,.55);
  ps2.minEmitPower=2.2*(power||1); ps2.maxEmitPower=5.4*(power||1);
  ps2.manualEmitCount=count||16;
};

/* ---------- tick gráfico por frame (lo llama ambienceTick) ---------- */
ASTRA.gfxTick = function(G,dt,t){
  ASTRA.gfx.time=t;
  if(G.skyMat)G.skyMat.setFloat("uTime",t);
  (G.gfxFieldMats||[]).forEach(function(m){
    m.setFloat("uTime",t);
    m.setColor3("uFogColor",G.scene.fogColor);
    m.setFloat("uFogDensity",G.scene.fogDensity);
    m.setFloat("uLight",G.gfxLight!==undefined?G.gfxLight:1);
  });
  /* agua: scroll del bump = corriente */
  (G.waterBumps||[]).forEach(function(b,i){
    b.uOffset=(t*.016*(i?-.7:1))%1;
    b.vOffset=(t*.011)%1;
  });
  if(G.foamMats)G.foamMats.forEach(function(m,i){
    m.alpha=.34+.20*Math.sin(t*1.7+i*2.1);
  });
  ASTRA.gfxBirdsTick(G,t);
  ASTRA.gfxActorBlobs(G);
};
