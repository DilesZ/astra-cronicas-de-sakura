"use strict";
/* Entrada: teclado/ratón + joystick y botones táctiles.
   Expone ASTRA.input con ejes y cola de acciones (consumidas por main). */
ASTRA.input = {x:0,y:0,keys:{},queue:[],atkHeld:false,atkHeldT:0,camYaw:Math.PI,camPitch:.30,camDist:8.2};
ASTRA.initInput = function(canvas){
  var I=ASTRA.input;
  function push(a){ I.queue.push(a); }
  addEventListener("keydown",function(e){
    var k=e.key.toLowerCase();
    if(k==="tab"){ e.preventDefault(); if(!e.repeat) push(e.shiftKey?"lockPrev":"lock"); return; }
    if([" ","arrowup","arrowdown"].indexOf(k)>=0) e.preventDefault();
    if(e.repeat) return;
    I.keys[k]=true;
    if(k==="j"||k==="k"){ I.atkHeld=true; I.atkHeldT=0; push("attack"); }
    else if(k===" "||k==="spacebar") push("jump");
    else if(k==="shift") push("dash");
    else if(k==="r") push("weapon");
    else if(k==="t") push("trigger");
    else if(k==="f") push("talk");
    else if(k==="c") push("unlock");
    else if(k==="q") push("stylePrev");
    else if(k==="e") push("styleNext");
    else if(k>="1"&&k<="4") push("style"+k);
    else if(k==="h"){ var h=document.getElementById("help");
      h.style.display=h.style.display==="none"?"":"none"; }
    else if(k==="i") push("panel:inventario");
    else if(k==="b") push("panel:habilidades");
    else if(k==="m") push("panel:misiones");
    else if(k==="x") push("potion");
    else if(k==="p") push("panel:pausa");
    else if(k==="escape") push("escape");
  });
  addEventListener("keyup",function(e){
    var k=e.key.toLowerCase(); I.keys[k]=false;
    if(k==="j"||k==="k"){ I.atkHeld=false; push("attackRelease"); }
  });
  /* ratón: arrastrar orbita, clic ataca, rueda zoom */
  var drag=null;
  canvas.addEventListener("pointerdown",function(e){
    if(e.pointerType==="touch") return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}; });
  canvas.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id) return;
    var dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag.moved+=Math.abs(dx)+Math.abs(dy);
    I.camYaw-=dx*.005*(I.sens||1);
    I.camPitch=Math.min(1.15,Math.max(.06,I.camPitch+dy*.004*(I.sens||1)));
    drag.x=e.clientX; drag.y=e.clientY; });
  canvas.addEventListener("pointerup",function(e){
    if(drag&&drag.moved<6){ I.atkHeld=true; I.atkHeldT=0; push("attack");
      setTimeout(function(){ I.atkHeld=false; push("attackRelease"); },180); }
    drag=null; });
  canvas.addEventListener("wheel",function(e){
    I.camDist=Math.min(16,Math.max(4.5,I.camDist+e.deltaY*.01)); },{passive:true});
  /* táctil: joystick + botones; arrastrar mitad derecha orbita */
  var joy=document.getElementById("joy"), knob=joy.querySelector("i"), joyId=null;
  function moveJoy(e){ var r=joy.getBoundingClientRect();
    var dx=(e.clientX-r.left-r.width/2)/(r.width/2),
        dy=(e.clientY-r.top-r.height/2)/(r.height/2), l=Math.hypot(dx,dy);
    if(l>1){dx/=l;dy/=l;} I.x=dx; I.y=dy;
    knob.style.transform="translate(calc(-50% + "+(dx*32)+"px),calc(-50% + "+(dy*32)+"px))"; }
  joy.addEventListener("pointerdown",function(e){ joyId=e.pointerId;
    joy.setPointerCapture(e.pointerId); moveJoy(e); e.preventDefault(); });
  joy.addEventListener("pointermove",function(e){ if(e.pointerId===joyId) moveJoy(e); });
  function endJoy(e){ if(e.pointerId===joyId){ joyId=null; I.x=0; I.y=0;
    knob.style.transform="translate(-50%,-50%)"; } }
  joy.addEventListener("pointerup",endJoy);
  joy.addEventListener("pointercancel",endJoy);
  function btn(id,action,hold){
    var el=document.getElementById(id); if(!el) return;
    el.addEventListener("pointerdown",function(e){ e.preventDefault();
      if(hold){ I.atkHeld=true; I.atkHeldT=0; } push(action); });
    if(hold){ var rel=function(){ I.atkHeld=false; push("attackRelease"); };
      el.addEventListener("pointerup",rel); el.addEventListener("pointercancel",rel); }
  }
  btn("btnAtk","attack",true); btn("btnJump","jump"); btn("btnDash","dash");
  btn("btnStyle","styleNext"); btn("btnWeapon","weapon"); btn("btnLock","lock");
  btn("btnTrig","trigger"); btn("btnTalk","talk"); btn("btnPotion","potion");
  var camTouch=null;
  canvas.addEventListener("pointerdown",function(e){
    if(e.pointerType!=="touch") return;
    camTouch={id:e.pointerId,x:e.clientX,y:e.clientY}; });
  canvas.addEventListener("pointermove",function(e){
    if(!camTouch||e.pointerId!==camTouch.id) return;
    I.camYaw-=(e.clientX-camTouch.x)*.006*(I.sens||1);
    I.camPitch=Math.min(1.15,Math.max(.06,I.camPitch+(e.clientY-camTouch.y)*.005));
    camTouch.x=e.clientX; camTouch.y=e.clientY; });
  canvas.addEventListener("pointerup",function(e){
    if(camTouch&&e.pointerId===camTouch.id) camTouch=null; });
};
ASTRA.moveAxes = function(){
  var I=ASTRA.input, k=I.keys;
  var x=((k.d||k.arrowright)?1:0)-((k.a||k.arrowleft)?1:0)+I.x;
  var y=((k.w||k.arrowup)?1:0)-((k.s||k.arrowdown)?1:0)-I.y;
  var l=Math.hypot(x,y);
  if(l>1){x/=l;y/=l;}
  return {x:x,y:y,mag:Math.min(1,l)};
};
