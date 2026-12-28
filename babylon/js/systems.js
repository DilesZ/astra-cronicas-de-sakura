"use strict";
/* Sistemas Fase 2: inventario/equipo/rareza/set Templo, árbol de habilidades,
   misiones en cadena + secundarias, diálogos ramificados, tienda/forja/
   cocina/reputación, cofres, hogueras, espíritus del lago, pesca, paneles
   (mochila/habilidades/misiones/pausa-ajustes), victoria/derrota.
   Datos de objetos/peces alineados con la versión Three (repo/index.html). */
ASTRA.ITEMS = {
  katana_entreno:{name:"Katana de entrenamiento",slot:"weapon",rarity:"comun",price:40,stats:{atk:3}},
  katana_sakura:{name:"Katana de Sakura",slot:"weapon",rarity:"comun",price:70,stats:{atk:6,crit:2}},
  daga_petalos:{name:"Daga de pétalos",slot:"weapon",rarity:"raro",price:170,stats:{atk:8,crit:9,speed:4}},
  hoja_bambu:{name:"Hoja de bambú",slot:"weapon",rarity:"raro",price:150,stats:{atk:10,speed:3}},
  katana_ignea:{name:"Katana ígnea",slot:"weapon",rarity:"epico",price:330,stats:{atk:15,crit:6}},
  espada_santuario:{name:"Espada del santuario",slot:"weapon",rarity:"epico",price:390,stats:{atk:17,hp:25}},
  filo_astra:{name:"Filo de Astra",slot:"weapon",rarity:"legendario",price:780,stats:{atk:24,crit:10,mp:12}},
  traje_sakura:{name:"Traje de Sakura",slot:"armor",rarity:"comun",price:40,stats:{def:2,hp:10}},
  kimono_reforzado:{name:"Kimono reforzado",slot:"armor",rarity:"comun",price:65,stats:{def:4,hp:18}},
  armadura_bambu:{name:"Armadura de bambú",slot:"armor",rarity:"raro",price:160,stats:{def:7,hp:32,speed:2}},
  manto_sacerdotisa:{name:"Manto de sacerdotisa",slot:"armor",rarity:"raro",price:180,stats:{def:5,mp:28,hp:16}},
  coraza_obsidiana:{name:"Coraza de obsidiana",slot:"armor",rarity:"epico",price:370,stats:{def:12,hp:58}},
  armadura_celestial:{name:"Armadura celestial",slot:"armor",rarity:"legendario",price:820,stats:{def:17,hp:95,mp:22}},
  amuleto_petalo:{name:"Amuleto de pétalo",slot:"talisman",rarity:"comun",price:75,stats:{hp:22,crit:3}},
  gema_mana:{name:"Gema de maná",slot:"talisman",rarity:"raro",price:165,stats:{mp:32,crit:4}},
  talisman_viento:{name:"Talismán del viento",slot:"talisman",rarity:"raro",price:190,stats:{speed:8,crit:4}},
  corazon_astra:{name:"Corazón de Astra",slot:"talisman",rarity:"legendario",price:720,stats:{hp:52,mp:30,atk:6,crit:6}},
  katana_templo:{name:"Katana del Templo",slot:"weapon",rarity:"epico",price:460,set:"templo",stats:{atk:19,crit:7}},
  coraza_templo:{name:"Coraza del Templo",slot:"armor",rarity:"epico",price:420,set:"templo",stats:{def:8,hp:42,mp:14}},
  talisman_templo:{name:"Talismán del Guardián",slot:"talisman",rarity:"epico",price:440,set:"templo",stats:{hp:38,mp:24,atk:4}},
  talisman_luna:{name:"Talismán de la Luna",slot:"talisman",rarity:"raro",price:240,stats:{hp:18,mp:26,crit:5}},
  cinta_atardecer:{name:"Cinta del Atardecer",slot:"talisman",rarity:"epico",price:480,stats:{atk:5,crit:8,speed:6}}
};
ASTRA.RARITY = {comun:{name:"Común",color:"#d1d5db"},raro:{name:"Raro",color:"#38bdf8"},
  epico:{name:"Épico",color:"#c084fc"},legendario:{name:"Legendario",color:"#fbbf24"}};
ASTRA.FISH = {
  comun:{name:"Carpa de pétalos",rarity:"comun",value:15,heal:30},
  bueno:{name:"Trucha luciérnaga",rarity:"raro",value:42,heal:65},
  raro:{name:"Pez luna legendario",rarity:"legendario",value:130,heal:130}};
ASTRA.RECIPES = {
  brocheta:{name:"Brocheta de carpa",needs:{fish_comun:1,hierba:1},
    desc:"Cura 40 y +20% ataque 2 min"},
  sopa:{name:"Sopa luciérnaga",needs:{fish_bueno:1,bambu:1},
    desc:"Cura 80 y −25% daño recibido 3 min"},
  banquete:{name:"Banquete de la Luna",needs:{fish_raro:1,escama:1,sombra:1},
    desc:"Cura 160 y regeneración 2,5 min"}};
ASTRA.MAT_NAMES = {bambu:"🎋 Bambú",escama:"🐟 Escama",sombra:"🌑 Sombra",hierba:"🌿 Hierba"};
ASTRA.SKILL_BRANCHES = [
  {id:"katana",name:"⚔ Zanpakuto",nodes:[
    {id:"k1",name:"Filo Sakura",cost:1,desc:"+12% daño con katana"},
    {id:"k2",name:"Ojo crítico",cost:1,req:"k1",desc:"+8% crítico, crítico ×1,95"},
    {id:"k3",name:"Combo eterno",cost:1,req:"k2",desc:"Ventana de combo 4,5 s"},
    {id:"k4",name:"Remate Astra",cost:2,req:"k3",desc:"Remate/cargado +35%"}]},
  {id:"estilo",name:"✦ Estilo DMC",nodes:[
    {id:"f1",name:"Shuriken ígneo",cost:1,desc:"+30% daño de shuriken"},
    {id:"f2",name:"Trigger voraz",cost:1,req:"f1",desc:"+45% ganancia de Sakura Trigger"},
    {id:"f3",name:"Paso fantasma",cost:1,req:"f2",desc:"Esquiva recarga −30%, +iframes"},
    {id:"f4",name:"Rango voraz",cost:2,req:"f3",desc:"+30% puntos de estilo D–SSS"}]},
  {id:"guardia",name:"🛡 Supervivencia",nodes:[
    {id:"e1",name:"Corazón Sakura",cost:1,desc:"+40 vida máxima"},
    {id:"e2",name:"Maná sereno",cost:1,req:"e1",desc:"+25 maná y regeneración ×2"},
    {id:"e3",name:"Pies de viento",cost:1,req:"e2",desc:"+8% velocidad"},
    {id:"e4",name:"Vínculo Kitsu",cost:2,req:"e3",desc:"Kitsu muerde ×1,7 y más a menudo"}]}
];
ASTRA.SKILL_NODES = {};
ASTRA.SKILL_BRANCHES.forEach(function(br){ br.nodes.forEach(function(n){
  n.branch=br.id; ASTRA.SKILL_NODES[n.id]=n; }); });
ASTRA.QUESTS = [
  {title:"La aldea de Hanamori",desc:"Habla con Kaede en la aldea (al norte, tras el puente).",target:[-3.2,-27.5]},
  {title:"Pétalos y problemas",desc:"Derrota 5 enemigos en el valle.",goal:5,target:[-6,14]},
  {title:"La tienda de Yuna",desc:"Habla con Yuna en su puesto de la aldea.",target:[5.2,-33.5]},
  {title:"Lago de la Luna",desc:"Pesca 3 peces en el muelle del Lago de la Luna (este).",goal:3,target:[22.8,-36]},
  {title:"Templo Subterráneo",desc:"Entra al templo junto al lago y enciende los 3 braseros.",goal:3,target:[32,-57]},
  {title:"El Guardián",desc:"Derrota al Guardián del Templo tras la reja.",target:[32,-118]},
  {title:"El Oni del templo",desc:"Derrota al Oni que respira junto al templo del lago.",target:[32,-54]},
  {title:"Duelo de Sakura",desc:"Vence a Kaede en duelo (habla con ella y acepta).",target:[-3.2,-27.5]},
  {title:"Crónicas completadas",desc:"Hanamori está en paz. Sigue explorando: cofres, espíritus, revancha con Kaede.",target:[0,-30]}
];
ASTRA.REP_TIERS = [{min:0,name:"Forastero",discount:0},
  {min:30,name:"Conocido en Hanamori",discount:.05},
  {min:70,name:"Héroe de Hanamori",discount:.12}];
ASTRA.CHESTS = [
  {x:-18,z:24,reward:{item:"daga_petalos"}},
  {x:14,z:-48,reward:{gold:160,mat:{escama:2}}},
  {x:42,z:-24,reward:{item:"cinta_atardecer"}},
  {x:-6.5,z:-52,reward:{item:"espada_santuario"}},
  {x:40,z:-58,reward:{item:"katana_templo"}},
  {x:23.5,z:-104,reward:{item:"coraza_templo"}}];
ASTRA.BONFIRES = [
  {x:2.6,z:20,name:"hoguera del valle"},
  {x:-4.2,z:-26.5,name:"hoguera de Hanamori"},
  {x:23,z:-45.5,name:"hoguera del lago"}];
ASTRA.SPIRITS = [[26,-30],[38,-31],[41,-40],[32,-45],[24,-41]];
ASTRA.QUEST_LANTERNS = [[-5,-20],[5,-20],[-9,-30],[9,-30]];

function $(id){ return document.getElementById(id); }
ASTRA.itemName = function(it){ var d=ASTRA.ITEMS[it.id];
  return d?d.name+(it.plus?" +"+it.plus:""):"?"; };
ASTRA.itemStats = function(it){
  var d=ASTRA.ITEMS[it.id], out={atk:0,def:0,hp:0,mp:0,crit:0,speed:0};
  if(!d) return out;
  Object.keys(d.stats).forEach(function(k){ out[k]+=d.stats[k]; });
  if(it.plus){ if(d.slot==="weapon")out.atk+=2*it.plus;
    else if(d.slot==="armor"){out.def+=2*it.plus;out.hp+=8*it.plus;}
    else{out.hp+=10*it.plus;out.mp+=6*it.plus;} }
  return out;
};
ASTRA.hasSkill = function(G,id){ return G.sys.skills.indexOf(id)>=0; };
ASTRA.skillPoints = function(G){
  var spent=G.sys.skills.reduce(function(s,id){
    return s+(ASTRA.SKILL_NODES[id]?ASTRA.SKILL_NODES[id].cost:0); },0);
  return Math.max(0,(G.state.level-1)-spent);
};
ASTRA.equipStats = function(G){
  var out={atk:0,def:0,hp:0,mp:0,crit:0,speed:0,setTemplo:0};
  ["weapon","armor","talisman"].forEach(function(slot){
    var it=G.sys.equipped[slot]; if(!it) return;
    var st=ASTRA.itemStats(it);
    Object.keys(st).forEach(function(k){ out[k]+=st[k]; });
    if(ASTRA.ITEMS[it.id].set==="templo") out.setTemplo++;
  });
  return out;
};
ASTRA.applyDerived = function(G){
  var s=G.state, eq=ASTRA.equipStats(G), b=G.sys.bonus;
  var hpRatio=s.maxHp?s.hp/s.maxHp:1, mpRatio=s.maxMp?s.mp/s.maxMp:1;
  s.maxHp=Math.round(120+(s.level-1)*14+eq.hp+b.hp+
    (ASTRA.hasSkill(G,"e1")?40:0));
  s.maxMp=Math.round(60+(s.level-1)*6+eq.mp+b.mp+
    (ASTRA.hasSkill(G,"e2")?25:0));
  s.hp=Math.min(s.maxHp,Math.max(1,Math.round(s.maxHp*hpRatio)));
  s.mp=Math.min(s.maxMp,Math.round(s.maxMp*mpRatio));
  s.derived={
    atkMult:1+eq.atk*.012+b.atk*.004+(eq.setTemplo>=2?.08:0)+
      (eq.setTemplo>=3?.07:0),
    defRed:Math.min(.55,eq.def*.016+b.def*.004+(eq.setTemplo>=2?.05:0)),
    crit:12+eq.crit+b.crit,
    speedMult:1+eq.speed/100+b.speed/200+(ASTRA.hasSkill(G,"e3")?.08:0),
    setTemplo:eq.setTemplo};
  return s.derived;
};
ASTRA.reputation = function(G){
  var sys=G.sys, pts=0, src=[];
  function add(label,p,done){ src.push({label:label,pts:p,done:!!done});
    if(done)pts+=p; }
  add("Cadena principal (etapa "+Math.min(sys.quest.stage,8)+"/8)",
    sys.quest.stage*6,sys.quest.stage>0);
  add("Faroles de Ren",10,sys.side.renDone);
  add("Materiales para Goro",8,sys.side.goroDone);
  add("Peces para Yuna",8,sys.side.yunaDone);
  add("Ofrenda a Yuna",6,!!sys.story.choices.yunaOfrenda);
  add("Espíritus del lago",10,sys.spirits.every(Boolean));
  add("Guardián derrotado",12,sys.dungeon.guardianDead);
  add("Oni derrotado",12,sys.oniDead);
  add("Duelo con Kaede",10,sys.story.duel.won);
  var tier=0;
  ASTRA.REP_TIERS.forEach(function(t,i){ if(pts>=t.min)tier=i; });
  return {pts:pts,tier:tier,src:src,
    discount:ASTRA.REP_TIERS[tier].discount+(sys.story.shopDiscount?.05:0)};
};
ASTRA.checkReputation = function(G){
  var rep=ASTRA.reputation(G);
  if(rep.tier>G.sys.story.repTierSeen){
    G.sys.story.repTierSeen=rep.tier;
    ASTRA.toast(G,"🏮 ¡Reputación: "+ASTRA.REP_TIERS[rep.tier].name+
      "! Descuento en tienda y forja.");
    if(ASTRA.sfx)ASTRA.sfx(G,"quest");
    ASTRA.saveSoon(G);
  }
};
ASTRA.addItem = function(G,id,plus){
  G.sys.inventory.push({id:id,plus:plus||0});
  var d=ASTRA.ITEMS[id];
  ASTRA.toast(G,"🎁 "+d.name+" ("+ASTRA.RARITY[d.rarity].name+") → mochila (I)");
  if(ASTRA.sfx)ASTRA.sfx(G,"loot");
  ASTRA.saveSoon(G);
};
ASTRA.addMaterial = function(G,kind,n){
  G.sys.materials[kind]=(G.sys.materials[kind]||0)+(n||1);
  ASTRA.saveSoon(G);
};
ASTRA.questAdvance = function(G,toStage){
  var q=G.sys.quest;
  if(toStage!==undefined&&toStage<=q.stage) return;
  q.stage=toStage!==undefined?toStage:q.stage+1; q.count=0;
  var def=ASTRA.QUESTS[Math.min(q.stage,8)];
  ASTRA.toast(G,"📜 Misión: "+def.title+" — "+def.desc);
  if(ASTRA.sfx)ASTRA.sfx(G,"quest");
  ASTRA.checkReputation(G); ASTRA.saveSoon(G); ASTRA.updateQuestChip(G);
};
ASTRA.questEvent = function(G,kind){
  var q=G.sys.quest;
  if(kind==="talkKaede"&&q.stage===0) ASTRA.questAdvance(G,1);
  else if(kind==="kill"&&q.stage===1){
    q.count++; if(q.count>=5)ASTRA.questAdvance(G,2);
    else ASTRA.updateQuestChip(G); }
  else if(kind==="talkYuna"&&q.stage===2) ASTRA.questAdvance(G,3);
  else if(kind==="fish"&&q.stage===3){
    q.count++; if(q.count>=3)ASTRA.questAdvance(G,4);
    else ASTRA.updateQuestChip(G); }
  else if(kind==="brasero"&&q.stage===4){
    q.count=G.sys.dungeon.braseros.filter(Boolean).length;
    if(q.count>=3)ASTRA.questAdvance(G,5); else ASTRA.updateQuestChip(G); }
  else if(kind==="guardian"&&q.stage<=5) ASTRA.questAdvance(G,6);
  else if(kind==="oni"&&q.stage<=6)
    ASTRA.questAdvance(G,G.sys.story.duel.won?8:7);
  else if(kind==="duel"&&q.stage<=7) ASTRA.questAdvance(G,8);
};
ASTRA.updateQuestChip = function(G){
  var el=$("questChip"); if(!el) return;
  var q=G.sys.quest, def=ASTRA.QUESTS[Math.min(q.stage,8)];
  el.innerHTML="📜 <b>"+def.title+"</b>"+
    (def.goal?" · "+Math.min(q.count,def.goal)+"/"+def.goal:"")+
    "<br><span>"+def.desc+"</span>";
};

/* ---------- banner / letterbox (intros, victoria, derrota) ---------- */
ASTRA.letterbox = function(on){
  document.body.classList.toggle("cine",!!on);
};
ASTRA.banner = function(G,title,sub,ms){
  var b=$("banner"); if(!b) return;
  $("bannerTitle").textContent=title;
  $("bannerSub").textContent=sub||"";
  b.classList.add("show");
  clearTimeout(G._bannerT);
  G._bannerT=setTimeout(function(){ b.classList.remove("show"); },ms||3400);
};
ASTRA.rankLetter = function(pts){
  var r=ASTRA.rankOf(pts); return r[1]||"D";
};
ASTRA.bossVictory = function(G,name,extra){
  var s=G.state, secs=Math.round(G.playMs/1000);
  var time=Math.floor(secs/60)+":"+("0"+(secs%60)).slice(-2);
  ASTRA.letterbox(true);
  ASTRA.banner(G,"¡"+name.toUpperCase()+" DERROTADO!",
    "RANGO FINAL "+ASTRA.rankLetter(s.stylePts)+" · "+time+
    (extra?" · "+extra:""),4200);
  s.slowmo=Math.max(s.slowmo,.9);
  if(ASTRA.sfx)ASTRA.sfx(G,"victory");
  setTimeout(function(){ if(!G.cine)ASTRA.letterbox(false); },4300);
};
ASTRA.defeat = function(G){
  var s=G.state;
  ASTRA.letterbox(true);
  ASTRA.banner(G,"DERROTA","RANGO "+ASTRA.rankLetter(s.stylePts)+
    " · Levántate, Zeta — despiertas en "+G.sys.respawn.name,3800);
  if(ASTRA.sfx)ASTRA.sfx(G,"defeat");
  s.hp=s.maxHp; s.mp=s.maxMp;
  s.pos.x=G.sys.respawn.x; s.pos.z=G.sys.respawn.z;
  s.pos.y=ASTRA.groundHeight(s.pos.x,s.pos.z);
  s.lock=null; s.stylePts=0; s.combo=0; s.attack=null;
  setTimeout(function(){ if(!G.cine)ASTRA.letterbox(false); },3900);
  ASTRA.saveSoon(G);
};
ASTRA.finalVictory = function(G){
  if(G.sys.victory) return;
  G.sys.victory=true;
  ASTRA.letterbox(true);
  ASTRA.banner(G,"🌸 ¡VICTORIA! 🌸",
    "Crónicas de Sakura completadas · RANGO "+ASTRA.rankLetter(G.state.stylePts)+
    " · Hanamori está en paz. Puedes seguir explorando.",6000);
  if(ASTRA.sfx)ASTRA.sfx(G,"victory");
  setTimeout(function(){ if(!G.cine)ASTRA.letterbox(false); },6100);
  ASTRA.saveSoon(G);
};

/* ---------- paneles ---------- */
ASTRA.panelOpen = function(G){ return !!G.panel; };
ASTRA.openPanel = function(G,kind){
  G.panel=kind; G.paused=true;
  $("panel").style.display="flex";
  ASTRA.renderPanel(G);
  if(ASTRA.sfx)ASTRA.sfx(G,"ui");
};
ASTRA.closePanel = function(G){
  G.panel=null; G.paused=false; G.fishing=null;
  $("panel").style.display="none";
};
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
function statLine(st){
  var parts=[];
  ["atk","def","hp","mp","crit","speed"].forEach(function(k){
    if(st[k])parts.push(k.toUpperCase()+" +"+st[k]); });
  return parts.join(" · ")||"—";
}
function itemRow(G,it,idx,actions){
  var d=ASTRA.ITEMS[it.id], r=ASTRA.RARITY[d.rarity];
  return '<div class="row"><span style="color:'+r.color+'">◆</span> <b>'+
    esc(ASTRA.itemName(it))+"</b> <small>"+r.name+
    (d.set?" · Set Templo":"")+" · "+statLine(ASTRA.itemStats(it))+"</small>"+
    '<span class="rowBtns">'+actions+"</span></div>";
}
ASTRA.renderPanel = function(G){
  var s=G.state, sys=G.sys, kind=G.panel;
  var title=$("panelTitle"), body=$("panelBody");
  var rep=ASTRA.reputation(G);
  if(kind==="inventario"){
    title.textContent="🎒 Mochila — Nv "+s.level+" · 🪙 "+s.gold;
    var eq=ASTRA.equipStats(G), html="";
    html+='<div class="sec">Equipo (set Templo '+eq.setTemplo+'/3'+
      (eq.setTemplo>=2?" · bono activo":"")+')</div>';
    ["weapon","armor","talisman"].forEach(function(slot){
      var it=sys.equipped[slot];
      html+='<div class="row"><small>'+({weapon:"🗡 Arma",armor:"🥋 Armadura",
        talisman:"🔮 Talismán"})[slot]+'</small> '+
        (it?"<b>"+esc(ASTRA.itemName(it))+"</b> <small>"+
          statLine(ASTRA.itemStats(it))+"</small>"+
          '<span class="rowBtns"><button data-act="unequip" data-slot="'+slot+
          '">Quitar</button></span>':"<i>vacío</i>")+"</div>";
    });
    var d=s.derived||{};
    html+='<div class="sec">Stats: daño ×'+(d.atkMult||1).toFixed(2)+
      " · defensa −"+Math.round((d.defRed||0)*100)+"% · crítico "+
      Math.round(d.crit||12)+"% · velocidad ×"+(d.speedMult||1).toFixed(2)+
      " · ❤ "+Math.ceil(s.hp)+"/"+s.maxHp+" · 🔵 "+Math.ceil(s.mp)+"/"+s.maxMp+"</div>";
    html+='<div class="sec">Consumibles</div><div class="row">🧪 Pociones ×'+
      s.potions+' <span class="rowBtns"><button data-act="potion">Beber (X)</button></span></div>';
    Object.keys(ASTRA.FISH).forEach(function(k){
      if(sys.fish[k]>0) html+='<div class="row">🐟 '+ASTRA.FISH[k].name+" ×"+
        sys.fish[k]+' <small>cura '+ASTRA.FISH[k].heal+'</small>'+
        '<span class="rowBtns"><button data-act="eatfish" data-id="'+k+
        '">Comer</button></span></div>'; });
    Object.keys(ASTRA.RECIPES).forEach(function(k){
      if(sys.dishes[k]>0) html+='<div class="row">🍲 '+ASTRA.RECIPES[k].name+
        " ×"+sys.dishes[k]+" <small>"+ASTRA.RECIPES[k].desc+"</small>"+
        '<span class="rowBtns"><button data-act="eatdish" data-id="'+k+
        '">Comer</button></span></div>'; });
    var buffs=[];
    if(sys.buffs.atk>0)buffs.push("⚔ ataque "+Math.ceil(sys.buffs.atk)+"s");
    if(sys.buffs.def>0)buffs.push("🛡 defensa "+Math.ceil(sys.buffs.def)+"s");
    if(sys.buffs.regen>0)buffs.push("💚 regen "+Math.ceil(sys.buffs.regen)+"s");
    if(buffs.length)html+='<div class="sec">Buffs: '+buffs.join(" · ")+"</div>";
    html+='<div class="sec">Materiales: '+Object.keys(ASTRA.MAT_NAMES).map(
      function(k){return ASTRA.MAT_NAMES[k]+" ×"+sys.materials[k];}).join(" · ")+"</div>";
    html+='<div class="sec">Objetos ('+sys.inventory.length+')</div>';
    if(!sys.inventory.length)html+="<p><i>Vacía. Cofres, tienda de Yuna y jefes dan equipo.</i></p>";
    sys.inventory.forEach(function(it,i){
      html+=itemRow(G,it,i,'<button data-act="equip" data-i="'+i+'">Equipar</button>');
    });
    body.innerHTML=html;
  }
  else if(kind==="habilidades"){
    title.textContent="🌸 Árbol de habilidades — puntos: "+ASTRA.skillPoints(G)+
      " (1 por nivel)";
    var html2="";
    ASTRA.SKILL_BRANCHES.forEach(function(br){
      html2+='<div class="sec">'+br.name+"</div>";
      br.nodes.forEach(function(n){
        var owned=ASTRA.hasSkill(G,n.id);
        var reqOk=!n.req||ASTRA.hasSkill(G,n.req);
        var can=!owned&&reqOk&&ASTRA.skillPoints(G)>=n.cost;
        html2+='<div class="row '+(owned?"owned":"")+'"><b>'+n.name+"</b> <small>"+
          n.desc+" · coste "+n.cost+(n.req?" · requiere "+
          ASTRA.SKILL_NODES[n.req].name:"")+"</small>"+
          '<span class="rowBtns">'+(owned?"<b>✓</b>":
          '<button data-act="skill" data-id="'+n.id+'"'+(can?"":" disabled")+
          ">Aprender</button>")+"</span></div>";
      });
    });
    body.innerHTML=html2;
  }
  else if(kind==="misiones"){
    title.textContent="📜 Misiones y reputación";
    var q=sys.quest, html3='<div class="sec">Cadena principal</div>';
    ASTRA.QUESTS.forEach(function(def,i){
      var mark=i<q.stage?"✓":(i===q.stage?"▶":"·");
      html3+='<div class="row '+(i===q.stage?"owned":"")+'">'+mark+" <b>"+
        def.title+"</b> <small>"+def.desc+
        (i===q.stage&&def.goal?" ("+Math.min(q.count,def.goal)+"/"+def.goal+")":"")+
        "</small></div>";
    });
    html3+='<div class="sec">Secundarias</div>'+
      '<div class="row">'+(sys.side.renDone?"✓":"▶")+
      " <b>Faroles de Ren</b> <small>Enciende los 4 faroles de papel de la aldea ("+
      sys.side.renLanterns+"/4) y vuelve con Ren.</small></div>"+
      '<div class="row">'+(sys.side.goroDone?"✓":"▶")+
      " <b>Encargo de Goro</b> <small>Entrega 5 bambú a Goro (tienes "+
      sys.materials.bambu+").</small></div>"+
      '<div class="row">'+(sys.side.yunaDone?"✓":"▶")+
      " <b>Peces para Yuna</b> <small>Entrega 3 peces a Yuna (tienes "+
      (sys.fish.comun+sys.fish.bueno+sys.fish.raro)+").</small></div>";
    html3+='<div class="sec">🏮 Reputación: '+ASTRA.REP_TIERS[rep.tier].name+
      " · "+rep.pts+" pts · descuento tienda/forja "+
      Math.round(rep.discount*100)+"%</div>";
    rep.src.forEach(function(r){
      html3+='<div class="row"><small>'+(r.done?"✓":"·")+" "+r.label+
        " (+"+r.pts+")</small></div>"; });
    html3+='<div class="sec">Colección: espíritus del lago '+
      sys.spirits.filter(Boolean).length+"/5 · cofres "+
      sys.chests.filter(Boolean).length+"/6 · braseros "+
      sys.dungeon.braseros.filter(Boolean).length+"/3</div>";
    body.innerHTML=html3;
  }
  else if(kind==="tienda"){
    var disc=rep.discount;
    title.textContent="🏮 Tienda de Yuna — 🪙 "+s.gold+
      (disc?" · −"+Math.round(disc*100)+"%":"");
    var stock=["katana_sakura","traje_sakura","amuleto_petalo","daga_petalos",
      "hoja_bambu","manto_sacerdotisa","gema_mana","talisman_viento",
      "katana_ignea","coraza_obsidiana"];
    var html4='<div class="row">🧪 Poción <small>cura 45%</small>'+
      '<span class="rowBtns"><button data-act="buy" data-id="pocion">'+
      Math.round(30*(1-disc))+" 🪙</button></span></div>";
    stock.forEach(function(id){
      var it={id:id,plus:0}, price=Math.round(ASTRA.ITEMS[id].price*(1-disc));
      html4+=itemRow(G,it,0,'<button data-act="buy" data-id="'+id+'">'+
        price+" 🪙</button>");
    });
    html4+='<div class="sec">Vender peces a Yuna</div>';
    Object.keys(ASTRA.FISH).forEach(function(k){
      html4+='<div class="row">🐟 '+ASTRA.FISH[k].name+" ×"+sys.fish[k]+
        '<span class="rowBtns"><button data-act="sellfish" data-id="'+k+'"'+
        (sys.fish[k]?"":" disabled")+">Vender "+ASTRA.FISH[k].value+
        " 🪙</button></span></div>"; });
    if(sys.inventory.length){
      html4+='<div class="sec">Vender objetos (mitad de precio)</div>';
      sys.inventory.forEach(function(it,i){
        html4+=itemRow(G,it,i,'<button data-act="sell" data-i="'+i+'">'+
          Math.floor(ASTRA.ITEMS[it.id].price/2)+" 🪙</button>"); });
    }
    body.innerHTML=html4;
  }
  else if(kind==="forja"){
    title.textContent="🔨 Forja de Goro — 🪙 "+s.gold+
      (rep.discount?" · −"+Math.round(rep.discount*100)+"%":"");
    var html5='<div class="sec">Mejorar equipo +1…+3 (materiales: '+
      Object.keys(ASTRA.MAT_NAMES).map(function(k){
        return ASTRA.MAT_NAMES[k]+" ×"+sys.materials[k];}).join(" · ")+")</div>";
    var all=[];
    ["weapon","armor","talisman"].forEach(function(slot){
      if(sys.equipped[slot])all.push({it:sys.equipped[slot],where:"eq:"+slot}); });
    sys.inventory.forEach(function(it,i){ all.push({it:it,where:"inv:"+i}); });
    if(!all.length)html5+="<p><i>Sin equipo que mejorar. Compra en la tienda o abre cofres.</i></p>";
    all.forEach(function(entry){
      var it=entry.it, cost=ASTRA.forgeCost(G,it);
      html5+=itemRow(G,it,0, it.plus>=3?"<b>+3 máx</b>":
        '<button data-act="forge" data-where="'+entry.where+'">Mejorar a +'+
        (it.plus+1)+" · "+cost.gold+" 🪙 + "+cost.matsText+"</button>");
    });
    body.innerHTML=html5;
  }
  else if(kind==="cocina"){
    title.textContent="🍲 Cocina de hoguera";
    var html6="";
    Object.keys(ASTRA.RECIPES).forEach(function(k){
      var r=ASTRA.RECIPES[k], can=true, needs=[];
      Object.keys(r.needs).forEach(function(nk){
        var have=nk.indexOf("fish_")===0?sys.fish[nk.slice(5)]:sys.materials[nk];
        if(have<r.needs[nk])can=false;
        needs.push((nk.indexOf("fish_")===0?ASTRA.FISH[nk.slice(5)].name:
          ASTRA.MAT_NAMES[nk])+" ×"+r.needs[nk]+" (tienes "+have+")");
      });
      html6+='<div class="row"><b>'+r.name+"</b> <small>"+r.desc+" · "+
        needs.join(", ")+'</small><span class="rowBtns">'+
        '<button data-act="cook" data-id="'+k+'"'+(can?"":" disabled")+
        ">Cocinar</button></span></div>";
    });
    html6+='<div class="sec">Platos listos: '+Object.keys(ASTRA.RECIPES).map(
      function(k){return ASTRA.RECIPES[k].name+" ×"+sys.dishes[k];}).join(" · ")+
      " — cómelo desde la mochila (I).</div>";
    body.innerHTML=html6;
  }
  else if(kind==="hoguera"){
    title.textContent="🔥 "+(G._bonfire?G._bonfire.name:"Hoguera");
    body.innerHTML='<p>El fuego crepita. Descansar cura del todo, fija aquí tu despertar y guarda la partida.</p>'+
      '<div class="row"><span class="rowBtns">'+
      '<button data-act="rest">🌙 Descansar</button>'+
      '<button data-act="opencook">🍲 Cocinar</button></span></div>';
  }
  else if(kind==="pesca"){
    title.textContent="🎣 Pesca en el Lago de la Luna";
    body.innerHTML='<p>Lanza la caña y pulsa <b>F / J / el botón</b> cuando el marcador pase por la zona verde. El centro dorado pesca el pez luna legendario.</p>'+
      '<div id="fishBar"><div id="fishZone"></div><div id="fishGold"></div><div id="fishMark"></div></div>'+
      '<div class="row"><span class="rowBtns"><button data-act="fishpress" id="fishBtn">🎣 ¡Tira de la caña!</button></span></div>'+
      '<div class="sec" id="fishResult">Peces: carpa ×'+sys.fish.comun+
      " · trucha ×"+sys.fish.bueno+" · pez luna ×"+sys.fish.raro+"</div>";
  }
  else if(kind==="pausa"){
    var set=sys.settings;
    title.textContent="⏸ Pausa y ajustes";
    body.innerHTML=
      '<div class="row">🎵 Música <input type="range" id="volMusic" min="0" max="100" value="'+
        Math.round(set.music*100)+'"></div>'+
      '<div class="row">🔊 Efectos <input type="range" id="volSfx" min="0" max="100" value="'+
        Math.round(set.sfx*100)+'"></div>'+
      '<div class="row">Silencio <span class="rowBtns"><button data-act="mute">'+
        (set.muted?"🔇 Activado":"🔊 Desactivado")+"</button></span></div>"+
      '<div class="row">Sensibilidad de cámara <input type="range" id="camSens" min="40" max="200" value="'+
        Math.round(set.camSens*100)+'"></div>'+
      '<div class="row">Calidad (tier actual '+G.tier+') <span class="rowBtns">'+
        ["M0","M1","M2","D1","D2"].map(function(t){
          return '<button data-act="tier" data-id="'+t+'">'+t+"</button>"; }).join("")+
        "</span></div>"+
      '<div class="sec">Controles: WASD correr · J atacar por ritmo · Shift esquiva/parry · '+
      "Espacio salto · R arma · 1–4 estilos · Tab fijar · T Trigger · F hablar/interactuar · "+
      "I mochila · B habilidades · M misiones · X poción · Esc/P pausa</div>"+
      '<div class="row"><span class="rowBtns">'+
      '<button data-act="save">💾 Guardar ahora</button>'+
      '<button data-act="resume">▶ Seguir jugando</button>'+
      '<button data-act="reset" id="resetBtn">🗑 Borrar partida Babylon</button>'+
      "</span></div>"+
      '<div class="sec"><small>El guardado Babylon es propio; tu partida Three nunca se toca.</small></div>';
    ["volMusic","volSfx","camSens"].forEach(function(id){
      var el=$(id); if(!el)return;
      el.addEventListener("input",function(){
        if(id==="volMusic")set.music=el.value/100;
        if(id==="volSfx")set.sfx=el.value/100;
        if(id==="camSens")set.camSens=el.value/100;
        if(ASTRA.audioApplySettings)ASTRA.audioApplySettings(G);
        ASTRA.saveSoon(G);
      });
    });
  }
};
ASTRA.forgeCost = function(G,it){
  var base={comun:25,raro:45,epico:80,legendario:140}[ASTRA.ITEMS[it.id].rarity];
  var mats=[{bambu:2},{bambu:2,escama:1},{escama:1,sombra:2}][it.plus]||{};
  var disc=ASTRA.reputation(G).discount;
  return {gold:Math.round(base*[1,1.8,3][it.plus]*(1-disc)),mats:mats,
    matsText:Object.keys(mats).map(function(k){
      return ASTRA.MAT_NAMES[k]+" ×"+mats[k]; }).join(" ")};
};
ASTRA.usePotion = function(G){
  var s=G.state;
  if(s.potions<=0){ ASTRA.toast(G,"🧪 Sin pociones (Yuna vende)"); return; }
  if(s.hp>=s.maxHp){ ASTRA.toast(G,"❤ Ya tienes la salud al máximo"); return; }
  s.potions--;
  var heal=Math.round(s.maxHp*.45);
  s.hp=Math.min(s.maxHp,s.hp+heal);
  ASTRA.toast(G,"🧪 Poción: +"+heal+" ❤ (quedan "+s.potions+")");
  if(ASTRA.sfx)ASTRA.sfx(G,"heal");
  ASTRA.saveSoon(G);
};
ASTRA.panelAction = function(G,act,el){
  var s=G.state, sys=G.sys, id=el.getAttribute("data-id");
  var i=parseInt(el.getAttribute("data-i")||"-1",10);
  if(ASTRA.sfx)ASTRA.sfx(G,"ui");
  if(act==="equip"&&sys.inventory[i]){
    var it=sys.inventory.splice(i,1)[0], slot=ASTRA.ITEMS[it.id].slot;
    if(sys.equipped[slot])sys.inventory.push(sys.equipped[slot]);
    sys.equipped[slot]=it; ASTRA.applyDerived(G);
    ASTRA.toast(G,"Equipado: "+ASTRA.itemName(it));
  }
  else if(act==="unequip"){
    var sl=el.getAttribute("data-slot");
    if(sys.equipped[sl]){ sys.inventory.push(sys.equipped[sl]);
      sys.equipped[sl]=null; ASTRA.applyDerived(G); }
  }
  else if(act==="potion") ASTRA.usePotion(G);
  else if(act==="eatfish"&&sys.fish[id]>0){
    sys.fish[id]--; s.hp=Math.min(s.maxHp,s.hp+ASTRA.FISH[id].heal);
    ASTRA.toast(G,"🐟 "+ASTRA.FISH[id].name+": +"+ASTRA.FISH[id].heal+" ❤");
    if(ASTRA.sfx)ASTRA.sfx(G,"heal");
  }
  else if(act==="eatdish"&&sys.dishes[id]>0){
    sys.dishes[id]--;
    if(id==="brocheta"){ s.hp=Math.min(s.maxHp,s.hp+40); sys.buffs.atk=120; }
    if(id==="sopa"){ s.hp=Math.min(s.maxHp,s.hp+80); sys.buffs.def=180; }
    if(id==="banquete"){ s.hp=Math.min(s.maxHp,s.hp+160); sys.buffs.regen=150; }
    ASTRA.toast(G,"🍲 "+ASTRA.RECIPES[id].name+": "+ASTRA.RECIPES[id].desc);
    if(ASTRA.sfx)ASTRA.sfx(G,"heal");
  }
  else if(act==="skill"){
    var n=ASTRA.SKILL_NODES[id];
    if(n&&!ASTRA.hasSkill(G,id)&&(!n.req||ASTRA.hasSkill(G,n.req))&&
       ASTRA.skillPoints(G)>=n.cost){
      sys.skills.push(id); ASTRA.applyDerived(G);
      ASTRA.toast(G,"🌸 Habilidad aprendida: "+n.name);
      if(ASTRA.sfx)ASTRA.sfx(G,"quest");
    }
  }
  else if(act==="buy"){
    var disc=ASTRA.reputation(G).discount;
    if(id==="pocion"){
      var pp=Math.round(30*(1-disc));
      if(s.gold<pp){ ASTRA.toast(G,"🪙 Oro insuficiente"); }
      else if(s.potions>=9){ ASTRA.toast(G,"🧪 Mochila de pociones llena (9)"); }
      else{ s.gold-=pp; s.potions++; ASTRA.toast(G,"🧪 Poción comprada");
        if(ASTRA.sfx)ASTRA.sfx(G,"coin"); }
    }else{
      var price=Math.round(ASTRA.ITEMS[id].price*(1-disc));
      if(s.gold<price)ASTRA.toast(G,"🪙 Oro insuficiente ("+price+")");
      else{ s.gold-=price; ASTRA.addItem(G,id);
        if(ASTRA.sfx)ASTRA.sfx(G,"coin"); }
    }
  }
  else if(act==="sellfish"&&sys.fish[id]>0){
    sys.fish[id]--; s.gold+=ASTRA.FISH[id].value;
    ASTRA.toast(G,"🐟 Vendido: +"+ASTRA.FISH[id].value+" 🪙");
    if(ASTRA.sfx)ASTRA.sfx(G,"coin");
  }
  else if(act==="sell"&&sys.inventory[i]){
    var sold=sys.inventory.splice(i,1)[0];
    s.gold+=Math.floor(ASTRA.ITEMS[sold.id].price/2);
    ASTRA.toast(G,"Vendido "+ASTRA.itemName(sold));
    if(ASTRA.sfx)ASTRA.sfx(G,"coin");
  }
  else if(act==="forge"){
    var where=el.getAttribute("data-where"), target=null;
    if(where.indexOf("eq:")===0)target=sys.equipped[where.slice(3)];
    else target=sys.inventory[parseInt(where.slice(4),10)];
    if(target&&target.plus<3){
      var cost=ASTRA.forgeCost(G,target), ok=s.gold>=cost.gold;
      Object.keys(cost.mats).forEach(function(k){
        if(sys.materials[k]<cost.mats[k])ok=false; });
      if(!ok)ASTRA.toast(G,"🔨 Faltan oro/materiales: "+cost.gold+" 🪙 + "+cost.matsText);
      else{
        s.gold-=cost.gold;
        Object.keys(cost.mats).forEach(function(k){ sys.materials[k]-=cost.mats[k]; });
        target.plus++; ASTRA.applyDerived(G);
        ASTRA.toast(G,"🔨 ¡"+ASTRA.itemName(target)+"! Goro asiente, orgulloso.");
        if(ASTRA.sfx)ASTRA.sfx(G,"forge");
      }
    }
  }
  else if(act==="cook"){
    var r=ASTRA.RECIPES[id], can=true;
    Object.keys(r.needs).forEach(function(nk){
      var have=nk.indexOf("fish_")===0?sys.fish[nk.slice(5)]:sys.materials[nk];
      if(have<r.needs[nk])can=false; });
    if(can){
      Object.keys(r.needs).forEach(function(nk){
        if(nk.indexOf("fish_")===0)sys.fish[nk.slice(5)]-=r.needs[nk];
        else sys.materials[nk]-=r.needs[nk]; });
      sys.dishes[id]++;
      ASTRA.toast(G,"🍲 Cocinado: "+r.name+" (cómelo en la mochila)");
      if(ASTRA.sfx)ASTRA.sfx(G,"cook");
    }
  }
  else if(act==="rest"){
    s.hp=s.maxHp; s.mp=s.maxMp;
    sys.respawn={x:G._bonfire.x,z:G._bonfire.z,name:G._bonfire.name};
    sys.dayT=40; /* amanece */
    ASTRA.toast(G,"🌅 Descansas junto a la "+G._bonfire.name+
      ". Vida y maná restaurados; despertar fijado aquí.");
    if(ASTRA.sfx)ASTRA.sfx(G,"heal");
    ASTRA.closePanel(G);
  }
  else if(act==="opencook"){ G.panel="cocina"; }
  else if(act==="fishpress"){ ASTRA.fishPress(G); return; }
  else if(act==="mute"){ sys.settings.muted=!sys.settings.muted;
    if(ASTRA.audioApplySettings)ASTRA.audioApplySettings(G); }
  else if(act==="tier"){
    var u=new URL(location.href); u.searchParams.set("tier",id);
    ASTRA.writeSave(G.state,G.sys); location.href=u.toString(); return;
  }
  else if(act==="save"){ ASTRA.writeSave(G.state,G.sys);
    ASTRA.toast(G,"💾 Partida guardada"); }
  else if(act==="resume"){ ASTRA.closePanel(G); return; }
  else if(act==="reset"){
    if(el.dataset.arm){ localStorage.removeItem(ASTRA.SAVE_KEY);
      location.reload(); return; }
    el.dataset.arm="1"; el.textContent="⚠ Pulsa otra vez para borrar (solo Babylon)";
    return;
  }
  ASTRA.saveSoon(G);
  if(G.panel)ASTRA.renderPanel(G);
};

/* ---------- diálogos ramificados ---------- */
ASTRA.startDialogue = function(G,who,nodes){
  G.dialogue={who:who,nodes:nodes,idx:0};
  ASTRA.showDialogue(G);
};
ASTRA.showDialogue = function(G){
  var d=G.dialogue; if(!d)return;
  var node=d.nodes[d.idx];
  $("dlg").style.display="block";
  $("dlgName").textContent=(node.who||d.who).toUpperCase();
  $("dlgText").textContent=node.text;
  var box=$("dlgChoices"); box.innerHTML="";
  $("dlgHint").style.display=node.choices?"none":"block";
  if(node.choices){
    node.choices.forEach(function(c){
      var b=document.createElement("button");
      b.className="choice"; b.textContent=c.label;
      b.addEventListener("pointerdown",function(ev){
        ev.stopPropagation();
        if(ASTRA.sfx)ASTRA.sfx(G,"ui");
        var next=c.fn?c.fn(G):null;
        if(next==="close"){ ASTRA.closeDialogue(G); return; }
        if(Array.isArray(next)){
          d.nodes=d.nodes.slice(0,d.idx+1).concat(next,d.nodes.slice(d.idx+1));
          d.idx++; ASTRA.showDialogue(G); return; }
        ASTRA.advanceDialogue(G);
      });
      box.appendChild(b);
    });
  }
};
ASTRA.advanceDialogue = function(G){
  var d=G.dialogue; if(!d)return;
  if(d.nodes[d.idx].choices)return; /* hay que elegir */
  d.idx++;
  if(d.idx>=d.nodes.length){ ASTRA.closeDialogue(G); return; }
  ASTRA.showDialogue(G);
};
ASTRA.closeDialogue = function(G){
  if(G.dialogue&&G.dialogue.npc&&G.dialogue.npc.actor)
    G.dialogue.npc.actor.play("idle",true,1);
  G.dialogue=null; $("dlg").style.display="none";
  $("dlgChoices").innerHTML="";
};
ASTRA.npcDialogue = function(G,name){
  var s=G.state, sys=G.sys, st=sys.story;
  if(name==="Kaede"){
    st.metKaede=true;
    var duel=st.duel;
    var nodes=[
      {text:"¡Zeta! Hanamori huele a pétalos y a problemas, como siempre."},
      {text:sys.quest.stage===0?
        "Los cultistas rondan el santuario y algo grande respira junto al templo del lago. Empieza limpiando el valle: 5 enemigos.":
        "Recuerda el ritmo: golpes rápidos, pausa… y remate. Así baila una zanpakuto."}];
    var choices=[];
    if(!duel.won)choices.push({label:"⚔ Acepto tu duelo, Kaede",fn:function(){
      ASTRA.closeDialogue(G);
      if(ASTRA.startKaedeDuel)ASTRA.startKaedeDuel(G,false);
      return "close"; }});
    else choices.push({label:"⚔ Revancha (más dura)",fn:function(){
      ASTRA.closeDialogue(G);
      if(ASTRA.startKaedeDuel)ASTRA.startKaedeDuel(G,true);
      return "close"; }});
    choices.push({label:"Cuéntame del Guardián",fn:function(){ return [
      {who:"Kaede",text:"Bajo el templo del lago duerme el Guardián. Tres braseros abren su reja; sin encenderlos, ni lo intentes."},
      {who:"Kaede",text:"Y el Oni de la puerta… a mitad de pelea se enfurece y llama esbirros. Guarda el Sakura Trigger para entonces."}]; }});
    choices.push({label:"Hasta luego",fn:function(){ return "close"; }});
    nodes.push({text:duel.won?
      "Me ganaste una vez, Zeta. La revancha no será tan amable… ¿te atreves?":
      "Y cuando quieras medir tu estilo de verdad: duelo conmigo, aquí mismo. Sin rencores, con rango D–SSS.",
      choices:choices});
    ASTRA.questEvent(G,"talkKaede");
    return nodes;
  }
  if(name==="Yuna"){
    var first=!st.metYuna; st.metYuna=true;
    var nodesY=[{text:first?
      "¡Zeta! Bienvenido a mi puesto. Pociones, equipo y compro peces del lago a buen precio.":
      "El río baja tranquilo hoy. ¿Compras, vendes o me traes peces?"}];
    if(!st.choices.yunaOfrenda){
      nodesY.push({text:"Antes de abrir la caja… la ofrenda del santuario. ¿Me ayudas con 50 de oro, o prefieres darme una poción para los viajeros?",
        choices:[
          {label:"🪙 Dar 50 de oro",fn:function(){
            if(s.gold<50)return [{who:"Yuna",text:"Sin oro no hay ofrenda, Zeta. Vuelve cuando puedas."}];
            s.gold-=50; st.choices.yunaOfrenda="oro";
            st.shopDiscount=true; st.yunaTrust++;
            ASTRA.checkReputation(G); ASTRA.saveSoon(G);
            return [{who:"Yuna",text:"¡Gracias! El santuario —y mi tienda— te lo agradecen: 5% de descuento para siempre."}]; }},
          {label:"🧪 Dar una poción",fn:function(){
            if(s.potions<1)return [{who:"Yuna",text:"No llevas pociones… Yuna vende, por si acaso."}];
            s.potions--; st.choices.yunaOfrenda="pocion";
            st.shopDiscount=true; st.yunaTrust++;
            ASTRA.checkReputation(G); ASTRA.saveSoon(G);
            return [{who:"Yuna",text:"Generoso. 5% de descuento en mi tienda, para siempre."}]; }},
          {label:"Ahora no",fn:function(){ return "close"; }}]});
    }
    nodesY.push({text:"¿Qué necesitas?",choices:[
      {label:"🏮 Ver la tienda",fn:function(){ ASTRA.closeDialogue(G);
        ASTRA.openPanel(G,"tienda"); return "close"; }},
      {label:"🐟 Entregar 3 peces (encargo)",fn:function(){
        var total=sys.fish.comun+sys.fish.bueno+sys.fish.raro;
        if(sys.side.yunaDone)return [{who:"Yuna",text:"Ya me trajiste peces de sobra, ¡gracias!"}];
        if(total<3)return [{who:"Yuna",text:"Necesito 3 peces del Lago de la Luna. Llevas "+total+". El muelle está al este."}];
        var need=3;
        ["comun","bueno","raro"].forEach(function(k){
          var take=Math.min(need,sys.fish[k]); sys.fish[k]-=take; need-=take; });
        sys.side.yunaDone=true; s.gold+=120; st.yunaTrust++;
        ASTRA.checkReputation(G); ASTRA.saveSoon(G);
        if(ASTRA.sfx)ASTRA.sfx(G,"quest");
        return [{who:"Yuna",text:"¡Perfectos! 120 de oro y mi gratitud. La aldea hablará de ti."}]; }},
      {label:"Consejos de pesca",fn:function(){ return [
        {who:"Yuna",text:"En el muelle del lago: tira de la caña cuando el marcador cruce la zona verde. El centro dorado… eso es el pez luna legendario."},
        {who:"Yuna",text:"Y recoge los 5 espíritus que flotan sobre el agua: dicen que forman el Talismán de la Luna."}]; }},
      {label:"Hasta luego",fn:function(){ return "close"; }}]});
    ASTRA.questEvent(G,"talkYuna");
    return nodesY;
  }
  if(name==="Ren"){
    var firstR=!st.metRen; st.metRen=true;
    var nodesR=[{text:firstR?
      "Cuatro estilos, Zeta: Espadachín, Pistolero, Truco y Guardia. Teclas 1 a 4.":
      "Con Truco esquivas como un parpadeo; con Guardia, el parry perfecto carga el contraataque ×3."}];
    if(!st.renGift){
      nodesR.push({text:"Te debo una por lo del puente. Elige: mi mapa de Hanamori, 80 de oro o 2 pociones.",
        choices:["mapa","oro","pociones"].map(function(g){
          return {label:{mapa:"🗺 El mapa",oro:"🪙 80 de oro",
            pociones:"🧪 2 pociones"}[g],fn:function(){
            st.renGift=g;
            if(g==="oro")s.gold+=80;
            if(g==="pociones")s.potions=Math.min(9,s.potions+2);
            ASTRA.checkReputation(G); ASTRA.saveSoon(G);
            return [{who:"Ren",text:g==="mapa"?
              "El mapa marca cofres y espíritus en tu minimapa. Úsalo bien.":
              "Hecho. Y oye: los faroles de papel de la aldea están apagados…"}]; }};
        })});
    }
    nodesR.push({text:"¿Algo más?",choices:[
      {label:"🏮 Faroles de la aldea ("+sys.side.renLanterns+"/4)",fn:function(){
        if(sys.side.renDone)return [{who:"Ren",text:"La aldea brilla gracias a ti, Zeta."}];
        if(sys.side.renLanterns>=4){
          sys.side.renDone=true; s.gold+=100;
          ASTRA.checkReputation(G); ASTRA.saveSoon(G);
          if(ASTRA.sfx)ASTRA.sfx(G,"quest");
          return [{who:"Ren",text:"¡Los cuatro encendidos! Toma 100 de oro. Hanamori te debe una."}]; }
        return [{who:"Ren",text:"Enciende los 4 faroles de papel de la aldea (acércate y pulsa F). Llevas "+
          sys.side.renLanterns+"/4."}]; }},
      {label:"Hasta luego",fn:function(){ return "close"; }}]});
    return nodesR;
  }
  if(name==="Goro"){
    var firstG=!st.metGoro; st.metGoro=true;
    var nodesG=[{text:firstG?
      "¡Esos guanteletes tuyos parten rocas! Pulsa R para cambiar de arma. Y mi forja mejora tu equipo hasta +3.":
      "El rango de estilo sube hasta SSS si no te tocan. No te toquen."}];
    nodesG.push({text:"¿Forja o encargo?",choices:[
      {label:"🔨 Mejorar equipo en la forja",fn:function(){
        ASTRA.closeDialogue(G); ASTRA.openPanel(G,"forja"); return "close"; }},
      {label:"🎋 Entregar 5 bambú (encargo)",fn:function(){
        if(sys.side.goroDone)return [{who:"Goro",text:"Con tu bambú hice una hoja preciosa. ¡Gracias!"}];
        if(sys.materials.bambu<5)return [{who:"Goro",text:"Necesito 5 bambú. Sale de goblins, barriles y cajas. Llevas "+
          sys.materials.bambu+"."}];
        sys.materials.bambu-=5; sys.side.goroDone=true; s.gold+=90;
        ASTRA.addMaterial(G,"escama",1);
        ASTRA.checkReputation(G); ASTRA.saveSoon(G);
        if(ASTRA.sfx)ASTRA.sfx(G,"quest");
        return [{who:"Goro",text:"¡Bambú de primera! 90 de oro y una escama de regalo."}]; }},
      {label:"Hasta luego",fn:function(){ return "close"; }}]});
    return nodesG;
  }
  return [{text:"…"}];
};

/* ---------- interactuables y props de sistemas ---------- */
ASTRA.addInteract = function(G,x,z,r,label,fn,cond){
  var it={x:x,z:z,r:r,label:label,fn:fn,cond:cond||null};
  G.interact.push(it); return it;
};
ASTRA.nearestInteract = function(G){
  var s=G.state,best=null,bd=1e9;
  G.interact.forEach(function(it){
    if(it.cond&&!it.cond(G))return;
    var d=Math.hypot(it.x-s.pos.x,it.z-s.pos.z);
    if(d<it.r&&d<bd){bd=d;best=it;}
  });
  return best;
};
function mat(G,color,emissive,alpha){
  var m=new BABYLON.StandardMaterial("sysM",G.scene);
  m.diffuseColor=BABYLON.Color3.FromHexString(color);
  if(emissive){ m.emissiveColor=BABYLON.Color3.FromHexString(emissive);
    m.disableLighting=true; }
  if(alpha!==undefined)m.alpha=alpha;
  return m;
}
ASTRA.buildSystemsWorld = function(G){
  var B=BABYLON, scene=G.scene;
  G.interact=G.interact||[];
  G.sysMeshes={chests:[],spirits:[],flames:[],lanterns:[]};
  var wood=mat(G,"#7c4a21"), woodDark=mat(G,"#5b3413"),
      gold=mat(G,"#d9a441","#6b4a00"), stone=mat(G,"#4b515c");
  /* cofres */
  ASTRA.CHESTS.forEach(function(c,i){
    var grp=new B.TransformNode("chest"+i,scene);
    grp.position.set(c.x,ASTRA.groundHeight(c.x,c.z),c.z);
    grp.rotation.y=i*1.1;
    var base=B.MeshBuilder.CreateBox("chestBase",{width:.95,height:.5,depth:.62},scene);
    base.position.y=.25; base.material=wood; base.parent=grp;
    var lid=B.MeshBuilder.CreateBox("chestLid",{width:.98,height:.22,depth:.65},scene);
    lid.position.y=.6; lid.material=woodDark; lid.parent=grp;
    var band=B.MeshBuilder.CreateBox("chestBand",{width:.16,height:.74,depth:.66},scene);
    band.position.y=.42; band.material=gold; band.parent=grp;
    var glow=B.MeshBuilder.CreateSphere("chestGlow",{diameter:.3,segments:8},scene);
    glow.position.y=1.0; glow.material=mat(G,"#fde68a","#f59e0b"); glow.parent=grp;
    glow.isPickable=false;
    G.sysMeshes.chests.push({grp:grp,lid:lid,glow:glow});
    ASTRA.addInteract(G,c.x,c.z,2.4,"Abrir cofre",function(){
      if(G.sys.chests[i])return;
      G.sys.chests[i]=true;
      var r=c.reward;
      if(r.item)ASTRA.addItem(G,r.item);
      if(r.gold){ G.state.gold+=r.gold;
        ASTRA.toast(G,"🎁 Cofre: +"+r.gold+" 🪙"); }
      if(r.mat)Object.keys(r.mat).forEach(function(k){
        ASTRA.addMaterial(G,k,r.mat[k]); });
      if(ASTRA.sfx)ASTRA.sfx(G,"loot");
      ASTRA.checkReputation(G); ASTRA.saveSoon(G);
    },function(){ return !G.sys.chests[i]; });
  });
  /* hogueras */
  ASTRA.BONFIRES.forEach(function(bf){
    var grp=new B.TransformNode("bonfire",scene);
    grp.position.set(bf.x,ASTRA.groundHeight(bf.x,bf.z),bf.z);
    for(var i=0;i<5;i++){
      var log=B.MeshBuilder.CreateCylinder("log",{diameter:.14,height:.9,
        tessellation:6},scene);
      var a=i/5*Math.PI*2;
      log.position.set(Math.cos(a)*.3,.12,Math.sin(a)*.3);
      log.rotation.z=Math.PI/2.4; log.rotation.y=a;
      log.material=woodDark; log.parent=grp;
    }
    var ring=B.MeshBuilder.CreateTorus("ring",{diameter:1.25,thickness:.16,
      tessellation:10},scene);
    ring.rotation.x=Math.PI/2; ring.position.y=.08;
    ring.material=stone; ring.parent=grp;
    var flame=B.MeshBuilder.CreateCylinder("flame",{diameterTop:.05,
      diameterBottom:.55,height:1.0,tessellation:8},scene);
    flame.position.y=.62; flame.material=mat(G,"#ff8a3c","#ff6a00",.9);
    flame.parent=grp; flame.isPickable=false;
    var core=B.MeshBuilder.CreateCylinder("flameCore",{diameterTop:.03,
      diameterBottom:.3,height:.7,tessellation:8},scene);
    core.position.y=.5; core.material=mat(G,"#fde68a","#fbbf24",.95);
    core.parent=grp; core.isPickable=false;
    G.sysMeshes.flames.push({flame:flame,core:core,x:bf.x,z:bf.z});
    G.colliders.push({x:bf.x,z:bf.z,r:.55});
    ASTRA.addInteract(G,bf.x,bf.z,2.6,"Hoguera: descansar / cocinar",function(){
      G._bonfire=bf; ASTRA.openPanel(G,"hoguera");
    });
  });
  /* muelle de pesca */
  var dock=new B.TransformNode("dock",scene);
  for(var p=0;p<6;p++){
    var plank=B.MeshBuilder.CreateBox("plank",{width:1.6,height:.12,depth:.55},scene);
    plank.position.set(20.6+p*.58,.32,-36); plank.material=wood; plank.parent=dock;
  }
  [[20.4,-36.7],[20.4,-35.3],[23.4,-36.7],[23.4,-35.3]].forEach(function(pp){
    var post=B.MeshBuilder.CreateCylinder("post",{diameter:.16,height:1.1,
      tessellation:6},scene);
    post.position.set(pp[0],-.1,pp[1]); post.material=woodDark; post.parent=dock;
  });
  ASTRA.addInteract(G,22.8,-36,2.6,"🎣 Pescar en el Lago de la Luna",function(){
    ASTRA.startFishing(G);
  });
  /* espíritus del lago */
  ASTRA.SPIRITS.forEach(function(sp,i){
    var orb=B.MeshBuilder.CreateSphere("spirit",{diameter:.5,segments:12},scene);
    orb.position.set(sp[0],1.5,sp[1]);
    orb.material=mat(G,"#a5f3fc","#38bdf8",.9);
    orb.isPickable=false;
    var halo=B.MeshBuilder.CreateTorus("spiritHalo",{diameter:.85,thickness:.05,
      tessellation:20},scene);
    halo.position.copyFrom(orb.position);
    halo.material=mat(G,"#fbcfe8","#f472b6",.8); halo.isPickable=false;
    G.sysMeshes.spirits.push({orb:orb,halo:halo,x:sp[0],z:sp[1],i:i});
    if(G.sys.spirits[i]){ orb.setEnabled(false); halo.setEnabled(false); }
  });
  /* faroles de Ren */
  ASTRA.QUEST_LANTERNS.forEach(function(lp,i){
    var glow=B.MeshBuilder.CreateSphere("questLantern",{diameter:.42,segments:10},scene);
    glow.position.set(lp[0],2.9,lp[1]);
    glow.material=mat(G,"#9ca3af",null,.55); glow.isPickable=false;
    G.sysMeshes.lanterns.push(glow);
    ASTRA.addInteract(G,lp[0],lp[1],2.8,"Encender farol de papel",function(){
      G.sys.lanterns[i]=true;
      G.sys.side.renLanterns=G.sys.lanterns.filter(Boolean).length;
      ASTRA.toast(G,"🏮 Farol encendido ("+G.sys.side.renLanterns+"/4) — vuelve con Ren al completar");
      if(ASTRA.sfx)ASTRA.sfx(G,"quest");
      ASTRA.saveSoon(G);
    },function(){ return !G.sys.lanterns[i]; });
  });
  ASTRA.refreshSysMeshes(G);
};
ASTRA.refreshSysMeshes = function(G){
  if(!G.sysMeshes)return;
  G.sysMeshes.chests.forEach(function(c,i){
    var open=G.sys.chests[i];
    c.lid.rotation.x=open?-.9:0;
    c.glow.setEnabled(!open);
  });
  G.sysMeshes.lanterns.forEach(function(m,i){
    if(G.sys.lanterns[i])m.material=mat(G,"#fde68a","#f59e0b",.95);
  });
};
/* ---------- pesca ---------- */
ASTRA.startFishing = function(G){
  G.fishing={pos:0,dir:1,speed:1.15+Math.random()*.5,casts:0};
  ASTRA.openPanel(G,"pesca");
};
ASTRA.fishPress = function(G){
  var f=G.fishing; if(!f)return;
  var p=f.pos, result=$("fishResult");
  var center=Math.abs(p-.5);
  var kind=null;
  if(center<.045)kind="raro";
  else if(center<.16)kind=Math.random()<.45?"bueno":"comun";
  else if(center<.30)kind="comun";
  f.casts++;
  if(kind){
    G.sys.fish[kind]++;
    ASTRA.questEvent(G,"fish");
    if(result)result.textContent="🎣 ¡"+ASTRA.FISH[kind].name+"! ("+
      ASTRA.RARITY[ASTRA.FISH[kind].rarity].name+") — véndelo a Yuna por "+
      ASTRA.FISH[kind].value+" 🪙 o cómetelo. Total: carpa ×"+G.sys.fish.comun+
      " · trucha ×"+G.sys.fish.bueno+" · pez luna ×"+G.sys.fish.raro;
    ASTRA.toast(G,"🎣 ¡"+ASTRA.FISH[kind].name+"!");
    if(ASTRA.sfx)ASTRA.sfx(G,kind==="raro"?"loot":"fish");
    if(Math.random()<.3){ ASTRA.addMaterial(G,"escama",1);
      ASTRA.toast(G,"🐟 +1 escama"); }
  }else{
    if(result)result.textContent="💦 Se escapó… espera a la zona verde.";
    if(ASTRA.sfx)ASTRA.sfx(G,"splash");
  }
  f.speed=1.15+Math.random()*.6;
  ASTRA.saveSoon(G);
};
/* ---------- init + tick ---------- */
ASTRA.initSystems = function(G,save){
  G.sys=save.sys||ASTRA.defaultSys();
  /* cadena rota por saltos de sistema: sincroniza con hechos */
  var q=G.sys.quest;
  if(G.sys.dungeon.guardianDead&&q.stage<6)q.stage=6;
  if(G.sys.oniDead&&q.stage<7)q.stage=G.sys.story.duel.won?8:7;
  if(G.sys.story.duel.won&&q.stage===7)q.stage=8;
  if(q.stage===4)q.count=G.sys.dungeon.braseros.filter(Boolean).length;
  G.interact=[];
  ASTRA.buildSystemsWorld(G);
  ASTRA.applyDerived(G);
  var s=G.state;
  s.hp=Math.min(s.hp,s.maxHp); s.mp=Math.min(s.mp,s.maxMp);
  ASTRA.updateQuestChip(G);
  /* botones de paneles + delegación */
  document.querySelectorAll("[data-panel]").forEach(function(b){
    b.addEventListener("pointerdown",function(ev){
      ev.preventDefault();
      var kind=b.getAttribute("data-panel");
      if(G.panel===kind)ASTRA.closePanel(G); else ASTRA.openPanel(G,kind);
    });
  });
  $("panelClose").addEventListener("pointerdown",function(){ ASTRA.closePanel(G); });
  $("panelBody").addEventListener("click",function(ev){
    var el=ev.target.closest("[data-act]");
    if(el&&!el.disabled)ASTRA.panelAction(G,el.getAttribute("data-act"),el);
  });
  $("questChip").addEventListener("pointerdown",function(){
    ASTRA.openPanel(G,"misiones"); });
  var muteBtn=$("btnMute");
  if(muteBtn)muteBtn.addEventListener("pointerdown",function(ev){
    ev.preventDefault();
    G.sys.settings.muted=!G.sys.settings.muted;
    if(ASTRA.audioApplySettings)ASTRA.audioApplySettings(G);
    ASTRA.saveSoon(G); ASTRA.updateMuteBtn(G);
  });
  ASTRA.updateMuteBtn(G);
};
ASTRA.updateMuteBtn = function(G){
  var b=$("btnMute"); if(b)b.textContent=G.sys.settings.muted?"🔇":"🔊";
};
ASTRA.systemsTick = function(G,dt,t){
  var s=G.state, sys=G.sys;
  /* buffs */
  ["atk","def","regen"].forEach(function(k){
    if(sys.buffs[k]>0)sys.buffs[k]-=dt; });
  if(sys.buffs.regen>0&&s.hp>0)
    s.hp=Math.min(s.maxHp,s.hp+dt*3.2);
  /* llamas y cofres (culling por distancia) */
  if(G.sysMeshes){
    G.sysMeshes.chests.forEach(function(c,i){
      var cc=ASTRA.CHESTS[i];
      c.grp.setEnabled(Math.hypot(cc.x-s.pos.x,cc.z-s.pos.z)<48); });
    G.sysMeshes.lanterns.forEach(function(m,i){
      var lp=ASTRA.QUEST_LANTERNS[i];
      m.setEnabled(Math.hypot(lp[0]-s.pos.x,lp[1]-s.pos.z)<48); });
    G.sysMeshes.flames.forEach(function(f,i){
      var sc=1+Math.sin(t*9+i*2)*.14;
      f.flame.scaling.set(sc,1+Math.sin(t*11+i)*.18,sc);
      f.core.scaling.set(1,1+Math.cos(t*13+i)*.2,1);
    });
    G.sysMeshes.chests.forEach(function(c,i){
      if(c.glow.isEnabled())c.glow.position.y=1+Math.sin(t*2.4+i)*.12;
    });
    G.sysMeshes.spirits.forEach(function(sp){
      if(sys.spirits[sp.i])return;
      sp.orb.position.y=1.5+Math.sin(t*1.8+sp.i*1.3)*.35;
      sp.halo.position.copyFrom(sp.orb.position);
      sp.halo.rotation.x=t*.9+sp.i; sp.halo.rotation.y=t*.6;
      var d=Math.hypot(sp.x-s.pos.x,sp.z-s.pos.z);
      if(d<1.9){
        sys.spirits[sp.i]=true;
        sp.orb.setEnabled(false); sp.halo.setEnabled(false);
        var n=sys.spirits.filter(Boolean).length;
        ASTRA.toast(G,"✦ Espíritu del lago ("+n+"/5)");
        if(ASTRA.sfx)ASTRA.sfx(G,"spirit");
        if(n>=5&&!sys.talismanLuna){
          sys.talismanLuna=true;
          ASTRA.addItem(G,"talisman_luna");
          ASTRA.banner(G,"✦ TALISMÁN DE LA LUNA","Los 5 espíritus se unen en tu mano",3600);
          ASTRA.checkReputation(G);
        }
        ASTRA.saveSoon(G);
      }
    });
  }
  /* pesca: marcador */
  if(G.fishing&&G.panel==="pesca"){
    var f=G.fishing;
    f.pos+=f.dir*f.speed*(G.rawDt||dt);
    if(f.pos>1){f.pos=1;f.dir=-1;}
    if(f.pos<0){f.pos=0;f.dir=1;}
    var mark=$("fishMark");
    if(mark)mark.style.left=(f.pos*100)+"%";
  }
  /* prompt de interacción */
  var prompt=$("prompt");
  if(prompt){
    var it=(G.dialogue||G.panel||G.cine)?null:ASTRA.nearestInteract(G);
    var npc=(G.dialogue||G.panel||G.cine)?null:
      (ASTRA.nearestNpcRef?ASTRA.nearestNpcRef(G):null);
    var coarse=matchMedia("(pointer: coarse)").matches;
    if(it){ prompt.style.display=coarse?"none":"block";
      prompt.textContent="F · "+it.label; G._promptInteract=it; }
    else if(npc){ prompt.style.display=coarse?"none":"block";
      prompt.textContent="F · Hablar con "+npc.name; G._promptInteract=null; }
    else{ prompt.style.display="none"; G._promptInteract=null; }
    var talkBtn=$("btnTalk");
    if(talkBtn){
      talkBtn.style.display=(it||npc)?"block":"none";
      talkBtn.textContent=it?it.label.split(":")[0]:"Hablar";
    }
  }
};
