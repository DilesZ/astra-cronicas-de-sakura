"use strict";
/* Guardado Babylon Fase 2: clave propia (v2), sin pisar la de Three.
   - Carga guardado Babylon v1 (Fase 1) y lo migra con valores por defecto.
   - Sin guardado Babylon, importa en solo lectura el Three
     'astra-sakura-partida-v1' completo (inventario, equipo, misiones,
     historia/duelo, mazmorra, peces/materiales/platos, cofres, día…).
   - Un guardado antiguo/incompleto nunca condena la partida: cada campo
     se sanea por separado. La clave de Three jamás se escribe. */
window.ASTRA = window.ASTRA || {};
ASTRA.SAVE_KEY = "astra-babylon-partida-v1";
ASTRA.THREE_KEY = "astra-sakura-partida-v1";
ASTRA.STYLES = ["espadachin","pistolero","truco","guardia"];
ASTRA.STYLE_NAMES = {espadachin:"⚔ Espadachín",pistolero:"✦ Pistolero",truco:"🌀 Truco",guardia:"🛡 Guardia"};
function _num(v,a,b,fb){return (typeof v==="number"&&isFinite(v))?Math.min(b,Math.max(a,v)):fb;}
function _int(v,a,b,fb){return Math.round(_num(v,a,b,fb));}
function _boolArr(v,n){var o=[];for(var i=0;i<n;i++)o.push(!!(Array.isArray(v)&&v[i]));return o;}
function _obj(v){return (v&&typeof v==="object"&&!Array.isArray(v))?v:{};}
ASTRA.defaultSys = function(){
  return {
    inventory:[], equipped:{weapon:null,armor:null,talisman:null},
    materials:{bambu:0,escama:0,sombra:0,hierba:0},
    fish:{comun:0,bueno:0,raro:0},
    dishes:{brocheta:0,sopa:0,banquete:0},
    buffs:{atk:0,def:0,regen:0},
    bonus:{atk:0,def:0,hp:0,mp:0,crit:0,speed:0},
    skills:[], styleXp:{espadachin:0,pistolero:0,truco:0,guardia:0},
    quest:{stage:0,count:0},
    side:{renLanterns:0,renDone:false,goroMats:0,goroDone:false,
          yunaFish:0,yunaDone:false},
    story:{metYuna:false,metRen:false,metGoro:false,metKaede:false,
      yunaTrust:0,shopDiscount:false,renGift:"",repTierSeen:0,
      choices:{yunaOfrenda:null},
      duel:{met:false,unlocked:false,won:false,rematchWon:false,wins:0,reward:false}},
    chests:_boolArr(null,6), spirits:_boolArr(null,5), lanterns:_boolArr(null,4),
    dungeon:{braseros:[false,false,false],gateOpen:false,guardianDead:false},
    oniDead:false, talismanLuna:false, victory:false,
    respawn:{x:0,z:24,name:"hoguera del valle"},
    dayT:40, settings:{music:.7,sfx:.8,muted:false,camSens:1,shake:true}
  };
};
ASTRA.defaultSave = function(){
  return {v:2,engine:"babylon",savedAt:0,playMs:0,
    player:{level:1,xp:0,xpNext:100,hp:120,mp:60,style:"espadachin",
      weapon:"katana",comboBest:0},
    gold:40,potions:2,kills:0,pos:{x:0,z:26},facing:Math.PI,
    importedFromThree:false,sys:ASTRA.defaultSys()};
};
ASTRA.loadSave = function(){
  var own=null;
  try{ own=JSON.parse(localStorage.getItem(ASTRA.SAVE_KEY)||"null"); }catch(e){}
  if(own && (own.v===1||own.v===2) && own.player)
    return ASTRA._sanitize(own,false);
  var three=null;
  try{ three=JSON.parse(localStorage.getItem(ASTRA.THREE_KEY)||"null"); }catch(e){}
  if(three && three.v===1 && three.player) return ASTRA._sanitize(three,true);
  return ASTRA.defaultSave();
};
ASTRA._sanitizeItem = function(v){
  if(typeof v==="string" && ASTRA.ITEMS && ASTRA.ITEMS[v]) return {id:v,plus:0};
  if(v && typeof v.id==="string" && ASTRA.ITEMS && ASTRA.ITEMS[v.id])
    return {id:v.id,plus:_int(v.plus,0,3,0)};
  return null;
};
ASTRA._sanitize = function(o,fromThree){
  var d=ASTRA.defaultSave(), pl=_obj(o.player), sys=d.sys;
  d.player.level=_int(pl.level,1,99,1);
  d.player.xp=_num(pl.xp,0,100000,0);
  d.player.xpNext=_num(pl.xpNext,50,100000,100);
  d.player.hp=_num(pl.hp,1,9999,120);
  d.player.mp=_num(pl.mp,0,9999,60);
  d.player.style=ASTRA.STYLES.indexOf(pl.style)>=0?pl.style:"espadachin";
  d.player.weapon=(pl.weapon==="puno")?"puno":"katana"; /* látigo Three → katana */
  d.player.comboBest=_int(pl.comboBest,0,100000,0);
  d.gold=_int(o.gold,0,1000000,40);
  d.potions=_int(o.potions,0,9,2);
  d.kills=_int(o.kills,0,100000,0);
  d.playMs=_num(o.playMs,0,360000000,0);
  if(o.pos && isFinite(o.pos.x) && isFinite(o.pos.z) &&
     o.pos.x>=-70 && o.pos.x<=80 && o.pos.z>=-140 && o.pos.z<=60)
    d.pos={x:o.pos.x,z:o.pos.z};
  d.facing=_num(o.facing,-Math.PI*2,Math.PI*2,Math.PI);
  d.importedFromThree=!!fromThree;
  /* --- sistemas (Babylon v2 en o.sys; Three los trae en la raíz) --- */
  var src = fromThree ? o : _obj(o.sys);
  var plSrc = fromThree ? pl : _obj(_obj(o.sys).playerExtra||{});
  ["bambu","escama","sombra","hierba"].forEach(function(k){
    sys.materials[k]=_int(_obj(src.materials)[k],0,9999,0); });
  ["comun","bueno","raro"].forEach(function(k){
    sys.fish[k]=_int(_obj(src.fish)[k],0,999,0); });
  ["brocheta","sopa","banquete"].forEach(function(k){
    sys.dishes[k]=_int(_obj(src.dishes)[k],0,999,0); });
  ["atk","def","regen"].forEach(function(k){
    sys.buffs[k]=_num(_obj(src.buffs)[k],0,300,0); });
  var bonusSrc=_obj(pl.bonus);
  ["atk","def","hp","mp","crit","speed"].forEach(function(k){
    sys.bonus[k]=_num(bonusSrc[k],-50,600,0); });
  if(Array.isArray(src.inventory))
    sys.inventory=src.inventory.map(ASTRA._sanitizeItem)
      .filter(function(it){return !!it;}).slice(0,80);
  var eq=_obj(src.equipped);
  ["weapon","armor","talisman"].forEach(function(slot){
    var it=ASTRA._sanitizeItem(eq[slot]);
    sys.equipped[slot]=(it&&ASTRA.ITEMS[it.id].slot===slot)?it:null;
  });
  var skillsSrc = fromThree ? pl.skills : src.skills;
  if(Array.isArray(skillsSrc))
    sys.skills=skillsSrc.filter(function(id){
      return typeof id==="string"&&ASTRA.SKILL_NODES&&ASTRA.SKILL_NODES[id];});
  else if(skillsSrc&&typeof skillsSrc==="object")
    sys.skills=Object.keys(skillsSrc).filter(function(id){
      return skillsSrc[id]&&ASTRA.SKILL_NODES&&ASTRA.SKILL_NODES[id];});
  var sx=_obj(fromThree?pl.styleXp:src.styleXp);
  ASTRA.STYLES.forEach(function(k){ sys.styleXp[k]=_int(sx[k],0,99999,0); });
  if(fromThree){
    /* cadena Three (0..3) → cadena Babylon (0..8), aproximación honesta */
    var qs=_int(o.questStage,0,3,0);
    sys.quest.stage=[0,1,4,6][qs]; sys.quest.count=_int(o.questCount,0,9,0);
    var sq=_obj(o.sideQuest);
    sys.side.renLanterns=_int(sq.count,0,4,0);
    sys.side.renDone=sq.stage>=2;
  }else{
    var q=_obj(src.quest);
    sys.quest.stage=_int(q.stage,0,8,0); sys.quest.count=_int(q.count,0,99,0);
    var sd=_obj(src.side);
    sys.side.renLanterns=_int(sd.renLanterns,0,4,0);
    sys.side.renDone=!!sd.renDone;
    sys.side.goroMats=_int(sd.goroMats,0,99,0); sys.side.goroDone=!!sd.goroDone;
    sys.side.yunaFish=_int(sd.yunaFish,0,99,0); sys.side.yunaDone=!!sd.yunaDone;
  }
  var st=_obj(src.story), ch=_obj(st.choices), duel=_obj(st.duel);
  sys.story.metYuna=!!st.metYuna; sys.story.metRen=!!st.metRen;
  sys.story.metGoro=!!st.metGoro; sys.story.metKaede=!!st.metKaede;
  sys.story.yunaTrust=_int(st.yunaTrust,0,9,0);
  sys.story.shopDiscount=!!st.shopDiscount;
  sys.story.renGift=["mapa","oro","pociones"].indexOf(st.renGift)>=0?st.renGift:"";
  sys.story.repTierSeen=_int(st.repTierSeen,0,2,0);
  sys.story.choices.yunaOfrenda=
    (ch.yunaOfrenda==="oro"||ch.yunaOfrenda==="pocion")?ch.yunaOfrenda:null;
  if(sys.story.choices.yunaOfrenda){ sys.story.shopDiscount=true;
    if(sys.story.yunaTrust<1)sys.story.yunaTrust=1; }
  sys.story.duel={met:!!duel.met,unlocked:!!duel.unlocked,won:!!duel.won,
    rematchWon:!!duel.rematchWon,wins:_int(duel.wins,0,9999,0),
    reward:!!duel.reward};
  if(sys.story.duel.won){ sys.story.duel.met=true;
    sys.story.duel.unlocked=true; sys.story.duel.reward=true;
    if(sys.story.duel.wins<1)sys.story.duel.wins=1; }
  sys.chests=_boolArr(src.chests,6);
  sys.spirits=_boolArr(fromThree?src.crystals:src.spirits,5);
  sys.lanterns=_boolArr(src.lanterns,4);
  if(sys.side.renDone) sys.lanterns=[true,true,true,true];
  sys.side.renLanterns=sys.lanterns.filter(Boolean).length;
  var dun=_obj(src.dungeon);
  sys.dungeon.braseros=_boolArr(dun.braseros,3);
  sys.dungeon.gateOpen=!!dun.gateOpen||
    sys.dungeon.braseros.every(Boolean);
  if(sys.dungeon.gateOpen) sys.dungeon.braseros=[true,true,true];
  sys.dungeon.guardianDead=!!dun.guardianDead;
  sys.oniDead=!!src.oniDead;
  sys.talismanLuna=!!src.talismanLuna||
    sys.spirits.every(Boolean);
  sys.victory=!!src.victory;
  var rs=_obj(src.respawn);
  if(isFinite(rs.x)&&isFinite(rs.z)&&rs.x>=-70&&rs.x<=80&&rs.z>=-140&&rs.z<=60)
    sys.respawn={x:rs.x,z:rs.z,
      name:typeof rs.name==="string"?rs.name.slice(0,60):"hoguera"};
  sys.dayT=_num(fromThree?o.dayT:src.dayT,0,480,40);
  var set=_obj(src.settings);
  sys.settings.music=_num(set.music,0,1,.7);
  sys.settings.sfx=_num(set.sfx,0,1,.8);
  sys.settings.muted=!!set.muted;
  sys.settings.camSens=_num(set.camSens,.4,2,1);
  sys.settings.shake=set.shake!==false;
  /* posición en mazmorra sin puerta abierta: puerta consta abierta */
  if(d.pos.z<-80&&!sys.dungeon.gateOpen){
    sys.dungeon.gateOpen=true; sys.dungeon.braseros=[true,true,true]; }
  return d;
};
ASTRA.writeSave = function(state,sys){
  var data={v:2,engine:"babylon",savedAt:Date.now(),
    playMs:Math.round(state.playMs||0),
    player:{level:state.level,xp:Math.round(state.xp),xpNext:state.xpNext,
      hp:Math.round(state.hp),mp:Math.round(state.mp),style:state.style,
      weapon:state.weapon,comboBest:state.comboBest},
    gold:state.gold,potions:state.potions,kills:state.kills,
    pos:{x:+state.pos.x.toFixed(2),z:+state.pos.z.toFixed(2)},
    facing:state.heading,importedFromThree:!!state.importedFromThree,
    sys:sys||ASTRA.defaultSys()};
  try{ localStorage.setItem(ASTRA.SAVE_KEY,JSON.stringify(data)); return true; }
  catch(e){ return false; }
};
