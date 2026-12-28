"use strict";
/* Combate DMC Fase 1: autofijado + lock-on, combo por ritmo (lo decide main),
   estilos, guanteletes, juggling, rango D–SSS, Sakura Trigger, IA con turnos
   de ataque y flanqueo, élites, props rompibles con orbes, respawn. */
ASTRA.ENEMY_DEFS = {
  slime:    {name:"Slime del valle", file:"slime.glb",     h:.9,  hp:70,  dmg:8,  speed:2.1, range:1.7, xp:14, gold:6,  anim:{idle:"idle",move:"walk",atk:"attack",death:"death"}},
  slimeRosa:{name:"Slime rosa",      file:"slime-rosa.glb",h:.85, hp:95,  dmg:10, speed:2.5, range:1.7, xp:20, gold:9,  anim:{idle:"idle",move:"walk",atk:"bite",death:"death"}},
  goblin:   {name:"Goblin",          file:"goblin.glb",    h:1.3, hp:120, dmg:12, speed:3.4, range:1.9, xp:26, gold:14, anim:{idle:"idle",move:"run",atk:"attack",death:"death"}},
  esqueleto:{name:"Esqueleto élite", file:"esqueleto.glb", h:1.85,hp:210, dmg:17, speed:3.1, range:2.2, xp:48, gold:26, elite:"parry", anim:{idle:"idle",move:"running",atk:"attack",death:"death"}},
  cultista: {name:"Cultista",        file:"mago.glb",      h:1.15,hp:110, dmg:14, speed:2.6, range:9,   xp:40, gold:22, elite:"teleport", ranged:true, anim:{idle:"idle",move:"walk",atk:"bite",death:"death"}},
  lobo:     {name:"Lobo espíritu",   file:"lobo.glb",      h:1.0, hp:150, dmg:16, speed:4.6, range:2.0, xp:42, gold:20, elite:"charge", anim:{idle:"idle",move:"gallop",atk:"attack",death:"death"}},
  oni:      {name:"Oni del templo",  file:"oni.glb",       h:2.7, hp:950, dmg:26, speed:3.0, range:2.9, xp:260,gold:180,boss:true, anim:{idle:"idle",move:"run",atk:"punch",death:"death"}}
};
ASTRA.SPAWNS = [
  ["slime",-6,14],["slime",7,10],["slimeRosa",-11,4],["goblin",12,18],
  ["slime",-15,-12],["goblin",15,-14],["lobo",-20,22],
  ["goblin",-9,-20],["esqueleto",9,-21],["cultista",-13,-38],
  ["slimeRosa",14,-40],["esqueleto",-4,-46],["cultista",6,-47],
  ["lobo",22,-26],["cultista",40,-28],["esqueleto",24,-44],
  ["goblin",40,-44],["oni",32,-54]
];
ASTRA.spawnEnemies = async function(G,progress){
  G.enemies=[];
  for(var i=0;i<ASTRA.SPAWNS.length;i++){
    var sp=ASTRA.SPAWNS[i], def=ASTRA.ENEMY_DEFS[sp[0]];
    try{
      var actor=await ASTRA.loadActor(G,def.file,def.h);
      actor.node.position.set(sp[1],ASTRA.groundHeight(sp[1],sp[2]),sp[2]);
      var e={kind:sp[0],def:def,name:def.name,actor:actor,
        home:{x:sp[1],z:sp[2]},hp:def.hp,maxHp:def.hp,alive:true,
        heading:0,vy:0,airY:0,stun:0,atkCd:1+Math.random(),windup:0,
        turn:false,slot:i%8,respawnT:0,flash:0,chargeT:0,chargeDir:null,
        eliteCd:0,aggro:false,deadT:0};
      actor.play(def.anim.idle,true,1);
      G.enemies.push(e);
    }catch(err){ G.errors.push("enemigo "+sp[0]+": "+err.message); }
    if(progress) progress((i+1)/ASTRA.SPAWNS.length,"enemigos "+(i+1)+"/"+ASTRA.SPAWNS.length);
  }
};
ASTRA.RANKS = [
  [0,"",""],[60,"D","¡Despega!"],[150,"C","¡Caliente!"],[280,"B","¡Brutal!"],
  [450,"A","¡Arrollador!"],[680,"S","¡Sakura Style!"],[950,"SS","¡SSensacional!"],
  [1300,"SSS","¡SSStiloso supremo!"]];
ASTRA.addStyle = function(G,n){
  var s=G.state;
  if(ASTRA.hasSkill&&ASTRA.hasSkill(G,"f4"))n*=1.3;
  s.stylePts=Math.min(1600,s.stylePts+n*(s.triggerT>0?1.5:1));
  s.styleDecayT=2.2;
};
ASTRA.rankOf = function(pts){
  var r=ASTRA.RANKS[0];
  ASTRA.RANKS.forEach(function(x){ if(pts>=x[0]) r=x; });
  return r;
};
ASTRA.nearestEnemy = function(G,maxDist,cone){
  var s=G.state, best=null, bd=1e9;
  G.enemies.forEach(function(e){
    if(!e.alive) return;
    var dx=e.actor.node.position.x-s.pos.x, dz=e.actor.node.position.z-s.pos.z;
    var d=Math.hypot(dx,dz); if(d>maxDist) return;
    if(cone){
      var ang=Math.atan2(dx,dz), diff=Math.abs(((ang-s.heading+Math.PI*3)%(Math.PI*2))-Math.PI);
      if(diff>cone && d>2.2) return;
    }
    if(d<bd){ bd=d; best=e; }
  });
  return best;
};
ASTRA.dmgNumber = function(G,worldPos,text,color,big){
  var el=document.createElement("div");
  el.className="dmg"; el.textContent=text;
  el.style.color=color||"#fff"; el.style.fontSize=(big?26:17)+"px";
  document.body.appendChild(el);
  G.dmgNums.push({el:el,pos:worldPos.clone(),t:0});
};
ASTRA.slashFx = function(G,kind){
  var B=BABYLON, s=G.state;
  var color = s.triggerT>0 ? new B.Color3(2.2,.85,1.35)
    : (s.weapon==="puno" ? new B.Color3(2.2,1.25,.55)
                         : new B.Color3(.75,1.7,2.3));
  var big=kind==="remate"||kind==="lanzador"||kind==="cargado"||kind==="contra";
  for(var i=0;i<3;i++){
    var m=B.MeshBuilder.CreateTorus("slash",
      {diameter:(big?4.3:3.2)-i*.5,thickness:.085-i*.022,
       tessellation:40,arc:.66},G.scene);
    var mat=new B.StandardMaterial("slashM",G.scene);
    mat.emissiveColor=i===1?new B.Color3(1.7,1.85,2.0):color;
    mat.disableLighting=true; mat.alpha=.82;
    mat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
    mat.alphaMode=B.Engine.ALPHA_ADD;
    mat.backFaceCulling=false;
    m.material=mat; m.isPickable=false;
    m.position.set(s.pos.x+Math.sin(s.heading)*1.15,s.pos.y+1.25,
                   s.pos.z+Math.cos(s.heading)*1.15);
    m.rotation.y=s.heading; m.rotation.z=(s.comboStep%2?-.5:2.2)+i*.16;
    if(kind==="lanzador") m.rotation.x=.7;
    G.fx.push({mesh:m,t:0,dur:.32,spin:(s.comboStep%2?1:-1)*7.5});
  }
  /* estela de partículas en la hoja */
  if(ASTRA.gfxImpact)
    ASTRA.gfxImpact(G,new B.Vector3(
      s.pos.x+Math.sin(s.heading)*1.6,s.pos.y+1.3,
      s.pos.z+Math.cos(s.heading)*1.6),
      s.triggerT>0?new B.Color3(1,.45,.68):new B.Color3(.5,.85,1),
      big?18:10,big?1.15:.8);
  if(ASTRA.saltoSlash)ASTRA.saltoSlash(G,kind);
};
ASTRA.spawnOrbs = function(G,x,y,z,n){
  var B=BABYLON;
  for(var i=0;i<n;i++){
    var type=i===0?"hp":(i===1?"trigger":"gold");
    var m=B.MeshBuilder.CreateSphere("orb",{diameter:.30,segments:10},G.scene);
    var mat=new B.StandardMaterial("orbM",G.scene);
    mat.emissiveColor=type==="hp"?new B.Color3(.35,1,.45)
      :type==="trigger"?new B.Color3(1,.45,.70):new B.Color3(1,.82,.30);
    mat.disableLighting=true; m.material=mat; m.isPickable=false;
    m.position.set(x+(Math.random()-.5)*1.2,y+Math.random()*.8,z+(Math.random()-.5)*1.2);
    G.orbs.push({mesh:m,type:type,t:-Math.random()*.35,
      vel:new B.Vector3((Math.random()-.5)*3,3.4+Math.random()*2,(Math.random()-.5)*3)});
  }
};
ASTRA.hurtEnemy = function(G,e,dmg,kind){
  var s=G.state;
  if(!e.alive) return;
  /* élite esqueleto: parry con contraataque (los remates rompen guardia) */
  if(e.def.elite==="parry" && kind!=="remate" && e.eliteCd<=0 && Math.random()<.34){
    e.eliteCd=4; e.windup=.34; e.turn=true;
    ASTRA.dmgNumber(G,e.actor.node.position.add(new BABYLON.Vector3(0,2,0)),"¡PARRY!","#fde68a",true);
    ASTRA.toast(G,e.name+" para tu golpe… ¡apártate o esquiva!");
    return;
  }
  if(e.def.elite==="teleport" && e.eliteCd<=0 && Math.random()<.32 && e.hp-dmg>0){
    e.eliteCd=5;
    var a=Math.random()*Math.PI*2;
    e.actor.node.position.x=s.pos.x+Math.sin(a)*6.5;
    e.actor.node.position.z=s.pos.z+Math.cos(a)*6.5;
    ASTRA.dmgNumber(G,e.actor.node.position.add(new BABYLON.Vector3(0,1.8,0)),"✦ se desvanece","#c4b5fd");
  }
  var critChance=((s.derived?s.derived.crit:12)+
    (ASTRA.hasSkill&&ASTRA.hasSkill(G,"k2")?8:0))/100;
  var crit=Math.random()<critChance;
  if(crit) dmg*=(ASTRA.hasSkill&&ASTRA.hasSkill(G,"k2"))?1.95:1.7;
  if(s.style==="espadachin"&&s.weapon==="katana") dmg*=1.10;
  if(s.derived)dmg*=s.derived.atkMult;
  if(G.sys&&G.sys.buffs.atk>0)dmg*=1.20;
  if(s.weapon==="katana"&&ASTRA.hasSkill&&ASTRA.hasSkill(G,"k1"))dmg*=1.12;
  if((kind==="remate"||kind==="cargado")&&ASTRA.hasSkill&&ASTRA.hasSkill(G,"k4"))dmg*=1.35;
  if(kind==="disparo"&&ASTRA.hasSkill&&ASTRA.hasSkill(G,"f1"))dmg*=1.30;
  if(s.triggerT>0) dmg*=1.45;
  if(ASTRA.sfx)ASTRA.sfx(G,crit?"crit":"hit");
  dmg=Math.round(dmg);
  e.hp-=dmg; e.flash=.14; e.aggro=true;
  if(ASTRA.gfxImpact)
    ASTRA.gfxImpact(G,e.actor.node.position.add(
      new BABYLON.Vector3(0,1.1,0)),
      crit?new BABYLON.Color3(1,.8,.3):new BABYLON.Color3(1,.62,.4),
      crit?26:15,crit?1.35:1);
  if(ASTRA.saltoHit)ASTRA.saltoHit(G,e,crit,kind);
  e.stun=Math.max(e.stun,kind==="remate"?.55:.22);
  var p=e.actor.node.position;
  ASTRA.dmgNumber(G,new BABYLON.Vector3(p.x,p.y+e.def.h+.5,p.z),
    (crit?"¡":"")+dmg+(crit?"!":""),crit?"#fde68a":"#fff",crit||kind==="remate");
  s.combo++; s.comboBest=Math.max(s.comboBest,s.combo); s.comboT=(ASTRA.hasSkill&&ASTRA.hasSkill(G,"k3"))?4.5:3.2;
  ASTRA.addStyle(G,kind==="remate"?46:kind==="lanzador"?34:22);
  s.triggerMeter=Math.min(100,s.triggerMeter+(kind==="remate"?7:3.2)*((ASTRA.hasSkill&&ASTRA.hasSkill(G,"f2"))?1.45:1));
  s.hitstop=Math.max(s.hitstop,kind==="remate"?.07:.032);
  /* juggling / lanzamiento */
  if(kind==="lanzador"||kind==="aereo"||s.weapon==="puno"&&kind==="pausa"){
    e.vy=kind==="aereo"?3.4:6.4; e.airY=Math.max(e.airY,.05);
  }else if(e.airY>.1){ e.vy=Math.max(e.vy,2.6); }
  /* empuje */
  var dx=p.x-s.pos.x, dz=p.z-s.pos.z, d=Math.hypot(dx,dz)||1;
  var push=kind==="remate"?2.6:s.weapon==="puno"?1.5:.8;
  if(!e.def.boss){ p.x+=dx/d*push*.28; p.z+=dz/d*push*.28; }
  /* aliados cercanos reaccionan: cambian de hueco */
  G.enemies.forEach(function(o){
    if(o!==e&&o.alive&&Math.hypot(o.actor.node.position.x-p.x,o.actor.node.position.z-p.z)<6.5)
      o.slot=(o.slot+3)%8;
  });
  if(e.hp<=0) ASTRA.killEnemy(G,e,kind);
};
ASTRA.killEnemy = function(G,e,kind){
  var s=G.state;
  e.alive=false; e.hp=0; e.deadT=0;
  e.respawnT=(e.def.boss||e.minion)?1e9:22;
  e.actor.play(e.def.anim.death,false,1);
  s.kills++; s.xp+=e.def.xp; s.gold+=e.def.gold;
  ASTRA.addStyle(G,90);
  ASTRA.spawnOrbs(G,e.actor.node.position.x,1,e.actor.node.position.z,e.def.boss?8:3);
  ASTRA.toast(G,"☠ "+e.name+" derrotado · +"+e.def.xp+" XP · +"+e.def.gold+" oro");
  var drops={slime:"escama",slimeRosa:"hierba",goblin:"bambu",
    esqueleto:"sombra",cultista:"sombra",lobo:"escama"};
  if(drops[e.kind]&&Math.random()<.65&&ASTRA.addMaterial){
    ASTRA.addMaterial(G,drops[e.kind],1);
    ASTRA.toast(G,"🎒 +1 "+ASTRA.MAT_NAMES[drops[e.kind]]);
  }
  if(ASTRA.questEvent)ASTRA.questEvent(G,"kill");
  if(e.def.boss&&ASTRA.onBossKilled)ASTRA.onBossKilled(G,e);
  if(s.combo>=8||s.triggerT>0){ s.slowmo=.85; }
  while(s.xp>=s.xpNext){
    s.xp-=s.xpNext; s.level++; s.xpNext=Math.round(s.xpNext*1.45);
    s.maxHp+=14; s.hp=s.maxHp; s.maxMp+=6; s.mp=s.maxMp;
    ASTRA.toast(G,"🌸 ¡Nivel "+s.level+"! Vida y maná restaurados · +1 punto de habilidad (B)");
    if(ASTRA.sfx)ASTRA.sfx(G,"level");
    if(ASTRA.applyDerived)ASTRA.applyDerived(G);
    s.hp=s.maxHp; s.mp=s.maxMp;
    ASTRA.spawnOrbs(G,s.pos.x,1.6,s.pos.z,5);
  }
  if(s.lock===e){
    s.lock=ASTRA.nearestEnemy(G,20,0);
    if(s.lock) ASTRA.toast(G,"◎ fijado: "+s.lock.name);
  }
  ASTRA.saveSoon(G);
};
ASTRA.damagePlayer = function(G,dmg,fromPos){
  var s=G.state;
  if(s.dashT>0||s.iframes>0||s.hp<=0) return "esquivado";
  if(s.parryT>0){
    s.parryT=0; s.counterCharge=Math.min(3,s.counterCharge+1);
    s.triggerMeter=Math.min(100,s.triggerMeter+12);
    ASTRA.addStyle(G,70);
    ASTRA.toast(G,"🛡 ¡PARRY PERFECTO! Contra ×"+s.counterCharge+" cargado (J)");
    if(ASTRA.sfx)ASTRA.sfx(G,"parry");
    ASTRA.dmgNumber(G,new BABYLON.Vector3(s.pos.x,s.pos.y+2.2,s.pos.z),
      "¡PARRY!","#93c5fd",true);
    s.slowmo=Math.max(s.slowmo,.35);
    return "parry";
  }
  if(s.style==="guardia") dmg*=.8;
  if(s.derived)dmg*=(1-s.derived.defRed);
  if(G.sys&&G.sys.buffs.def>0)dmg*=.75;
  if(ASTRA.sfx)ASTRA.sfx(G,"hurt");
  dmg=Math.round(dmg);
  s.hp-=dmg; s.hurtT=.4; s.iframes=.7;
  if(ASTRA.saltoShake&&fromPos)ASTRA.saltoShake(G,
    s.pos.x-fromPos.x,s.pos.z-fromPos.z,.45);
  s.combo=0; s.stylePts*=.55;
  ASTRA.dmgNumber(G,new BABYLON.Vector3(s.pos.x,s.pos.y+2.1,s.pos.z),
    "-"+dmg,"#fca5a5",true);
  if(fromPos){
    var dx=s.pos.x-fromPos.x, dz=s.pos.z-fromPos.z, d=Math.hypot(dx,dz)||1;
    s.pos.x+=dx/d*.9; s.pos.z+=dz/d*.9;
  }
  if(s.hp<=0){
    if(G.duelActive&&ASTRA.endKaedeDuel)ASTRA.endKaedeDuel(G,false);
    if(ASTRA.defeat)ASTRA.defeat(G);
    else{ s.hp=s.maxHp; s.pos.x=0; s.pos.z=26; }
  }
  return "hit";
};
/* ataque del jugador: kind = rapido|pausa|remate|lanzador|aereo|direccion|
   cargado|disparo|contra ; step = paso de cadena */
ASTRA.playerAttack = function(G,kind,step){
  var s=G.state;
  var base={rapido:26,pausa:38,remate:64,lanzador:34,aereo:30,direccion:40,
            cargado:72,contra:80}[kind]||26;
  if(s.weapon==="puno") base*=1.18;
  base*=1+(s.level-1)*.07;
  if(kind==="contra") base*=s.counterCharge||1;
  ASTRA.slashFx(G,kind);
  if(ASTRA.sfx)ASTRA.sfx(G,"swing");
  var range=s.weapon==="puno"?2.9:3.6;
  if(kind==="remate"||kind==="cargado"||kind==="contra") range+=1.1;
  var hitAny=false;
  G.enemies.forEach(function(e){
    if(!e.alive) return;
    var p=e.actor.node.position;
    var dx=p.x-s.pos.x, dz=p.z-s.pos.z, d=Math.hypot(dx,dz);
    var dy=Math.abs((p.y+e.airY)-(s.pos.y+1));
    if(d>range+e.def.h*.35||dy>2.6) return;
    var ang=Math.atan2(dx,dz);
    var diff=Math.abs(((ang-s.heading+Math.PI*3)%(Math.PI*2))-Math.PI);
    if(diff>1.85&&d>1.3) return;
    ASTRA.hurtEnemy(G,e,base*(e===s.autoTarget?1:.72),kind);
    hitAny=true;
  });
  G.props.forEach(function(pr){
    if(!pr.alive) return;
    var dx=pr.x-s.pos.x, dz=pr.z-s.pos.z, d=Math.hypot(dx,dz);
    if(d>range) return;
    var ang=Math.atan2(dx,dz);
    var diff=Math.abs(((ang-s.heading+Math.PI*3)%(Math.PI*2))-Math.PI);
    if(diff>1.85&&d>1.3) return;
    pr.hp-=base; hitAny=true;
    if(pr.hp>0&&Math.random()<.4&&ASTRA.addMaterial)
      ASTRA.addMaterial(G,Math.random()<.5?"bambu":"hierba",1);
    if(pr.hp<=0){
      pr.alive=false; pr.respawnT=26; pr.wrap.setEnabled(false);
      ASTRA.spawnOrbs(G,pr.x,1,pr.z,3);
      ASTRA.dmgNumber(G,new BABYLON.Vector3(pr.x,1.8,pr.z),"¡ROTO!","#fde68a");
      ASTRA.addStyle(G,26); s.combo++; s.comboT=3.2;
    }
  });
  if(kind==="contra") s.counterCharge=0;
  return hitAny;
};
ASTRA.shootShuriken = function(G,angleOffset){
  var B=BABYLON, s=G.state;
  var m=B.MeshBuilder.CreateTorus("shuriken",
    {diameter:.42,thickness:.07,tessellation:4},G.scene);
  var mat=new B.StandardMaterial("shurikenM",G.scene);
  mat.emissiveColor=new B.Color3(.45,.9,1); mat.disableLighting=true;
  m.material=mat; m.isPickable=false;
  m.position.set(s.pos.x+Math.sin(s.heading)*.7,s.pos.y+1.45,
                 s.pos.z+Math.cos(s.heading)*.7);
  var target=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,16,2.2);
  G.projectiles.push({mesh:m,friendly:true,target:target,t:0,
    vel:new B.Vector3(Math.sin(s.heading+(angleOffset||0))*17,1.2,
                      Math.cos(s.heading+(angleOffset||0))*17)});
};
ASTRA.combatTick = function(G,dt,t){
  var B=BABYLON, s=G.state;
  /* turnos de ataque: máx 2 cuerpo a cuerpo + 2 a distancia (jefe exento) */
  var near=G.enemies.filter(function(e){
    return e.alive&&e.aggro&&
      Math.hypot(e.actor.node.position.x-s.pos.x,e.actor.node.position.z-s.pos.z)<20;
  });
  var meleeTurns=0, rangedTurns=0;
  near.slice().sort(function(a,b){
    return Math.hypot(a.actor.node.position.x-s.pos.x,a.actor.node.position.z-s.pos.z)-
           Math.hypot(b.actor.node.position.x-s.pos.x,b.actor.node.position.z-s.pos.z);
  }).forEach(function(e){
    if(e.def.boss){ e.turn=true; return; }
    if(e.def.ranged){ e.turn=rangedTurns<2; if(e.turn)rangedTurns++; }
    else{ e.turn=meleeTurns<2; if(e.turn)meleeTurns++; }
  });
  G.meleeTurns=meleeTurns;
  G.enemies.forEach(function(e){
    var node=e.actor.node, p=node.position;
    if(e.customAI)return;
    if(!e.alive){
      e.deadT+=dt; e.respawnT-=dt;
      if(e.deadT>1.6) node.position.y-=dt*.5;
      if(e.deadT>2.2&&(e.def.boss||e.minion))node.setEnabled(false);
      if(e.respawnT<=0&&e.respawnT<1e8){
        e.alive=true; e.hp=e.maxHp; e.aggro=false; e.airY=0; e.vy=0;
        p.set(e.home.x,ASTRA.groundHeight(e.home.x,e.home.z),e.home.z);
        e.actor.play(e.def.anim.idle,true,1);
      }
      return;
    }
    e.atkCd-=dt; e.eliteCd-=dt; e.flash-=dt;
    var dx=s.pos.x-p.x, dz=s.pos.z-p.z, dist=Math.hypot(dx,dz);
    var inDungeon=s.pos.z<-80;
    var enemyDungeon=e.kind==="guardian"||p.z<-80;
    node.setEnabled(dist<34&&inDungeon===enemyDungeon);
    if(dist>=34||inDungeon!==enemyDungeon) return;
    if(dist<(e.def.boss?24:16)) e.aggro=true;
    if(dist>30) e.aggro=false;
    /* física aérea (juggling) */
    if(e.airY>0||e.vy>0){
      e.vy-=17*dt; e.airY+=e.vy*dt;
      if(e.airY<=0){ e.airY=0; e.vy=0; e.stun=Math.max(e.stun,.3); }
    }
    p.y=ASTRA.groundHeight(p.x,p.z)+e.airY;
    node.scaling.setAll(e.flash>0?1.07:1);
    if(e.stun>0){ e.stun-=dt; e.actor.play(e.def.anim.idle,true,.4); return; }
    if(!e.aggro){
      var hx=e.home.x-p.x, hz=e.home.z-p.z, hd=Math.hypot(hx,hz);
      if(hd>1.2){ p.x+=hx/hd*e.def.speed*.35*dt; p.z+=hz/hd*e.def.speed*.35*dt;
        e.heading=Math.atan2(hx,hz); e.actor.play(e.def.anim.move,true,.55); }
      else e.actor.play(e.def.anim.idle,true,1);
      node.rotation.y=e.heading;
      return;
    }
    e.heading=Math.atan2(dx,dz);
    node.rotation.y=e.heading;
    /* embestida del lobo: telegrafía + carga en línea */
    if(e.def.elite==="charge"&&e.chargeT>0){
      e.chargeT-=dt;
      if(e.chargeT>.55){ e.actor.play(e.def.anim.idle,true,1.6);
        node.scaling.setAll(1.1); }
      else{
        p.x+=e.chargeDir.x*13*dt; p.z+=e.chargeDir.z*13*dt;
        e.actor.play(e.def.anim.move,true,1.7);
        if(dist<1.8){ ASTRA.damagePlayer(G,e.def.dmg,p); e.chargeT=0; e.atkCd=1.6; }
      }
      return;
    }
    if(e.windup>0){
      e.windup-=dt;
      e.actor.play(e.def.anim.atk,false,1.15);
      node.scaling.setAll(1.06);
      if(e.windup<=0){
        if(e.def.ranged){
          var m=B.MeshBuilder.CreateSphere("bolt",{diameter:.34,segments:10},G.scene);
          var mat=new B.StandardMaterial("boltM",G.scene);
          mat.emissiveColor=new B.Color3(.72,.45,1); mat.disableLighting=true;
          m.material=mat; m.isPickable=false;
          m.position.set(p.x,p.y+1.3,p.z);
          var dir=new B.Vector3(dx,0,dz).normalize();
          G.projectiles.push({mesh:m,friendly:false,t:0,dmg:e.def.dmg,
            vel:dir.scale(11).add(new B.Vector3(0,1.4,0))});
        }else if(dist<e.def.range+1.15){
          ASTRA.damagePlayer(G,e.def.dmg,p);
        }
        e.atkCd=e.def.boss?1.1:1.5+Math.random()*.8;
      }
      return;
    }
    var wantRange=e.def.ranged?8.5:e.def.range;
    var tx,tz,moving=false;
    if(e.turn||e.def.boss){
      if(dist>wantRange){ tx=s.pos.x; tz=s.pos.z; moving=true; }
      else if(e.def.ranged&&dist<4.5){ tx=p.x-dx; tz=p.z-dz; moving=true; }
      else if(e.atkCd<=0){
        if(e.def.elite==="charge"&&dist>3.5&&dist<11){
          e.chargeT=1.05;
          e.chargeDir={x:dx/dist,z:dz/dist};
          ASTRA.toast(G,"🐺 ¡El lobo se agazapa brillando… esquiva con Shift!");
        }else e.windup=e.def.ranged?.55:.45;
      }
    }else{
      /* sin turno: flanquea a su hueco y acecha */
      var ang=(e.slot/8)*Math.PI*2+t*.14;
      tx=s.pos.x+Math.sin(ang)*4.4; tz=s.pos.z+Math.cos(ang)*4.4;
      if(Math.hypot(tx-p.x,tz-p.z)>.7) moving=true;
    }
    if(moving){
      var mx=tx-p.x, mz=tz-p.z, md=Math.hypot(mx,mz)||1;
      var sp=e.def.speed*(e.turn?1:.78);
      p.x+=mx/md*sp*dt; p.z+=mz/md*sp*dt;
      e.actor.play(e.def.anim.move,true,e.turn?1.15:.8);
    }else e.actor.play(e.def.anim.idle,true,1);
    /* separación entre enemigos y colisión con props/casas (simple) */
    G.colliders.forEach(function(c){
      var cx=p.x-c.x, cz=p.z-c.z, cd=Math.hypot(cx,cz);
      if(cd<c.r+.45&&cd>.01){ p.x=c.x+cx/cd*(c.r+.45); p.z=c.z+cz/cd*(c.r+.45); }
    });
  });
  /* proyectiles */
  for(var i=G.projectiles.length-1;i>=0;i--){
    var pr=G.projectiles[i]; pr.t+=dt;
    if(pr.friendly&&pr.target&&pr.target.alive){
      var tp=pr.target.actor.node.position;
      var want=new B.Vector3(tp.x-pr.mesh.position.x,
        tp.y+pr.target.def.h*.65-pr.mesh.position.y,
        tp.z-pr.mesh.position.z).normalize().scale(19);
      pr.vel=B.Vector3.Lerp(pr.vel,want,Math.min(1,dt*7));
    }
    pr.mesh.position.addInPlace(pr.vel.scale(dt));
    pr.mesh.rotation.x+=dt*14; pr.mesh.rotation.z+=dt*9;
    var dead=pr.t>2.6||pr.mesh.position.y<ASTRA.groundHeight(pr.mesh.position.x,pr.mesh.position.z);
    if(pr.friendly){
      var hit=G.enemies.filter(function(e){
        return e.alive&&Math.hypot(e.actor.node.position.x-pr.mesh.position.x,
          e.actor.node.position.z-pr.mesh.position.z)<.95 &&
          Math.abs(e.actor.node.position.y+e.def.h*.6-pr.mesh.position.y)<1.5;
      })[0];
      if(hit){ ASTRA.hurtEnemy(G,hit,17,"disparo"); dead=true; }
    }else{
      if(Math.hypot(s.pos.x-pr.mesh.position.x,s.pos.z-pr.mesh.position.z)<.8&&
         Math.abs(s.pos.y+1.1-pr.mesh.position.y)<1.5){
        ASTRA.damagePlayer(G,pr.dmg||12,pr.mesh.position); dead=true;
      }
    }
    if(dead){ pr.mesh.dispose(); G.projectiles.splice(i,1); }
  }
  /* orbes que vuelan a Zeta */
  for(var j=G.orbs.length-1;j>=0;j--){
    var o=G.orbs[j]; o.t+=dt;
    if(o.t<0) continue;
    if(o.t<.45){ o.vel.y-=9*dt; o.mesh.position.addInPlace(o.vel.scale(dt)); }
    else{
      var target=new B.Vector3(s.pos.x,s.pos.y+1.2,s.pos.z);
      o.mesh.position=B.Vector3.Lerp(o.mesh.position,target,Math.min(1,dt*6.5));
      if(B.Vector3.Distance(o.mesh.position,target)<.55){
        if(o.type==="gold") s.gold+=4;
        else if(o.type==="hp") s.hp=Math.min(s.maxHp,s.hp+9);
        else s.triggerMeter=Math.min(100,s.triggerMeter+9);
        o.mesh.dispose(); G.orbs.splice(j,1); continue;
      }
    }
    if(o.t>9){ o.mesh.dispose(); G.orbs.splice(j,1); }
  }
  /* fx slash */
  for(var k=G.fx.length-1;k>=0;k--){
    var f=G.fx[k]; f.t+=dt;
    var a=f.t/f.dur;
    f.mesh.material.alpha=Math.max(0,.95*(1-a));
    f.mesh.rotation.z+=f.spin*dt;
    f.mesh.scaling.setAll(.8+a*.5);
    if(a>=1){ f.mesh.dispose(); G.fx.splice(k,1); }
  }
  /* props respawn */
  G.props.forEach(function(pr){
    if(!pr.alive){ pr.respawnT-=dt;
      if(pr.respawnT<=0){ pr.alive=true; pr.hp=30; pr.wrap.setEnabled(true); } }
  });
  /* números de daño flotantes */
  var w=innerWidth,h=innerHeight;
  for(var n=G.dmgNums.length-1;n>=0;n--){
    var dn=G.dmgNums[n]; dn.t+=dt; dn.pos.y+=dt*1.5;
    var proj=B.Vector3.Project(dn.pos,B.Matrix.Identity(),
      G.scene.getTransformMatrix(),G.camera.viewport.toGlobal(w,h));
    dn.el.style.left=proj.x+"px"; dn.el.style.top=proj.y+"px";
    dn.el.style.opacity=String(Math.max(0,1-dn.t/1.05));
    if(dn.t>1.05){ dn.el.remove(); G.dmgNums.splice(n,1); }
  }
};
