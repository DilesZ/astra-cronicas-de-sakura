"use strict";
/* Salto AAA Babylon (2026-12-28, local sin publicar): relieve real con
   heightmap integrado en groundHeight, cascadas con flujo shader+espuma+
   niebla, reflejo MirrorTexture/probe solo M2/D2 (fallback falso en M1),
   landmarks lejanos fusionados (pagoda, torii gigante, cordillera nevada),
   god rays aditivos, niebla volumetrica por capas, AO de base fusionado,
   paletas cinematograficas, IK de pies aproximado, lean/anticipacion/
   squash, spring de pelo/sombrero, expresiones por morphs si existen,
   particulas GPU de ambiente, trail de katana, anillos de impacto,
   distorsion de Trigger (M2/D2) y camara de combate con shake direccional.
   Presupuesto: todo fusionado/instanciado, sin luces nuevas, sin casters
   nuevos; watchdog apaga lo caro por etapas. Ver salto.md. */
ASTRA.salto = { built:false, stage:-1, morphs:null, hairVel:[], lean:0,
  pitch:0, squash:1, camSide:0, shakeT:0, shakeX:0, shakeY:0, shakePow:0,
  blinkT:2.4, distortAmt:0, mirrorTried:false, lastAttackCount:0,
  prevHeading:null, prevVy:0, wasGrounded:true, rings:[] };

/* ================= relieve: heightmap analitico ================= */
function saltoSmooth(a,b,x){
  var t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t);
}
function saltoMask(x,z){
  /* 0 = zona jugable plana (camino/plaza/rio/lago/templo), 1 = relieve */
  var m=1;
  if(z>-54&&z<38) m=Math.min(m,saltoSmooth(3.6,8,Math.abs(x)));       /* camino N-S */
  if(x>-4&&x<34) m=Math.min(m,saltoSmooth(2.6,6,Math.abs(z+34)));     /* camino al lago */
  if(Math.abs(x)<16&&z>-46&&z<-14) m=Math.min(m,saltoSmooth(0,1,
    Math.min(16-Math.abs(x),Math.min(z+46,-14-z))/4));                 /* plaza/aldea */
  if(x>15&&x<49&&z>-68&&z<-42) m=Math.min(m,saltoSmooth(0,1,
    Math.min(x-15,Math.min(49-x,Math.min(z+68,-42-z)))/4));           /* templo */
  m=Math.min(m,saltoSmooth(12.6,17,Math.hypot(x-32,z+36)));           /* lago */
  m=Math.min(m,saltoSmooth(4.4,8,Math.abs(z+6)));                     /* rio */
  if(z<-80) m=0;                                                       /* mazmorra */
  return Math.max(0,Math.min(1,m));
}
var SALTO_BUMPS=[[-20,14,9,1.45],[-27,-14,10,1.7],[18,23,10,1.3],
  [25,1,8,1.05],[-14,31,9,1.0],[40,-19,9,1.45],[-31,-35,10,1.9],
  [-19,-53,10,1.6],[13,-58,9,1.2],[-38,24,11,1.8],[38,30,11,1.5],
  [-36,-50,10,1.9],[6,34,10,.85]];
ASTRA.saltoHeight = function(x,z){
  if(z<-80) return 0;
  var m=saltoMask(x,z), h=0;
  if(m>0.001){
    for(var i=0;i<SALTO_BUMPS.length;i++){
      var b=SALTO_BUMPS[i], dx=x-b[0], dz=z-b[1];
      h+=b[3]*Math.exp(-(dx*dx+dz*dz)/(b[2]*b[2]));
    }
    h+=(Math.sin(x*.16+z*.11)*.5+Math.sin(x*.05-z*.07)*.5)*.22;
    h*=m;
  }
  /* paredes del valle: acantilados en los bordes del mundo jugable */
  var edge=Math.max(
    Math.max(0,(-40-x)/17), Math.max(0,(x-48)/17),
    Math.max(0,(z-34)/15), z>-80?Math.max(0,(-63-z)/15):0);
  if(edge>0){
    var ridge=Math.sin(x*.35+z*.22)*.5+Math.sin(x*.13-z*.31)*.5;
    h+=Math.pow(edge,1.55)*17+ridge*Math.min(1,edge)*2.6;
  }
  /* orillas del rio ligeramente elevadas fuera del cauce */
  var rd=Math.abs(z+6);
  if(rd>3.4&&rd<6.5&&Math.abs(x)>3) h+=.16*Math.sin((rd-3.4)/3.1*Math.PI);
  return h;
};

/* ================= utilidades de fusion ================= */
function saltoColored(mesh,hex){
  var c=BABYLON.Color3.FromHexString(hex);
  var n=mesh.getTotalVertices(), cols=new Float32Array(n*4);
  for(var i=0;i<n;i++){ cols[i*4]=c.r; cols[i*4+1]=c.g; cols[i*4+2]=c.b; cols[i*4+3]=1; }
  mesh.setVerticesData(BABYLON.VertexBuffer.ColorKind,cols);
  return mesh;
}
function saltoMerge(G,meshes,mat,name){
  if(!meshes.length) return null;
  var merged=null;
  try{ merged=BABYLON.Mesh.MergeMeshes(meshes,true,true,undefined,false,false); }
  catch(e){ G.errors.push("salto merge "+name+": "+e.message); }
  if(!merged){ meshes.forEach(function(m){ m.dispose(); }); return null; }
  merged.name=name; merged.material=mat; merged.isPickable=false;
  merged.useVertexColors=true; merged.freezeWorldMatrix();
  return merged;
}
function saltoShader(G,name,frag,uniforms,additive){
  var B=BABYLON;
  B.Effect.ShadersStore[name+"VertexShader"]=[
    "precision highp float;",
    "attribute vec3 position; attribute vec2 uv;",
    "uniform mat4 worldViewProjection;",
    "varying vec2 vUv; varying vec3 vWorld;",
    "uniform mat4 world;",
    "void main(){ vUv=uv;",
    " vec4 wp=world*vec4(position,1.0); vWorld=wp.xyz;",
    " gl_Position=worldViewProjection*vec4(position,1.0); }"
  ].join("\n");
  B.Effect.ShadersStore[name+"FragmentShader"]=[
    "precision highp float;",
    "varying vec2 vUv; varying vec3 vWorld;",
    "uniform float uTime; uniform float uAlpha; uniform vec3 uColor;",
    "uniform vec3 uFogColor; uniform float uFogDensity;",
    "uniform vec3 cameraPosition;",
    "float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }",
    "float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);",
    " return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),",
    "   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }",
    "float fbm(vec2 p){ float v=0.0,a=.55;",
    " for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.07+vec2(13.7,7.9); a*=.5; }",
    " return v; }",
    "void main(){",
    frag,
    " float dist=length(vWorld-cameraPosition);",
    " float fogF=1.0-exp(-uFogDensity*uFogDensity*dist*dist);",
    " col=mix(col,uFogColor,clamp(fogF,0.0,1.0)*0.85);",
    " gl_FragColor=vec4(col,alpha*uAlpha);",
    "}"
  ].join("\n");
  var mat=new B.ShaderMaterial(name,G.scene,{vertex:name,fragment:name},
    {attributes:["position","uv"],
     uniforms:["worldViewProjection","world","uTime","uAlpha","uColor",
       "uFogColor","uFogDensity","cameraPosition"].concat(uniforms||[]),
     needAlphaBlending:true});
  mat.backFaceCulling=false; mat.disableDepthWrite=true;
  if(additive) mat.alphaMode=B.Engine.ALPHA_ADD;
  mat.setFloat("uTime",0); mat.setFloat("uAlpha",1);
  mat.setColor3("uColor",new B.Color3(1,1,1));
  mat.setColor3("uFogColor",new B.Color3(.8,.87,.96));
  mat.setFloat("uFogDensity",.0048);
  (G.saltoMats=G.saltoMats||[]).push(mat);
  return mat;
}

/* ================= construccion (hook en buildEnvironment) ================= */
ASTRA.saltoBuild = function(G){
  if(ASTRA.salto.built) return;
  ASTRA.salto.built=true;
  var B=BABYLON, scene=G.scene, S=ASTRA.salto;
  G.saltoMeshes=[]; /* {mesh,cx,cz,dist,kind} para culling/watchdog */
  function reg(mesh,cx,cz,dist,kind){
    if(mesh) G.saltoMeshes.push({mesh:mesh,cx:cx,cz:cz,dist:dist,kind:kind});
    return mesh;
  }
  G.saltoInfo={terrain:false,waterfall:false,landmarks:0,godrays:false,
    fogLayers:false,aoBase:false,mirror:false,probe:false,
    gpuParticles:false,trail:false,distortion:false,morphs:null,
    footIK:true,lean:true};

  /* ---- terreno heightmap (sustituye al suelo plano, 1 call) ---- */
  try{
    var old=scene.getMeshByName("ground");
    var terr=B.MeshBuilder.CreateGround("saltoTerrain",
      {width:196,height:214,subdivisionsX:78,subdivisionsY:86},scene);
    terr.position.z=-18;
    var pos=terr.getVerticesData(B.VertexBuffer.PositionKind);
    var idx=terr.getIndices();
    var cols=new Float32Array(pos.length/3*4);
    function noise2(x,z){ return Math.sin(x*.11+z*.07)*.5+
      Math.sin(x*.031-z*.043)*.35+Math.sin((x+z)*.19)*.15; }
    for(var i=0,j=0;i<pos.length;i+=3,j+=4){
      var x=pos[i], z=pos[i+2]-18, h=ASTRA.saltoHeight(x,z);
      pos[i+1]=h;
      var hx=ASTRA.saltoHeight(x+1.4,z)-h, hz=ASTRA.saltoHeight(x,z+1.4)-h;
      var slope=Math.min(1,Math.hypot(hx,hz)/1.1);
      var n=noise2(x,z), r=1,g=1,b=1;
      var dry=Math.max(0,n-.25); r+=dry*.35; g+=dry*.12; b-=dry*.30;
      var lush=Math.max(0,-n-.3); r-=lush*.25; g+=lush*.08; b-=lush*.18;
      if(Math.abs(x)<4.2&&z>-50&&z<36){
        var f=(1-Math.abs(x)/4.2)*.55;
        r=r*(1-f)+.78*f; g=g*(1-f)+.64*f; b=b*(1-f)+.42*f;
      }
      var wet=Math.max(Math.abs(z+6)<4.6?(1-Math.abs(z+6)/4.6):0,
        Math.abs(Math.hypot(x-32,z+36)-11.6)<2.6?
          1-Math.abs(Math.hypot(x-32,z+36)-11.6)/2.6:0);
      if(wet>0){ var wf=wet*.6;
        r=r*(1-wf)+.42*wf; g=g*(1-wf)+.40*wf; b=b*(1-wf)+.30*wf; }
      /* roca en pendiente/altura, nieve arriba */
      var rock=Math.max(saltoSmooth(.35,.85,slope),saltoSmooth(2.4,6,h)*.8);
      if(rock>0){ r=r*(1-rock)+.52*rock; g=g*(1-rock)+.50*rock; b=b*(1-rock)+.52*rock; }
      var snow=saltoSmooth(8.5,13,h)*(1-slope*.55);
      if(snow>0){ r=r*(1-snow)+.98*snow; g=g*(1-snow)+.99*snow; b=b*(1-snow)+1.0*snow; }
      cols[j]=r; cols[j+1]=g; cols[j+2]=b; cols[j+3]=1;
    }
    var normals=[];
    B.VertexData.ComputeNormals(pos,idx,normals);
    terr.setVerticesData(B.VertexBuffer.PositionKind,pos);
    terr.setVerticesData(B.VertexBuffer.NormalKind,normals);
    terr.setVerticesData(B.VertexBuffer.ColorKind,cols);
    terr.useVertexColors=true;
    var tMat=new B.PBRMaterial("saltoGrass",scene);
    var gTex=ASTRA.tex(G,"tex-hierba.jpg");
    gTex.uScale=gTex.vScale=46; tMat.albedoTexture=gTex;
    tMat.albedoColor=new B.Color3(1.28,1.42,1.16);
    tMat.roughness=1; tMat.metallic=0; tMat.environmentIntensity=.62;
    terr.material=tMat; terr.receiveShadows=true; terr.isPickable=false;
    terr.freezeWorldMatrix();
    if(old) old.setEnabled(false);
    G.saltoTerrain=terr; G.saltoInfo.terrain=true;
    reg(terr,0,-18,1e9,"terrain");
  }catch(e){ G.errors.push("salto terreno: "+e.message); }

  /* ---- cascadas este/oeste: acantilado fusionado + flujo shader ---- */
  try{
    var rockMat=ASTRA.gfxPBR(G,"saltoRock","pbr-roca",3,3,"#9a938a",1);
    var rocks=[];
    function cliff(cx,cz,dir,scale){
      var seed=cx*7+cz;
      for(var k=0;k<9;k++){
        var w=(3.2+((seed+k*37)%10)/10*3.4)*scale;
        var hgt=(6+((seed+k*53)%10)/10*6.5)*scale;
        var rock=B.MeshBuilder.CreateIcoSphere("saltoCliff",
          {radius:1,subdivisions:1,flat:true},scene);
        rock.scaling.set(w,hgt,w*.8);
        rock.position.set(cx+dir*(k%3)*2.2*scale,hgt*.32,
          cz+(k-4)*2.05*scale);
        rock.rotation.set(k*.7,k*1.3,k*.4);
        rocks.push(saltoColored(rock,k%2?"#8d8578":"#7c766b"));
      }
      /* repisa superior con verde */
      var lip=B.MeshBuilder.CreateBox("saltoLip",
        {width:7*scale,height:1.1*scale,depth:15*scale},scene);
      lip.position.set(cx+dir*3.4*scale,10.6*scale,cz);
      rocks.push(saltoColored(lip,"#5d7a4a"));
    }
    cliff(48.5,-6,1,1); cliff(-45.5,-6,-1,.78);
    reg(saltoMerge(G,rocks,rockMat,"saltoCliffs"),0,-6,1e9,"cliff");

    var fallMat=saltoShader(G,"astraFall",[
      " vec2 uv=vUv;",
      " float flow=fbm(vec2(uv.x*9.0,uv.y*3.2+uTime*1.55));",
      " float streak=fbm(vec2(uv.x*26.0,uv.y*1.4+uTime*2.3));",
      " float body=smoothstep(.34,.80,flow*.65+streak*.55);",
      " float edge=smoothstep(0.0,.16,uv.x)*smoothstep(1.0,.84,uv.x);",
      " float head=smoothstep(1.0,.93,uv.y);",
      " float foamBase=smoothstep(.20,0.0,uv.y)*",
      "   (.55+.45*sin(uTime*7.0+uv.x*40.0));",
      " vec3 col=mix(vec3(.42,.66,.88),vec3(.96,1.02,1.06),body);",
      " col+=vec3(.25)*foamBase;",
      " float alpha=edge*head*(.15+.50*body)+foamBase*.26;",
      " alpha*=smoothstep(0.0,.05+flow*.10,uv.y);",
      " col*=uColor;"
    ].join("\n"),[],false);
    fallMat.setColor3("uColor",new B.Color3(1,1,1));
    G.saltoFallMat=fallMat;
    var falls=[];
    function fallPlane(x,y,z,w,h,ry){
      var p=B.MeshBuilder.CreatePlane("saltoFall",{width:w,height:h},scene);
      p.position.set(x,y,z); p.rotation.y=ry; p.rotation.x=.06;
      falls.push(p);
    }
    fallPlane(45.6,5.1,-6,4.6,10.4,-Math.PI/2);
    fallPlane(46.3,5.4,-8.3,1.6,9.6,-Math.PI/2);
    fallPlane(46.3,5.4,-3.7,1.6,9.6,-Math.PI/2);
    fallPlane(-42.9,4.0,-6,4.2,8.0,Math.PI/2);
    var fallMesh=saltoMerge(G,falls,fallMat,"saltoFalls");
    if(fallMesh){ fallMesh.renderingGroupId=1; fallMesh.alphaIndex=20; }
    reg(fallMesh,0,-6,1e9,"waterfall");

    /* espuma en la base + estelas en el rio (shader, 1 call) */
    var foamMat=saltoShader(G,"astraFoam",[
      " vec2 c=vUv-.5; float d=length(c)*2.0;",
      " float n=fbm(vUv*14.0+vec2(uTime*.35,-uTime*.5));",
      " float ring=smoothstep(1.0,.55,d)*smoothstep(.05,.45,d);",
      " vec3 col=vec3(1.02,1.06,1.08)*uColor;",
      " float alpha=ring*smoothstep(.38,.75,n)*.85;"
    ].join("\n"),[],false);
    G.saltoFoamMat=foamMat;
    var foams=[];
    [[44.6,-6,4.2],[-42.2,-6,3.2],[40,-6,2.6],[-38,-6,2.0]].forEach(function(f){
      var disc=B.MeshBuilder.CreateDisc("saltoFoam",
        {radius:f[2],tessellation:28},scene);
      disc.rotation.x=Math.PI/2; disc.position.set(f[0],.10,f[1]);
      disc.scaling.set(1.35,1,1);
      foams.push(disc);
    });
    var foamMesh=saltoMerge(G,foams,foamMat,"saltoFoamMesh");
    if(foamMesh){ foamMesh.renderingGroupId=1; foamMesh.alphaIndex=15; }
    reg(foamMesh,0,-6,1e9,"waterfall");

    /* niebla de cascada: particulas suaves que suben */
    var mistTex=new B.DynamicTexture("saltoMist",{width:64,height:64},scene,false);
    var mg=mistTex.getContext();
    var gr=mg.createRadialGradient(32,32,2,32,32,30);
    gr.addColorStop(0,"rgba(240,248,255,.55)");
    gr.addColorStop(1,"rgba(240,248,255,0)");
    mg.fillStyle=gr; mg.fillRect(0,0,64,64); mistTex.update(); mistTex.hasAlpha=true;
    var mist=new B.ParticleSystem("saltoMistPs",130,scene);
    mist.particleTexture=mistTex;
    mist.emitter=new B.Vector3(44.4,.4,-6);
    mist.minEmitBox=new B.Vector3(-1.6,0,-2.6);
    mist.maxEmitBox=new B.Vector3(1.6,.8,2.6);
    mist.color1=new B.Color4(.92,.97,1,.34); mist.color2=new B.Color4(.92,.97,1,.05);
    mist.minSize=1.4; mist.maxSize=3.4;
    mist.minLifeTime=1.6; mist.maxLifeTime=3.2;
    mist.emitRate=G.tier==="M0"?14:34;
    mist.direction1=new B.Vector3(-.35,1,-.2); mist.direction2=new B.Vector3(.1,1.5,.2);
    mist.minEmitPower=.5; mist.maxEmitPower=1.1;
    mist.gravity=new B.Vector3(-.25,.35,0);
    mist.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;
    mist.start(); G.saltoMist=mist;
    G.saltoInfo.waterfall=true;
  }catch(e){ G.errors.push("salto cascada: "+e.message); }

  /* ---- landmarks lejanos fusionados ---- */
  try{
    var lmMat=new B.PBRMaterial("saltoLandmark",scene);
    lmMat.albedoColor=new B.Color3(1,1,1); lmMat.roughness=.92;
    lmMat.metallic=0; lmMat.environmentIntensity=.5;
    var parts=[], windows=[];
    /* pagoda de 5 pisos al noroeste */
    (function pagoda(cx,cz){
      var baseY=ASTRA.saltoHeight(cx,cz)-1;
      for(var tier=0;tier<5;tier++){
        var w=9.5-tier*1.45, y=baseY+2.6+tier*4.4;
        var body=B.MeshBuilder.CreateBox("pagodaBody",
          {width:w,height:3.4,depth:w},scene);
        body.position.set(cx,y,cz);
        parts.push(saltoColored(body,tier%2?"#e8dcc4":"#d9c9a8"));
        var roof=B.MeshBuilder.CreateCylinder("pagodaRoof",
          {diameterTop:.4,diameterBottom:(w+3.6)*1.42,height:1.9,
           tessellation:4},scene);
        roof.position.set(cx,y+2.55,cz); roof.rotation.y=Math.PI/4;
        parts.push(saltoColored(roof,"#2e3d5c"));
        for(var wn=0;wn<3;wn++){
          var win=B.MeshBuilder.CreateBox("pagodaWin",
            {width:.85,height:1.15,depth:.18},scene);
          win.position.set(cx+(wn-1)*w*.3,y,cz+w/2+.05);
          windows.push(saltoColored(win,"#ffd98a"));
        }
      }
      var spire=B.MeshBuilder.CreateCylinder("pagodaSpire",
        {diameterTop:.12,diameterBottom:.5,height:5.5,tessellation:8},scene);
      spire.position.set(cx,baseY+26.5,cz);
      parts.push(saltoColored(spire,"#c9a227"));
    })(-50,-74);
    /* torii gigante al este, tras el lago */
    (function giantTorii(cx,cz,ry){
      var baseY=ASTRA.saltoHeight(cx,cz)-1.5;
      var cos=Math.cos(ry), sin=Math.sin(ry);
      function put(mesh,lx,y,lz){
        mesh.position.set(cx+lx*cos+lz*sin,y,lz===0?cz-lx*sin:cz+lz);
        mesh.rotation.y=ry; parts.push(mesh);
      }
      [-7.5,7.5].forEach(function(lx){
        var pillar=B.MeshBuilder.CreateCylinder("toriiPillar",
          {diameterTop:1.7,diameterBottom:2.1,height:19,tessellation:12},scene);
        put(saltoColored(pillar,"#b5341f"),lx,baseY+9.5,0);
      });
      var top=B.MeshBuilder.CreateBox("toriiTop",
        {width:23,height:1.9,depth:2.4},scene);
      put(saltoColored(top,"#c23a22"),0,baseY+19.6,0);
      var top2=B.MeshBuilder.CreateBox("toriiTop2",
        {width:19.5,height:1.2,depth:1.9},scene);
      put(saltoColored(top2,"#a82e1a"),0,baseY+17.9,0);
      var mid=B.MeshBuilder.CreateBox("toriiMid",
        {width:16.5,height:1.25,depth:1.7},scene);
      put(saltoColored(mid,"#b5341f"),0,baseY+13.4,0);
      var plaque=B.MeshBuilder.CreateBox("toriiPlaque",
        {width:1.5,height:3.4,depth:.5},scene);
      put(saltoColored(plaque,"#2e3d5c"),0,baseY+15.6,0);
    })(63,-52,.5);
    reg(saltoMerge(G,parts,lmMat,"saltoLandmarks"),0,-40,1e9,"landmark");
    var winMat=new B.StandardMaterial("saltoWinM",scene);
    winMat.emissiveColor=new B.Color3(1.5,1.0,.45);
    winMat.disableLighting=true;
    G.saltoWinMat=winMat;
    reg(saltoMerge(G,windows,winMat,"saltoPagodaWindows"),-50,-74,1e9,"landmark");
    G.saltoInfo.landmarks=2;

    /* cordillera nevada: cresta dentada con nieve por altura (1 call) */
    var ridgePos=[],ridgeCol=[],ridgeIdx=[],ridgeUv=[];
    function ridgeLine(points){
      var base=ridgePos.length/3;
      points.forEach(function(p,i){
        ridgePos.push(p[0],-3,p[1], p[0],p[2],p[1]);
        var snowF=Math.max(0,Math.min(1,(p[2]-30)/26));
        var bc=[.20,.32,.40], tc=[.55+.43*snowF,.62+.36*snowF,.72+.28*snowF];
        ridgeCol.push(bc[0],bc[1],bc[2],1, tc[0],tc[1],tc[2],1);
        ridgeUv.push(i*.2,0, i*.2,1);
        if(i>0){
          var a=base+(i-1)*2;
          ridgeIdx.push(a,a+1,a+2, a+1,a+3,a+2);
        }
      });
    }
    var north=[],east=[],west=[];
    for(var rx=-190;rx<=190;rx+=15){
      var peak=42+Math.abs(Math.sin(rx*.045+1.7))*30+
        ((rx*37)%13+13)%13;
      north.push([rx,-152-Math.abs(Math.sin(rx*.03))*22,peak]);
    }
    for(var rz=-150;rz<=110;rz+=16){
      east.push([168+Math.abs(Math.sin(rz*.04))*20,rz,
        30+Math.abs(Math.cos(rz*.05+2))*28]);
      west.push([-168-Math.abs(Math.cos(rz*.035))*20,rz,
        30+Math.abs(Math.sin(rz*.045+1))*28]);
    }
    ridgeLine(north); ridgeLine(east); ridgeLine(west);
    var ridge=new B.Mesh("saltoRidge",scene);
    var vd=new B.VertexData();
    vd.positions=ridgePos; vd.indices=ridgeIdx;
    vd.colors=ridgeCol; vd.uvs=ridgeUv;
    var rn=[]; B.VertexData.ComputeNormals(ridgePos,ridgeIdx,rn);
    vd.normals=rn; vd.applyToMesh(ridge);
    var ridgeMat=new B.PBRMaterial("saltoRidgeM",scene);
    ridgeMat.albedoColor=new B.Color3(1,1,1); ridgeMat.roughness=1;
    ridgeMat.metallic=0; ridgeMat.environmentIntensity=.45;
    ridgeMat.backFaceCulling=false;
    ridge.material=ridgeMat; ridge.isPickable=false;
    ridge.useVertexColors=true; ridge.freezeWorldMatrix();
    reg(ridge,0,-60,1e9,"landmark");
  }catch(e){ G.errors.push("salto landmarks: "+e.message); }

  /* ---- god rays: capas aditivas orientadas (fusionadas, 1 call) ---- */
  try{
    var rayMat=saltoShader(G,"astraRays",[
      " float edge=sin(vUv.x*3.14159);",
      " float len=smoothstep(0.0,.35,vUv.y)*smoothstep(1.0,.55,vUv.y);",
      " float flick=.75+.25*sin(uTime*.7+vWorld.x*.4+vWorld.z*.3);",
      " vec3 col=uColor;",
      " float alpha=edge*edge*len*flick*.30;"
    ].join("\n"),[],true);
    G.saltoRayMat=rayMat;
    var rays=[];
    var raySpots=[[-14,16],[-19,8],[-12,2],[10,20],[13,2],[-16,-16],
      [18,-18],[0,-16.5],[32,-50],[-8,24],[24,-26],[44,-6]];
    raySpots.forEach(function(p,i){
      for(var k=0;k<2;k++){
        var plane=B.MeshBuilder.CreatePlane("saltoRay",
          {width:1.1+k*.9,height:17},scene);
        plane.position.set(p[0]+(k-0.5)*2.2,7.5,p[1]+(k-0.5)*1.4);
        plane.rotation.set(.42,i*.9+k*.5,.38);
        rays.push(plane);
      }
    });
    var rayMesh=saltoMerge(G,rays,rayMat,"saltoGodRays");
    if(rayMesh){ rayMesh.renderingGroupId=1; rayMesh.alphaIndex=30; }
    reg(rayMesh,0,0,95,"rays");
    G.saltoInfo.godrays=true;
  }catch(e){ G.errors.push("salto godrays: "+e.message); }

  /* ---- niebla volumetrica por capas (fusionada, 1 call) ---- */
  try{
    var fogMat=saltoShader(G,"astraFogLayers",[
      " float n=fbm(vUv*vec2(7.0,3.0)+vec2(uTime*.018,uTime*.006));",
      " float n2=fbm(vUv*vec2(13.0,5.0)-vec2(uTime*.012,0.0));",
      " vec2 e=min(vUv,1.0-vUv);",
      " float edge=smoothstep(0.0,.20,min(e.x,e.y));",
      " vec3 col=uColor;",
      " float alpha=edge*smoothstep(.42,.85,n*.65+n2*.5)*.17;"
    ].join("\n"),[],false);
    G.saltoFogMat=fogMat;
    var layers=[];
    [[0,.55,-6,120,15],[0,1.15,-6,100,12],[32,.6,-36,34,34],
     [32,1.3,-36,28,28],[-6,.8,-30,60,44],[8,1.7,8,80,52]].forEach(function(p){
      var plane=B.MeshBuilder.CreateGround("saltoFogLayer",
        {width:p[3],height:p[4]},scene);
      plane.position.set(p[0],p[1],p[2]);
      layers.push(plane);
    });
    var fogMesh=saltoMerge(G,layers,fogMat,"saltoFogLayersMesh");
    if(fogMesh){ fogMesh.renderingGroupId=1; fogMesh.alphaIndex=25; }
    reg(fogMesh,0,-18,1e9,"fog");
    G.saltoInfo.fogLayers=true;
  }catch(e){ G.errors.push("salto niebla capas: "+e.message); }

  /* ---- AO horneado falso en bases: tiras gradiente fusionadas ---- */
  try{
    var aoTex=new B.DynamicTexture("saltoAO",{width:64,height:64},scene,false);
    var ag=aoTex.getContext();
    var agrad=ag.createLinearGradient(0,0,0,64);
    agrad.addColorStop(0,"rgba(6,10,8,.52)");
    agrad.addColorStop(1,"rgba(6,10,8,0)");
    ag.fillStyle=agrad; ag.fillRect(0,0,64,64);
    aoTex.update(); aoTex.hasAlpha=true;
    var aoMat=new B.StandardMaterial("saltoAOM",scene);
    aoMat.diffuseTexture=aoTex; aoMat.diffuseColor=new B.Color3(0,0,0);
    aoMat.disableLighting=true; aoMat.useAlphaFromDiffuseTexture=true;
    aoMat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
    aoMat.backFaceCulling=false; aoMat.zOffset=-2;
    var strips=[];
    function aoStrip(x,z,w,ry){
      var p=B.MeshBuilder.CreateGround("saltoAOStrip",
        {width:w,height:2.6},scene);
      p.position.set(x,ASTRA.saltoHeight(x,z)+.045,z);
      p.rotation.y=ry||0;
      strips.push(p);
    }
    [[-11,-24,.5],[11,-26,-.55],[-12,-34,.9],[12,-37,-.9],[-6,-44,.15],
     [7,-45,-.2],[0,-56,0],[32,-60,0]].forEach(function(h){
      aoStrip(h[0]+Math.sin(h[2])*3.6,h[1]+Math.cos(h[2])*3.6,9,h[2]);
      aoStrip(h[0]-Math.sin(h[2])*3.6,h[1]-Math.cos(h[2])*3.6,9,h[2]+Math.PI);
    });
    aoStrip(0,-16.5,8,0); aoStrip(32,-50,9,0); aoStrip(0,-48,7,0);
    var aoMesh=saltoMerge(G,strips,aoMat,"saltoBaseAO");
    reg(aoMesh,0,-35,1e9,"ao");
    G.saltoInfo.aoBase=true;
  }catch(e){ G.errors.push("salto AO base: "+e.message); }

  /* ---- reflejo falso M1: siluetas en el lago + brillo solar shader ---- */
  try{
    var silMat=new B.StandardMaterial("saltoSilM",scene);
    silMat.diffuseColor=new B.Color3(.10,.16,.26);
    silMat.emissiveColor=new B.Color3(.03,.05,.09);
    silMat.disableLighting=true; silMat.alpha=.42;
    silMat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
    silMat.backFaceCulling=false; silMat.zOffset=-1;
    var sils=[];
    /* reflejo del torii del templo sobre el lago */
    [-2.6,2.6].forEach(function(dx){
      var p=B.MeshBuilder.CreateGround("saltoSil",{width:1.1,height:8.5},scene);
      p.position.set(32+dx,.085,-43.5); sils.push(p);
    });
    var beam=B.MeshBuilder.CreateGround("saltoSil",{width:8.6,height:1.3},scene);
    beam.position.set(32,.085,-47.2); sils.push(beam);
    /* estelas de montana/templo */
    for(var si=0;si<7;si++){
      var st=B.MeshBuilder.CreateGround("saltoSil",
        {width:1.6+si*.35,height:5+si*.8},scene);
      st.position.set(24.5+si*2.6,.082,-38.5+((si*29)%5)-2);
      sils.push(st);
    }
    var silMesh=saltoMerge(G,sils,silMat,"saltoFakeReflection");
    if(silMesh){ silMesh.renderingGroupId=1; silMesh.alphaIndex=12; }
    G.saltoFakeRefl=silMesh;
    reg(silMesh,32,-36,80,"fakerefl");

    var glitMat=saltoShader(G,"astraGlitter",[
      " float spark=pow(noise(vWorld.xz*vec2(7.0,16.0)+",
      "   vec2(uTime*1.4,uTime*2.6)),9.0);",
      " float wave=.5+.5*sin(vWorld.x*1.4+vWorld.z*2.2+uTime*1.6);",
      " vec3 col=uColor*(spark*1.9+wave*.04);",
      " float alpha=spark*.55+wave*.035;"
    ].join("\n"),[],true);
    G.saltoGlitterMat=glitMat;
    var glits=[];
    var lakeGlit=B.MeshBuilder.CreateDisc("saltoGlitter",
      {radius:10.9,tessellation:40},scene);
    lakeGlit.rotation.x=Math.PI/2; lakeGlit.position.set(32,.09,-36);
    glits.push(lakeGlit);
    var riverGlit=B.MeshBuilder.CreateGround("saltoGlitter",
      {width:150,height:5.2},scene);
    riverGlit.position.set(0,.085,-6);
    glits.push(riverGlit);
    var glitMesh=saltoMerge(G,glits,glitMat,"saltoGlitterMesh");
    if(glitMesh){ glitMesh.renderingGroupId=1; glitMesh.alphaIndex=14; }
    reg(glitMesh,16,-20,1e9,"glitter");
  }catch(e){ G.errors.push("salto reflejo falso: "+e.message); }

  /* ---- particulas GPU de ambiente (polen/luciernagas), fallback CPU ---- */
  try{
    var moteTex=new B.DynamicTexture("saltoMote",{width:32,height:32},scene,false);
    var mg2=moteTex.getContext();
    var mgr=mg2.createRadialGradient(16,16,1,16,16,15);
    mgr.addColorStop(0,"rgba(255,255,255,1)");
    mgr.addColorStop(.4,"rgba(255,240,210,.7)");
    mgr.addColorStop(1,"rgba(255,240,210,0)");
    mg2.fillStyle=mgr; mg2.fillRect(0,0,32,32);
    moteTex.update(); moteTex.hasAlpha=true;
    var useGPU=B.GPUParticleSystem&&B.GPUParticleSystem.IsSupported&&
      G.tier!=="M0";
    var motes=useGPU
      ? new B.GPUParticleSystem("saltoMotes",{capacity:700},scene)
      : new B.ParticleSystem("saltoMotes",420,scene);
    motes.particleTexture=moteTex;
    motes.emitter=new B.Vector3(0,2,10);
    motes.minEmitBox=new B.Vector3(-17,-1.4,-17);
    motes.maxEmitBox=new B.Vector3(17,3.4,17);
    motes.color1=new B.Color4(1,.88,.66,.75);
    motes.color2=new B.Color4(1,.72,.85,.35);
    motes.minSize=.018; motes.maxSize=.055;
    motes.minLifeTime=3.5; motes.maxLifeTime=7;
    motes.emitRate=G.tier==="M0"?0:(G.tier==="M1"?85:150);
    motes.direction1=new B.Vector3(-.25,.12,-.25);
    motes.direction2=new B.Vector3(.45,.4,.25);
    motes.minEmitPower=.25; motes.maxEmitPower=.8;
    motes.gravity=new B.Vector3(.06,.05,0);
    motes.blendMode=B.ParticleSystem.BLENDMODE_ADD;
    motes.start();
    G.saltoMotes=motes; G.saltoInfo.gpuParticles=!!useGPU;
  }catch(e){ G.errors.push("salto motes: "+e.message); }

  /* anillos de impacto (pool, solo visibles al golpear) */
  try{
    for(var ri=0;ri<6;ri++){
      var ring=B.MeshBuilder.CreateTorus("saltoRing",
        {diameter:1,thickness:.045,tessellation:36},scene);
      var rm=new B.StandardMaterial("saltoRingM",scene);
      rm.emissiveColor=new B.Color3(1.6,1.1,.6);
      rm.disableLighting=true; rm.alpha=0;
      rm.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
      rm.alphaMode=B.Engine.ALPHA_ADD; rm.backFaceCulling=false;
      ring.material=rm; ring.isPickable=false; ring.setEnabled(false);
      S.rings.push({mesh:ring,mat:rm,t:9});
    }
  }catch(e){ G.errors.push("salto anillos: "+e.message); }
};

/* reflejo real solo M2/D2, perezoso tras cargar zonas */
ASTRA.saltoInitReflection = function(G){
  var B=BABYLON, S=ASTRA.salto;
  if(S.mirrorTried) return;
  S.mirrorTried=true;
  if(!(G.tier==="M2"||G.tier==="D2")||G.watchdogStage>0) return;
  try{
    var lake=G.scene.getMeshByName("lake");
    var river=G.scene.getMeshByName("water");
    if(lake&&B.MirrorTexture){
      var mirror=new B.MirrorTexture("saltoMirror",512,G.scene,true);
      mirror.mirrorPlane=new B.Plane(0,-1,0,.07);
      mirror.level=.85;
      var list=[];
      if(G.skyMesh)list.push(G.skyMesh);
      if(G.saltoTerrain)list.push(G.saltoTerrain);
      (G.mergedMeshes||[]).forEach(function(e){ list.push(e.mesh); });
      (G.saltoMeshes||[]).forEach(function(e){
        if(e.kind==="landmark"||e.kind==="cliff")list.push(e.mesh); });
      mirror.renderList=list;
      [lake,river].forEach(function(m){
        if(m&&m.material){
          m.material.reflectionTexture=mirror;
          if(m.material.reflectivityColor)
            m.material.reflectivityColor=new B.Color3(.75,.82,.92);
        }
      });
      G.saltoMirror=mirror; G.saltoInfo.mirror=true;
      if(G.saltoFakeRefl)G.saltoFakeRefl.setEnabled(false);
    }
  }catch(e){ G.errors.push("salto espejo: "+e.message); }
  try{
    if(B.ReflectionProbe){
      var probe=new B.ReflectionProbe("saltoProbe",256,G.scene,true);
      probe.position.set(10,3,-24);
      var plist=[];
      if(G.skyMesh)plist.push(G.skyMesh);
      if(G.saltoTerrain)plist.push(G.saltoTerrain);
      (G.mergedMeshes||[]).slice(0,60).forEach(function(e){ plist.push(e.mesh); });
      probe.renderList=plist;
      if(B.RenderTargetTexture)
        probe.refreshRate=B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      ["bladeM","goldM"].forEach(function(n){
        var m=G.scene.getMaterialByName(n);
        if(m)m.reflectionTexture=probe.cubeTexture;
      });
      G.saltoProbe=probe; G.saltoInfo.probe=true;
    }
  }catch(e){ G.errors.push("salto probe: "+e.message); }
  /* distorsion de calor/Trigger solo M2/D2 */
  try{
    B.Effect.ShadersStore["astraDistortFragmentShader"]=[
      "precision highp float;",
      "varying vec2 vUV;",
      "uniform sampler2D textureSampler;",
      "uniform float uAmt; uniform float uTime;",
      "void main(){",
      " vec2 c=vUV-.5; float d=length(c);",
      " float w=sin(d*42.0-uTime*9.0)*uAmt*smoothstep(.75,.1,d);",
      " vec2 uv=vUV+normalize(c+.0001)*w;",
      " uv.x+=sin(vUV.y*90.0+uTime*13.0)*uAmt*.35;",
      " gl_FragColor=texture2D(textureSampler,uv);",
      "}"
    ].join("\n");
    var pp=new B.PostProcess("saltoDistort","astraDistort",
      ["uAmt","uTime"],null,.5,G.camera);
    pp.onApply=function(effect){
      effect.setFloat("uAmt",ASTRA.salto.distortAmt);
      effect.setFloat("uTime",G.time||0);
    };
    G.saltoDistort=pp; G.saltoInfo.distortion=true;
  }catch(e){ G.errors.push("salto distorsion: "+e.message); }
};

/* ================= hooks de combate ================= */
ASTRA.saltoSlash = function(G,kind){
  var S=ASTRA.salto;
  S.trailT=.30;
  if(G.saltoTrail&&G.saltoTrail.start)G.saltoTrail.start();
};
ASTRA.saltoHit = function(G,e,crit,kind){
  var S=ASTRA.salto, B=BABYLON;
  var p=e.actor.node.position;
  for(var i=0;i<S.rings.length;i++){
    var r=S.rings[i];
    if(r.t>=1){
      r.t=0; r.mesh.setEnabled(true);
      r.mesh.position.set(p.x,p.y+1.05,p.z);
      r.mesh.rotation.set(.4,G.state.heading,0);
      r.mat.emissiveColor=crit?new B.Color3(2.2,1.55,.5)
        :new B.Color3(1.5,1.0,.75);
      r.big=(kind==="remate"||kind==="cargado"||kind==="contra"||crit);
      break;
    }
  }
  if(crit||kind==="remate"||kind==="contra")
    ASTRA.saltoShake(G,Math.sin(G.state.heading),Math.cos(G.state.heading),
      crit?.5:.38);
};
ASTRA.saltoShake = function(G,dx,dz,power){
  var S=ASTRA.salto;
  S.shakeT=.32; S.shakePow=Math.max(S.shakePow,power||.35);
  S.shakeX=dx; S.shakeY=dz;
};

/* ================= camara cinematografica (hook en main) ================= */
ASTRA.saltoCamera = function(G,dt,rawDt){
  if(location.search.indexOf("shot=1")>=0) return;
  var S=ASTRA.salto, s=G.state, cam=G.camera;
  if(G.cine) return;
  /* offset lateral en combate: encuadre sobre el hombro hacia el objetivo */
  var tgt=(s.lock&&s.lock.alive)?s.lock:s.autoTarget;
  var want=0;
  if(tgt&&tgt.alive){
    var d=Math.hypot(tgt.actor.node.position.x-s.pos.x,
      tgt.actor.node.position.z-s.pos.z);
    if(d<11) want=.62;
  }
  if(s.attack) want+=.22;
  S.camSide+=(want-S.camSide)*Math.min(1,rawDt*4.5);
  if(Math.abs(S.camSide)>.01){
    var yaw=ASTRA.input.camYaw;
    cam.position.x+=Math.cos(yaw)*S.camSide;
    cam.position.z+=-Math.sin(yaw)*S.camSide;
    cam.position.y+=S.camSide*.16;
  }
  /* shake direccional (no aleatorio: empuja en la direccion del golpe) */
  if(S.shakeT>0){
    S.shakeT-=rawDt;
    var k=S.shakePow*Math.max(0,S.shakeT/.32);
    var osc=Math.sin(G.time*70)*k*.14;
    cam.position.x+=S.shakeX*osc;
    cam.position.z+=S.shakeY*osc;
    cam.position.y+=Math.cos(G.time*63)*k*.09;
    if(S.shakeT<=0)S.shakePow=0;
  }
};

/* ================= animacion (hook en updateZetaVisual) ================= */
ASTRA.saltoActor = function(G,dt,t){
  var S=ASTRA.salto, s=G.state, z=G.zeta;
  if(!z||dt<=0) return;
  var B=BABYLON;
  /* lean al girar/correr + inclinacion por velocidad */
  var turn=0;
  if(S.prevHeading!==null&&dt>0){
    turn=(s.heading-S.prevHeading)/dt;
    while(turn>Math.PI/dt)turn-=Math.PI*2/dt;
    while(turn<-Math.PI/dt)turn+=Math.PI*2/dt;
  }
  S.prevHeading=s.heading;
  var leanWant=Math.max(-.30,Math.min(.30,-turn*.055))*
    Math.min(1,s.speedNow/5);
  if(s.dashT>0)leanWant+=.12;
  S.lean+=(leanWant-S.lean)*Math.min(1,dt*7);
  var pitchWant=Math.min(1,s.speedNow/8)*.075+(s.dashT>0?.10:0);
  S.pitch+=(pitchWant-S.pitch)*Math.min(1,dt*6);
  G.playerNode.rotation.z=S.lean;
  G.playerNode.rotation.x=S.pitch;
  /* anticipacion/peso: agacharse al cargar, estirarse al golpear,
     squash al aterrizar */
  var squashWant=1;
  if(s.attack){
    var a=Math.min(1,s.attack.t/s.attack.dur);
    squashWant=a<.3?1-.10*(a/.3):1+.07*Math.sin((a-.3)/.7*Math.PI);
  }
  if(!S.wasGrounded&&s.grounded&&S.prevVy<-3)S.landT=.16;
  S.wasGrounded=s.grounded; S.prevVy=s.vy;
  if(S.landT>0){ S.landT-=dt; squashWant=.86; }
  S.squash+=(squashWant-S.squash)*Math.min(1,dt*16);
  G.playerNode.scaling.set(2-S.squash>1.14?1.14:1+(1-S.squash)*.7,
    S.squash,1+(1-S.squash)*.7);
  /* IK de pies aproximado: rodilla/tobillo segun altura del terreno */
  try{
    [["footL","llL",1],["footR","llR",-1]].forEach(function(pair){
      var foot=z.rig.map[ASTRA.BONES[pair[0]]];
      var shin=z.rig.map[ASTRA.BONES[pair[1]]];
      if(!foot||!shin)return;
      var wp=foot.node.getAbsolutePosition();
      var gh=ASTRA.groundHeight(wp.x,wp.z);
      var delta=gh-wp.y;
      if(s.grounded&&Math.abs(delta)>.03&&Math.abs(delta)<.85){
        var bend=Math.max(-.5,Math.min(.5,delta*1.15));
        var q=B.Quaternion.FromEulerAngles(bend,0,0);
        shin.node.rotationQuaternion=shin.node.rotationQuaternion.multiply(q);
        var slope=Math.atan2(
          ASTRA.groundHeight(wp.x+Math.sin(s.heading)*.45,
            wp.z+Math.cos(s.heading)*.45)-gh,.45);
        var q2=B.Quaternion.FromEulerAngles(
          Math.max(-.45,Math.min(.45,-slope-bend*.6)),0,0);
        foot.node.rotationQuaternion=foot.node.rotationQuaternion.multiply(q2);
      }
    });
  }catch(e){}
  /* spring de pelo con velocidad (sustituye al balanceo simple) */
  var velX=Math.sin(s.heading)*s.speedNow, velZ=Math.cos(s.heading)*s.speedNow;
  var backLag=Math.min(.8,s.speedNow*.075);
  z.rig.hair.forEach(function(rec,i){
    var st=S.hairVel[i]||(S.hairVel[i]={a:0,v:0,b:0,w:0});
    var targetA=backLag+Math.sin(t*2.4+i*1.31)*.07+
      (s.triggerT>0?-.28:0)+(s.dashT>0?.35:0);
    var targetB=Math.cos(t*1.9+i*1.7)*.06-S.lean*.7;
    st.v+=((targetA-st.a)*72-st.v*9.5)*dt;
    st.a+=st.v*dt;
    st.w+=((targetB-st.b)*72-st.w*9.5)*dt;
    st.b+=st.w*dt;
    var q=B.Quaternion.FromEulerAngles(st.a,st.b,Math.sin(t*2.1+i)*.05);
    rec.node.rotationQuaternion=rec.rest.multiply(q);
  });
  /* sombrero con rebote spring */
  if(z.hat){
    var hatWant=1.25+Math.sin(t*3.2)*.035*Math.min(1,s.speedNow/6)+
      (S.landT>0?.14:0)-(s.dashT>0?.18:0);
    z.hat.rotation.x+=(hatWant-z.hat.rotation.x)*Math.min(1,dt*9);
    z.hat.rotation.z=S.lean*.8;
  }
  /* trail de katana: se crea una vez, activo solo atacando */
  try{
    if(!G.saltoTrail&&z.katana&&B.TrailMesh&&G.tier!=="M0"){
      var tip=new B.TransformNode("saltoBladeTip",G.scene);
      tip.parent=z.katana; tip.position.set(0,1.08,0);
      var trail=new B.TrailMesh("saltoTrail",tip,G.scene,.30,14,false);
      var tm=new B.StandardMaterial("saltoTrailM",G.scene);
      tm.emissiveColor=new B.Color3(.55,1.25,1.8);
      tm.disableLighting=true; tm.alpha=.34;
      tm.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
      tm.alphaMode=B.Engine.ALPHA_ADD; tm.backFaceCulling=false;
      trail.material=tm; trail.isPickable=false;
      G.saltoTrail=trail; G.saltoTrailMat=tm;
      G.saltoInfo.trail=true;
    }
    if(G.saltoTrailMat)
      G.saltoTrailMat.emissiveColor=s.triggerT>0
        ?new B.Color3(2.0,.75,1.25):new B.Color3(.55,1.25,1.8);
    if(S.trailT>0){
      S.trailT-=dt;
      if(S.trailT<=0&&G.saltoTrail&&G.saltoTrail.stop)G.saltoTrail.stop();
    }
  }catch(e){}
  /* expresiones faciales por morphs si el VRM los trae */
  try{
    if(S.morphs===null){
      S.morphs=[];
      /* zeta.vrm (VRoid): morphs sin nombre en glTF, preset VRM por indice
         verificado en blendShapeMaster: 1 fun, 2 sorrow, 3 angry,
         4 joy, 5 surprised, 6 blink (todas las primitivas Face) */
      var presetByIndex={1:"fun",2:"sorrow",3:"angry",4:"joy",
        5:"surprised",6:"blink"};
      (z.tpl?z.tpl.meshes:[]).forEach(function(m){
        if(m.morphTargetManager){
          for(var i=0;i<m.morphTargetManager.numTargets;i++){
            var tg=m.morphTargetManager.getTarget(i);
            var nm=(tg.name||"").toLowerCase();
            if(/^morph/.test(nm)&&presetByIndex[i])nm=presetByIndex[i];
            S.morphs.push({target:tg,name:nm});
          }
        }
      });
      G.saltoInfo.morphs=S.morphs.map(function(m){ return m.name; })
        .filter(function(v,i,a){ return a.indexOf(v)===i; });
    }
    if(S.morphs.length){
      S.blinkT-=dt;
      var blink=S.blinkT<0?(S.blinkT=-.13,0):
        (S.blinkT<.13?Math.sin((.13-S.blinkT)/.13*Math.PI):0);
      if(S.blinkT<-.13)S.blinkT=2.2+Math.random()*2.4;
      var want={};
      if(s.attack)want.angry=.65;
      if(s.hurtT>0){ want.sorrow=.8; want.surprised=.45; }
      if(s.triggerT>0){ want.angry=.5; want.joy=.45; }
      if(G.dialogue)want.fun=.5;
      S.morphs.forEach(function(m){
        var v=0;
        if(/blink|eye.*close|close.*eye/.test(m.name))v=blink;
        else if(/angry/.test(m.name))v=want.angry||0;
        else if(/sorrow|sad/.test(m.name))v=want.sorrow||0;
        else if(/joy|happy|smile/.test(m.name))v=want.joy||0;
        else if(/fun/.test(m.name))v=want.fun||0;
        else if(/surprised/.test(m.name))v=want.surprised||0;
        else return;
        m.target.influence+=(v-m.target.influence)*Math.min(1,dt*14);
      });
    }
  }catch(e){}
};

/* ================= culling + watchdog (hook en cullingTick) ================= */
ASTRA.saltoCulling = function(G,inDungeon){
  var s=G.state, stage=G.watchdogStage||0;
  (G.saltoMeshes||[]).forEach(function(e){
    var d=Math.hypot(e.cx-s.pos.x,e.cz-s.pos.z);
    var off=inDungeon&&e.kind!=="terrain";
    if(stage>=2&&(e.kind==="rays"||e.kind==="fog"||e.kind==="fakerefl"))
      off=true;
    if(stage>=3&&e.kind==="glitter")off=true;
    e.mesh.setEnabled(!off&&d<e.dist);
  });
  if(G.saltoMist){
    if(inDungeon||stage>=2)G.saltoMist.emitRate=0;
    else G.saltoMist.emitRate=G.tier==="M0"?14:34;
  }
  if(G.saltoMotes){
    if(inDungeon||stage>=1)G.saltoMotes.emitRate=0;
    else G.saltoMotes.emitRate=G.tier==="M0"?0:(G.tier==="M1"?85:150);
  }
};

/* ================= tick (hook en ambienceTick) ================= */
ASTRA.saltoTick = function(G,dt,t){
  var B=BABYLON, S=ASTRA.salto, s=G.state;
  if(G.zonesReady)ASTRA.saltoInitReflection(G);
  /* watchdog: lo caro fuera por etapas */
  var stage=G.watchdogStage||0;
  if(stage!==S.stage){
    S.stage=stage;
    if(stage>=1){
      if(G.saltoMirror){
        ["lake","water"].forEach(function(n){
          var m=G.scene.getMeshByName(n);
          if(m&&m.material)m.material.reflectionTexture=null;
        });
        G.saltoMirror.dispose(); G.saltoMirror=null;
        G.saltoInfo.mirror=false;
        if(G.saltoFakeRefl)G.saltoFakeRefl.setEnabled(true);
      }
      if(G.saltoProbe){ G.saltoProbe.dispose(); G.saltoProbe=null;
        G.saltoInfo.probe=false; }
      if(G.saltoDistort){
        G.camera.detachPostProcess(G.saltoDistort);
        G.saltoDistort.dispose(); G.saltoDistort=null;
        G.saltoInfo.distortion=false;
      }
    }
    ASTRA.saltoCulling(G,s.pos.z<-80);
  }
  /* uniforms de shaders */
  var fog=G.scene.fogColor, fogD=G.scene.fogDensity;
  (G.saltoMats||[]).forEach(function(m){
    m.setFloat("uTime",t);
    m.setColor3("uFogColor",fog);
    m.setFloat("uFogDensity",fogD);
  });
  /* paleta cinematografica por hora: split toning + agua + god rays */
  var ph=ASTRA.dayPhase(G), tt=ph.t;
  function gauss(c,w){ var d=Math.min(Math.abs(tt-c),1-Math.abs(tt-c));
    return Math.exp(-(d*d)/(w*w)); }
  var sunset=gauss(.74,.055), dawn=gauss(.005,.05),
      night=(tt>.82||tt<.02)?1:gauss(.9,.09);
  var ipc=G.scene.imageProcessingConfiguration;
  if(ipc.colorCurves){
    ipc.colorCurves.shadowsHue=215-40*sunset;
    ipc.colorCurves.shadowsSaturation=14+38*sunset+22*night;
    ipc.colorCurves.highlightsHue=38*sunset+18*dawn;
    ipc.colorCurves.highlightsSaturation=30*sunset+16*dawn-8*night;
    ipc.colorCurves.globalHue=8+10*sunset-6*night;
  }
  if(s.pos.z>-80){
    ipc.exposure*=1+.05*sunset+.03*dawn-.04*night;
    ipc.contrast+=.05*sunset+.03*night;
  }
  var sunF=Math.max(0,Math.min(1,(G.gfxLight||1)));
  if(G.saltoRayMat){
    var viewDot=0;
    if(G.sun){
      var fwd=G.camera.getForwardRay().direction;
      viewDot=Math.max(0,-(fwd.x*G.sun.direction.x+
        fwd.y*G.sun.direction.y+fwd.z*G.sun.direction.z));
    }
    G.saltoRayMat.setFloat("uAlpha",
      (0.25+0.75*sunF)*(0.35+0.65*viewDot)*(1+sunset*.9)*(1-night*.92));
    G.saltoRayMat.setColor3("uColor",new B.Color3(
      1.0,.82+sunset*.05,.58-sunset*.22).scale(1.15));
  }
  if(G.saltoFogMat){
    G.saltoFogMat.setFloat("uAlpha",
      .42+.45*night+(G.weather&&G.weather.kind==="niebla"?.55:0)+
      (ASTRA.zoneOf(G)==="lago"?.3:0));
    G.saltoFogMat.setColor3("uColor",fog.clone().scale(1.12));
  }
  if(G.saltoGlitterMat){
    G.saltoGlitterMat.setColor3("uColor",new B.Color3(
      .75+sunset*.85,.82-sunset*.25,1.0-sunset*.55)
      .scale(.35+.85*sunF+night*.35));
  }
  if(G.saltoFallMat)
    G.saltoFallMat.setColor3("uColor",
      new B.Color3(1,1,1).scale(.38+.72*sunF));
  if(G.saltoWinMat)
    G.saltoWinMat.emissiveColor=new B.Color3(1.5,1.0,.45)
      .scale(.25+night*1.15);
  /* agua: color por hora (reflejo del cielo falso en M1) */
  (G.waterMats||[]).forEach(function(m,i){
    var base=i?new B.Color3(.035,.18,.31):new B.Color3(.05,.24,.40);
    var warm=new B.Color3(.42,.20,.16), dark=new B.Color3(.012,.03,.07);
    var c=base.scale(1-sunset*.75-night*.8)
      .add(warm.scale(sunset*.75)).add(dark.scale(night*.8));
    m.albedoColor=c;
    m.environmentIntensity=.42+.38*sunF+sunset*.25;
  });
  /* motes siguen al jugador; de noche luciernagas */
  if(G.saltoMotes&&G.saltoMotes.emitter){
    G.saltoMotes.emitter.x=s.pos.x;
    G.saltoMotes.emitter.y=s.pos.y+2;
    G.saltoMotes.emitter.z=s.pos.z;
    if(night>.5){
      G.saltoMotes.color1=new B.Color4(.75,1,.45,.9);
      G.saltoMotes.color2=new B.Color4(.5,1,.6,.4);
    }else{
      G.saltoMotes.color1=new B.Color4(1,.88,.66,.75);
      G.saltoMotes.color2=new B.Color4(1,.72,.85,.35);
    }
  }
  /* anillos de impacto */
  S.rings.forEach(function(r){
    if(r.t>=1)return;
    r.t+=dt*2.6;
    var k=Math.min(1,r.t);
    var sc=(r.big?3.4:2.2)*(.35+k);
    r.mesh.scaling.setAll(sc);
    r.mat.alpha=.75*(1-k);
    r.mesh.rotation.z+=dt*3;
    if(k>=1)r.mesh.setEnabled(false);
  });
  /* distorsion Trigger/dash */
  var dWant=(s.triggerT>0?.011:0)+(s.dashT>0?.005:0);
  S.distortAmt+=(dWant-S.distortAmt)*Math.min(1,dt*7);
};
