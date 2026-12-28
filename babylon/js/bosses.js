"use strict";
/* Jefes y mazmorra Fase 2: Templo Subterráneo accesible (puerta en el
   santuario del lago), puzle de 3 braseros + reja, Guardián jefe, Oni con
   fase 2 y esbirros, duelo contra Kaede con fase 2 y revancha, intros
   cinematográficas con letterbox y finish con rango. */
ASTRA.DUNGEON = {x:32,entryZ:-89,brazierZ:-101,gateZ:-108,arenaZ:-119};
function bmat(G,color,emissive,alpha){
  var m=new BABYLON.StandardMaterial("bossM",G.scene);
  m.diffuseColor=BABYLON.Color3.FromHexString(color);
  if(emissive){ m.emissiveColor=BABYLON.Color3.FromHexString(emissive);
    m.disableLighting=true; }
  if(alpha!==undefined)m.alpha=alpha;
  return m;
}
ASTRA.buildDungeon = function(G){
  var B=BABYLON, scene=G.scene, D=ASTRA.DUNGEON;
  var grp=new B.TransformNode("dungeon",scene);
  G.dungeonGroup=grp;
  G.boxes=G.boxes||[];
  var stone=ASTRA.gfxPBR(G,"dungeonStone","pbr-roca",3,1.6,"#8d94a6",.95),
      stoneDark=ASTRA.gfxPBR(G,"dungeonStoneDark","pbr-roca",3,1.6,"#5c6274",.97),
      stoneLight=ASTRA.gfxPBR(G,"dungeonStoneLight","pbr-roca",2.4,1.4,"#aab2c4",.92),
      gold=bmat(G,"#d9a441","#6b4a00"),
      wood=ASTRA.gfxPBR(G,"dungeonWood","pbr-tablones",2,1,"#a87c52",.9);
  gold.emissiveColor=new BABYLON.Color3(.18,.11,.02);
  gold.disableLighting=false;
  gold.specularColor=new BABYLON.Color3(.08,.06,.02);
  gold.diffuseColor=BABYLON.Color3.FromHexString("#9a742f");
  /* suelo de piedra */
  var floor=B.MeshBuilder.CreateGround("dungeonFloor",{width:30,height:52},scene);
  floor.position.set(D.x,.02,-109);
  floor.material=ASTRA.gfxPBR(G,"dungeonFloorM","pbr-adoquin",9,15,"#7e8698",.9);
  floor.receiveShadows=true; floor.parent=grp;
  var carpet=B.MeshBuilder.CreateGround("dungeonCarpet",{width:4.4,height:44},scene);
  carpet.position.set(D.x,.045,-109);
  carpet.material=(function(){
    var t=new B.DynamicTexture("carpet",{width:128,height:256},scene,false);
    var g=t.getContext();
    g.fillStyle="#5c1a28"; g.fillRect(0,0,128,256);
    g.strokeStyle="#c9a24d"; g.lineWidth=5; g.strokeRect(9,9,110,238);
    g.lineWidth=2; g.strokeRect(20,20,88,216);
    g.fillStyle="rgba(201,162,77,.85)";
    for(var i=0;i<6;i++){
      g.save(); g.translate(64,34+i*38); g.rotate(Math.PI/4);
      g.fillRect(-11,-11,22,22); g.restore();
    }
    t.update(); t.wrapV=B.Texture.WRAP_ADDRESSMODE; t.vScale=9;
    var m=new B.PBRMaterial("carpetM",scene);
    m.albedoTexture=t; m.roughness=.96; m.metallic=0;
    m.environmentIntensity=.45;
    return m;
  })();
  carpet.parent=grp; carpet.receiveShadows=true;
  function wall(x,z,w,d,h,material){
    var m=B.MeshBuilder.CreateBox("dwall",{width:w,height:h||6,depth:d},scene);
    m.position.set(x,(h||6)/2,z); m.material=material||stone;
    m.receiveShadows=true; m.parent=grp;
    G.boxes.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,dungeon:true});
    return m;
  }
  /* perímetro: sala de entrada + sala de braseros + arena */
  wall(D.x,-85.5,30,1.2);                    /* norte (entrada) */
  wall(D.x,-132.5,30,1.2);                   /* sur arena */
  wall(D.x-14.5,-109,1.2,48); wall(D.x+14.5,-109,1.2,48);
  /* muros de la reja con hueco central de 5 m */
  wall(D.x-9.5,D.gateZ,11,1.0,6.5,stoneLight);
  wall(D.x+9.5,D.gateZ,11,1.0,6.5,stoneLight);
  var lintel=B.MeshBuilder.CreateBox("lintel",{width:7,height:1.6,depth:1.1},scene);
  lintel.position.set(D.x,5.6,D.gateZ); lintel.material=stoneLight; lintel.parent=grp;
  /* pilares */
  [[-10,-92],[10,-92],[-10,-100],[10,-100],[-11,-114],[11,-114],
   [-11,-126],[11,-126]].forEach(function(p){
    var pil=B.MeshBuilder.CreateCylinder("pillar",{diameter:1.5,height:6.4,
      tessellation:10},scene);
    pil.position.set(D.x+p[0],3.2,p[1]); pil.material=stoneLight;
    pil.parent=grp; pil.receiveShadows=true;
    var cap=B.MeshBuilder.CreateBox("pillarCap",{width:2,height:.5,depth:2},scene);
    cap.position.set(D.x+p[0],6.2,p[1]); cap.material=gold; cap.parent=grp;
    G.colliders.push({x:D.x+p[0],z:p[1],r:.95,dungeon:true});
  });
  /* antorchas */
  G.dungeonTorches=[];
  [[-13,-90],[13,-90],[-13,-104],[13,-104],[-13,-120],[13,-120]].forEach(
  function(p,i){
    var stick=B.MeshBuilder.CreateCylinder("torch",{diameter:.12,height:.9,
      tessellation:6},scene);
    stick.position.set(D.x+p[0],2.6,p[1]); stick.rotation.z=p[0]<0?.4:-.4;
    stick.material=wood; stick.parent=grp;
    var flame=B.MeshBuilder.CreateCylinder("torchFlame",{diameterTop:.04,
      diameterBottom:.34,height:.75,tessellation:8},scene);
    flame.position.set(D.x+p[0]+(p[0]<0?.25:-.25),3.25,p[1]);
    flame.material=bmat(G,"#ff9a3c","#ff6a00",.92);
    flame.material.emissiveColor=new B.Color3(1.7,.72,.18);
    flame.parent=grp; flame.isPickable=false;
    G.dungeonTorches.push(flame);
  });
  /* braseros del puzle */
  G.braziers=[];
  [-7,0,7].forEach(function(off,i){
    var x=D.x+off, z=D.brazierZ;
    var base=B.MeshBuilder.CreateCylinder("brazierBase",{diameterTop:.7,
      diameterBottom:1.0,height:1.1,tessellation:10},scene);
    base.position.set(x,.55,z); base.material=stoneLight; base.parent=grp;
    var bowl=B.MeshBuilder.CreateCylinder("brazierBowl",{diameterTop:1.5,
      diameterBottom:.8,height:.5,tessellation:12},scene);
    bowl.position.set(x,1.3,z); bowl.material=gold; bowl.parent=grp;
    var flame=B.MeshBuilder.CreateCylinder("brazierFlame",{diameterTop:.06,
      diameterBottom:.85,height:1.5,tessellation:10},scene);
    flame.position.set(x,2.2,z);
    flame.material=bmat(G,"#ffb03c","#ff7a00",.94);
    flame.material.emissiveColor=new B.Color3(1.8,.85,.22);
    flame.parent=grp; flame.isPickable=false;
    var core=B.MeshBuilder.CreateSphere("brazierCore",{diameter:.55,segments:10},scene);
    core.position.set(x,1.75,z);
    core.material=bmat(G,"#fde68a","#fbbf24");
    core.material.emissiveColor=new B.Color3(1.9,1.25,.45); core.parent=grp;
    core.isPickable=false;
    G.braziers.push({flame:flame,core:core,x:x,z:z});
    G.colliders.push({x:x,z:z,r:.85,dungeon:true});
    ASTRA.addInteract(G,x,z,2.7,"Encender brasero ("+(i+1)+"/3)",function(){
      if(G.sys.dungeon.braseros[i])return;
      G.sys.dungeon.braseros[i]=true;
      ASTRA.refreshDungeon(G);
      var n=G.sys.dungeon.braseros.filter(Boolean).length;
      ASTRA.toast(G,"🔥 Brasero encendido ("+n+"/3)");
      if(ASTRA.sfx)ASTRA.sfx(G,"quest");
      ASTRA.questEvent(G,"brasero");
      if(n>=3&&!G.sys.dungeon.gateOpen){
        G.sys.dungeon.gateOpen=true;
        ASTRA.banner(G,"⛩ LA REJA SE ABRE","El Guardián despierta en la arena…",3600);
        if(ASTRA.sfx)ASTRA.sfx(G,"gate");
        G.state.slowmo=Math.max(G.state.slowmo,.5);
      }
      ASTRA.saveSoon(G);
    },function(){ return !G.sys.dungeon.braseros[i]; });
  });
  /* reja */
  var gate=new B.TransformNode("gate",scene);
  gate.position.set(D.x,0,D.gateZ); gate.parent=grp;
  for(var i=0;i<9;i++){
    var bar=B.MeshBuilder.CreateCylinder("gateBar",{diameter:.14,height:5.2,
      tessellation:6},scene);
    bar.position.set(-2.4+i*.6,2.6,0); bar.material=stoneDark; bar.parent=gate;
  }
  [1.1,3.4].forEach(function(y){
    var cross=B.MeshBuilder.CreateBox("gateCross",{width:5.4,height:.28,depth:.2},scene);
    cross.position.y=y; cross.material=gold; cross.parent=gate;
  });
  G.gate=gate;
  /* altar del Guardián + salida */
  var altar=B.MeshBuilder.CreateBox("altar",{width:5,height:.7,depth:3},scene);
  altar.position.set(D.x,.35,-128); altar.material=stoneLight; altar.parent=grp;
  G.colliders.push({x:D.x,z:-128,r:2.2,dungeon:true});
  var exitGlow=B.MeshBuilder.CreateTorus("exitPortal",{diameter:2.6,thickness:.14,
    tessellation:28},scene);
  exitGlow.position.set(D.x,1.7,-86.6);
  exitGlow.material=bmat(G,"#a5f3fc","#38bdf8",.9);
  exitGlow.parent=grp; exitGlow.isPickable=false;
  G.exitPortal=exitGlow;
  /* puerta de entrada en el santuario del lago */
  var doorGlow=B.MeshBuilder.CreateTorus("doorPortal",{diameter:2.8,thickness:.15,
    tessellation:28},scene);
  doorGlow.position.set(32,1.8,-56.8);
  doorGlow.material=bmat(G,"#fbcfe8","#f472b6",.9);
  doorGlow.isPickable=false;
  G.doorPortal=doorGlow;
  ASTRA.addInteract(G,32,-55.6,3.2,"⛩ Entrar al Templo Subterráneo",function(){
    var s=G.state;
    s.pos.x=D.x; s.pos.z=D.entryZ; s.pos.y=0; s.heading=Math.PI;
    ASTRA.input.camYaw=0;
    ASTRA.toast(G,"⛩ Templo Subterráneo — enciende los 3 braseros");
    if(ASTRA.sfx)ASTRA.sfx(G,"gate");
    ASTRA.saveSoon(G);
  });
  ASTRA.addInteract(G,D.x,-87.5,3.0,"Salir al lago",function(){
    var s=G.state;
    s.pos.x=32; s.pos.z=-52.5; s.pos.y=0; s.heading=0;
    ASTRA.input.camYaw=Math.PI;
    ASTRA.toast(G,"🌸 Lago de la Luna");
    ASTRA.saveSoon(G);
  });
  /* luces cálidas de mazmorra (pocas, según tier) */
  var nLights=Math.max(2,G.tierCfg.pointLights);
  [[D.x,-94],[D.x,-104],[D.x,-116],[D.x,-126]].slice(0,nLights+1).forEach(
  function(p){
    var pl=new B.PointLight("dungeonLight",new B.Vector3(p[0],4.2,p[1]),scene);
    pl.diffuse=new B.Color3(1,.68,.38); pl.intensity=34; pl.range=21;
    pl.parent=grp;
    (G.pointLights=G.pointLights||[]).push(pl);
  });
  /* haces de luz falsos desde el techo + cristales emisivos */
  var rayMat=new B.StandardMaterial("godRayM",scene);
  rayMat.emissiveColor=new B.Color3(.55,.68,.95);
  rayMat.disableLighting=true; rayMat.alpha=.10;
  rayMat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
  rayMat.alphaMode=B.Engine.ALPHA_ADD;
  rayMat.backFaceCulling=false;
  [[D.x-6,-97],[D.x+5,-113],[D.x,-124]].forEach(function(p){
    var ray=B.MeshBuilder.CreateCylinder("godRay",
      {diameterTop:1.1,diameterBottom:3.4,height:7,tessellation:14},scene);
    ray.position.set(p[0],3.4,p[1]); ray.rotation.z=.16;
    ray.material=rayMat; ray.isPickable=false; ray.parent=grp;
  });
  var crysMat=new B.PBRMaterial("dungeonCrystalM",scene);
  crysMat.albedoColor=new B.Color3(.45,.75,1); crysMat.roughness=.15;
  crysMat.metallic=0;
  crysMat.emissiveColor=new B.Color3(.22,.5,.85);
  crysMat.environmentIntensity=1.2;
  [[-12.5,-95],[12.5,-99],[-12.5,-111],[12.5,-121],[-8,-129],[8,-129]
  ].forEach(function(p,i){
    var cr=B.MeshBuilder.CreateCylinder("dungeonCrystal",
      {diameterTop:0,diameterBottom:.85,height:2.1,tessellation:6},scene);
    cr.position.set(D.x+p[0],.95,p[1]);
    cr.rotation.set((i%3-1)*.22,i*1.1,(i%2? .18:-.18));
    cr.material=crysMat; cr.isPickable=false; cr.parent=grp;
  });
  ASTRA.refreshDungeon(G);
  grp.setEnabled(false);
};
ASTRA.refreshDungeon = function(G){
  if(!G.braziers)return;
  G.braziers.forEach(function(b,i){
    var lit=G.sys.dungeon.braseros[i];
    b.flame.setEnabled(lit); b.core.setEnabled(lit);
  });
  if(G.gate)G.gate.position.y=G.sys.dungeon.gateOpen?-5.4:0;
};
/* ---------- intros cinematográficas ---------- */
ASTRA.startCine = function(G,name,sub,targetPos,dur){
  G.cine={t:0,dur:dur||2.8,target:targetPos.clone()};
  ASTRA.letterbox(true);
  ASTRA.banner(G,name,sub,(dur||2.8)*1000);
  if(ASTRA.sfx)ASTRA.sfx(G,"boss");
};
ASTRA.endCine = function(G){
  G.cine=null; ASTRA.letterbox(false);
  var b=document.getElementById("banner");
  if(b)b.classList.remove("show");
};
/* ---------- jefes ---------- */
ASTRA.GUARDIAN_DEF = {name:"Guardián del Templo",file:"esqueleto.glb",h:3.1,
  hp:1250,dmg:24,speed:2.9,range:3.2,xp:340,gold:300,boss:true,
  anim:{idle:"idle",move:"running",atk:"attack",death:"death"}};
ASTRA.KAEDE_DEF = {name:"Kaede",h:1.66,hp:720,dmg:16,speed:4.6,range:2.3,
  xp:300,gold:250,boss:true,duel:true,
  anim:{idle:"idle",move:"run",atk:"attack",death:"death"}};
ASTRA.initBosses = async function(G){
  ASTRA.buildDungeon(G);
  /* Guardián */
  try{
    var actor=await ASTRA.loadActor(G,ASTRA.GUARDIAN_DEF.file,ASTRA.GUARDIAN_DEF.h);
    actor.node.position.set(ASTRA.DUNGEON.x,0,ASTRA.DUNGEON.arenaZ-4);
    actor.play("idle",true,.7);
    var guardian={kind:"guardian",def:ASTRA.GUARDIAN_DEF,
      name:ASTRA.GUARDIAN_DEF.name,actor:actor,
      home:{x:ASTRA.DUNGEON.x,z:ASTRA.DUNGEON.arenaZ-4},
      hp:ASTRA.GUARDIAN_DEF.hp,maxHp:ASTRA.GUARDIAN_DEF.hp,
      alive:!G.sys.dungeon.guardianDead,heading:0,vy:0,airY:0,stun:0,
      atkCd:1.5,windup:0,turn:true,slot:0,respawnT:1e9,flash:0,
      chargeT:0,eliteCd:0,aggro:false,deadT:0,phase:1,introDone:false,
      slamCd:5,radialCd:8};
    if(!guardian.alive)actor.node.setEnabled(false);
    G.guardian=guardian;
    G.enemies.push(guardian);
  }catch(e){ G.errors.push("guardian: "+e.message); }
  /* esbirros de reserva para fases (slimes) */
  G.minionPool=[];
  for(var i=0;i<4;i++){
    try{
      var mActor=await ASTRA.loadActor(G,"slime.glb",.95);
      mActor.node.setEnabled(false);
      var minion={kind:"slime",def:ASTRA.ENEMY_DEFS.slime,name:"Slime invocado",
        actor:mActor,home:{x:0,z:0},hp:ASTRA.ENEMY_DEFS.slime.hp,
        maxHp:ASTRA.ENEMY_DEFS.slime.hp,alive:false,heading:0,vy:0,airY:0,
        stun:0,atkCd:1,windup:0,turn:false,slot:i,respawnT:1e9,flash:0,
        chargeT:0,eliteCd:0,aggro:false,deadT:0,minion:true};
      G.minionPool.push(minion);
      G.enemies.push(minion);
    }catch(e){ G.errors.push("minion: "+e.message); }
  }
  /* Oni: marca de fase */
  var oni=G.enemies.filter(function(e){return e.kind==="oni";})[0];
  if(oni){ oni.phase=1; oni.introDone=false; oni.slamCd=6;
    if(G.sys.oniDead){ oni.alive=false; oni.actor.node.setEnabled(false);
      oni.respawnT=1e9; } }
  G.dungeon=true;
};
ASTRA.summonMinions = function(G,x,z,n){
  var spawned=0;
  G.minionPool.forEach(function(m){
    if(spawned>=n||m.alive)return;
    var a=spawned/n*Math.PI*2;
    m.alive=true; m.hp=m.maxHp; m.aggro=true; m.deadT=0; m.airY=0; m.vy=0;
    m.home={x:x+Math.sin(a)*4,z:z+Math.cos(a)*4};
    m.actor.node.position.set(m.home.x,ASTRA.groundHeight(m.home.x,m.home.z),m.home.z);
    m.actor.node.setEnabled(true);
    m.actor.play("walk",true,1.2);
    spawned++;
  });
  if(spawned)ASTRA.toast(G,"☠ ¡Invoca "+spawned+" esbirros!");
  return spawned;
};
ASTRA.slamTelegraph = function(G,e,radius,dmg){
  var p=e.actor.node.position;
  var ring=BABYLON.MeshBuilder.CreateTorus("slamRing",{diameter:radius*2,
    thickness:.22,tessellation:36},G.scene);
  ring.rotation.x=Math.PI/2;
  ring.position.set(p.x,ASTRA.groundHeight(p.x,p.z)+.15,p.z);
  ring.material=bmat(G,"#f87171","#dc2626",.85);
  ring.isPickable=false;
  G.telegraphs=G.telegraphs||[];
  G.telegraphs.push({mesh:ring,t:0,dur:.85,x:p.x,z:p.z,radius:radius,dmg:dmg});
  if(ASTRA.sfx)ASTRA.sfx(G,"boss");
};
ASTRA.radialShots = function(G,e,n,dmg){
  var p=e.actor.node.position;
  for(var i=0;i<n;i++){
    var a=i/n*Math.PI*2+G.time;
    var m=BABYLON.MeshBuilder.CreateSphere("bossBolt",{diameter:.4,segments:10},G.scene);
    m.material=bmat(G,"#c084fc","#9333ea"); m.isPickable=false;
    m.position.set(p.x,p.y+e.def.h*.7,p.z);
    G.projectiles.push({mesh:m,friendly:false,t:0,dmg:dmg,
      vel:new BABYLON.Vector3(Math.sin(a)*8.5,.6,Math.cos(a)*8.5)});
  }
  if(ASTRA.sfx)ASTRA.sfx(G,"shoot");
};
/* duelo Kaede */
ASTRA.startKaedeDuel = function(G,rematch){
  if(G.duelActive||!G.kaede)return;
  var def=Object.assign({},ASTRA.KAEDE_DEF);
  if(rematch){ def.hp=980; def.dmg=21; def.speed=5.3; def.name="Kaede (revancha)"; }
  var node=G.kaede.node;
  node.position.set(0,0,-30);
  var e={kind:"kaede",def:def,name:def.name,
    actor:{node:node,play:function(){},tpl:G.kaede.tpl},
    home:{x:0,z:-30},hp:def.hp,maxHp:def.hp,alive:true,heading:Math.PI,
    vy:0,airY:0,stun:0,atkCd:1.2,windup:0,turn:true,slot:0,respawnT:1e9,
    flash:0,chargeT:0,eliteCd:0,aggro:true,deadT:0,phase:1,customAI:true,
    rematch:!!rematch,stateT:0,duelState:"approach",introDone:false};
  G.kaedeEnemy=e;
  G.enemies.push(e);
  G.duelActive=true;
  G.sys.story.duel.met=true; G.sys.story.duel.unlocked=true;
  G.state.lock=e;
  ASTRA.startCine(G,rematch?"⚔ REVANCHA: KAEDE":"⚔ DUELO: KAEDE",
    "Vence con estilo — rango D–SSS en juego",
    new BABYLON.Vector3(0,1.4,-30),2.8);
  ASTRA.saveSoon(G);
};
ASTRA.endKaedeDuel = function(G,won){
  var e=G.kaedeEnemy;
  G.duelActive=false;
  if(e){
    var i=G.enemies.indexOf(e);
    if(i>=0)G.enemies.splice(i,1);
    if(G.state.lock===e)G.state.lock=null;
  }
  G.kaedeEnemy=null;
  if(G.kaede){
    G.kaede.node.position.set(-3.2,ASTRA.groundHeight(-3.2,-27.5),-27.5);
    G.kaede.node.rotation.y=.7;
  }
  if(won){
    var duel=G.sys.story.duel;
    duel.wins++;
    if(e&&e.rematch)duel.rematchWon=true;
    if(!duel.won){
      duel.won=true; duel.reward=true;
      G.state.gold+=250;
      ASTRA.addItem(G,"talisman_viento");
      ASTRA.toast(G,"🌸 Kaede se inclina: «Tu estilo… es de verdad». +250 🪙");
    }else{
      G.state.gold+=180;
      ASTRA.toast(G,"🌸 Revancha ganada. Kaede ríe: «Otra vez será». +180 🪙");
    }
    ASTRA.questEvent(G,"duel");
    ASTRA.checkReputation(G);
    if(G.sys.quest.stage>=8)ASTRA.finalVictory(G);
  }
  ASTRA.saveSoon(G);
};
ASTRA.onBossKilled = function(G,e){
  if(e.kind==="guardian"){
    G.sys.dungeon.guardianDead=true;
    ASTRA.addItem(G,"talisman_templo");
    ASTRA.bossVictory(G,"Guardián del Templo","Talismán del Guardián obtenido");
    ASTRA.questEvent(G,"guardian");
    ASTRA.checkReputation(G);
  }else if(e.kind==="oni"){
    G.sys.oniDead=true;
    ASTRA.addItem(G,"katana_ignea");
    ASTRA.bossVictory(G,"Oni del templo","Katana ígnea obtenida");
    ASTRA.questEvent(G,"oni");
    ASTRA.checkReputation(G);
    if(G.sys.quest.stage>=8)ASTRA.finalVictory(G);
  }else if(e.kind==="kaede"){
    ASTRA.bossVictory(G,e.rematch?"Revancha con Kaede":"Duelo con Kaede",
      "Kaede reconoce tu estilo");
    setTimeout(function(){ ASTRA.endKaedeDuel(G,true); },1200);
  }
  ASTRA.saveSoon(G);
};
/* tick de jefes: fases, intros, ataques especiales, IA Kaede */
ASTRA.bossesTick = function(G,dt,t){
  var s=G.state;
  /* grupo mazmorra solo cerca/dentro; superficie oculta dentro */
  var inDungeon=s.pos.z<-80;
  if(G.dungeonGroup)G.dungeonGroup.setEnabled(inDungeon||s.pos.z<-44);
  if(G.doorPortal){
    G.doorPortal.rotation.z=t*.8;
    G.doorPortal.setEnabled(!inDungeon&&
      Math.hypot(s.pos.x-32,s.pos.z+56)<46);
  }
  if(G.exitPortal)G.exitPortal.rotation.z=-t*.8;
  if(G.dungeonTorches)G.dungeonTorches.forEach(function(f,i){
    var sc=1+Math.sin(t*10+i*1.7)*.16;
    f.scaling.set(sc,1+Math.sin(t*12+i)*.2,sc);
  });
  if(G.braziers)G.braziers.forEach(function(b,i){
    if(b.flame.isEnabled()){
      var sc=1+Math.sin(t*8+i*2.1)*.13;
      b.flame.scaling.set(sc,1+Math.sin(t*10+i)*.16,sc);
    }
  });
  /* reja cerrada bloquea el paso (caja dinámica) */
  if(G.gate&&!G.sys.dungeon.gateOpen&&inDungeon){
    if(Math.abs(s.pos.x-ASTRA.DUNGEON.x)<2.9&&
       Math.abs(s.pos.z-ASTRA.DUNGEON.gateZ)<.75){
      s.pos.z=ASTRA.DUNGEON.gateZ+(s.pos.z>ASTRA.DUNGEON.gateZ?.75:-.75);
    }
  }
  /* telegrafías de golpe de área */
  if(G.telegraphs){
    for(var i=G.telegraphs.length-1;i>=0;i--){
      var tg=G.telegraphs[i]; tg.t+=dt;
      var f=tg.t/tg.dur;
      tg.mesh.scaling.setAll(.55+f*.45);
      tg.mesh.material.alpha=.45+f*.5;
      if(f>=1){
        var d=Math.hypot(s.pos.x-tg.x,s.pos.z-tg.z);
        if(d<tg.radius&&s.grounded)
          ASTRA.damagePlayer(G,tg.dmg,{x:tg.x,z:tg.z});
        else if(d<tg.radius)ASTRA.toast(G,"💨 ¡Saltaste la onda!");
        if(ASTRA.sfx)ASTRA.sfx(G,"hit");
        G.shake=Math.max(G.shake||0,.35);
        tg.mesh.dispose(); G.telegraphs.splice(i,1);
      }
    }
  }
  /* intros + fases Oni/Guardián */
  G.enemies.forEach(function(e){
    if(!e.alive||(e.kind!=="oni"&&e.kind!=="guardian"))return;
    var p=e.actor.node.position;
    var dist=Math.hypot(p.x-s.pos.x,p.z-s.pos.z);
    if(e.kind==="guardian"&&!G.sys.dungeon.gateOpen){
      e.aggro=false; return;
    }
    if(!e.introDone&&dist<(e.kind==="guardian"?17:19)){
      e.introDone=true; e.aggro=true;
      ASTRA.startCine(G,e.kind==="guardian"?"⛩ EL GUARDIÁN":"👹 ONI DEL TEMPLO",
        e.kind==="guardian"?"El templo subterráneo defiende su tesoro":
          "Algo grande respira junto al templo…",
        new BABYLON.Vector3(p.x,e.def.h*.7,p.z),2.8);
      s.lock=e;
    }
    if(e.phase===1&&e.hp<e.maxHp*.5&&e.hp>0){
      e.phase=2;
      e.def=Object.assign({},e.def,{dmg:Math.round(e.def.dmg*1.3),
        speed:e.def.speed*1.28});
      e.actor.node.scaling.setAll(1.14);
      ASTRA.banner(G,"🔥 ¡"+e.name.toUpperCase()+" SE ENFURECE!",
        "Fase 2: más rápido, más daño, esbirros",3000);
      ASTRA.letterbox(true);
      setTimeout(function(){ if(!G.cine)ASTRA.letterbox(false); },3100);
      if(ASTRA.sfx)ASTRA.sfx(G,"boss");
      G.shake=Math.max(G.shake||0,.5);
      ASTRA.summonMinions(G,p.x,p.z,2);
      ASTRA.radialShots(G,e,8,Math.round(e.def.dmg*.7));
    }
    if(e.aggro&&dist<26){
      e.slamCd-=dt; e.radialCd=(e.radialCd||8)-dt;
      if(e.slamCd<=0&&dist<7){
        e.slamCd=e.phase===2?4.2:6;
        ASTRA.slamTelegraph(G,e,e.phase===2?5.2:4.4,
          Math.round(e.def.dmg*1.15));
        e.actor.play(e.def.anim.atk,false,1);
      }
      if(e.phase===2&&e.radialCd<=0){
        e.radialCd=9;
        ASTRA.radialShots(G,e,10,Math.round(e.def.dmg*.65));
      }
    }
  });
  /* IA Kaede */
  var k=G.kaedeEnemy;
  if(k&&k.alive&&G.duelActive){
    var kp=k.actor.node.position;
    var dx=s.pos.x-kp.x, dz=s.pos.z-kp.z, dist=Math.hypot(dx,dz);
    k.heading=Math.atan2(dx,dz);
    k.actor.node.rotation.y=k.heading+Math.PI;
    if(k.flash>0)k.flash-=dt;
    if(k.phase===1&&k.hp<k.maxHp*.5&&k.hp>0){
      k.phase=2; k.def=Object.assign({},k.def,{speed:k.def.speed*1.3,
        dmg:Math.round(k.def.dmg*1.25)});
      ASTRA.banner(G,"🌸 ¡KAEDE: SAKURA TRIGGER!",
        "Fase 2: pétalos, velocidad y shuriken",3000);
      if(ASTRA.sfx)ASTRA.sfx(G,"trigger");
    }
    k.atkCd-=dt; k.stateT-=dt;
    if(k.stun>0){ k.stun-=dt; }
    else if(k.windup>0){
      k.windup-=dt;
      if(k.windup<=0){
        if(dist<k.def.range+1.2)ASTRA.damagePlayer(G,k.def.dmg,kp);
        else if(k.phase===2){
          /* shuriken de pétalos */
          var m=BABYLON.MeshBuilder.CreateTorus("kaedeShuriken",
            {diameter:.4,thickness:.07,tessellation:4},G.scene);
          m.material=bmat(G,"#f9a8d4","#ec4899"); m.isPickable=false;
          m.position.set(kp.x,1.4,kp.z);
          var dir=new BABYLON.Vector3(dx,0,dz).normalize();
          G.projectiles.push({mesh:m,friendly:false,t:0,dmg:12,
            vel:dir.scale(15).add(new BABYLON.Vector3(0,.8,0))});
        }
        k.atkCd=k.phase===2?.85:1.25;
      }
    }
    else if(dist>k.def.range){
      var sp=k.def.speed*(k.stateT>0?1.7:1);
      kp.x+=dx/dist*sp*dt; kp.z+=dz/dist*sp*dt;
      if(k.atkCd<=0&&dist>4&&dist<9){
        /* dash de pétalos hacia Zeta */
        k.stateT=.45; k.atkCd=2.2;
        if(ASTRA.sfx)ASTRA.sfx(G,"dash");
      }
    }
    else if(k.atkCd<=0){
      k.windup=.38;
      if(ASTRA.sfx)ASTRA.sfx(G,"swing");
    }
    else{
      /* acecha en círculo */
      var ang=t*1.1;
      kp.x+=Math.cos(ang)*1.6*dt; kp.z+=Math.sin(ang)*1.6*dt;
    }
    kp.y=ASTRA.groundHeight(kp.x,kp.z)+(k.airY||0);
    if(k.airY>0||k.vy>0){
      k.vy-=17*dt; k.airY+=k.vy*dt;
      if(k.airY<=0){k.airY=0;k.vy=0;}
    }
    /* si Zeta huye lejos, Kaede cancela el duelo */
    if(dist>34){
      ASTRA.toast(G,"Kaede baja la katana: «Cuando quieras, Zeta». Duelo cancelado.");
      ASTRA.endKaedeDuel(G,false);
    }
  }
  /* cine */
  if(G.cine){
    G.cine.t+=dt;
    if(G.cine.t>=G.cine.dur)ASTRA.endCine(G);
  }
};
