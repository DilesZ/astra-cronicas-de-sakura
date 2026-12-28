"use strict";
/* Actores: Zeta/Kaede VRM como glTF con animación procedural por huesos
   (sin runtime VRM: MToon/springbones del archivo no se ejecutan; el pelo
   lleva un spring propio) y NPC/enemigos glTF con sus animaciones CC0. */
ASTRA.BONES = {
  hips:"J_Bip_C_Hips",spine:"J_Bip_C_Spine",chest:"J_Bip_C_Chest",
  neck:"J_Bip_C_Neck",head:"J_Bip_C_Head",
  uaL:"J_Bip_L_UpperArm",laL:"J_Bip_L_LowerArm",handL:"J_Bip_L_Hand",
  uaR:"J_Bip_R_UpperArm",laR:"J_Bip_R_LowerArm",handR:"J_Bip_R_Hand",
  ulL:"J_Bip_L_UpperLeg",llL:"J_Bip_L_LowerLeg",footL:"J_Bip_L_Foot",
  ulR:"J_Bip_R_UpperLeg",llR:"J_Bip_R_LowerLeg",footR:"J_Bip_R_Foot"
};
ASTRA.collectBones = function(skeletons){
  var map={}, hair=[];
  (skeletons||[]).forEach(function(sk){ sk.bones.forEach(function(b){
    var tn=b.getTransformNode&&b.getTransformNode(); if(!tn) return;
    if(!tn.rotationQuaternion)
      tn.rotationQuaternion=BABYLON.Quaternion.FromEulerVector(tn.rotation);
    var rec={node:tn,rest:tn.rotationQuaternion.clone(),
      cur:new BABYLON.Vector3(0,0,0)};
    map[b.name]=rec;
    if(b.name.indexOf("HairJoint")===0) hair.push(rec);
  });});
  return {map:map,hair:hair};
};
/* pose: {clave:[x,y,z] radianes añadidos al reposo}; suaviza hacia el objetivo */
ASTRA.applyPose = function(rig,pose,dt,speed){
  var k=Math.min(1,dt*(speed||14));
  for(var key in ASTRA.BONES){
    var rec=rig.map[ASTRA.BONES[key]]; if(!rec) continue;
    var t=pose[key]||[0,0,0];
    rec.cur.x+=(t[0]-rec.cur.x)*k;
    rec.cur.y+=(t[1]-rec.cur.y)*k;
    rec.cur.z+=(t[2]-rec.cur.z)*k;
    var q=BABYLON.Quaternion.FromEulerAngles(rec.cur.x,rec.cur.y,rec.cur.z);
    rec.node.rotationQuaternion=rec.rest.multiply(q);
  }
};
ASTRA.loadZeta = async function(G){
  var B=BABYLON;
  var tpl=await ASTRA.loadTemplate(G,"zeta.vrm",1.78);
  tpl.wrap.parent=G.playerNode; tpl.wrap.setEnabled(true);
  tpl.wrap.rotation.y=Math.PI; /* VRM mira -Z local */
  /* solo las piezas grandes de Zeta proyectan (el pelo jamás: calls) */
  if(G.shadow){
    tpl.meshes.filter(function(m){
      return m.getTotalVertices&&m.getTotalVertices()>400&&
        m.name.indexOf("Hair")!==0;
    }).sort(function(a,b){
      return b.getTotalVertices()-a.getTotalVertices();
    }).slice(0,8).forEach(function(m){ G.shadow.addShadowCaster(m); });
  }
  var rig=ASTRA.collectBones(tpl.skeletons);
  try{ ASTRA.gfxPolishActor(G,tpl.meshes,1); }catch(e){}
  /* zanpakuto procedural: hoja, guarda, mango, borla */
  var kat=new B.TransformNode("zanpakuto",G.scene); kat.parent=G.playerNode;
  var bladeM=new B.PBRMaterial("bladeM",G.scene);
  bladeM.albedoColor=new B.Color3(.88,.93,1); bladeM.metallic=.95; bladeM.roughness=.16;
  bladeM.emissiveColor=new B.Color3(.10,.16,.24);
  var blade=B.MeshBuilder.CreateBox("blade",{width:.05,height:.98,depth:.013},G.scene);
  blade.position.y=.62; blade.material=bladeM; blade.parent=kat;
  var edge=B.MeshBuilder.CreateBox("edge",{width:.010,height:.98,depth:.018},G.scene);
  edge.position.set(.028,.62,0);
  var edgeM=new B.StandardMaterial("edgeM",G.scene);
  edgeM.emissiveColor=new B.Color3(.75,1.5,1.9); edgeM.disableLighting=true;
  edge.material=edgeM; edge.parent=kat;
  var guard=B.MeshBuilder.CreateCylinder("guard",{diameter:.17,height:.025,tessellation:18},G.scene);
  guard.position.y=.12;
  var goldM=new B.PBRMaterial("goldM",G.scene);
  goldM.albedoColor=new B.Color3(.85,.62,.20); goldM.metallic=.9; goldM.roughness=.3;
  guard.material=goldM; guard.parent=kat;
  var grip=B.MeshBuilder.CreateCylinder("grip",{diameter:.045,height:.3,tessellation:10},G.scene);
  grip.position.y=-.03;
  var gripM=new B.PBRMaterial("gripM",G.scene);
  gripM.albedoColor=new B.Color3(.16,.10,.22); gripM.roughness=.8;
  grip.material=gripM; grip.parent=kat;
  kat.position.set(.48,1.02,.18); kat.rotation.set(.5,0,-.35);
  /* sombrero de paja a la espalda */
  var hat=new B.TransformNode("hat",G.scene); hat.parent=G.playerNode;
  var strawM=new B.PBRMaterial("strawM",G.scene);
  strawM.albedoColor=new B.Color3(.86,.72,.42); strawM.roughness=1;
  var brim=B.MeshBuilder.CreateCylinder("brim",{diameter:.62,height:.035,tessellation:24},G.scene);
  brim.material=strawM; brim.parent=hat;
  var crown=B.MeshBuilder.CreateSphere("crown",{diameter:.34,segments:14},G.scene);
  crown.scaling.y=.55; crown.position.y=.05; crown.material=strawM; crown.parent=hat;
  hat.position.set(0,1.36,-.30); hat.rotation.x=1.25;
  /* guanteletes (visibles con arma puño) */
  function gauntlet(){
    var grp=new B.TransformNode("gauntlet",G.scene);
    var fist=B.MeshBuilder.CreateSphere("fist",{diameter:.26,segments:12},G.scene);
    var fm=new B.PBRMaterial("fistM",G.scene);
    fm.albedoColor=new B.Color3(.75,.20,.32); fm.metallic=.55; fm.roughness=.35;
    fm.emissiveColor=new B.Color3(.22,.03,.06);
    fist.material=fm; fist.scaling.set(1,.85,1.25); fist.parent=grp;
    for(var i=0;i<3;i++){
      var spike=B.MeshBuilder.CreateCylinder("spike",
        {diameterTop:0,diameterBottom:.06,height:.22,tessellation:6},G.scene);
      spike.position.set((i-1)*.09,.16,-.02); spike.material=goldM; spike.parent=grp;
    }
    grp.setEnabled(false); return grp;
  }
  var gL=gauntlet(), gR=gauntlet();
  /* cola procedural con spring (segmentos en espacio mundo) */
  var tailSegs=[], tailPts=[];
  var tailM=new B.PBRMaterial("tailM",G.scene);
  tailM.albedoColor=new B.Color3(.20,.16,.34); tailM.roughness=.7;
  var tipM=new B.StandardMaterial("tipM",G.scene);
  tipM.emissiveColor=new B.Color3(1,.45,.70); tipM.disableLighting=true;
  for(var i=0;i<6;i++){
    var seg=B.MeshBuilder.CreateSphere("tail"+i,
      {diameter:.145-i*.013,segments:10},G.scene);
    seg.material=i===5?tipM:tailM; seg.scaling.set(1,1,1.7);
    tailSegs.push(seg); tailPts.push(new B.Vector3(0,1,-i*.22));
  }
  /* aura Sakura Trigger */
  var aura=B.MeshBuilder.CreateSphere("aura",{diameter:2.6,segments:18},G.scene);
  var auraM=new B.StandardMaterial("auraM",G.scene);
  auraM.emissiveColor=new B.Color3(1,.35,.62); auraM.disableLighting=true;
  auraM.alpha=0; auraM.backFaceCulling=false;
  aura.material=auraM; aura.parent=G.playerNode; aura.position.y=1.1;
  aura.isPickable=false;
  return {tpl:tpl,rig:rig,katana:kat,hat:hat,gauntletL:gL,gauntletR:gR,
    tailSegs:tailSegs,tailPts:tailPts,aura:aura,auraM:auraM,edgeM:edgeM};
};
/* poses Zeta según estado (combat/main decide la clave y fase) */
ASTRA.zetaPose = function(G,t){
  var s=G.state, run=s.moveMag>.12&&s.grounded, ph=s.runPhase;
  var pose={
    uaL:[0,0,1.18], uaR:[0,0,-1.18], laL:[-.35,0,0], laR:[-.55,0,0],
    spine:[.04,0,0], chest:[0,0,0], head:[0,0,0],
    ulL:[0,0,0],ulR:[0,0,0],llL:[.06,0,0],llR:[.06,0,0],hips:[0,0,0]
  };
  if(run){
    var sw=Math.sin(ph)*.85, sw2=Math.sin(ph+Math.PI)*.85;
    pose.ulL=[sw,0,0]; pose.ulR=[sw2,0,0];
    pose.llL=[Math.max(0,-Math.sin(ph))*.9+.1,0,0];
    pose.llR=[Math.max(0,Math.sin(ph))*.9+.1,0,0];
    pose.uaL=[sw2*.8,0,1.05]; pose.uaR=[sw*.8,0,-1.05];
    pose.laL=[-.9,0,0]; pose.laR=[-.9,0,0];
    pose.spine=[.22,Math.sin(ph)*.12,0]; pose.hips=[0,Math.sin(ph)*.10,0];
  }else if(s.grounded){
    var br=Math.sin(t*1.9)*.045;
    pose.uaL=[br,0,1.22]; pose.uaR=[-br,0,-1.22];
    pose.spine=[.03+br*.5,0,0]; pose.head=[0,Math.sin(t*.6)*.14,0];
  }
  if(!s.grounded){
    pose.ulL=[-.7,0,.08]; pose.llL=[1.15,0,0];
    pose.ulR=[.35,0,-.08]; pose.llR=[.5,0,0];
    pose.uaL=[-.6,0,1.7]; pose.uaR=[-.4,0,-1.7];
    pose.spine=[.16,0,0];
  }
  if(s.dashT>0){
    pose.spine=[.55,0,0]; pose.uaL=[.9,0,1.3]; pose.uaR=[.9,0,-1.3];
    pose.ulL=[-.9,0,0]; pose.llL=[1.2,0,0]; pose.ulR=[.7,0,0]; pose.llR=[.3,0,0];
  }
  if(s.hurtT>0){ pose.spine=[-.28,0,.12]; pose.head=[-.2,0,0];
    pose.uaL=[-.5,0,1.5]; pose.uaR=[-.5,0,-1.5]; }
  var atk=s.attack;
  if(atk){
    var a=Math.min(1,atk.t/atk.dur), swing=Math.sin(a*Math.PI);
    var wind=a<.3?-(a/.3):1-((a-.3)/.7)*1.6; /* anticipación + barrido */
    if(s.weapon==="puno"){
      if(atk.kind==="patada"||atk.kind==="aereo"){
        pose.ulR=[-1.9*swing,0,-.3*swing]; pose.llR=[.25,0,0];
        pose.spine=[.25,.7*swing,0]; pose.uaL=[-.8,0,1.4]; pose.uaR=[.6,0,-1.2];
      }else{
        var arm=atk.step%2===0?"R":"L";
        pose["ua"+arm]=[-1.75*swing,0,arm==="R"?-.25:.25];
        pose["la"+arm]=[-.15,0,0];
        pose["ua"+(arm==="R"?"L":"R")]=[.7*swing,0,arm==="R"?1.25:-1.25];
        pose.spine=[.30,(arm==="R"?-.55:.55)*swing,0];
        pose.ulL=[-.35,0,.1]; pose.llL=[.5,0,0]; pose.ulR=[.45,0,-.1]; pose.llR=[.35,0,0];
      }
    }else if(atk.kind==="disparo"){
      pose.uaR=[-1.55,0,-.12]; pose.laR=[-.08,0,0];
      pose.uaL=[.45,0,1.15]; pose.spine=[.08,-.35,0]; pose.head=[0,.3,0];
    }else if(atk.kind==="guardia"){
      pose.uaR=[-1.05,0,-.55]; pose.laR=[-1.15,0,0];
      pose.uaL=[-.75,0,.75]; pose.laL=[-1.3,0,0];
      pose.spine=[.18,.3,0]; pose.ulL=[-.4,0,.12]; pose.llL=[.65,0,0];
      pose.ulR=[.4,0,-.12]; pose.llR=[.5,0,0];
    }else{
      var dir=atk.step%2===0?1:-1;
      pose.uaR=[-2.15*swing-.25,0,-.55*dir*swing-.9*(1-swing)];
      pose.laR=[-.35*wind,0,0];
      pose.uaL=[.85*swing,0,1.25];
      pose.spine=[.34,.75*dir*swing,0];
      pose.chest=[0,.45*dir*swing,0];
      pose.ulL=[-.45,0,.12]; pose.llL=[.55,0,0];
      pose.ulR=[.5,0,-.12]; pose.llR=[.4,0,0];
      if(atk.kind==="lanzador"){ pose.uaR=[-2.7*swing,0,-.2]; pose.spine=[-.18,0,0]; }
      if(atk.kind==="remate"){ pose.uaR=[-2.9*swing,0,-.35]; pose.spine=[.55,0,0]; }
    }
  }
  if(s.triggerT>0){ pose.head=[-.12,0,0]; }
  return pose;
};
ASTRA.updateZetaVisual = function(G,dt,t){
  var s=G.state, z=G.zeta; if(!z) return;
  ASTRA.applyPose(z.rig,ASTRA.zetaPose(G,t),dt,s.attack?26:15);
  /* spring de pelo: balanceo con retardo según velocidad */
  var lag=Math.min(1,s.speedNow/8);
  z.rig.hair.forEach(function(rec,i){
    var sway=Math.sin(t*2.6+i*1.37)*.10+lag*.55;
    var q=BABYLON.Quaternion.FromEulerAngles(sway,0,Math.cos(t*2.1+i)*.07);
    rec.node.rotationQuaternion=rec.rest.multiply(q);
  });
  /* katana sigue la mano derecha (posición mundo → local del jugador) */
  var handR=z.rig.map[ASTRA.BONES.handR], handL=z.rig.map[ASTRA.BONES.handL];
  function toLocal(rec){
    if(!rec) return null;
    var wp=rec.node.getAbsolutePosition();
    var local=wp.subtract(G.playerNode.position);
    var c=Math.cos(-s.heading), sn=Math.sin(-s.heading);
    return new BABYLON.Vector3(local.x*c-local.z*sn,local.y,local.x*sn+local.z*c);
  }
  var atk=s.attack, a=atk?Math.min(1,atk.t/atk.dur):0, swing=Math.sin(a*Math.PI);
  if(s.weapon==="katana"){
    z.katana.setEnabled(true); z.gauntletL.setEnabled(false); z.gauntletR.setEnabled(false);
    var hp=toLocal(handR);
    if(hp) z.katana.position.copyFrom(hp);
    if(atk&&atk.kind!=="disparo"){
      var dir=atk.step%2===0?1:-1;
      z.katana.rotation.set(1.15-swing*2.3,dir*swing*.9,dir*(-.5-swing*1.15));
    }else if(atk&&atk.kind==="guardia"){
      z.katana.rotation.set(.4,.5,-1.15);
    }else{
      z.katana.rotation.set(1.02+Math.sin(t*1.9)*.05,0,-.55);
    }
    z.edgeM.emissiveColor = s.triggerT>0
      ? new BABYLON.Color3(2.1,.8,1.3) : new BABYLON.Color3(.75,1.5,1.9);
  }else{
    z.katana.setEnabled(false);
    z.gauntletL.setEnabled(true); z.gauntletR.setEnabled(true);
    var lp=toLocal(handL), rp=toLocal(handR);
    if(lp){ z.gauntletL.position.copyFrom(lp); }
    if(rp){ z.gauntletR.position.copyFrom(rp); }
    z.gauntletL.rotation.y=s.heading; z.gauntletR.rotation.y=s.heading;
    /* gauntlets are world-space: convert back */
    [ [z.gauntletL,handL],[z.gauntletR,handR] ].forEach(function(pair){
      if(pair[1]) pair[0].position.copyFrom(pair[1].node.getAbsolutePosition());
    });
  }
  /* cola spring en mundo */
  var back=new BABYLON.Vector3(
    G.playerNode.position.x-Math.sin(s.heading)*.24,
    G.playerNode.position.y+1.02,
    G.playerNode.position.z-Math.cos(s.heading)*.24);
  var prev=back;
  for(var i=0;i<z.tailSegs.length;i++){
    var p=z.tailPts[i];
    var target=prev.add(new BABYLON.Vector3(
      -Math.sin(s.heading)*.155+Math.sin(t*3.1-i*.8)*.04,
      -.045+Math.sin(t*4-i)*.018,
      -Math.cos(s.heading)*.155+Math.cos(t*2.7-i*.8)*.04));
    p.x+=(target.x-p.x)*Math.min(1,dt*(16-i*1.6));
    p.y+=(target.y-p.y)*Math.min(1,dt*(16-i*1.6));
    p.z+=(target.z-p.z)*Math.min(1,dt*(16-i*1.6));
    z.tailSegs[i].position.copyFrom(p);
    z.tailSegs[i].lookAt(prev);
    prev=p;
  }
  /* aura trigger + pétalos en espiral */
  if(s.triggerT>0&&ASTRA.gfxImpact&&Math.random()<.55)
    ASTRA.gfxImpact(G,new BABYLON.Vector3(
      s.pos.x+(Math.random()-.5)*1.6,s.pos.y+.4+Math.random()*1.4,
      s.pos.z+(Math.random()-.5)*1.6),
      new BABYLON.Color3(1,.45,.68),3,.55);
  var targetAlpha=s.triggerT>0?.20+Math.sin(t*9)*.06:0;
  z.auraM.alpha+=(targetAlpha-z.auraM.alpha)*Math.min(1,dt*7);
  var sc=1+Math.sin(t*7)*.06; z.aura.scaling.setAll(sc);
  if(ASTRA.saltoActor)ASTRA.saltoActor(G,dt,t);
};
/* --- actor glTF con animaciones propias (enemigo/NPC/Kitsu) --- */
ASTRA.loadActor = async function(G,file,height){
  var tpl=await ASTRA.loadTemplate(G,file,height);
  var node=new BABYLON.TransformNode("actor_"+file,G.scene);
  tpl.wrap.parent=node; tpl.wrap.setEnabled(true);
  var anims={}; /* actores sin caster: la sombra la ponen casas/árboles/Zeta (calls) */
  try{ ASTRA.gfxPolishActor(G,tpl.meshes,.55); }catch(e){}
  tpl.anims.forEach(function(a){ anims[a.name.toLowerCase()]=a;
    a.enableBlending=true; a.blendingSpeed=.12; });
  var current=null;
  function play(substr,loop,speed){
    var key=Object.keys(anims).filter(function(k){return k.indexOf(substr)>=0;})[0];
    if(!key) return null;
    var a=anims[key];
    if(current===a) { a.speedRatio=speed||1; return a; }
    if(current) current.stop();
    a.start(loop!==false,1,a.from,a.to,false);
    a.speedRatio=speed||1;
    current=a; return a;
  }
  return {node:node,tpl:tpl,anims:anims,play:play,
    stop:function(){ if(current)current.stop(); current=null; },
    currentName:function(){ return current?current.name:null; }};
};
ASTRA.loadKaede = async function(G,x,z,ry){
  var tpl=await ASTRA.loadTemplate(G,"kaede.vrm",1.66);
  var node=new BABYLON.TransformNode("kaede",G.scene);
  node.position.set(x,ASTRA.groundHeight(x,z),z); node.rotation.y=ry;
  tpl.wrap.parent=node; tpl.wrap.setEnabled(true); tpl.wrap.rotation.y=Math.PI;
  var rig=ASTRA.collectBones(tpl.skeletons);
  try{ ASTRA.gfxPolishActor(G,tpl.meshes,.85); }catch(e){}
  return {node:node,rig:rig,tpl:tpl};
};
ASTRA.updateKaede = function(G,dt,t){
  if(!G.kaede) return;
  var br=Math.sin(t*1.7)*.05;
  var wave=G.dialogue&&G.dialogue.who==="Kaede";
  ASTRA.applyPose(G.kaede.rig,{
    uaL:[br,0,1.2],laL:[-.4,0,0],
    uaR:wave?[-2.6+Math.sin(t*7)*.35,0,-.5]:[-br,0,-1.2],
    laR:wave?[-.5+Math.sin(t*7)*.4,0,0]:[-.4,0,0],
    spine:[.03,Math.sin(t*.5)*.08,0],head:[0,Math.sin(t*.45)*.16,0],
    llL:[.05,0,0],llR:[.05,0,0]},dt,10);
  G.kaede.rig.hair.forEach(function(rec,i){
    var q=BABYLON.Quaternion.FromEulerAngles(Math.sin(t*2.2+i*1.3)*.07,0,0);
    rec.node.rotationQuaternion=rec.rest.multiply(q);
  });
};
