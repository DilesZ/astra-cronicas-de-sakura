"use strict";
/* Ambiente Fase 2: ciclo día→atardecer→noche→amanecer, clima por zona
   (pétalos/viento/niebla/lluvia) y audio 100% sintetizado WebAudio:
   música por zona con capas dinámicas según rango de estilo D–SSS + SFX.
   Sin assets de audio: coste cero y sin licencias dudosas. */
ASTRA.DAY_LENGTH = 480; /* segundos por ciclo completo (como Three dayT) */
function lerp(a,b,t){ return a+(b-a)*t; }
function mixColor(B,c1,c2,t){
  return new B.Color3(lerp(c1.r,c2.r,t),lerp(c1.g,c2.g,t),lerp(c1.b,c2.b,t));
}
/* claves del día: t 0..1 → sol, cielo, niebla, ambiente */
ASTRA.DAY_KEYS = [
  {t:0.00,sun:.25,sunC:"#ffb37a",sky:"#7a86c8",fog:"#8d9cc9",hemi:.30,label:"amanecer"},
  {t:0.08,sun:3.0,sunC:"#ffedd0",sky:"#9fd0f5",fog:"#aecfee",hemi:.50,label:"mañana"},
  {t:0.42,sun:3.2,sunC:"#fff3da",sky:"#8fc7f2",fog:"#a8cdea",hemi:.52,label:"mediodía"},
  {t:0.62,sun:2.2,sunC:"#ffd9a0",sky:"#a8c8ec",fog:"#d8d9ec",hemi:.44,label:"tarde"},
  {t:0.74,sun:1.1,sunC:"#ff9a5c",sky:"#e8909a",fog:"#e8b4a8",hemi:.34,label:"atardecer"},
  {t:0.82,sun:.22,sunC:"#8fa8ff",sky:"#2c3a6e",fog:"#3a4670",hemi:.20,label:"anochecer"},
  {t:0.90,sun:.16,sunC:"#a8bcff",sky:"#16204a",fog:"#232f55",hemi:.16,label:"noche"},
  {t:1.00,sun:.25,sunC:"#ffb37a",sky:"#7a86c8",fog:"#8d9cc9",hemi:.30,label:"amanecer"}
];
ASTRA.zoneOf = function(G){
  var s=G.state;
  if(s.pos.z<-80)return "mazmorra";
  if(Math.hypot(s.pos.x-32,s.pos.z+36)<17||s.pos.z<-46&&s.pos.x>16)return "lago";
  if(s.pos.z<-46)return "templo";
  if(s.pos.z<-16)return "aldea";
  return "valle";
};
ASTRA.initAmbience = function(G){
  var B=BABYLON;
  G.dayT=G.sys.dayT||40;
  G.weather={kind:"petalos",t:0,next:55};
  /* lluvia: partículas de rayas */
  var rainTex=new B.DynamicTexture("rain",{width:8,height:32},G.scene,false);
  var rg=rainTex.getContext(); rg.fillStyle="rgba(180,210,255,.85)";
  rg.fillRect(3,0,2,32); rainTex.update();
  var rain=new B.ParticleSystem("rain",900,G.scene);
  rain.particleTexture=rainTex;
  rain.emitter=new B.Vector3(0,16,-30);
  rain.minEmitBox=new B.Vector3(-24,0,-24); rain.maxEmitBox=new B.Vector3(24,2,24);
  rain.color1=new B.Color4(.7,.82,1,.55); rain.color2=new B.Color4(.7,.82,1,.3);
  rain.minSize=.5; rain.maxSize=.9; rain.minLifeTime=.55; rain.maxLifeTime=.8;
  rain.emitRate=0;
  rain.direction1=new B.Vector3(.12,-1,0); rain.direction2=new B.Vector3(.2,-1,.05);
  rain.minEmitPower=17; rain.maxEmitPower=21;
  rain.gravity=new B.Vector3(0,-6,0);
  rain.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;
  rain.start();
  G.rain=rain;
  /* luna */
  var moon=B.MeshBuilder.CreateSphere("moon",{diameter:14,segments:16},G.scene);
  var mm=new B.StandardMaterial("moonM",G.scene);
  mm.emissiveColor=new B.Color3(.92,.95,1); mm.disableLighting=true;
  mm.fogEnabled=false; moon.material=mm; moon.isPickable=false;
  moon.position.set(-90,95,-150);
  G.moon=moon; G.moonMat=mm;
  ASTRA.applyDay(G,0);
};
ASTRA.dayPhase = function(G){
  var t=((G.dayT%ASTRA.DAY_LENGTH)+ASTRA.DAY_LENGTH)%ASTRA.DAY_LENGTH/
    ASTRA.DAY_LENGTH;
  var keys=ASTRA.DAY_KEYS;
  for(var i=0;i<keys.length-1;i++){
    if(t>=keys[i].t&&t<=keys[i+1].t){
      var f=(t-keys[i].t)/Math.max(.0001,keys[i+1].t-keys[i].t);
      return {a:keys[i],b:keys[i+1],f:f,t:t};
    }
  }
  return {a:keys[0],b:keys[1],f:0,t:t};
};
ASTRA.applyDay = function(G,dt){
  var B=BABYLON, scene=G.scene, ph=ASTRA.dayPhase(G);
  var a=ph.a,b=ph.b,f=ph.f;
  var zone=ASTRA.zoneOf(G);
  var inDungeon=zone==="mazmorra";
  var sunI=lerp(a.sun,b.sun,f);
  var sunDir=null;
  if(G.sun){
    G.sun.intensity=inDungeon?.35:sunI;
    G.sun.diffuse=mixColor(B,B.Color3.FromHexString(a.sunC),
      B.Color3.FromHexString(b.sunC),f);
    var ang=ph.t*Math.PI*2-Math.PI/2;
    sunDir=new B.Vector3(Math.cos(ang)*.8,
      -Math.max(.22,Math.sin(ang)+.55),-.35).normalize();
    G.sun.direction=sunDir;
    /* la caja de sombras sigue al jugador: sombras en todas las zonas */
    var p=G.state.pos;
    G.sun.position.set(p.x-sunDir.x*75,Math.max(18,-sunDir.y*75),
      p.z-sunDir.z*75);
  }
  if(G.hemi){
    G.hemi.intensity=inDungeon?.5:lerp(a.hemi,b.hemi,f)*.92;
    G.hemi.diffuse=mixColor(B,B.Color3.FromHexString(a.sky),
      B.Color3.FromHexString(b.sky),f).scale(1.05);
    G.hemi.groundColor=new B.Color3(.42,.36,.26)
      .scale(inDungeon?.5:Math.max(.25,Math.min(1,sunI/3)));
  }
  var sky=mixColor(B,B.Color3.FromHexString(a.sky),B.Color3.FromHexString(b.sky),f);
  var fog=mixColor(B,B.Color3.FromHexString(a.fog),B.Color3.FromHexString(b.fog),f);
  if(inDungeon){ sky=new B.Color3(.05,.05,.09); fog=new B.Color3(.07,.07,.11); }
  scene.clearColor=new B.Color4(sky.r,sky.g,sky.b,1);
  scene.fogColor=fog;
  /* niebla: base + lago + clima */
  var density=.0042;
  if(zone==="lago")density=.0078;
  if(zone==="templo")density=.0058;
  if(zone==="mazmorra")density=.009;
  if(G.weather&&G.weather.kind==="niebla")density*=1.9;
  if(G.weather&&G.weather.kind==="lluvia")density*=1.35;
  scene.fogDensity+=(density-scene.fogDensity)*Math.min(1,dt*1.5+.02);
  /* IBL por zona + intensidad según hora */
  var envZone=inDungeon?"templo":zone;
  if(G.envTex&&G.envTex[envZone]&&G.envZone!==envZone){
    scene.environmentTexture=G.envTex[envZone];
    G.envZone=envZone;
  }
  scene.environmentIntensity=inDungeon?.22:
    lerp(.28,.72,Math.min(1,sunI/3.1));
  G.dayLabel=inDungeon?"templo subterráneo":(ph.f<.5?a.label:b.label);
  G.isNight=ph.t>.80||ph.t<.03;
  var nightF=inDungeon?0:Math.max(0,Math.min(1,(1.1-sunI)/1.1));
  if(G.moon){
    G.moonMat.alpha=G.isNight&&!inDungeon?1:0;
    G.moon.setEnabled(G.isNight&&!inDungeon);
  }
  /* cielo shader: colores, sol, nubes, noche */
  if(G.skyMat&&sunDir){
    var top=mixColor(B,sky,new B.Color3(.10,.32,.72),
      inDungeon?0:Math.max(.15,Math.min(.62,sunI/4.5)));
    G.skyMat.setColor3("uTop",inDungeon?new B.Color3(.02,.02,.05):top);
    G.skyMat.setColor3("uHorizon",fog);
    G.skyMat.setColor3("uBottom",fog.clone().scale(.62));
    G.skyMat.setVector3("uSunDir",sunDir.clone().scale(-1));
    G.skyMat.setColor3("uSunColor",
      mixColor(B,B.Color3.FromHexString(a.sunC),
        B.Color3.FromHexString(b.sunC),f)
        .scale(inDungeon?0:Math.max(.12,Math.min(1.15,sunI/2.6))));
    G.skyMat.setFloat("uNight",nightF);
    G.skyMat.setFloat("uCloud",G.weather&&G.weather.kind==="lluvia"?.95:
      G.weather&&G.weather.kind==="niebla"?.35:.8);
  }
  /* grading por zona/hora: exposición, contraste, saturación */
  var ipc=scene.imageProcessingConfiguration;
  var zoneGrade={valle:[1.10,1.10,20],aldea:[1.07,1.12,24],
    lago:[1.04,1.08,16],templo:[1.02,1.14,12],
    mazmorra:[1.16,1.18,6]}[zone]||[1.08,1.10,18];
  var dayF=inDungeon?1:Math.max(.55,Math.min(1.12,sunI/2.8));
  ipc.exposure=zoneGrade[0]*(inDungeon?1:lerp(.82,1.05,dayF));
  ipc.contrast=zoneGrade[1];
  if(ipc.colorCurves)ipc.colorCurves.globalSaturation=
    zoneGrade[2]*(inDungeon?.6:1);
  /* luz para vegetación shader + faroles de noche */
  G.gfxLight=inDungeon?.55:lerp(.34,1.12,Math.min(1,sunI/3));
  if(G.glowMat)G.glowMat.alpha=G.isNight||inDungeon?1:.88;
  if(G.haloMat)G.haloMat.alpha=G.isNight||inDungeon?.30:.10;
  if(G.pointLights)G.pointLights.forEach(function(pl){
    pl.intensity=(G.isNight?26:9)*(inDungeon?1.4:1);
  });
  if(G.fogPlaneMat)G.fogPlaneMat.alpha=
    (zone==="lago"?.62:zone==="templo"?.45:.3)+
    (G.weather&&G.weather.kind==="niebla"?.3:0)+nightF*.12;
  if(G.rimLight){
    G.rimLight.intensity=inDungeon?.8:lerp(.55,1.25,Math.min(1,sunI/3));
    if(sunDir)G.rimLight.direction=new B.Vector3(
      -sunDir.x*.7,-.3,-sunDir.z*.7-.4).normalize();
  }
};
ASTRA.weatherTick = function(G,dt,t){
  var w=G.weather, zone=ASTRA.zoneOf(G);
  w.t+=dt;
  if(w.t>w.next){
    w.t=0; w.next=50+Math.random()*60;
    var options={valle:["petalos","petalos","viento"],
      aldea:["viento","petalos","niebla"],
      lago:["niebla","petalos","lluvia"],
      templo:["lluvia","niebla","viento"],
      mazmorra:["niebla"]}[zone]||["petalos"];
    w.kind=options[Math.floor(Math.random()*options.length)];
    var names={petalos:"🌸 Pétalos",viento:"🍃 Viento",
      niebla:"🌫 Niebla",lluvia:"🌧 Lluvia"};
    ASTRA.toast(G,names[w.kind]+" en "+({valle:"el valle",aldea:"Hanamori",
      lago:"el Lago de la Luna",templo:"el templo",
      mazmorra:"el subterráneo"})[zone]);
  }
  var s=G.state;
  if(G.petals){
    var base=G.tierCfg.petals/6*(G.watchdogStage>=2?.35:1);
    G.petals.emitRate=w.kind==="petalos"?base:
      w.kind==="viento"?base*.7:base*.18;
    G.petals.emitter.x=s.pos.x; G.petals.emitter.z=s.pos.z;
    if(w.kind==="viento"){
      G.petals.direction1.x=1.6; G.petals.direction2.x=2.4;
      G.petals.gravity.x=1.1;
    }else{
      G.petals.direction1.x=.4; G.petals.direction2.x=1;
      G.petals.gravity.x=.25;
    }
  }
  if(G.rain){
    var target=w.kind==="lluvia"&&zone!=="mazmorra"?520:0;
    G.rain.emitRate+=(target-G.rain.emitRate)*Math.min(1,dt*2);
    G.rain.emitter.x=s.pos.x; G.rain.emitter.z=s.pos.z;
  }
  G.zone=zone;
};
ASTRA.ambienceTick = function(G,dt,t){
  if(!G.paused)G.dayT=(G.dayT+dt)%ASTRA.DAY_LENGTH;
  G.sys.dayT=Math.round(G.dayT);
  ASTRA.applyDay(G,dt);
  ASTRA.weatherTick(G,dt,t);
  if(ASTRA.gfxTick)ASTRA.gfxTick(G,dt,t);
  if(ASTRA.saltoTick)ASTRA.saltoTick(G,dt,t);
  if(ASTRA.audioTick)ASTRA.audioTick(G,dt);
};

/* ================= audio sintetizado ================= */
ASTRA.initAudio = function(G){
  G.audio={ctx:null,started:false,notes:0,sfxCount:0,step:0,nextNote:0,
    zone:"valle",rankTier:0};
  var start=function(){
    if(G.audio.started)return;
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      var ctx=new AC();
      G.audio.ctx=ctx;
      G.audio.master=ctx.createGain();
      G.audio.master.connect(ctx.destination);
      G.audio.musicGain=ctx.createGain();
      G.audio.sfxGain=ctx.createGain();
      G.audio.musicGain.connect(G.audio.master);
      G.audio.sfxGain.connect(G.audio.master);
      /* eco suave para la música */
      var delay=ctx.createDelay(1); delay.delayTime.value=.28;
      var fb=ctx.createGain(); fb.gain.value=.25;
      var wet=ctx.createGain(); wet.gain.value=.18;
      G.audio.musicGain.connect(delay); delay.connect(fb); fb.connect(delay);
      delay.connect(wet); wet.connect(G.audio.master);
      G.audio.started=true;
      G.audio.nextNote=ctx.currentTime+.1;
      ASTRA.audioApplySettings(G);
      if(ctx.state==="suspended")ctx.resume();
    }catch(e){ G.errors.push("audio: "+e.message); }
  };
  addEventListener("pointerdown",start);
  addEventListener("keydown",start);
  G.audioStart=start;
};
ASTRA.audioApplySettings = function(G){
  var a=G.audio; if(!a||!a.ctx)return;
  var set=G.sys.settings;
  a.master.gain.value=set.muted?0:.9;
  a.musicGain.gain.value=set.music*.5;
  a.sfxGain.gain.value=set.sfx*.9;
  ASTRA.updateMuteBtn(G);
};
function tone(G,dest,freq,t0,dur,type,vol,slideTo){
  var ctx=G.audio.ctx, o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type||"sine"; o.frequency.setValueAtTime(freq,t0);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(slideTo,t0+dur);
  g.gain.setValueAtTime(0,t0);
  g.gain.linearRampToValueAtTime(vol,t0+.02);
  g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  o.connect(g); g.connect(dest);
  o.start(t0); o.stop(t0+dur+.05);
  G.audio.notes++;
}
function noiseHit(G,dest,t0,dur,vol,filterFreq,type){
  var ctx=G.audio.ctx;
  if(!G.audio.noiseBuf){
    var buf=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate);
    var d=buf.getChannelData(0);
    for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    G.audio.noiseBuf=buf;
  }
  var src=ctx.createBufferSource(); src.buffer=G.audio.noiseBuf;
  var f=ctx.createBiquadFilter(); f.type=type||"bandpass";
  f.frequency.value=filterFreq||1200;
  var g=ctx.createGain();
  g.gain.setValueAtTime(vol,t0);
  g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t0); src.stop(t0+dur+.05);
  G.audio.notes++;
}
/* escalas por zona (pentatónica japonesa-ish) y tempo */
ASTRA.MUSIC = {
  valle:{root:220,scale:[0,2,4,7,9,12,14,16],bpm:76,wave:"triangle"},
  aldea:{root:196,scale:[0,2,5,7,9,12,14,17],bpm:84,wave:"triangle"},
  lago:{root:174.61,scale:[0,3,5,7,10,12,15],bpm:64,wave:"sine"},
  templo:{root:164.81,scale:[0,1,5,7,8,12,13],bpm:72,wave:"sawtooth"},
  mazmorra:{root:130.81,scale:[0,1,5,6,10,12],bpm:60,wave:"sawtooth"},
  duelo:{root:233.08,scale:[0,2,3,7,8,12,14],bpm:112,wave:"square"}
};
ASTRA.audioTick = function(G,dt){
  var a=G.audio; if(!a||!a.ctx||G.sys.settings.muted)return;
  if(a.ctx.state==="suspended")return;
  var zone=G.duelActive?"duelo":(G.zone||"valle");
  a.zone=zone;
  var rank=ASTRA.rankOf(G.state.stylePts)[1];
  a.rankTier={ "":0,D:1,C:2,B:3,A:4,S:5,SS:6,SSS:7 }[rank]||0;
  var cfg=ASTRA.MUSIC[zone]||ASTRA.MUSIC.valle;
  var spb=60/cfg.bpm/2; /* corcheas */
  var guard=0;
  while(a.nextNote<a.ctx.currentTime+.18&&guard++<8){
    var t0=Math.max(a.nextNote,a.ctx.currentTime+.01);
    var step=a.step%32, bar=Math.floor(a.step/8)%4;
    var chordRoots=[0,-4,5,-2];
    var root=cfg.root*Math.pow(2,chordRoots[bar]/12);
    /* capa 0: pad de acorde al inicio de compás */
    if(step%8===0){
      [0,7,12].forEach(function(iv){
        tone(G,a.musicGain,root*Math.pow(2,iv/12),t0,spb*8,"triangle",.045);
      });
    }
    /* capa 0: melodía pentatónica dispersa */
    var melPattern=[0,-1,2,-1,4,-1,3,2, 0,-1,2,4,-1,3,2,1,
                    0,-1,2,-1,5,-1,4,3, 2,-1,1,2,-1,-1,0,-1];
    var mi=melPattern[step];
    if(mi>=0&&cfg.scale[mi]!==undefined)
      tone(G,a.musicGain,cfg.root*2*Math.pow(2,cfg.scale[mi]/12),t0,spb*1.8,
        cfg.wave,zone==="duelo"?.05:.065);
    /* capa rango C+: bajo */
    if(a.rankTier>=2&&step%4===0)
      tone(G,a.musicGain,root/2,t0,spb*2.4,"sine",.11);
    /* capa rango B+: percusión */
    if(a.rankTier>=3){
      if(step%8===0||step%8===4)
        tone(G,a.musicGain,58,t0,.16,"sine",.20,38); /* bombo */
      if(step%2===1)noiseHit(G,a.musicGain,t0,.05,.035,7000,"highpass");
      if(step%8===4)noiseHit(G,a.musicGain,t0,.12,.07,1800);
    }
    /* capa rango S+: arpegio brillante */
    if(a.rankTier>=5&&step%2===0){
      var ai=cfg.scale[(step/2+bar)%cfg.scale.length];
      tone(G,a.musicGain,cfg.root*4*Math.pow(2,ai/12),t0,spb*.9,"sine",.03);
    }
    a.step++;
    a.nextNote+=spb;
  }
  if(a.nextNote<a.ctx.currentTime)a.nextNote=a.ctx.currentTime+.05;
};
ASTRA.sfx = function(G,kind){
  var a=G.audio; if(!a||!a.ctx||G.sys.settings.muted)return;
  if(a.ctx.state==="suspended")return;
  var t0=a.ctx.currentTime+.01, d=a.sfxGain;
  a.sfxCount++;
  switch(kind){
    case "swing": noiseHit(G,d,t0,.14,.10,2400); break;
    case "hit": noiseHit(G,d,t0,.10,.16,900);
      tone(G,d,180,t0,.12,"square",.08,90); break;
    case "crit": tone(G,d,880,t0,.18,"square",.10,1320);
      noiseHit(G,d,t0,.12,.14,3000); break;
    case "hurt": tone(G,d,220,t0,.22,"sawtooth",.12,110); break;
    case "parry": tone(G,d,1560,t0,.3,"square",.10,2090);
      tone(G,d,2340,t0+.03,.25,"sine",.08); break;
    case "dash": noiseHit(G,d,t0,.18,.07,1600); break;
    case "jump": tone(G,d,330,t0,.16,"sine",.07,520); break;
    case "shoot": tone(G,d,1200,t0,.12,"square",.06,500); break;
    case "trigger": [523,659,784,1046].forEach(function(f,i){
      tone(G,d,f,t0+i*.07,.4,"triangle",.12); }); break;
    case "ui": tone(G,d,660,t0,.07,"sine",.05); break;
    case "coin": tone(G,d,988,t0,.09,"square",.07);
      tone(G,d,1319,t0+.08,.16,"square",.07); break;
    case "loot": [784,988,1175].forEach(function(f,i){
      tone(G,d,f,t0+i*.08,.3,"triangle",.10); }); break;
    case "quest": [523,784,1046].forEach(function(f,i){
      tone(G,d,f,t0+i*.1,.35,"triangle",.11); }); break;
    case "heal": tone(G,d,523,t0,.35,"sine",.09,784); break;
    case "forge": tone(G,d,2093,t0,.25,"square",.06);
      noiseHit(G,d,t0,.08,.10,5000,"highpass"); break;
    case "cook": noiseHit(G,d,t0,.4,.06,700,"lowpass"); break;
    case "fish": tone(G,d,740,t0,.15,"sine",.09,1180);
      noiseHit(G,d,t0,.15,.08,900,"lowpass"); break;
    case "splash": noiseHit(G,d,t0,.3,.10,600,"lowpass"); break;
    case "spirit": tone(G,d,1568,t0,.5,"sine",.08,2093); break;
    case "boss": tone(G,d,98,t0,.9,"sawtooth",.16,65);
      tone(G,d,147,t0+.1,.8,"sawtooth",.10,98);
      noiseHit(G,d,t0,.5,.10,300,"lowpass"); break;
    case "victory": [523,659,784,1046,1319].forEach(function(f,i){
      tone(G,d,f,t0+i*.13,.55,"triangle",.13); }); break;
    case "defeat": [392,330,262,196].forEach(function(f,i){
      tone(G,d,f,t0+i*.22,.6,"triangle",.11); }); break;
    case "gate": tone(G,d,73,t0,1.1,"sawtooth",.14,55);
      noiseHit(G,d,t0,1.0,.08,240,"lowpass"); break;
    case "level": [659,784,988,1319].forEach(function(f,i){
      tone(G,d,f,t0+i*.09,.4,"triangle",.11); }); break;
  }
};
