"use strict";
/* Astra Babylon Fase 1 — arranque, tiers/watchdog, controlador, combo por
   ritmo, estilos, HUD, NPC/diálogo, guardado y hook QA window.__ASTRA. */
(function(){
var params=new URLSearchParams(location.search);
var SHOT=params.get("shot")==="1";
var errors=[];
addEventListener("error",function(e){ errors.push(String(e.message||e.error||e)); });
function $(id){ return document.getElementById(id); }
function progress(frac,stage){
  $("loadFill").style.width=Math.round(frac*100)+"%";
  $("loadStage").textContent=stage+" · "+Math.round(frac*100)+"%";
}
var toastT=null;
ASTRA.toast=function(G,msg){
  var el=$("toast"); el.textContent=msg; el.style.display="block";
  clearTimeout(toastT);
  toastT=setTimeout(function(){ el.style.display="none"; },3400);
};
ASTRA.saveSoon=function(G){ G.saveDirty=true; };

function detectTier(){
  var forced=params.get("tier");
  if(forced) return forced.toUpperCase();
  var coarse=matchMedia("(pointer: coarse)").matches||innerWidth<760;
  var cores=navigator.hardwareConcurrency||4;
  var mem=navigator.deviceMemory||4;
  if(coarse){
    if(cores<=4||mem<=2) return "M0";
    if(cores>=8&&mem>=6) return "M2";
    return "M1";
  }
  return cores>=8?"D2":"D1";
}
var TIER_CFG={
  M0:{renderScale:.58,shadow:512, grass:1600,flowers:260,petals:90, density:.45,bloom:false,dof:false,ssr:false,ssao:false,pointLights:0,csm:false},
  M1:{renderScale:.78,shadow:1024,grass:6800,flowers:900,petals:190,density:.75,bloom:true, dof:false,ssr:false,ssao:false,pointLights:2,csm:false},
  M2:{renderScale:1.0,shadow:2048,grass:9000,flowers:1200,petals:280,density:1.0, bloom:true, dof:true, ssr:true, ssao:true, pointLights:4,csm:true},
  D0:{renderScale:.7, shadow:1024,grass:2400,flowers:420,petals:160,density:.7, bloom:true, dof:false,ssr:false,ssao:false,pointLights:2,csm:false},
  D1:{renderScale:1.0,shadow:2048,grass:5200,flowers:840,petals:260,density:1.0, bloom:true, dof:false,ssr:false,ssao:false,pointLights:4,csm:false},
  D2:{renderScale:1.25,shadow:2048,grass:9000,flowers:1300,petals:340,density:1.25,bloom:true, dof:true, ssr:true, ssao:true, pointLights:4,csm:true}
};

(async function(){
  /* salto AAA: modulo grafico cargado dinamicamente (sin tocar index) */
  for(var _mi=0;_mi<2;_mi++){
    var _mf=_mi?"js/aaa.js":"js/salto.js";
    try{ await new Promise(function(res,rej){
      var sc=document.createElement("script"); sc.src=_mf;
      sc.onload=res; sc.onerror=rej; document.head.appendChild(sc); }); }
    catch(e){ errors.push(_mf+": "+e.message); }
  }
  var canvas=$("c");
  var engine=null, engineKind="WebGL2", gpuNote="";
  var wantGPU=params.get("gpu")!=="webgl";
  if(wantGPU&&navigator.gpu&&BABYLON.WebGPUEngine){
    try{
      progress(.03,"intentando WebGPU…");
      var adapter=await Promise.race([
        navigator.gpu.requestAdapter(),
        new Promise(function(_,rej){ setTimeout(function(){rej(new Error("timeout adapter"));},4000); })]);
      if(!adapter) throw new Error("sin adapter WebGPU");
      var wg=new BABYLON.WebGPUEngine(canvas,{antialias:true,stencil:true});
      await Promise.race([wg.initAsync(),
        new Promise(function(_,rej){ setTimeout(function(){rej(new Error("timeout init WebGPU"));},7000); })]);
      engine=wg; engineKind="WebGPU";
    }catch(e){
      gpuNote="WebGPU no disponible ("+e.message+") → fallback WebGL2";
      engine=null;
    }
  }else if(!wantGPU) gpuNote="WebGL2 forzado (?gpu=webgl)";
  else gpuNote="sin navigator.gpu → WebGL2";
  if(!engine) engine=new BABYLON.Engine(canvas,true,
    {stencil:true,preserveDrawingBuffer:SHOT,powerPreference:"high-performance"});
  var tier=detectTier();
  var cfg=TIER_CFG[tier]||TIER_CFG.M1;
  var prOverride=parseFloat(params.get("pr")||"0");
  var renderScale=prOverride>0?prOverride:cfg.renderScale;
  engine.setHardwareScalingLevel(1/Math.min(renderScale,2));
  progress(.06,"motor "+engineKind+" · tier "+tier);

  var scene=new BABYLON.Scene(engine);
  var camera=new BABYLON.UniversalCamera("cam",new BABYLON.Vector3(0,5,38),scene);
  camera.minZ=.1; camera.maxZ=460; camera.fov=.95;

  var save=ASTRA.loadSave();
  var G={
    engine:engine,engineKind:engineKind,gpuNote:gpuNote,scene:scene,camera:camera,
    tier:tier,tierCfg:cfg,errors:errors,assets:{},colliders:[],props:[],
    enemies:[],projectiles:[],orbs:[],fx:[],dmgNums:[],npcs:[],
    zonesLoaded:[],zonesReady:false,ready:false,frames:0,saveDirty:false,
    boxes:[],paused:false,panel:null,cine:null,shake:0,interact:[],
    watchdogStage:0,assetMB:11.94,meleeTurns:0,dialogue:null,playMs:save.playMs||0,
    state:{
      playMs:save.playMs||0,
      pos:new BABYLON.Vector3(save.pos.x,0,save.pos.z),
      heading:save.facing,vy:0,grounded:true,moveMag:0,speedNow:0,runPhase:0,
      level:save.player.level,xp:save.player.xp,xpNext:save.player.xpNext,
      hp:save.player.hp,maxHp:120+(save.player.level-1)*14,
      mp:save.player.mp,maxMp:60+(save.player.level-1)*6,
      gold:save.gold,potions:save.potions,kills:save.kills,
      style:save.player.style,weapon:save.player.weapon,
      combo:0,comboT:0,comboBest:save.player.comboBest,comboStep:0,
      chainPhase:"inicio",lastAtkEnd:-9,attack:null,bufferedAtk:0,
      chargePending:0,stylePts:0,styleDecayT:0,triggerMeter:35,triggerT:0,
      dashT:0,dashCd:0,iframes:0,hurtT:0,parryT:0,counterCharge:0,
      lock:null,autoTarget:null,hitstop:0,slowmo:0,jumps:0,
      importedFromThree:save.importedFromThree,attackCount:0,shotCount:0
    }
  };
  G.state.hp=Math.min(G.state.hp,G.state.maxHp);
  if(SHOT){ G.state.pos.set(0,0,16); G.state.heading=Math.PI; }
  G.playerNode=new BABYLON.TransformNode("player",scene);
  G.playerNode.position.copyFrom(G.state.pos);
  G.playerNode.rotation.y=G.state.heading;
  ASTRA.input.camYaw=G.state.heading+Math.PI;
  window.__ASTRA={ready:false,zonesReady:false,engine:engineKind,gpuNote:gpuNote,
    tier:tier,errors:errors,frames:0,drawCalls:0,tris:0,fps:0,assetMB:G.assetMB,
    state:G.state,G:G,input:ASTRA.input,
    teleport:function(x,z){ G.state.pos.x=x; G.state.pos.z=z; G.state.pos.y=ASTRA.groundHeight(x,z); },
    freeze:function(){ engine.stopRenderLoop(); },
    forceWatchdog:function(){ G.forceLowFps=true; },
    saveNow:function(){ G.state.playMs=G.playMs;
      return ASTRA.writeSave(G.state,G.sys); }};
  ASTRA.initInput(canvas);

  /* assets: local decodificados (assets/) o reutilizados del repo Three
     (../assets/*.b64, sin duplicar 21 MB) en la ruta /babylon de producción */
  G.repoAssets = params.get("assets")==="repo" ||
    (params.get("assets")!=="local" && location.pathname.indexOf("/babylon")>=0 &&
     ["localhost","127.0.0.1"].indexOf(location.hostname)<0);
  G.assetsBase = params.get("assetsBase") || "..";
  if(G.repoAssets){
    G.texURI={};
    var texNames=["hdri-valle.jpg","hdri-aldea.jpg","hdri-lago.jpg","hdri-templo.jpg",
      "tex-hierba.jpg","tex-madera.jpg","tex-muro.jpg","tex-acantilado.jpg","tex-adoquin.jpg",
      "pbr-adoquin-color.jpg","pbr-adoquin-normalgl.jpg","pbr-adoquin-roughness.jpg",
      "pbr-adoquin-ambientocclusion.jpg",
      "pbr-roca-color.jpg","pbr-roca-normalgl.jpg","pbr-roca-roughness.jpg",
      "pbr-roca-ambientocclusion.jpg",
      "pbr-tablones-color.jpg","pbr-tablones-normalgl.jpg","pbr-tablones-roughness.jpg",
      "pbr-tablones-ambientocclusion.jpg",
      "pbr-teja-normalgl.jpg","pbr-teja-roughness.jpg"];
    await Promise.all(texNames.map(async function(name){
      try{
        var tb=await ASTRA.fetchB64(G,["assets/mundo/"+name+".b64"]);
        G.texURI[name]="data:image/jpeg;base64,"+tb;
      }catch(e){ errors.push("textura repo "+name+": "+e.message); }
    }));
  }
  /* postproceso: bloom + FXAA + ACES (+DOF/SSR solo tiers altos) */
  ASTRA.buildEnvironment(G);
  ASTRA.mergeStatics(G,G.envRoots||[]);
  var pipe=null, ssrPipe=null;
  try{
    pipe=new BABYLON.DefaultRenderingPipeline("default",true,scene,[camera]);
    pipe.bloomEnabled=cfg.bloom; pipe.bloomThreshold=.72;
    pipe.bloomWeight=.38; pipe.bloomKernel=64; pipe.bloomScale=.6;
    pipe.fxaaEnabled=true;
    pipe.samples=(tier==="M2"||tier[0]==="D")?4:1;
    var ipc=scene.imageProcessingConfiguration;
    ipc.toneMappingEnabled=true;
    ipc.toneMappingType=BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
    ipc.exposure=1.08; ipc.contrast=1.10;
    ipc.colorCurvesEnabled=true;
    if(ipc.colorCurves){
      ipc.colorCurves.globalSaturation=18;
      ipc.colorCurves.globalHue=8;
      ipc.colorCurves.shadowsSaturation=12;
      ipc.colorCurves.highlightsSaturation=-6;
    }
    ipc.vignetteEnabled=true; ipc.vignetteWeight=1.35; ipc.vignetteStretch=.4;
    ipc.vignetteColor=new BABYLON.Color4(.05,.03,.10,0);
    if(pipe.grainEnabled!==undefined&&cfg.ssao){
      pipe.grainEnabled=true; pipe.grainIntensity=.8;
      pipe.grainAnimated=true;
    }
    if(pipe.chromaticAberrationEnabled!==undefined){
      pipe.chromaticAberrationEnabled=false;
      pipe.chromaticAberration.aberrationAmount=0;
      pipe.chromaticAberration.radialIntensity=.6;
    }
    /* DOF solo de evento (intros/finish) salvo tiers altos */
    pipe.depthOfFieldEnabled=!!cfg.dof;
    pipe.depthOfField.focusDistance=9000;
    pipe.depthOfField.focalLength=55; pipe.depthOfField.fStop=4.2;
    if(cfg.ssr&&BABYLON.SSRRenderingPipeline){
      ssrPipe=new BABYLON.SSRRenderingPipeline("ssr",scene,[camera]);
      ssrPipe.thickness=.6; ssrPipe.strength=.55; ssrPipe.reflectionSpecularFalloffExponent=2;
      ssrPipe.maxSteps=32; ssrPipe.roughnessFactor=.25;
    }
  }catch(e){ errors.push("post: "+e.message); }
  G.pipe=pipe; G.ssrPipe=ssrPipe;
  /* SSAO solo M2/D2; motion blur solo de evento (dash/Trigger/finish) */
  G.ssaoPipe=null; G.motionBlur=null;
  try{
    if(cfg.ssao&&BABYLON.SSAO2RenderingPipeline){
      G.ssaoPipe=new BABYLON.SSAO2RenderingPipeline("ssao",scene,
        {ssaoRatio:.5,blurRatio:1},[camera]);
      G.ssaoPipe.radius=1.6; G.ssaoPipe.totalStrength=.85;
      G.ssaoPipe.base=.12; G.ssaoPipe.maxZ=60;
    }
    if(cfg.ssao&&BABYLON.MotionBlurPostProcess){
      G.motionBlur=new BABYLON.MotionBlurPostProcess("mb",scene,1,camera);
      G.motionBlur.motionStrength=0; G.motionBlur.motionBlurSamples=12;
      G.motionBlur.isObjectBased=false;
    }
  }catch(e){ errors.push("post2: "+e.message); }
  G.postNote=(cfg.bloom?"bloom+ACES":"ACES sin bloom")+(cfg.dof?"+DOF":"")+(ssrPipe?"+SSR":"")+(G.ssaoPipe?"+SSAO":"");

  /* carga por zonas: valle jugable primero, resto en streaming */
  async function loadZone(zone,base,span){
    for(var i=0;i<zone.assets.length;i++){
      var a=zone.assets[i];
      if(!G.assets[a[0]]){
        try{ G.assets[a[0]]=await ASTRA.loadTemplate(G,a[1],a[2],a[3]); }
        catch(e){ errors.push("asset "+a[1]+": "+e.message); }
      }
      progress(base+span*(i+1)/zone.assets.length,zone.name+": "+a[1]);
    }
    var rootsBefore=(G.staticRoots||[]).length;
    ASTRA.buildZone(G,zone.id);
    ASTRA.mergeStatics(G,(G.staticRoots||[]).slice(rootsBefore));
    G.zonesLoaded.push(zone.id);
  }
  progress(.10,"cargando a Zeta…");
  try{ G.zeta=await ASTRA.loadZeta(G); }
  catch(e){ errors.push("zeta.vrm: "+e.message);
    var body=BABYLON.MeshBuilder.CreateCapsule("proxy",{height:1.7,radius:.32},scene);
    body.position.y=.9; body.parent=G.playerNode; }
  await loadZone(ASTRA.ZONES[0],.16,.30);
  try{ ASTRA.gfxBuildStaticBlobs(G); }catch(e){}
  progress(.48,"poblando el valle…");
  await ASTRA.spawnEnemies(G,function(f,stage){ progress(.48+f*.14,stage); });
  /* Kitsu, el zorro compañero */
  try{
    G.kitsu=await ASTRA.loadActor(G,"zorro.glb",.78);
    G.kitsu.node.position.set(G.state.pos.x+1.6,0,G.state.pos.z+1.6);
    G.kitsu.play("idle",true,1); G.kitsuBiteCd=2;
  }catch(e){ errors.push("kitsu: "+e.message); }
  /* Fase 2: sistemas, ambiente y audio */
  ASTRA.initSystems(G,save);
  ASTRA.initAmbience(G);
  ASTRA.initAudio(G);
  window.__ASTRA.sys=G.sys;

  engine.runRenderLoop(function(){ scene.render(); G.frames++; });
  addEventListener("resize",function(){ engine.resize(); });
  await scene.whenReadyAsync();
  G.ready=true; window.__ASTRA.ready=true;
  $("overlay").style.display="none";
  if(save.importedFromThree)
    ASTRA.toast(G,"🌸 Partida de la versión Three importada: nivel "+G.state.level+
      " · "+G.state.gold+" oro (tu guardado Three queda intacto)");
  else ASTRA.toast(G,"🌸 Valle de Sakura — sigue el camino al norte, cruza el puente");
  updateStyleChip();

  /* streaming: aldea + lago/templo + NPC sin bloquear el juego */
  (async function(){
    try{
      await loadZone(ASTRA.ZONES[1],0,0);
      await loadZone(ASTRA.ZONES[2],0,0);
      G.kaede=await ASTRA.loadKaede(G,-3.2,-27.5,.7);
      G.npcs.push({name:"Kaede",x:-3.2,z:-27.5,lines:[
        "¡Zeta! Hanamori huele a pétalos y a problemas, como siempre.",
        "Los cultistas rondan el santuario y algo grande respira junto al templo del lago.",
        "Recuerda el ritmo: golpes rápidos, pausa… y remate. Así baila una zanpakuto."]});
      var npcDefs=[
        ["Yuna","yuna.glb",1.68,5.2,-33.5,-.8,[
          "El río baja tranquilo hoy. Los slimes, no tanto.",
          "Si rompes barriles salen orbes: dorados, verdes y rosas. Pruébalo.",
          "Tab fija un enemigo; vuelve a pulsar para cambiar de objetivo."]],
        ["Ren","ren.glb",1.78,-7.5,-36.5,.9,[
          "Cuatro estilos, Zeta: Espadachín, Pistolero, Truco y Guardia. Teclas 1 a 4.",
          "Con Truco esquivas como un parpadeo y saltas dos veces.",
          "Y con Guardia, esquivar en el instante justo carga el contraataque."]],
        ["Goro","goro.glb",1.86,8.2,-24.5,-.6,[
          "¡Esos guanteletes tuyos parten rocas! Pulsa R para cambiar de arma.",
          "El rango de estilo sube hasta SSS si no te tocan. No te toquen.",
          "Cuando el medidor rosa se llene, T: Sakura Trigger. Espectáculo."]]
      ];
      for(var i=0;i<npcDefs.length;i++){
        var d=npcDefs[i];
        try{
          var actor=await ASTRA.loadActor(G,d[1],d[2]);
          actor.node.position.set(d[3],ASTRA.groundHeight(d[3],d[4]),d[4]);
          actor.node.rotation.y=d[5]+Math.PI;
          actor.play("idle",true,1);
          G.npcs.push({name:d[0],x:d[3],z:d[4],lines:d[6],actor:actor});
        }catch(e){ errors.push("npc "+d[0]+": "+e.message); }
      }
      await ASTRA.initBosses(G);
      if(ASTRA.loadAAA)await ASTRA.loadAAA(G);
      try{ ASTRA.gfxBuildStaticBlobs(G); }catch(e){}
      G.zonesReady=true; window.__ASTRA.zonesReady=true;
      ASTRA.toast(G,"🏮 Aldea, lago, templo y mazmorra cargados");
    }catch(e){ errors.push("streaming: "+e.message); }
  })();

  /* ---------- HUD ---------- */
  function updateStyleChip(){
    $("btnStyle").textContent=ASTRA.STYLE_NAMES[G.state.style];
    $("btnWeapon").textContent=G.state.weapon==="katana"?"🗡":"🥊";
  }
  var instr=null;
  try{ instr=new BABYLON.SceneInstrumentation(scene);
    instr.captureDrawCalls=true; }catch(e){}
  var statT=0, saveT=0, fpsEma=60, watchdogT=0;
  function updateHud(){
    var s=G.state;
    $("hpFill").style.width=Math.max(0,s.hp/s.maxHp*100)+"%";
    $("mpFill").style.width=Math.max(0,s.mp/s.maxMp*100)+"%";
    $("trFill").style.width=(s.triggerT>0?s.triggerT/8*100:s.triggerMeter)+"%";
    $("hudInfo").textContent="Nv "+s.level+" · ❤ "+Math.ceil(s.hp)+"/"+s.maxHp+
      " · 🪙 "+s.gold+" · "+ASTRA.STYLE_NAMES[s.style]+
      (s.weapon==="katana"?" · 🗡":" · 🥊")+
      (s.counterCharge>0?" · ¡CONTRA ×"+s.counterCharge+"!":"")+
      (s.triggerT>0?" · 🌸 TRIGGER":"")+" · 🧪 "+s.potions;
    var rank=ASTRA.rankOf(s.stylePts);
    $("rankLetter").textContent=rank[1];
    $("rankName").textContent=rank[2];
    $("combo").textContent=s.combo>1?s.combo+" golpes":"";
    var tgt=s.lock&&s.lock.alive?s.lock:s.autoTarget;
    if(tgt&&tgt.alive){
      $("target").style.display="block";
      $("targetName").textContent=(s.lock===tgt?"◎ ":"")+tgt.name.toUpperCase();
      $("tgtFill").style.width=Math.max(0,tgt.hp/tgt.maxHp*100)+"%";
    }else $("target").style.display="none";
    var fps=Math.round(engine.getFps());
    var calls=G.lastCalls||0;
    var tris=G.lastTris||0;
    $("stats").textContent=engineKind+" · "+tier+" · "+fps+" fps · "+calls+
      " calls · "+Math.round(tris/1000)+"k tris · "+G.postNote+
      (G.watchdogStage?" · watchdog "+G.watchdogStage:"")+
      " · "+(G.dayLabel||"")+" · "+(G.weather?G.weather.kind:"");
    window.__ASTRA.fps=fps; window.__ASTRA.drawCalls=calls;
    window.__ASTRA.tris=tris; window.__ASTRA.frames=G.frames;
    window.__ASTRA.zonesLoaded=G.zonesLoaded.slice();
    window.__ASTRA.watchdogStage=G.watchdogStage;
    window.__ASTRA.shadowKind=G.shadowKind; window.__ASTRA.ibl=G.ibl;
    drawMinimap();
  }
  function drawMinimap(){
    var cv=$("minimap"), g=cv.getContext("2d"), s=G.state;
    g.clearRect(0,0,184,184);
    g.fillStyle="rgba(10,16,34,.72)"; g.beginPath(); g.arc(92,92,90,0,7); g.fill();
    function dot(x,z,color,r){
      var mx=92+(x-s.pos.x)*1.55, mz=92+(z-s.pos.z)*1.55;
      if(Math.hypot(mx-92,mz-92)>86) return;
      g.fillStyle=color; g.beginPath(); g.arc(mx,mz,r,0,7); g.fill();
    }
    dot(0,-30,"#fde68a",5); dot(32,-36,"#38bdf8",6); dot(32,-56,"#c4b5fd",5);
    if(G.sys){
      var qd=ASTRA.QUESTS[Math.min(G.sys.quest.stage,8)];
      if(qd.target)dot(qd.target[0],qd.target[1],"#f472b6",6);
      ASTRA.BONFIRES.forEach(function(b){ dot(b.x,b.z,"#fb923c",3.5); });
      if(G.sys.story.renGift==="mapa"){
        ASTRA.CHESTS.forEach(function(c,i){
          if(!G.sys.chests[i])dot(c.x,c.z,"#fbbf24",3.5); });
        ASTRA.SPIRITS.forEach(function(sp,i){
          if(!G.sys.spirits[i])dot(sp[0],sp[1],"#67e8f9",3.5); });
      }
    }
    G.npcs.forEach(function(n){ dot(n.x,n.z,"#86efac",3.5); });
    G.enemies.forEach(function(e){ if(e.alive)
      dot(e.actor.node.position.x,e.actor.node.position.z,e.def.boss?"#ef4444":"#f87171",e.def.boss?5:3); });
    g.fillStyle="#fff"; g.beginPath(); g.arc(92,92,4.5,0,7); g.fill();
    g.strokeStyle="#ffb7d5"; g.lineWidth=2.5; g.beginPath();
    g.moveTo(92,92);
    g.lineTo(92+Math.sin(s.heading)*13,92+Math.cos(s.heading)*13); g.stroke();
  }
  /* ---------- diálogo ---------- */
  function nearestNpc(){
    var s=G.state,best=null,bd=3.4;
    G.npcs.forEach(function(n){
      var d=Math.hypot(n.x-s.pos.x,n.z-s.pos.z);
      if(d<bd){bd=d;best=n;}
    });
    return best;
  }
  ASTRA.nearestNpcRef=function(){ return nearestNpc(); };
  function talk(){
    if(G.cine){ ASTRA.endCine(G); return; }
    if(G.panel==="pesca"){ ASTRA.fishPress(G); return; }
    if(G.panel)return;
    if(G.dialogue){ ASTRA.advanceDialogue(G); return; }
    var it=ASTRA.nearestInteract(G);
    if(it){ it.fn(G); return; }
    var n=nearestNpc();
    if(!n){ ASTRA.toast(G,"No hay nada cerca para interactuar"); return; }
    if(n.actor) n.actor.play("wave",true,1);
    ASTRA.startDialogue(G,n.name,ASTRA.npcDialogue(G,n.name));
    G.dialogue.npc=n;
  }
  function closeDlg(){ ASTRA.closeDialogue(G); }
  $("dlg").addEventListener("pointerdown",function(ev){
    if(ev.target.closest(".choice"))return;
    talk();
  });

  /* ---------- acciones ---------- */
  function setStyle(style){
    var s=G.state;
    if(s.style===style) return;
    s.style=style;
    if(s.combo>0) ASTRA.addStyle(G,10);
    ASTRA.toast(G,ASTRA.STYLE_NAMES[style]);
    updateStyleChip(); ASTRA.saveSoon(G);
  }
  function cycleStyle(dir){
    var i=ASTRA.STYLES.indexOf(G.state.style);
    setStyle(ASTRA.STYLES[(i+dir+4)%4]);
  }
  function startAttack(kind,step,dur){
    var s=G.state;
    s.attack={kind:kind,step:step,t:0,dur:dur,hitDone:false};
    s.attackCount++;
    /* autofijado: lock manda; si no, el más cercano en cono */
    var target=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,8.5,2.0);
    s.autoTarget=target;
    if(target){
      var p=target.actor.node.position;
      s.heading=Math.atan2(p.x-s.pos.x,p.z-s.pos.z);
      var d=Math.hypot(p.x-s.pos.x,p.z-s.pos.z);
      s.lunge=d>2.4?Math.min(7.5,(d-1.7)*3.2):1.6;
    }else s.lunge=2.2;
  }
  function pressAttack(){
    var s=G.state, now=G.time;
    if(G.dialogue){ talk(); return; }
    if(s.style==="pistolero"){
      s.attack={kind:"disparo",step:0,t:0,dur:.30,hitDone:true};
      s.autoTarget=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,16,2.2);
      if(s.autoTarget){
        var p=s.autoTarget.actor.node.position;
        s.heading=Math.atan2(p.x-s.pos.x,p.z-s.pos.z);
      }
      ASTRA.shootShuriken(G,0); s.shotCount++; s.attackCount++;
      s.shotHoldT=0; s.tripleDone=false;
      return;
    }
    if(s.attack){ s.bufferedAtk=now; return; }
    s.chargePending=now; /* soltar pronto = golpe; mantener = cargado */
  }
  function releaseAttack(){
    var s=G.state;
    if(!s.chargePending) return;
    var held=G.time-s.chargePending;
    s.chargePending=0;
    if(held>=.42){ doAttack("cargado"); return; }
    doAttack(null);
  }
  function doAttack(forced){
    var s=G.state, now=G.time;
    if(s.attack){ s.bufferedAtk=now; return; }
    var axes=ASTRA.moveAxes();
    var sinceEnd=now-s.lastAtkEnd;
    if(s.style==="guardia"&&s.counterCharge>0){
      startAttack("contra",0,.52); s.chainPhase="inicio"; s.comboStep=0; return;
    }
    if(s.style==="truco"&&s.chainPhase==="inicio"){
      var t=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,12.5,2.4);
      if(t){
        var p=t.actor.node.position;
        var d=Math.hypot(p.x-s.pos.x,p.z-s.pos.z);
        if(d>=4.5&&d<=12.5){
          var ang=Math.atan2(p.x-s.pos.x,p.z-s.pos.z);
          s.pos.x=p.x+Math.sin(ang)*1.5; s.pos.z=p.z+Math.cos(ang)*1.5;
          s.heading=ang+Math.PI;
          ASTRA.dmgNumber(G,new BABYLON.Vector3(s.pos.x,s.pos.y+2.2,s.pos.z),
            "🌀 blink","#a5f3fc",true);
          ASTRA.addStyle(G,18);
          startAttack("rapido",0,.34); s.comboStep=1; s.chainPhase="cadena";
          return;
        }
      }
    }
    if(forced==="cargado"){
      startAttack("cargado",s.comboStep,.55); s.chainPhase="inicio"; s.comboStep=0; return;
    }
    if(!s.grounded){
      startAttack("aereo",s.comboStep,.38);
      s.vy=Math.max(s.vy,2.4); /* hover de juggling */
      s.comboStep=(s.comboStep+1)%3; s.chainPhase="cadena"; return;
    }
    if(s.chainPhase==="inicio"&&axes.mag>.55){
      startAttack("direccion",0,.42); s.comboStep=1; s.chainPhase="cadena"; return;
    }
    if(s.chainPhase==="cadena"&&sinceEnd>.40&&sinceEnd<1.25){
      /* pausa deliberada: variante; el siguiente golpe es el remate */
      startAttack(s.weapon==="puno"?"pausa":"pausa",s.comboStep,.46);
      s.chainPhase="trasPausa"; return;
    }
    if(s.chainPhase==="trasPausa"){
      startAttack(s.weapon==="puno"?"lanzador":"remate",s.comboStep,.52);
      s.chainPhase="inicio"; s.comboStep=0; return;
    }
    if(sinceEnd>1.25){ s.chainPhase="inicio"; s.comboStep=0; }
    if(s.comboStep>=2){
      startAttack("remate",2,.50); s.chainPhase="inicio"; s.comboStep=0; return;
    }
    startAttack("rapido",s.comboStep,.34);
    s.comboStep++; s.chainPhase="cadena";
  }
  function dash(){
    var s=G.state;
    if(s.dashCd>0) return;
    var axes=ASTRA.moveAxes();
    var dirx=Math.sin(s.heading), dirz=Math.cos(s.heading);
    if(axes.mag>.2){
      var sin=Math.sin(ASTRA.input.camYaw), cos=Math.cos(ASTRA.input.camYaw);
      dirx=axes.y*-sin+axes.x*cos; dirz=axes.y*-cos+axes.x*-sin;
      var l=Math.hypot(dirx,dirz)||1; dirx/=l; dirz/=l;
      s.heading=Math.atan2(dirx,dirz);
    }
    if(s.style==="guardia"){
      s.parryT=.38; s.dashT=.20; s.dashCd=.75;
      s.dashVel={x:dirx*5,z:dirz*5};
      s.attack={kind:"guardia",step:0,t:0,dur:.34,hitDone:true};
      ASTRA.toast(G,"🛡 Guardia real…");
      return;
    }
    if(ASTRA.sfx)ASTRA.sfx(G,"dash");
    if(s.style==="truco"){
      s.dashT=.20; s.dashCd=.55; s.iframes=Math.max(s.iframes,.30);
      s.dashVel={x:dirx*27,z:dirz*27};
    }else{
      s.dashT=.27; s.dashCd=.9; s.iframes=Math.max(s.iframes,.34);
      s.dashVel={x:dirx*15.5,z:dirz*15.5};
    }
    if(ASTRA.hasSkill(G,"f3")){ s.dashCd*=.7; s.iframes=Math.max(s.iframes,.44); }
    if(s.style==="pistolero"){ ASTRA.shootShuriken(G,0); s.shotCount++; }
  }
  function jump(){
    var s=G.state;
    if(s.grounded){ s.vy=8.4; s.grounded=false; s.jumps=1;
      if(ASTRA.sfx)ASTRA.sfx(G,"jump"); }
    else if(s.style==="truco"&&s.jumps<2){
      s.vy=7.6; s.jumps=2; ASTRA.addStyle(G,8);
      ASTRA.dmgNumber(G,new BABYLON.Vector3(s.pos.x,s.pos.y+2,s.pos.z),
        "🌀 doble salto","#a5f3fc");
    }
  }
  function lockCycle(dir){
    var s=G.state;
    var list=G.enemies.filter(function(e){
      return e.alive&&Math.hypot(e.actor.node.position.x-s.pos.x,
        e.actor.node.position.z-s.pos.z)<26;
    }).sort(function(a,b){
      return Math.atan2(a.actor.node.position.x-s.pos.x,a.actor.node.position.z-s.pos.z)-
             Math.atan2(b.actor.node.position.x-s.pos.x,b.actor.node.position.z-s.pos.z);
    });
    if(!list.length){ ASTRA.toast(G,"Sin enemigos cerca para fijar"); return; }
    var i=s.lock?list.indexOf(s.lock):-1;
    s.lock=list[(i+dir+list.length)%list.length];
    ASTRA.toast(G,"◎ fijado: "+s.lock.name);
  }
  function trigger(){
    var s=G.state;
    if(s.triggerT>0) return;
    if(s.triggerMeter<50){
      ASTRA.toast(G,"🌸 Sakura Trigger al "+Math.round(s.triggerMeter)+"% (necesitas 50%)");
      return;
    }
    s.triggerMeter=0; s.triggerT=8; s.slowmo=Math.max(s.slowmo,.45);
    if(ASTRA.sfx)ASTRA.sfx(G,"trigger");
    ASTRA.addStyle(G,60);
    ASTRA.toast(G,"🌸 ¡SAKURA TRIGGER! Daño, velocidad y estilo ×1.5");
  }
  function handleAction(a){
    var s=G.state;
    if(a.indexOf("panel:")===0){
      var kind=a.slice(6);
      if(G.panel===kind)ASTRA.closePanel(G);
      else if(!G.dialogue)ASTRA.openPanel(G,kind);
      return;
    }
    if(a==="escape"){
      if(G.cine)ASTRA.endCine(G);
      else if(G.panel)ASTRA.closePanel(G);
      else if(G.dialogue)closeDlg();
      else ASTRA.openPanel(G,"pausa");
      return;
    }
    if(a==="potion"){ if(!G.panel)ASTRA.usePotion(G); return; }
    if(G.panel){
      if((a==="attack"||a==="talk")&&G.panel==="pesca")ASTRA.fishPress(G);
      return;
    }
    if(G.cine){
      if(a==="talk"||a==="attack")ASTRA.endCine(G);
      return;
    }
    if(a==="attack") pressAttack();
    else if(a==="attackRelease") releaseAttack();
    else if(a==="jump") jump();
    else if(a==="dash") dash();
    else if(a==="weapon"){
      s.weapon=s.weapon==="katana"?"puno":"katana";
      if(s.combo>0) ASTRA.addStyle(G,12);
      ASTRA.toast(G,s.weapon==="katana"?"🗡 Zanpakuto":"🥊 Guanteletes Sakura");
      updateStyleChip(); ASTRA.saveSoon(G);
    }
    else if(a==="trigger") trigger();
    else if(a==="talk") talk();
    else if(a==="lock") lockCycle(1);
    else if(a==="lockPrev") lockCycle(-1);
    else if(a==="unlock"){ s.lock=null; ASTRA.toast(G,"◎ objetivo soltado"); }
    else if(a==="styleNext") cycleStyle(1);
    else if(a==="stylePrev") cycleStyle(-1);
    else if(a.indexOf("style")===0) setStyle(ASTRA.STYLES[parseInt(a[5],10)-1]);
  }

  /* ---------- bucle ---------- */
  scene.onAfterRenderObservable.add(function(){
    G.lastCalls=instr&&instr.drawCallsCounter?instr.drawCallsCounter.current:0;
    G.lastTris=Math.round(scene.getActiveIndices()/3);
  });
  G.time=0;
  var camPos=new BABYLON.Vector3(0,5,38);
  scene.onBeforeRenderObservable.add(function(){
    var rawDt=Math.min(engine.getDeltaTime()/1000,.05); G.rawDt=rawDt;
    var s=G.state;
    var scale=1;
    if(s.hitstop>0){ s.hitstop-=rawDt; scale=.12; }
    else if(s.slowmo>0){ s.slowmo-=rawDt; scale=.38; }
    var dt=rawDt*scale;
    if(G.paused||G.cine)dt=0;
    G.time+=dt; if(!G.paused)G.playMs+=rawDt*1000;
    s.playMs=G.playMs;
    var t=G.time;
    while(ASTRA.input.queue.length) handleAction(ASTRA.input.queue.shift());
    ASTRA.input.sens=G.sys?G.sys.settings.camSens:1;
    /* cargado mantenido */
    if(s.chargePending&&G.time-s.chargePending>=.42){
      s.chargePending=0; doAttack("cargado");
    }
    /* pistolero: mantener = ráfaga; mantener más = triple en abanico */
    if(s.style==="pistolero"&&ASTRA.input.atkHeld){
      s.shotHoldT=(s.shotHoldT||0)+dt;
      if(s.shotHoldT>.22){ s.shotHoldT=0;
        ASTRA.shootShuriken(G,0); s.shotCount++;
        s.attack={kind:"disparo",step:0,t:0,dur:.26,hitDone:true};
      }
      if(!s.tripleDone&&G.time-(s.chargePending||G.time)>0&&ASTRA.input.atkHeldT>.9){
        s.tripleDone=true;
        ASTRA.shootShuriken(G,-.22); ASTRA.shootShuriken(G,.22); s.shotCount+=2;
      }
    }
    if(ASTRA.input.atkHeld) ASTRA.input.atkHeldT+=dt;
    /* temporizadores */
    ["dashCd","iframes","hurtT","parryT"].forEach(function(k){
      if(s[k]>0)s[k]-=dt; });
    if(s.triggerT>0)s.triggerT-=dt;
    if(s.comboT>0){ s.comboT-=dt; if(s.comboT<=0){s.combo=0;s.chainPhase="inicio";s.comboStep=0;} }
    if(s.styleDecayT>0)s.styleDecayT-=dt;
    else s.stylePts=Math.max(0,s.stylePts-dt*26);
    s.mp=Math.min(s.maxMp,s.mp+dt*(ASTRA.hasSkill(G,"e2")?4.4:2.2));
    /* ataque en curso */
    if(s.attack){
      s.attack.t+=dt;
      var a=s.attack;
      if(!a.hitDone&&a.t>=a.dur*.42){
        a.hitDone=true;
        if(a.kind!=="disparo"&&a.kind!=="guardia") ASTRA.playerAttack(G,a.kind,a.step);
      }
      if(s.lunge&&a.t<a.dur*.6){
        s.pos.x+=Math.sin(s.heading)*s.lunge*dt;
        s.pos.z+=Math.cos(s.heading)*s.lunge*dt;
      }
      if(a.t>=a.dur){
        s.attack=null; s.lastAtkEnd=G.time;
        if(s.bufferedAtk&&G.time-s.bufferedAtk<.55){
          s.bufferedAtk=0; doAttack(null);
        }
      }
    }
    /* movimiento relativo a cámara */
    var axes=ASTRA.moveAxes();
    s.moveMag=SHOT?0:axes.mag;
    var speed=(s.triggerT>0?8.6:7.0)*(s.derived?s.derived.speedMult:1);
    if(ASTRA.groundHeight(s.pos.x,s.pos.z)<-.15&&s.grounded) speed*=.55; /* vadeo */
    if(s.attack&&s.grounded) speed*=.25;
    s.speedNow=0;
    if(!SHOT&&axes.mag>.12&&!G.dialogue&&!G.panel&&!G.cine){
      var sin=Math.sin(ASTRA.input.camYaw), cos=Math.cos(ASTRA.input.camYaw);
      var mx=axes.y*-sin+axes.x*cos, mz=axes.y*-cos+axes.x*-sin;
      var ml=Math.hypot(mx,mz)||1; mx/=ml; mz/=ml;
      s.pos.x+=mx*speed*axes.mag*dt;
      s.pos.z+=mz*speed*axes.mag*dt;
      s.speedNow=speed*axes.mag;
      if(!s.lock||!s.lock.alive){
        var target=Math.atan2(mx,mz);
        var d=target-s.heading;
        while(d>Math.PI)d-=Math.PI*2; while(d<-Math.PI)d+=Math.PI*2;
        s.heading+=d*Math.min(1,dt*11);
      }
      s.runPhase+=dt*(9+axes.mag*3);
    }
    if(s.dashT>0&&s.dashVel){
      s.dashT-=dt;
      s.pos.x+=s.dashVel.x*dt; s.pos.z+=s.dashVel.z*dt;
      s.speedNow=Math.hypot(s.dashVel.x,s.dashVel.z);
    }
    /* lock-on: encarado y cámara siguen al objetivo */
    if(s.lock&&(!s.lock.alive)) s.lock=null;
    if(s.lock){
      var lp=s.lock.actor.node.position;
      s.heading=Math.atan2(lp.x-s.pos.x,lp.z-s.pos.z);
      var wantYaw=s.heading+Math.PI;
      var dy=wantYaw-ASTRA.input.camYaw;
      while(dy>Math.PI)dy-=Math.PI*2; while(dy<-Math.PI)dy+=Math.PI*2;
      ASTRA.input.camYaw+=dy*Math.min(1,dt*3.2);
    }
    /* colisiones y límites del mundo */
    G.colliders.forEach(function(c){
      var cx=s.pos.x-c.x, cz=s.pos.z-c.z, cd=Math.hypot(cx,cz);
      if(cd<c.r+.42&&cd>.01){ s.pos.x=c.x+cx/cd*(c.r+.42); s.pos.z=c.z+cz/cd*(c.r+.42); }
    });
    if(s.pos.z<-80){
      s.pos.x=Math.max(19,Math.min(45,s.pos.x));
      s.pos.z=Math.max(-131,Math.min(-86.8,s.pos.z));
    }else{
      s.pos.x=Math.max(-46,Math.min(52,s.pos.x));
      s.pos.z=Math.max(-68,Math.min(38,s.pos.z));
    }
    (G.boxes||[]).forEach(function(b){
      if(s.pos.x>b.minX-.42&&s.pos.x<b.maxX+.42&&
         s.pos.z>b.minZ-.42&&s.pos.z<b.maxZ+.42){
        var dl=s.pos.x-(b.minX-.42), dr=(b.maxX+.42)-s.pos.x;
        var dn=s.pos.z-(b.minZ-.42), ds=(b.maxZ+.42)-s.pos.z;
        var m=Math.min(dl,dr,dn,ds);
        if(m===dl)s.pos.x=b.minX-.42; else if(m===dr)s.pos.x=b.maxX+.42;
        else if(m===dn)s.pos.z=b.minZ-.42; else s.pos.z=b.maxZ+.42;
      }
    });
    /* gravedad / suelo */
    var gh=ASTRA.groundHeight(s.pos.x,s.pos.z);
    if(!s.grounded||s.pos.y>gh+.02){
      s.vy-=21*dt; s.pos.y+=s.vy*dt;
      if(s.pos.y<=gh){ s.pos.y=gh; s.vy=0; s.grounded=true; s.jumps=0; }
    }else{ s.pos.y=gh; s.grounded=true; }
    G.playerNode.position.copyFrom(s.pos);
    G.playerNode.rotation.y=s.heading;
    if(s.grounded&&s.moveMag>.12)
      G.playerNode.position.y+=Math.abs(Math.sin(s.runPhase))*.06;
    /* autofijado suave para HUD */
    s.autoTarget=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,9,2.2);
    ASTRA.combatTick(G,dt,t);
    ASTRA.bossesTick(G,dt,t);
    ASTRA.systemsTick(G,dt,t);
    ASTRA.ambienceTick(G,dt,t);
    G.cullT=(G.cullT||0)+rawDt;
    if(G.cullT>.3){ G.cullT=0; ASTRA.cullingTick(G);
      G.npcs.forEach(function(n){
        if(n.actor)n.actor.node.setEnabled(
          Math.hypot(n.x-s.pos.x,n.z-s.pos.z)<42); });
      if(G.kaede&&!G.duelActive)
        G.kaede.node.setEnabled(Math.hypot(-3.2-s.pos.x,-27.5-s.pos.z)<46);
    }
    ASTRA.updateZetaVisual(G,dt,t);
    ASTRA.updateKaede(G,dt,t);
    /* Kitsu sigue y muerde al fijado/cercano */
    if(G.kitsu){
      var kp=G.kitsu.node.position;
      var kx=s.pos.x-Math.sin(s.heading)*1.7+Math.cos(s.heading)*.8;
      var kz=s.pos.z-Math.cos(s.heading)*1.7-Math.sin(s.heading)*.8;
      var kd=Math.hypot(kx-kp.x,kz-kp.z);
      if(kd>1.1){
        kp.x+=(kx-kp.x)*Math.min(1,dt*3.4);
        kp.z+=(kz-kp.z)*Math.min(1,dt*3.4);
        G.kitsu.node.rotation.y=Math.atan2(kx-kp.x,kz-kp.z)+Math.PI;
        G.kitsu.play("gallop",true,1.1);
      }else G.kitsu.play("idle",true,1);
      kp.y=ASTRA.groundHeight(kp.x,kp.z);
      G.kitsuBiteCd-=dt;
      var prey=s.lock&&s.lock.alive?s.lock:ASTRA.nearestEnemy(G,7,0);
      if(prey&&G.kitsuBiteCd<=0){
        G.kitsuBiteCd=ASTRA.hasSkill(G,"e4")?1.5:2.6;
        ASTRA.hurtEnemy(G,prey,ASTRA.hasSkill(G,"e4")?16:9,"rapido");
        ASTRA.dmgNumber(G,new BABYLON.Vector3(kp.x,kp.y+1.2,kp.z),
          "🦊 Kitsu muerde","#fdba74");
      }
    }
    /* agua: pulso especular */
    G.waterMats.forEach(function(m,i){ m.roughness=.045+.025*Math.sin(t*1.3+i); });
    /* cámara */
    if(SHOT){
      camera.position.set(-3.4,4.2,27.5);
      camera.setTarget(new BABYLON.Vector3(1.5,1.7,-8));
    }else if(G.cine){
      var ct=G.cine.target;
      camera.position.set(ct.x+Math.sin(t*.5)*7.5,ct.y+2.6,ct.z+Math.cos(t*.5)*7.5);
      camera.setTarget(ct);
      camPos.copyFrom(camera.position);
    }else{
      var I=ASTRA.input;
      var cx=s.pos.x+Math.sin(I.camYaw)*Math.cos(I.camPitch)*I.camDist;
      var cz=s.pos.z+Math.cos(I.camYaw)*Math.cos(I.camPitch)*I.camDist;
      var cy=s.pos.y+1.7+Math.sin(I.camPitch)*I.camDist;
      cy=Math.max(cy,ASTRA.groundHeight(cx,cz)+.7);
      camPos.x+=(cx-camPos.x)*Math.min(1,dt*6);
      camPos.y+=(cy-camPos.y)*Math.min(1,dt*6);
      camPos.z+=(cz-camPos.z)*Math.min(1,dt*6);
      camera.position.copyFrom(camPos);
      var lookY=s.pos.y+1.65;
      if(s.lock) lookY=(lookY+s.lock.actor.node.position.y+1.2)/2;
      camera.setTarget(new BABYLON.Vector3(s.pos.x,lookY,s.pos.z));
      if(G.shake>0){
        G.shake-=rawDt;
        camera.position.x+=(Math.random()-.5)*G.shake*.7;
        camera.position.y+=(Math.random()-.5)*G.shake*.7;
      }
    }
    if(ASTRA.saltoCamera)ASTRA.saltoCamera(G,dt,rawDt);
    /* evento visual: FOV kick + aberración + motion blur en dash/Trigger */
    var evT=(s.dashT>0?.9:0)+(s.triggerT>0?.45:0)+(s.slowmo>0?.7:0);
    camera.fov+=((.95+evT*.07)-camera.fov)*Math.min(1,rawDt*9);
    if(pipe&&pipe.chromaticAberration){
      pipe.chromaticAberrationEnabled=evT>0&&G.watchdogStage===0;
      pipe.chromaticAberration.aberrationAmount=evT*14;
    }
    if(G.motionBlur){
      var mbOn=(s.dashT>0||s.slowmo>0)&&G.watchdogStage===0;
      if(G.motionBlur.enabled!==undefined)G.motionBlur.enabled=mbOn;
      G.motionBlur.motionStrength=mbOn?.55:0;
    }
    if(pipe&&cfg.dof)
      pipe.depthOfFieldEnabled=(!!G.cine||cfg.dof)&&G.watchdogStage===0;
    /* watchdog FPS: baja post → sombras/densidad → resolución */
    fpsEma=fpsEma*.96+engine.getFps()*.04;
    if(G.forceLowFps||params.get("fpsForce"))fpsEma=10;
    watchdogT+=rawDt;
    if(watchdogT>(G.forceLowFps?1.2:7)&&(G.forceLowFps||params.get("watchdog")!=="0")){
      if(fpsEma<24&&G.watchdogStage<3){
        G.watchdogStage++;
        if(G.watchdogStage===1){
          if(pipe){ pipe.bloomEnabled=false; pipe.depthOfFieldEnabled=false;
            if(pipe.grainEnabled!==undefined)pipe.grainEnabled=false;
            if(pipe.chromaticAberrationEnabled!==undefined)
              pipe.chromaticAberrationEnabled=false; }
          if(ssrPipe){ ssrPipe.dispose(); ssrPipe=null; G.ssrPipe=null; }
          if(G.ssaoPipe){ G.ssaoPipe.dispose(); G.ssaoPipe=null; }
          if(G.motionBlur){ G.motionBlur.dispose(); G.motionBlur=null; }
          G.postNote="watchdog: sin bloom/DOF/SSR/SSAO";
        }else if(G.watchdogStage===2){
          if(G.sun) G.sun.shadowEnabled=false;
          if(G.petals) G.petals.emitRate*=.35;
          (G.densityMeshes||[]).forEach(function(m,i){
            if(i%2===1){ m._watchdogOff=true; m.setEnabled(false); } });
          G.postNote="watchdog: sin sombras/densidad";
        }else{
          engine.setHardwareScalingLevel(engine.getHardwareScalingLevel()*1.35);
          G.postNote="watchdog: resolución reducida";
        }
        watchdogT=0; fpsEma=G.forceLowFps?10:40;
        if(G.watchdogStage>=3)G.forceLowFps=false;
      }else watchdogT=4;
    }
    /* guardado automático (clave Babylon, no toca la de Three) */
    saveT+=rawDt;
    if((G.saveDirty&&saveT>1.2)||saveT>7){
      saveT=0; G.saveDirty=false;
      ASTRA.writeSave(s,G.sys);
    }
    statT+=rawDt;
    if(statT>.25){ statT=0; updateHud(); }
    if(errors.length){
      var eb=$("errBox"); eb.style.display="block";
      eb.textContent="⚠ "+errors[errors.length-1];
    }
  });
  addEventListener("visibilitychange",function(){
    if(document.hidden) G.saveDirty=true;
  });
  updateHud();
})().catch(function(e){
  errors.push("fatal: "+(e&&e.stack||e));
  progress(1,"Error: "+e.message);
  var eb=$("errBox"); eb.style.display="block"; eb.textContent="⚠ "+e.message;
});
})();
