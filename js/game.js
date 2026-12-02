/* 잔향록 · 메아리를 먹는 자 — 단일 페이지 액션 RPG
   모든 세계관·용어·메커니즘·사운드는 이 게임의 오리지널. */
(function(){
'use strict';

var D = window.DATA;
var TAU = Math.PI * 2;
var stage = document.getElementById('stage');
var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');

/* ── utils ───────────────────────────────────────────── */
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function lerp(a,b,t){ return a+(b-a)*t; }
function rnd(a,b){ return a + Math.random()*(b-a); }
function rndInt(a,b){ return Math.floor(rnd(a,b+1)); }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function angDiff(a,b){ var d=(b-a)%TAU; if(d>Math.PI)d-=TAU; if(d<-Math.PI)d+=TAU; return d; }
function angLerp(a,b,t){ return a + angDiff(a,b)*t; }
function approach(v,target,step){ return v<target?Math.min(v+step,target):Math.max(v-step,target); }
function roundRect(c,x,y,w,h,r){
  r = Math.min(r, w/2, h/2);
  c.beginPath();
  c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
}
function safeTop(){ return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0; }

/* ── canvas ──────────────────────────────────────────── */
var V = { w:390, h:844, dpr:1 }, L = {}, SAFE = 0, SAFE_B = 0;
function resize(){
  var r = stage.getBoundingClientRect();
  V.w = Math.max(300, r.width);
  V.h = Math.max(480, r.height);
  V.dpr = Math.min(2.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(V.w * V.dpr);
  canvas.height = Math.round(V.h * V.dpr);
  canvas.style.width = V.w + 'px';
  canvas.style.height = V.h + 'px';
  ctx.setTransform(V.dpr,0,0,V.dpr,0,0);
  try {
    var cs = getComputedStyle(document.documentElement);
    SAFE = parseFloat(cs.getPropertyValue('--sat')) || 0;
    SAFE_B = parseFloat(cs.getPropertyValue('--sab')) || 0;
  } catch(e){ SAFE = 0; SAFE_B = 0; }
  SAFE = Math.min(60, Math.max(0, SAFE)); SAFE_B = Math.min(40, Math.max(0, SAFE_B));
  buildLayout();
}
function buildLayout(){
  var top = 42 + SAFE;
  var ctrl = clamp(V.h * 0.175, 118, 168);
  L.hud = { x:14, y:top+2, w:V.w-28, h:46 };
  L.arena = { x:10, y:top+56, w:V.w-20, h:V.h-top-56-ctrl-10 };
  var b = clamp(V.w*0.168, 60, 78);
  var by = V.h - SAFE_B - ctrl + (ctrl-b)/2 + 6;
  by = Math.min(by, V.h - SAFE_B - b - 10);
  L.btnSize = b; L.btnY = by;
  L.btns = {
    dash:   { x:14, y:by, w:b, h:b, label:'회피', ico:'»', color:'#8ab4ff' },
    devour: { x:14+b+12, y:by, w:b, h:b, label:'포식', ico:'◉', color:'#c084fc' },
    s1:     { x:V.w-14-b*2-12, y:by, w:b, h:b, label:'스킬', ico:'✦', color:'#7dd3fc' },
    s2:     { x:V.w-14-b, y:by, w:b, h:b, label:'스킬', ico:'✦', color:'#7dd3fc' }
  };
}

/* ── audio helper ────────────────────────────────────── */
var lastSfx = {};
function snd(name, key, ms){
  key = key || name; ms = ms || 70;
  var t = performance.now();
  if (lastSfx[key] && t - lastSfx[key] < ms) return;
  lastSfx[key] = t;
  if (window.SFX && window.SFX[name]) window.SFX[name]();
}

/* ── input ───────────────────────────────────────────── */
var IN = {
  keys:{}, ptrs:{}, move:null, mouse:{x:0,y:0,last:-9999},
  btnDown:{}, // rectName -> true
};
function inRect(px,py,r){ return px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h; }
function hitButton(px,py){
  var names = ['dash','devour','s1','s2'];
  for (var i=0;i<names.length;i++){
    var r = L.btns[names[i]];
    var pad = 8;
    if (px>=r.x-pad && px<=r.x+r.w+pad && py>=r.y-pad && py<=r.y+r.h+pad) return names[i];
  }
  return null;
}
canvas.addEventListener('pointerdown', function(e){
  if (window.SFX) window.SFX.unlock();
  try { if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId); } catch(err){}
  var x = e.clientX - canvas.getBoundingClientRect().left;
  var y = e.clientY - canvas.getBoundingClientRect().top;
  IN.mouse.x = x; IN.mouse.y = y; IN.mouse.last = performance.now();
  if (G.state !== 'battle') return;
  var b = hitButton(x,y);
  if (b){
    IN.ptrs[e.pointerId] = { role:'btn', btn:b, x:x, y:y };
    pressButton(b);
    return;
  }
  if (!IN.move){
    IN.move = { id:e.pointerId, x0:x, y0:y, x:x, y:y };
    IN.ptrs[e.pointerId] = { role:'move' };
  }
}, { passive:true });
canvas.addEventListener('pointermove', function(e){
  var r = canvas.getBoundingClientRect();
  var x = e.clientX - r.left, y = e.clientY - r.top;
  IN.mouse.x = x; IN.mouse.y = y; IN.mouse.last = performance.now();
  if (IN.move && IN.move.id === e.pointerId){ IN.move.x = x; IN.move.y = y; }
}, { passive:true });
function endPointer(e){
  if (IN.move && IN.move.id === e.pointerId) IN.move = null;
  delete IN.ptrs[e.pointerId];
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', function(e){ e.preventDefault(); });
window.addEventListener('keydown', function(e){
  var k = e.key.toLowerCase();
  IN.keys[k] = true;
  if (window.SFX) window.SFX.unlock();
  if (k === 'escape') { if (G.state==='battle') pauseGame(); else if (G.state==='pause') resumeGame(); }
  if (G.state !== 'battle') return;
  if (k === ' ') { e.preventDefault(); pressButton('dash'); }
  if (k === 'e') pressButton('devour');
  if (k === 'q') pressButton('s1');
  if (k === 'r') pressButton('s2');
});
window.addEventListener('keyup', function(e){ IN.keys[e.key.toLowerCase()] = false; });

function moveVector(){
  var x = 0, y = 0;
  if (IN.move){
    var dx = IN.move.x - IN.move.x0, dy = IN.move.y - IN.move.y0;
    var len = Math.hypot(dx,dy);
    if (len > 7){
      var mag = clamp((len-7)/54, 0, 1);
      x = dx/len*mag; y = dy/len*mag;
    }
  } else {
    if (IN.keys['a'] || IN.keys['arrowleft']) x -= 1;
    if (IN.keys['d'] || IN.keys['arrowright']) x += 1;
    if (IN.keys['w'] || IN.keys['arrowup']) y -= 1;
    if (IN.keys['s'] || IN.keys['arrowdown']) y += 1;
    var l = Math.hypot(x,y);
    if (l > 0){ x/=l; y/=l; }
  }
  return {x:x,y:y};
}

/* ── game state ──────────────────────────────────────── */
var G = {
  state:'title',        // title | battle | pause | card | over | win
  t:0, realT:0, timeScale:1, hitstop:0, flash:0, flashColor:'255,255,255', slowT:0,
  shake:0, shakeX:0, shakeY:0,
  stageIdx:0, wave:0, waveState:'idle', waveTimer:0, spawnQueue:[], spawnTimer:0,
  enemies:[], boss:null, orbs:[], shots:[], zones:[], rifts:[],
  parts:[], floats:[], rings:[], slashes:[], tips:[],
  banner:null, kills:0, runTime:0, combo:0, comboT:0, bestCombo:0,
  level:1, xp:0, xpNext:40, killsThisWave:0,
  devourReady:false, hints:{move:false,attack:false,dash:false,devour:false},
  seedBgs:null, cardQueue:[], stageClearPending:false,
  stats:{relics:[], skills:[], job:null, devours:0, perfects:0, dmg:0}
};
var P = null;

function resetPlayer(){
  P = {
    x: L.arena.x + L.arena.w/2, y: L.arena.y + L.arena.h*0.62,
    vx:0, vy:0, r:15, facing:-Math.PI/2,
    maxHp:140, hp:140, atk:13, atkSpeed:1.05, range:152, crit:0.05, critMult:1.75,
    def:5, speed:200, dashCd:0.9, dashTimer:0, dashCdTimer:0, dashDir:{x:0,y:-1},
    iframes:0, invulnFlash:0, shieldT:0, gauge:0, gaugeMul:1, devourMul:1,
    skillCdMul:1, taken:1, healMul:1, afterDashDmg:1, dashBuff:0,
    atkTimer:0, swingT:0, swingDir:-Math.PI/2, swingBig:false, hurtT:0,
    perfectWindow:0.22, perfectT:0, skills:[null,null], cd:[0,0],
    relics:{}, trail:[], alive:true, reviveUsed:false, hitFlash:0,
    kills:0, slowT:0
  };
}

/* ── run lifecycle ───────────────────────────────────── */
function startRun(){
  resetPlayer();
  G.state = 'battle'; G.stageIdx = 0; G.wave = 0; G.waveState = 'idle';
  G.enemies = []; G.boss = null; G.orbs = []; G.shots = []; G.zones = []; G.rifts = [];
  G.parts = []; G.floats = []; G.rings = []; G.slashes = [];
  G.kills = 0; G.runTime = 0; G.combo = 0; G.comboT = 0; G.bestCombo = 0;
  G.zoneTimer = 0; G.hitstop = 0; G.flash = 0; G.shake = 0; G.timeScale = 1; G.slowT = 0;
  G.level = 1; G.xp = 0; G.xpNext = 40; G.cardQueue = []; G.stageClearPending = false;
  G.stats = {relics:[], skills:[], job:null, devours:0, perfects:0, dmg:0};
  G.tips = [
    {text:'드래그로 움직인다 · 공격은 자동', t:3.4, y:-0.30}
  ];
  G.hintedMove = false; G.hintedDash = false; G.hintedDevour = false; G.moved = 0;
  hideScreens();
  if (window.SFX) { window.SFX.startAmbience(); }
  buildStageDecor();
  startIntro(function(){ startWave(0); });
}

function startIntro(cb){
  var st = D.STAGES[G.stageIdx];
  showBanner(st.name, st.en + ' · ' + st.gimmick, st.line, 2.2, cb);
}

function buildStageDecor(){
  var st = D.STAGES[G.stageIdx];
  var arr = [];
  for (var i=0;i<14;i++){
    arr.push({ x:rnd(0,1), y:rnd(0,1), s:rnd(0.35,1.2), k:rndInt(0,2), rot:rnd(0,TAU), sp:rnd(0.2,1) });
  }
  G.seedBgs = { shapes:arr, tint:st.tint, tint2:st.tint2, accent:st.accent };
}

function startWave(i){
  G.wave = i;
  G.attackTokens = G.stageIdx === 0 ? 1 : (G.stageIdx === 1 ? 2 : 2);
  if (G.cardQueue && G.cardQueue.length) { G.state='battle'; flushCards(); if (G.state==='card') return; }
  G.waveState = 'spawning';
  G.spawnQueue = [];
  G.spawnTimer = 0.15;
  G.killsThisWave = 0;
  var st = D.STAGES[G.stageIdx];
  if (i < 3){
    var list = st.waves[i];
    var hpMul = 1 + G.stageIdx*0.34 + i*0.1;
    var atkMul = 1 + G.stageIdx*0.10 + i*0.05;
    if (G.stageIdx === 0 && i === 0) atkMul *= 0.8;
    for (var k=0;k<list.length;k++){
      G.spawnQueue.push({ type:list[k], hpMul:hpMul, atkMul:atkMul, elite:(i===2 && k===0) });
    }
    showWaveLabel('WAVE ' + (i+1) + ' / 3');
  } else {
    G.waveState = 'boss';
    spawnBoss();
  }
}

function showWaveLabel(text){
  G.banner = { title:text, sub:'', t:1.2, max:1.2, big:false };
}

/* ── spawning ────────────────────────────────────────── */
function spawnPos(){
  var a = L.arena, side = rndInt(0,3), x, y, m = 34;
  if (side===0){ x = rnd(a.x+m, a.x+a.w-m); y = a.y + m; }
  else if (side===1){ x = a.x + a.w - m; y = rnd(a.y+m, a.y+a.h-m); }
  else if (side===2){ x = rnd(a.x+m, a.x+a.w-m); y = a.y + a.h - m; }
  else { x = a.x + m; y = rnd(a.y+m, a.y+a.h-m); }
  // 플레이어와 너무 가까우면 밀어낸다
  for (var i=0;i<8;i++){
    var dx = x-P.x, dy = y-P.y;
    if (Math.hypot(dx,dy) > 190) break;
    x = clamp(x + (-dx)*0.5, a.x+m, a.x+a.w-m);
    y = clamp(y + (-dy)*0.5, a.y+m, a.y+a.h-m);
  }
  return {x:x,y:y};
}
function spawnEnemy(typeId, opts){
  opts = opts || {};
  var t = D.ENEMY_TYPES[typeId];
  var p = opts.pos || spawnPos();
  var hpMul = (opts.hpMul||1) * (opts.elite?2.3:1);
  var e = {
    type:t, x:p.x, y:p.y, vx:0, vy:0, r:t.r*(opts.elite?1.3:1),
    maxHp:t.hp*hpMul, hp:t.hp*hpMul, atk:t.atk*(opts.atkMul||1)*(opts.elite?1.25:1),
    def:t.def, speed:t.speed*(opts.elite?0.92:1), facing:0,
    state:'spawn', timer:0, t:0, tele:0, teleTotal:0, dir:{x:0,y:0},
    slowT:0, stunT:0, exposeT:0, hitT:0, elite:!!opts.elite, dead:false,
    regenT:0, hasHit:false, lockT:0, spawnT:0.35, stagger:0
  };
  if (opts.elite){ e.maxHp *= 1.0; e.hp = e.maxHp; }
  G.enemies.push(e);
  return e;
}
function spawnBoss(){
  var st = D.STAGES[G.stageIdx];
  var mul = 1 + G.stageIdx*0.62;
  var b = D.BOSS;
  G.boss = {
    x:L.arena.x + L.arena.w/2, y:L.arena.y + 90, r:b.r,
    maxHp:b.hp*mul, hp:b.hp*mul, atk:b.atk*(1+G.stageIdx*0.2), def:b.def, speed:b.speed, slowT:0,
    phase:0, state:'enter', timer:1.4, t:0, tele:0, teleTotal:0,
    dir:{x:0,y:1}, hits:0, breakGauge:0, breakT:0, dead:false, hitT:0,
    facing:Math.PI/2, castN:0, zones:[], exposed:0, name:b.name
  };
  G.banner = { title:b.name, sub:D.BOSS.title, t:2.6, max:2.6, big:true };
  snd('bossRoar','bossRoar',1500);
  G.flash = 0.5; G.flashColor = '190,140,255'; G.shake = 12;
}

/* ── zones (stage gimmicks) ──────────────────────────── */
function updateZones(dt){
  var st = D.STAGES[G.stageIdx];
  var gk = st.rift ? 'rift' : (st.altar ? 'altar' : 'inversion');
  var cfg = st.rift || st.altar || st.inversion;
  if (!cfg) return;
  G.zoneTimer = (G.zoneTimer||0) - dt;
  if (G.zoneTimer <= 0){
    G.zoneTimer = cfg.interval;
    var a = L.arena;
    var n = st.rift ? 2 : 1;
    for (var i=0;i<n;i++){
      G.zones.push({
        kind:gk, x:rnd(a.x+cfg.radius*0.8, a.x+a.w-cfg.radius*0.8),
        y:rnd(a.y+cfg.radius*0.8, a.y+a.h-cfg.radius*0.8),
        r:cfg.radius, life:cfg.life, maxLife:cfg.life, born:0, dmgT:0
      });
    }
  }
  for (var i=G.zones.length-1;i>=0;i--){
    var z = G.zones[i];
    z.life -= dt; z.born = Math.min(1, z.born + dt*3);
    if (z.kind === 'rift'){
      z.dmgT -= dt;
      if (z.dmgT <= 0 && Math.hypot(P.x-z.x,P.y-z.y) < z.r*0.9 && P.iframes<=0){
        z.dmgT = 0.7; hurtPlayer(cfg.dmg, z); 
      }
    }
    if (z.life <= 0) G.zones.splice(i,1);
  }
}
function echoValueAt(x,y){
  var mul = 1;
  for (var i=0;i<G.zones.length;i++){
    var z = G.zones[i];
    if (Math.hypot(x-z.x,y-z.y) < z.r){
      if (z.kind === 'rift') mul = Math.max(mul, 2);
      if (z.kind === 'inversion') mul = Math.max(mul, 1.5);
    }
  }
  return mul;
}
function altarBoost(x,y){
  for (var i=0;i<G.zones.length;i++){
    var z = G.zones[i];
    if (z.kind === 'altar' && Math.hypot(x-z.x,y-z.y) < z.r) return 1.35;
  }
  return 1;
}
function inversionSlow(x,y){
  for (var i=0;i<G.zones.length;i++){
    var z = G.zones[i];
    if (z.kind === 'inversion' && Math.hypot(x-z.x,y-z.y) < z.r) return 0.78;
  }
  return 1;
}

/* ── contextual teaching ─────────────────────────────── */
function tip(text, dur){
  for (var i=0;i<G.tips.length;i++){ if (G.tips[i].text === text) return; }
  G.tips.push({ text:text, t:dur||3.2, y:-0.30 });
  if (G.tips.length > 2) G.tips.shift();
}

/* ── effects ─────────────────────────────────────────── */
function addParticles(x,y,n,color,opt){
  opt = opt || {};
  for (var i=0;i<n;i++){
    if (G.parts.length > 520) break;
    var a = opt.ang !== undefined ? opt.ang + rnd(-0.7,0.7) : rnd(0,TAU);
    var sp = rnd(opt.spMin||40, opt.spMax||210);
    G.parts.push({
      x:x, y:y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
      life:rnd(0.22,0.62), max:0.62, r:rnd(1.2,opt.r||3.4), color:color,
      drag:opt.drag||0.9, glow:opt.glow!==false
    });
  }
}
function addFloater(x,y,text,color,size,opt){
  opt = opt || {};
  G.floats.push({ x:x, y:y, vy:opt.vy||-58, text:text, color:color||'#fff',
    size:size||15, life:opt.life||0.75, max:opt.life||0.75, crit:!!opt.crit, bold:true });
}
function addRing(x,y,r0,r1,color,life,width){
  G.rings.push({x:x,y:y,r0:r0,r1:r1,color:color,life:life,max:life,w:width||3});
}
function addSlash(x,y,ang,range,arc,color,life){
  G.slashes.push({x:x,y:y,ang:ang,range:range,arc:arc,color:color,life:life,max:life});
}

/* ── damage ──────────────────────────────────────────── */
function dmgMultFor(x,y){
  var m = 1;
  if (P.perfectT > 0) m = Math.max(m, 1.5);
  if (G.boss && G.boss.breakT > 0) m = Math.max(m, 1.5);
  if (P.dashBuff > 0 && P.afterDashDmg) m *= P.afterDashDmg;
  if (P.relics.memory && P.hp/P.maxHp <= 0.3) m *= 1.4;
  return m;
}
function hurtEnemy(e, base, opt){
  if (e.dead) return 0;
  opt = opt || {};
  var crit = Math.random() < (opt.crit!==undefined?opt.crit:P.crit);
  var def = e.def * (e.exposeT>0 ? 0 : 1);
  if (e.type && e.type.ai === 'warden' && e.state === 'recover') def = 0;
  var d = base * (crit ? P.critMult : 1) * (opt.timing || dmgMultFor(e.x,e.y));
  if (e.exposeT > 0 && e.type) d *= e.type.expose;
  d *= 100/(100+def);
  d = Math.max(1, d);
  e.hp -= d; e.hitT = 0.12; G.stats.dmg += d;
  G.combo++; G.comboT = 2.0; G.bestCombo = Math.max(G.bestCombo, G.combo);
  if (G.combo === 3 || G.combo === 5 || G.combo === 10 || G.combo === 20 || (G.combo > 20 && G.combo % 20 === 0)){
    var cc = G.combo === 20 || G.combo % 20 === 0 ? '#fbbf24' : '#cfd6ea';
    addFloater(P.x, P.y-58, G.combo+' 연격', cc, G.combo>=20?24:(G.combo>=10?20:15), {life:0.85, vy:-34});
    if (G.combo % 20 === 0){ addRing(P.x,P.y,10,90,'#fbbf24',0.4,2.5); snd('ui','combo',200); }
  }
  if (e === G.boss) e.breakGauge = Math.min(99, e.breakGauge + 0.55);
  if (e === G.boss){
    e.echoT = (e.echoT||0) + d;
    if (e.echoT > e.maxHp*0.1){
      e.echoT = 0;
      var ea = rnd(0,TAU);
      G.orbs.push({ x:e.x+Math.cos(ea)*e.r, y:e.y+Math.sin(ea)*e.r, vx:Math.cos(ea)*70, vy:Math.sin(ea)*70, r:5.5, life:9, val:7, t:0 });
    }
  }
  addFloater(e.x + rnd(-6,6), e.y - e.r - 4, Math.round(d).toString(),
    crit ? '#ffd479' : '#ffffff', crit ? 22 : 15, {crit:crit});
  addParticles(e.x, e.y, crit?9:5, crit?'#ffd479':(e.type && e.type.color2)||'#ffd7de',
    {spMin:60, spMax:crit?280:170});
  if (crit){ snd('crit','crit',60); G.hitstop = Math.max(G.hitstop, 0.065); G.shake = Math.max(G.shake, 5); }
  else { snd('hit', opt.heavy?'hitH':'hit', 40); G.hitstop = Math.max(G.hitstop, opt.heavy?0.05:0.032); G.shake = Math.max(G.shake, 2.4); }
  if (e.hp <= 0) killEnemy(e);
  return d;
}
function killEnemy(e){
  if (e.dead) return;
  if (e === G.boss){ killBoss(e); return; }
  e.dead = true; e.hasToken = false; G.kills++; G.killsThisWave++;
  var gain = (e.type.xp || 10) * (e.elite?3:1);
  addXp(gain);
  var n = e.type.echo || 1;
  for (var i=0;i<n;i++){
    var a = rnd(0,TAU), sp = rnd(30,90);
    G.orbs.push({ x:e.x, y:e.y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, r:5.5,
      life:9, val:8*echoValueAt(e.x,e.y), t:0 });
  }
  addParticles(e.x,e.y, e.elite?26:14, e.type.color, {spMax:290, r:4});
  addRing(e.x,e.y, e.r, e.r+34, e.type.color, 0.4, 2.5);
  snd('hit','death',50);
  if (P.relics.fragment) healPlayer(2, false);
  if (e.elite){ G.flash = 0.22; G.flashColor = '255,220,150'; G.shake = 7; healPlayer(P.maxHp*0.08, true); }
}

function killBoss(b){
  b.dead = true; b.hp = 0; G.kills++;
  G.flash = 0.9; G.flashColor = '255,235,200'; G.shake = 18;
  G.timeScale = 0.22; G.slowT = 1.4;
  addRing(b.x,b.y, b.r, b.r+320, '#ffe6a8', 1.4, 12);
  addRing(b.x,b.y, b.r, b.r+200, '#ff8b9e', 1.0, 8);
  addParticles(b.x,b.y, 70, '#ffd0a0', {spMax:520, r:6});
  snd('shatter','bossDie',900);
  addFloater(b.x, b.y-40, '기억이 끝났다', '#ffe6a8', 26, {life:2.0, vy:-22});
  addXp(120);
}

function hurtPlayer(dmg, src){
  if (!P.alive || P.invincible) return;
  if (P.iframes > 0){
    // 완벽한 회피 판정
    if (P.dashTimer > 0 && P.perfectT <= 0 && P.lastDashAge < P.perfectWindow){
      triggerPerfect(src);
    }
    return;
  }
  if (!isFinite(dmg)){ window.__BAD = {dmg:dmg, def:P.def, taken:P.taken, src: (src&&src.type)?src.type.id:'bossobj'}; dmg = 5; }
  dmg = Math.max(1, dmg * (100/(100+P.def*3)) * P.taken * (P.shieldT>0?0.45:1));
  P.hp -= dmg; P.hurtT = 0.16; P.hitFlash = 1; P.iframes = Math.max(P.iframes, 0.55);
  G.combo = 0; G.comboT = 0;
  G.flash = Math.max(G.flash, 0.30); G.flashColor = '255,70,90';
  G.shake = Math.max(G.shake, 8);
  addFloater(P.x, P.y-24, '-'+Math.round(dmg), '#ff8b9e', 17, {vy:-42});
  addParticles(P.x,P.y,10,'#ff5f7a',{spMax:200});
  snd('hit','hurt',70);
  if (P.shieldT > 0) P.gauge = Math.min(100, P.gauge + 4);
  if (P.hp <= 0){
    if (P.relics.breath && !P.reviveUsed){
      P.reviveUsed = true; P.hp = P.maxHp*0.35; P.iframes = 1.6;
      G.flash = 0.6; G.flashColor = '255,230,180';
      addFloater(P.x,P.y-30,'두 번째 숨결','#ffe6a8',18,{life:1.2});
      addRing(P.x,P.y,10,140,'#ffe6a8',0.7,5);
      snd('levelup','revive',400);
    } else {
      die();
    }
  }
}
function triggerPerfect(src){
  P.perfectT = P.relics.needle ? 2.4 : 2.0;
  P.gauge = Math.min(100, P.gauge + 12*P.gaugeMul);
  healPlayer(2, false);
  G.stats.perfects++;
  G.timeScale = 0.28; G.slowT = 0.42;
  G.flash = Math.max(G.flash,0.28); G.flashColor='190,230,255';
  G.shake = Math.max(G.shake, 4);
  addFloater(P.x, P.y-34, pick(D.CALLS.perfect)+'!', '#a5f3fc', 20, {life:1.0, vy:-46});
  addRing(P.x,P.y,12,120,'#7dd3fc',0.5,4);
  addParticles(P.x,P.y,16,'#7dd3fc',{spMax:260});
  snd('perfect','perfect',180);
  if (G.boss && G.boss.breakT<=0){
    var inc = 20;
    if (G.boss.phase===1) inc = 26;
    if (G.boss.phase===2) inc = 32;
    G.boss.breakGauge = Math.min(100, G.boss.breakGauge + inc);
    if (G.boss.breakGauge >= 100) breakBoss();
  }
}
function healPlayer(amount, show){
  var a = amount * P.healMul;
  P.hp = Math.min(P.maxHp, P.hp + a);
  if (show) addFloater(P.x, P.y-30, '+'+Math.round(a), '#6ee7b7', 16, {vy:-48});
}

function addXp(n){
  G.xp += n;
  while (G.xp >= G.xpNext && G.level < 12){
    G.xp -= G.xpNext; G.level++;
    G.xpNext = Math.round(G.xpNext * 1.42 + 12);
    G.cardQueue.push({ kind:'levelup' });
    addRing(P.x,P.y,14,110,'#fbbf24',0.6,3);
    addFloater(P.x,P.y-44,'LEVEL '+G.level,'#fbbf24',18,{life:1.1,vy:-40});
    snd('levelup','levelup',500);
  }
  flushCards();
}

/* ── boss ────────────────────────────────────────────── */
function breakBoss(){
  var b = G.boss;
  b.breakT = 3.0; b.state='broken'; b.timer = 3.0; b.breakGauge = 0;
  for (var i=0;i<5;i++){
    var a = rnd(0,TAU);
    G.orbs.push({ x:b.x+Math.cos(a)*b.r, y:b.y+Math.sin(a)*b.r, vx:Math.cos(a)*80, vy:Math.sin(a)*80, r:5.5, life:9, val:9, t:0 });
  }
  G.flash = 0.7; G.flashColor = '255,240,200'; G.shake = 14;
  G.timeScale = 0.25; G.slowT = 0.6;
  snd('shatter','shatter',600);
  addFloater(b.x, b.y-70, '균열!', '#ffe6a8', 28, {life:1.3, vy:-30});
  addRing(b.x,b.y, b.r, b.r+220, '#ffe6a8', 0.9, 8);
  addParticles(b.x,b.y,40,'#ffe6a8',{spMax:420,r:5});
}

/* ── skills ──────────────────────────────────────────── */
function pressButton(name){
  if (G.state !== 'battle') return;
  if (name === 'dash') doDash();
  else if (name === 'devour') doDevour();
  else if (name === 's1') useSkill(0);
  else if (name === 's2') useSkill(1);
}
function doDash(){
  if (!P.alive || P.dashCdTimer > 0 || P.dashTimer > 0) return;
  var mv = moveVector();
  var dx = mv.x, dy = mv.y;
  if (!dx && !dy){ dx = Math.cos(P.facing); dy = Math.sin(P.facing); }
  var l = Math.hypot(dx,dy) || 1;
  P.dashDir = { x:dx/l, y:dy/l };
  P.dashTimer = 0.17; P.iframes = Math.max(P.iframes, 0.22);
  P.lastDashAge = 0; P.dashCdTimer = P.dashCd;
  P.dashSndT = 0;
  addParticles(P.x,P.y,7,'#8ab4ff',{spMax:120});
  snd('dash','dash',90);
}
function useSkill(slot){
  var id = P.skills[slot];
  if (!id || P.cd[slot] > 0 || !P.alive) return;
  var sk = D.SKILLS[id];
  P.cd[slot] = sk.cd * P.skillCdMul;
  snd('ui','skill',60);
  var power = P.skillPower || 1;
  if (id === 'sever'){
    var ang = P.facing;
    P.skillDash = { t:0.22, ang:ang, hits:0 };
    P.iframes = Math.max(P.iframes, 0.26);
    P.dashDir = { x:Math.cos(ang), y:Math.sin(ang) };
    for (var i=0;i<2;i++){
      (function(k){
        setTimeout(function(){
          if (G.state!=='battle') return;
          var hx = P.x, hy = P.y;
          addSlash(hx,hy,ang,110,1.5,'#a5f3fc',0.3);
          hitArea(hx,hy,130,ang,1.9, P.atk*sk.dmg*power);
          snd('slash','slash2',60);
        }, 90 + k*110);
      })(i);
    }
  } else if (id === 'burst'){
    addRing(P.x,P.y,10,sk.radius,'#c084fc',0.45,5);
    addParticles(P.x,P.y,22,'#c084fc',{spMax:300,r:4});
    G.shake = Math.max(G.shake, 6); G.hitstop = Math.max(G.hitstop,0.05);
    hitArea(P.x,P.y,sk.radius,0,TAU, P.atk*sk.dmg*power);
    snd('devour','burst',120);
  } else if (id === 'ward'){
    P.shieldT = 3.0;
    addRing(P.x,P.y,12,90,'#8ab4ff',0.5,4);
    snd('absorb','ward',120);
  } else if (id === 'reclaim'){
    healPlayer(P.maxHp*0.18, true);
    addRing(P.x,P.y,10,140,'#34d399',0.5,4);
    for (var j=0;j<G.enemies.length;j++){
      var e = G.enemies[j];
      var dx2 = e.x-P.x, dy2 = e.y-P.y, dd = Math.hypot(dx2,dy2)||1;
      if (dd < 150){ e.vx += dx2/dd*220; e.vy += dy2/dd*220; }
    }
    snd('absorb','reclaim',120);
  } else if (id === 'chain'){
    var targets = G.enemies.filter(function(e){ return !e.dead; })
      .sort(function(a,b){ return Math.hypot(a.x-P.x,a.y-P.y)-Math.hypot(b.x-P.x,b.y-P.y); })
      .slice(0, sk.targets);
    var px = P.x, py = P.y;
    targets.forEach(function(e){
      G.slashes.push({x:px,y:py,x2:e.x,y2:e.y,beam:true,color:'#7dd3fc',life:0.22,max:0.22});
      hurtEnemy(e, P.atk*sk.dmg*power, {timing:1});
      e.stunT = Math.max(e.stunT, 0.35);
      addParticles(e.x,e.y,10,'#7dd3fc',{spMax:200});
      px = e.x; py = e.y;
    });
    snd('crit','chain',90);
  } else if (id === 'freeze'){
    for (var k2=0;k2<G.enemies.length;k2++) G.enemies[k2].slowT = 2.6;
    if (G.boss) G.boss.slowT = 2.0;
    addRing(P.x,P.y,20,Math.max(L.arena.w,L.arena.h),'#7dd3fc',0.7,6);
    G.flash = 0.18; G.flashColor='150,220,255';
    snd('dash','freeze',120);
  }
}
function hitArea(x,y,radius,ang,arc,dmg,opts){
  opts = opts || {};
  var hitAny = 0;
  for (var i=0;i<G.enemies.length;i++){
    var e = G.enemies[i];
    if (e.dead) continue;
    var dx = e.x-x, dy = e.y-y, d = Math.hypot(dx,dy);
    if (d > radius + e.r) continue;
    if (arc < TAU - 0.01){
      var a = Math.atan2(dy,dx);
      if (Math.abs(angDiff(ang,a)) > arc/2) continue;
    }
    hurtEnemy(e, dmg, {heavy:true});
    hitAny++;
  }
  if (G.boss && !G.boss.dead){
    var b = G.boss, bd = Math.hypot(b.x-x,b.y-y);
    if (bd < radius + b.r){
      var ba = Math.atan2(b.y-y,b.x-x);
      if (arc >= TAU-0.01 || Math.abs(angDiff(ang,ba)) <= arc/2){
        hurtEnemy(b, dmg * (opts.devour?0.5:1), {heavy:true}); hitAny++;
      }
    }
  }
  return hitAny;
}

function doDevour(){
  if (!P.alive || P.gauge < 30) return;
  var full = P.gauge >= 99.5;
  var spend = full ? 100 : 30;
  P.gauge -= spend;
  var radius = full ? 168 : 105 + (P.gauge*0.25);
  var dmg = full ? (110 + P.atk*4.5) : (35 + P.atk*2.2);
  G.stats.devours++;
  addRing(P.x,P.y,12,radius,'#c084fc',0.55, full?9:4);
  if (full) addRing(P.x,P.y,12,radius*0.7,'#f0abfc',0.4,3);
  addParticles(P.x,P.y, full?56:28, '#c084fc', {spMax:full?460:260, r:4});
  G.shake = Math.max(G.shake, full?11:5);
  G.hitstop = Math.max(G.hitstop, full?0.09:0.04);
  if (full){ G.flash = 0.45; G.flashColor='210,150,255'; G.timeScale=0.32; G.slowT=0.35; }
  addFloater(P.x,P.y-46, full?'공명폭주!':pick(D.CALLS.devour), full?'#f0abfc':'#c084fc', full?24:17, {life:0.9,vy:-40});
  hitArea(P.x,P.y,radius,0,TAU,dmg,{devour:true});
  healPlayer(full ? P.maxHp*0.15 : P.maxHp*0.05, !full);
  snd('devour','devour',120);
}

/* ── player update ───────────────────────────────────── */
function updatePlayer(dt){
  if (!P.alive) return;
  var mv = moveVector();
  var speed = P.speed * (1 - 0.15*((P.swingT>0)?1:0)) * inversionSlow(P.x,P.y);
  if (P.dashTimer > 0){
    P.dashTimer -= dt;
    P.vx = P.dashDir.x * 900; P.vy = P.dashDir.y * 900;
  } else {
    P.vx = approach(P.vx, mv.x*speed, 2600*dt);
    P.vy = approach(P.vy, mv.y*speed, 2600*dt);
    if (P.skillDash && P.skillDash.t > 0){
      P.skillDash.t -= dt;
      P.vx = Math.cos(P.skillDash.ang)*860;
      P.vy = Math.sin(P.skillDash.ang)*860;
    }
  }
  P.x += P.vx*dt; P.y += P.vy*dt;
  var a = L.arena;
  P.x = clamp(P.x, a.x+P.r, a.x+a.w-P.r);
  P.y = clamp(P.y, a.y+P.r, a.y+a.h-P.r);

  if (P.dashTimer > 0){
    P.trail.push({x:P.x,y:P.y,life:0.26,max:0.26});
    P.dashSndT = (P.dashSndT||0) - dt;
  }
  for (var i=P.trail.length-1;i>=0;i--){ P.trail[i].life -= dt; if (P.trail[i].life<=0) P.trail.splice(i,1); }

  P.iframes = Math.max(0, P.iframes-dt);
  P.lastDashAge = (P.lastDashAge===undefined?99:P.lastDashAge) + dt;
  P.dashCdTimer = Math.max(0, P.dashCdTimer - dt * altarBoost(P.x,P.y));
  P.hurtT = Math.max(0, P.hurtT-dt);
  P.hitFlash = Math.max(0, P.hitFlash-dt*3);
  P.perfectT = Math.max(0, P.perfectT-dt);
  P.dashBuff = Math.max(0, P.dashBuff-dt);
  P.shieldT = Math.max(0, P.shieldT-dt);
  P.slowT = Math.max(0, P.slowT-dt);
  for (var s=0;s<2;s++) P.cd[s] = Math.max(0, P.cd[s] - dt * altarBoost(P.x,P.y));
  if (P.skillDash){ P.skillDash.t -= dt; if (P.skillDash.t<=0) P.skillDash=null; }

  // 조준
  var target = pickTarget();
  if (target){
    var want = Math.atan2(target.y-P.y, target.x-P.x);
    P.facing = angLerp(P.facing, want, 1 - Math.pow(0.0005, dt));
  } else if (mv.x||mv.y){
    P.facing = angLerp(P.facing, Math.atan2(mv.y,mv.x), 1 - Math.pow(0.002, dt));
  }

  // 기본 공격
  P.atkTimer -= dt;
  P.swingT = Math.max(0, P.swingT - dt);
  if (P.atkTimer <= 0 && target && Math.hypot(target.x-P.x, target.y-P.y) <= P.range + target.r){
    P.atkTimer = 1/Math.max(0.2,P.atkSpeed);
    P.swingT = 0.16; P.swingDir = Math.atan2(target.y-P.y, target.x-P.x); P.swingBig = false;
    doBasicAttack(target);
  }
  if (G.comboT > 0){ G.comboT -= dt; if (G.comboT<=0) G.combo=0; }
  // 이동 티칭
  if (!G.hintedMove){
    G.moved = (G.moved||0) + Math.hypot(P.vx,P.vy)*dt;
    if (G.moved > 140){ G.hintedMove = true; }
  }
}
function pickTarget(){
  var best = null, bestScore = 1e9;
  var useMouse = (performance.now() - IN.mouse.last < 2500) && Math.hypot(IN.mouse.x-P.x, IN.mouse.y-P.y) > 40;
  var mAng = Math.atan2(IN.mouse.y-P.y, IN.mouse.x-P.x);
  var list = G.enemies.filter(function(e){ return !e.dead; });
  if (G.boss && !G.boss.dead) list.push(G.boss);
  for (var i=0;i<list.length;i++){
    var e = list[i];
    var d = Math.hypot(e.x-P.x, e.y-P.y);
    if (d > P.range + e.r + 40) continue;
    var score = d;
    if (useMouse){
      var a = Math.atan2(e.y-P.y, e.x-P.x);
      if (Math.abs(angDiff(mAng,a)) > 1.05) continue;
      score = d*0.6;
    }
    if (score < bestScore){ bestScore = score; best = e; }
  }
  return best;
}
function doBasicAttack(target){
  var ang = Math.atan2(target.y-P.y, target.x-P.x);
  addSlash(P.x, P.y, ang, P.range*0.85, 1.5, '#c4b5fd', 0.18);
  snd('slash','slash',55);
  var hits = 0;
  var list = G.enemies.slice();
  if (G.boss && !G.boss.dead) list.push(G.boss);
  for (var i=0;i<list.length;i++){
    var e = list[i];
    if (e.dead) continue;
    var d = Math.hypot(e.x-P.x, e.y-P.y);
    if (d > P.range + e.r) continue;
    var a = Math.atan2(e.y-P.y, e.x-P.x);
    if (Math.abs(angDiff(ang,a)) > 1.0) continue;
    var primary = (e === target);
    hurtEnemy(e, P.atk * (primary?1:0.55), {heavy:false});
    if (primary && e.type && e.type.id === 'warden' && e.state !== 'recover'){
      addFloater(e.x, e.y-e.r-16, '방패', '#c9c2ff', 11, {life:0.5});
    }
    if (P.relics.frost){ e.slowT = Math.max(e.slowT, 1.4); }
    hits++;
  }
  if (hits === 0){ G.combo = 0; }
}

/* ── enemy update ────────────────────────────────────── */
function activeAttackers(){
  var n = 0;
  for (var i=0;i<G.enemies.length;i++){
    var st = G.enemies[i].state;
    if (st === 'tele' || st === 'act' || st === 'dash') n++;
  }
  return n;
}
function canAttack(e){
  if (e.hasToken) return true;
  var cap = G.attackTokens || 2;
  if (activeAttackers() >= cap) return false;
  e.hasToken = true;
  return true;
}
function moveToward(e, tx, ty, dt, mul){
  var dx = tx-e.x, dy = ty-e.y, d = Math.hypot(dx,dy)||1;
  var sp = e.speed * (e.slowT>0?0.45:1) * (e.stunT>0?0:1) * inversionSlow(e.x,e.y) * (mul||1);
  var alt = altarBoost(e.x,e.y) > 1 ? 1.2 : 1;
  e.x += dx/d * sp * alt * dt;
  e.y += dy/d * sp * alt * dt;
  e.facing = Math.atan2(dy,dx);
}
function updateEnemies(dt){
  var a = L.arena;
  for (var i=G.enemies.length-1;i>=0;i--){
    var e = G.enemies[i];
    if (e.dead){ G.enemies.splice(i,1); continue; }
    e.t += dt;
    e.hitT = Math.max(0, e.hitT-dt);
    e.slowT = Math.max(0, e.slowT-dt);
    e.stunT = Math.max(0, e.stunT-dt);
    e.exposeT = Math.max(0, e.exposeT-dt);
    if (e.state !== 'dash'){
      e.vx *= Math.pow(0.02, dt); e.vy *= Math.pow(0.02, dt);
      e.x += e.vx*dt; e.y += e.vy*dt;
    } else {
      e.x += e.vx*dt; e.y += e.vy*dt;
    }
    if (e.state !== 'spawn' && e.stunT <= 0 && e.slowT <= 0) {
      // 상태머신
      var T = e.type;
      var dx = P.x-e.x, dy = P.y-e.y, dist = Math.hypot(dx,dy), ang = Math.atan2(dy,dx);
      if (e.state === 'idle'){
        if (!G.hintedDash && (T.ai === 'charger' || T.ai === 'warden')){}
        if (T.ai === 'charger'){
          if (dist < T.reach && canAttack(e)){ e.state='tele'; e.timer=T.tele; e.teleTotal=T.tele; e.lockT=T.tele*0.55; e.dir={x:dx/dist,y:dy/dist}; }
          else moveToward(e,P.x,P.y,dt);
        } else if (T.ai === 'bomber'){
          if (dist > T.keep+10) moveToward(e,P.x,P.y,dt);
          else if (dist < T.keep-40) moveToward(e,e.x*2-P.x,e.y*2-P.y,dt);
          if (e.t > (e.nextAtk||2.2) && dist < 320 && canAttack(e)){ e.state='tele'; e.timer=T.tele; e.teleTotal=T.tele; e.nextAtk = e.t + 3.3; e.lockT=T.tele*0.7; e.dir={x:P.x,y:P.y}; }
        } else if (T.ai === 'warden'){
          if (dist > 105) moveToward(e,P.x,P.y,dt);
          if (e.t > (e.nextAtk||2.2) && dist < 140 && canAttack(e)){ e.state='tele'; e.timer=T.tele; e.teleTotal=T.tele; e.dir=ang; e.nextAtk = e.t + 3.6; }
        } else {
          moveToward(e,P.x,P.y,dt);
          if (dist < T.swipeRange + 12 && e.t > (e.nextAtk||1.8) && canAttack(e)){ e.state='tele'; e.timer=T.tele; e.teleTotal=T.tele; e.dir=ang; e.nextAtk = e.t + 2.4; }
          if (e.regenT === undefined) e.regenT = 0;
          e.regenT += dt;
          if (e.regenT > T.regenEvery){ e.regenT = 0; if (e.state!=='recover') e.hp = Math.min(e.maxHp, e.hp + T.regen*(1+G.stageIdx*0.2)); }
        }
        if (!e.hasToken && dist < 120){ moveToward(e, e.x*2-P.x, e.y*2-P.y, dt); }
      } else if (e.state === 'tele'){
        e.timer -= dt;
        if (T.ai === 'charger'){ e.lockT -= dt; if (e.lockT>0){ e.dir={x:dx/(dist||1),y:dy/(dist||1)}; e.facing = Math.atan2(e.dir.y,e.dir.x); } }
        if (T.ai === 'bomber'){ e.lockT -= dt; if (e.lockT>0){ e.dir={x:P.x,y:P.y}; } e.facing = Math.atan2(P.y-e.y,P.x-e.x); }
        if (T.ai === 'warden' || T.ai === 'brawler'){ e.facing = angLerp(e.facing, ang, 0.2); }
        if (!G.hintedDash && G.stageIdx === 0 && G.wave === 0){ G.hintedDash = true; tip('빨간 예고 → 회피(⟫)로 흘려라', 3.6); }
        if (e.timer <= 0){
          if (T.ai === 'charger'){
            e.state='dash'; e.timer = T.dashDist/T.dashSpeed; e.hasHit = false;
            e.vx = e.dir.x*T.dashSpeed; e.vy = e.dir.y*T.dashSpeed;
            snd('dash','eDash',80);
            addParticles(e.x,e.y,5,T.color,{spMax:120});
          } else if (T.ai === 'bomber'){
            e.state='recover'; e.timer = T.recover;
            G.shots.push({ x:e.x, y:e.y+6, tx:e.dir.x, ty:e.dir.y, x0:e.x, y0:e.y,
              t:0, dur: Math.hypot(e.dir.x-e.x,e.dir.y-e.y)/T.projSpeed, blast:T.blast, dmg:e.atk, color:T.color });
            snd('slash','shoot',90);
          } else if (T.ai === 'warden'){
            e.state='act'; e.timer = 0.16; e.hasHit = false;
            addRing(e.x,e.y, 20, T.coneRange, T.color, 0.28, 6);
            snd('hit','warden',120);
          } else {
            e.state='act'; e.timer = 0.18; e.hasHit = false;
            snd('slash','swipe',90);
          }
        }
      } else if (e.state === 'dash'){
        e.timer -= dt;
        if (!e.hasHit && Math.hypot(P.x-e.x,P.y-e.y) < e.r + P.r + 4){
          e.hasHit = true; hurtPlayer(e.atk, e);
        }
        if (e.timer <= 0){ e.state='recover'; e.timer = T.recover; e.exposeT = T.recover; e.hasToken=false; }
      } else if (e.state === 'act'){
        e.timer -= dt;
        if (!e.hasHit){
          e.hasHit = true;
          if (T.ai === 'warden'){
            var pd = Math.hypot(P.x-e.x,P.y-e.y);
            if (pd < T.coneRange + P.r && Math.abs(angDiff(e.facing, Math.atan2(P.y-e.y,P.x-e.x))) < T.cone*Math.PI/360){ hurtPlayer(e.atk, e); }
          } else {
            if (Math.hypot(P.x-e.x,P.y-e.y) < T.swipeRange + P.r){ hurtPlayer(e.atk, e); }
            addSlash(e.x,e.y,e.facing,T.swipeRange,1.4,e.type.color2,0.2);
          }
        }
        if (e.timer <= 0){ e.state='recover'; e.timer = T.recover; e.exposeT = T.recover; e.hasToken=false; }
      } else if (e.state === 'recover'){
        e.timer -= dt;
        if (e.timer <= 0) e.state='idle';
      }
    }
    if (e.state === 'spawn'){ e.spawnT -= dt; if (e.spawnT<=0) e.state='idle'; }
    // 충돌 분리
    for (var j=0;j<G.enemies.length;j++){
      if (j===i) continue;
      var o = G.enemies[j];
      var ddx = e.x-o.x, ddy = e.y-o.y, dd = Math.hypot(ddx,ddy);
      var min = e.r + o.r;
      if (dd > 0.001 && dd < min){
        var push = (min-dd)/2;
        e.x += ddx/dd*push; e.y += ddy/dd*push;
      }
    }
    e.x = clamp(e.x, a.x+e.r, a.x+a.w-e.r);
    e.y = clamp(e.y, a.y+e.r, a.y+a.h-e.r);
  }
}

/* ── boss update ─────────────────────────────────────── */
function updateBoss(dt){
  var b = G.boss;
  if (!b || b.dead) return;
  b.t += dt;
  b.hitT = Math.max(0, b.hitT-dt);
  b.slowT = Math.max(0, (b.slowT||0)-dt);
  b.exposeT = 0;
  var ratio = b.hp/b.maxHp;
  var ph = ratio > 0.66 ? 0 : (ratio > 0.34 ? 1 : 2);
  if (ph !== b.phase){ b.phase = ph; bossPhaseShift(b); }

  if (b.breakT > 0){
    b.breakT -= dt; b.def = 0;
    if (b.breakT <= 0){ b.state='idle'; b.timer=0.6; b.def = D.BOSS.def; }
    return;
  }
  b.def = D.BOSS.def * (b.phase===2?1.2:1);
  var dx = P.x-b.x, dy = P.y-b.y, dist = Math.hypot(dx,dy);
  var cfg = D.BOSS.phases[b.phase];
  var spd = b.speed * (b.slowT>0?0.5:1) * inversionSlow(b.x,b.y);

  if (b.state === 'enter'){
    b.timer -= dt;
    if (b.timer <= 0) { b.state='idle'; b.timer = 0.8; }
  } else if (b.state === 'idle'){
    b.facing = angLerp(b.facing, Math.atan2(dy,dx), 0.08);
    if (dist > 150){ b.x += dx/dist*spd*dt; b.y += dy/dist*spd*dt; }
    b.timer -= dt;
    if (b.timer <= 0){
      b.state='tele'; b.castN++; b.lockAim = false;
      if (b.phase === 0){ b.timer = cfg.tele; b.teleTotal = cfg.tele; b.hits = 0; b.dir = {x:dx/dist,y:dy/dist}; }
      else if (b.phase === 1){
        b.timer = cfg.tele; b.teleTotal = cfg.tele;
        b.zones = [];
        for (var i=0;i<cfg.count;i++){
          var ang0 = rnd(0,TAU), rr = i===0?0:rnd(50,110);
          b.zones.push({ x: clamp(P.x + Math.cos(ang0)*rr, L.arena.x+40, L.arena.x+L.arena.w-40),
                         y: clamp(P.y + Math.sin(ang0)*rr, L.arena.y+40, L.arena.y+L.arena.h-40) });
        }
      } else {
        b.timer = cfg.tele; b.teleTotal = cfg.tele; b.dir = {x:dx/(dist||1),y:dy/(dist||1)};
      }
    }
  } else if (b.state === 'tele'){
    b.timer -= dt;
    if (b.phase === 0){
      if (!b.lockAim){
        b.dir = {x:dx/(dist||1), y:dy/(dist||1)};
        b.facing = Math.atan2(b.dir.y,b.dir.x);
      }
    } else if (b.phase === 2){
      if (b.timer > 0.25){ b.dir = {x:dx/(dist||1), y:dy/(dist||1)}; }
      b.facing = Math.atan2(b.dir.y,b.dir.x);
    }
    if (b.timer <= 0){
      if (b.phase === 0){ b.state='act'; b.timer = 0.12; b.hits=0; b.hitDone=false; }
      else if (b.phase === 1){
        b.state='act'; b.timer=0.1;
        b.zones.forEach(function(z){
          addRing(z.x,z.y,10,cfg.blast, '#ff5f7a', 0.4, 5);
          addParticles(z.x,z.y,16,'#ff8b9e',{spMax:280,r:4});
          if (Math.hypot(P.x-z.x,P.y-z.y) < cfg.blast+P.r) hurtPlayer(cfg.dmg, b);
        });
        G.shake = Math.max(G.shake,10); snd('hit','boom',150);
      } else { b.state='beam'; b.timer = cfg.active; b.hitT2 = 0; }
    }
  } else if (b.state === 'act'){
    b.timer -= dt;
    if (b.phase === 0){
      if (!b.hitDone){
        b.hitDone = true; b.hits++;
        addSlash(b.x,b.y,b.facing,cfg.range,2.2,'#ff8b9e',0.22);
        var pd = Math.hypot(P.x-b.x,P.y-b.y);
        if (pd < cfg.range+P.r && Math.abs(angDiff(b.facing, Math.atan2(P.y-b.y,P.x-b.x))) < cfg.arc*Math.PI/360) hurtPlayer(cfg.dmg, b);
        G.shake = Math.max(G.shake,5); snd('slash','bossSlash',70);
      }
      if (b.timer <= 0){
        if (b.hits < cfg.hits){ b.state='tele'; b.timer = cfg.gap; b.teleTotal = cfg.gap; b.hitDone=false; b.lockAim = true; }
        else { b.state='recover'; b.timer = cfg.expose; b.exposeT = cfg.expose; }
      }
    } else {
      if (b.timer <= 0){ b.state='idle'; b.timer = 0.7; }
    }
  } else if (b.state === 'beam'){
    b.timer -= dt;
    var cfg2 = D.BOSS.phases[2];
    var bx = b.x, by = b.y, ex = bx + b.dir.x*cfg2.beamLen, ey = by + b.dir.y*cfg2.beamLen;
    // 플레이어-선 거리
    var t2 = ((P.x-bx)*b.dir.x + (P.y-by)*b.dir.y);
    t2 = clamp(t2, 0, cfg2.beamLen);
    var px = bx+b.dir.x*t2, py = by+b.dir.y*t2;
    if (Math.hypot(P.x-px,P.y-py) < cfg2.beamWidth*0.5 + P.r*0.8){
      b.hitT2 = (b.hitT2||0) - dt;
      if (b.hitT2 <= 0){ b.hitT2 = 0.35; hurtPlayer(cfg2.dmg*0.45, b); }
    }
    addParticles(px,py,1,'#ff8b9e',{spMax:60,r:2});
    if (b.timer <= 0){
      b.state='idle'; b.timer = 0.8;
      if (b.castN % 2 === 0){ b.state='recover'; b.timer = cfg2.expose; b.exposeT = cfg2.expose; }
    }
  } else if (b.state === 'recover'){
    b.timer -= dt;
    if (b.timer <= 0){ b.state='idle'; b.timer = b.phase===2 ? 0.5 : 0.9; }
  }
  b.x = clamp(b.x, L.arena.x+b.r, L.arena.x+L.arena.w-b.r);
  b.y = clamp(b.y, L.arena.y+b.r, L.arena.y+L.arena.h-b.r);
}
function bossPhaseShift(b){
  for (var i=0;i<4;i++){
    var a = rnd(0,TAU);
    G.orbs.push({ x:b.x+Math.cos(a)*(b.r+10), y:b.y+Math.sin(a)*(b.r+10), vx:Math.cos(a)*90, vy:Math.sin(a)*90, r:5.5, life:9, val:9, t:0 });
  }
  G.flash = 0.4; G.flashColor = '255,120,160'; G.shake = 12;
  b.state='idle'; b.timer=0.9; b.breakGauge = Math.max(0, b.breakGauge-20);
  var CALLS_PH = ['기억이 폭풍으로 깨어난다', '마지막 기억이 붕괴한다'];
  addFloater(b.x, b.y-80, CALLS_PH[Math.max(0,b.phase-1)] || D.BOSS.phases[b.phase].name, '#ffb3c0', 19, {life:1.6, vy:-20});
  addFloater(b.x, b.y-58, D.BOSS.phases[b.phase].name, '#8a7fb0', 11, {life:1.4, vy:-14});
  addRing(b.x,b.y,b.r,b.r+160,'#ff5f7a',0.8,6);
  snd('bossRoar','bossRoar2',1200);
}

/* ── projectiles / orbs ──────────────────────────────── */
function updateShots(dt){
  for (var i=G.shots.length-1;i>=0;i--){
    var s = G.shots[i];
    s.t += dt;
    var k = clamp(s.t / Math.max(0.01,s.dur), 0, 1);
    s.x = lerp(s.x0, s.tx, k); s.y = lerp(s.y0, s.ty, k);
    if (k >= 1){
      addRing(s.tx,s.ty,10,s.blast,s.color,0.4,5);
      addParticles(s.tx,s.ty,18,s.color,{spMax:280,r:4});
      if (Math.hypot(P.x-s.tx,P.y-s.ty) < s.blast+P.r) hurtPlayer(s.dmg, s);
      snd('hit','boom',120); G.shake = Math.max(G.shake,6);
      G.shots.splice(i,1);
    }
  }
}
function updateOrbs(dt){
  var magnet = 175 * (P.relics.compass?1.7:1);
  for (var i=G.orbs.length-1;i>=0;i--){
    var o = G.orbs[i];
    o.t += dt; o.life -= dt;
    var dx = P.x-o.x, dy = P.y-o.y, d = Math.hypot(dx,dy)||1;
    if (d < magnet){
      var pull = lerp(180, 900, 1 - d/magnet);
      o.vx += dx/d*pull*dt*2.2; o.vy += dy/d*pull*dt*2.2;
    }
    o.vx *= Math.pow(0.15, dt); o.vy *= Math.pow(0.15, dt);
    o.x += o.vx*dt; o.y += o.vy*dt;
    if (d < 16 + (P.relics.compass?6:0)){
      var v = o.val * P.gaugeMul * (P.relics.compass?1.1:1);
      var before = P.gauge;
      P.gauge = Math.min(100, P.gauge + v);
      if (!G.hintedDevour && before < 30 && P.gauge >= 30){ G.hintedDevour = true; tip('포식 준비 — ◉를 눌러 터뜨린다', 3.4); }
      addParticles(o.x,o.y,4,'#7dd3fc',{spMax:110,r:2});
      snd('absorb','absorb',55);
      G.orbs.splice(i,1); continue;
    }
    if (o.life <= 0) G.orbs.splice(i,1);
  }
}

/* ── waves / progression ─────────────────────────────── */
function updateWave(dt){
  if (G.waveState === 'spawning'){
    G.spawnTimer -= dt;
    var maxAlive = 4 + Math.min(2, G.stageIdx);
    if (G.spawnTimer <= 0 && G.spawnQueue.length && G.enemies.length < maxAlive){
      var s = G.spawnQueue.shift();
      spawnEnemy(s.type, {hpMul:s.hpMul, atkMul:s.atkMul, elite:s.elite});
      G.spawnTimer = 0.42;
    }
    if (!G.spawnQueue.length) G.waveState = 'fighting';
  } else if (G.waveState === 'fighting'){
    if (!G.enemies.length){
      G.waveState = 'cleared'; G.waveTimer = 1.1;
      if (P.hp < P.maxHp*0.98){ healPlayer(P.maxHp*0.16, true); }
    }
  } else if (G.waveState === 'cleared'){
    G.waveTimer -= dt;
    if (G.waveTimer <= 0){
      G.waveState = 'idle';
      if (G.wave < 3){ openReward(); }
      else { stageClear(); }
    }
  } else if (G.waveState === 'boss'){
    if (G.boss && G.boss.dead){ G.waveState='cleared'; G.waveTimer=1.4; }
  }
}
function openReward(){
  G.state = 'card';
  var pool = [];
  // 유물
  var relicsLeft = D.RELICS.filter(function(r){ return !P.relics[r.id]; });
  if (relicsLeft.length) pool.push({ kind:'relic', relic: pick(relicsLeft) });
  // 스킬
  var freeSlot = P.skills.indexOf(null);
  var ownedSkills = P.skills.filter(Boolean);
  if (freeSlot >= 0){
    var avail = Object.keys(D.SKILLS).filter(function(k){ return P.skills.indexOf(k) < 0; });
    if (avail.length) pool.push({ kind:'skill', skill: avail[Math.floor(Math.random()*avail.length)] });
  } else if (ownedSkills.length){
    pool.push({ kind:'skillup', skill: pick(ownedSkills) });
  }
  // 강화
  pool.push({ kind:'upgrade', up: pick(D.UPGRADES) });
  // 3장 채우기
  while (pool.length < 3){
    var r2 = D.RELICS.filter(function(r){ return !P.relics[r.id] && !pool.some(function(p){ return p.relic && p.relic.id===r.id; }); });
    if (r2.length) pool.push({ kind:'relic', relic: pick(r2) });
    else { var u = pick(D.UPGRADES); pool.push({ kind:'upgrade', up:u }); }
  }
  pool = pool.slice(0,3);
  pool.sort(function(){ return Math.random()-0.5; });
  var cards = pool.map(function(p){
    if (p.kind === 'relic'){
      return { icon:p.relic.icon, name:p.relic.name, tag:'유물', rarity:p.relic.r, desc:p.relic.desc,
        pick:function(){ takeRelic(p.relic); } };
    }
    if (p.kind === 'skill' || p.kind === 'skillup'){
      var sk = D.SKILLS[p.skill];
      var isUp = p.kind === 'skillup';
      return { icon:sk.icon, name:sk.name, tag:isUp?'각인 강화':'각인', rarity:'skill',
        desc:(isUp?'피해 +18%, 재사용 대기 -6%. ':'') + sk.desc + ' (재사용 '+sk.cd+'초)',
        pick:function(){ takeSkill(p.skill, isUp); } };
    }
    return { icon:p.up.icon, name:p.up.name, tag:'단련', rarity:'normal', desc:p.up.desc,
      pick:function(){ p.up.apply(P); } };
  });
  showCards({
    kicker:'WAVE '+(G.wave+1)+' CLEAR',
    title:'잔향을 고른다',
    sub:'쓰러진 것들의 마지막 행동이 손끝에 맴돈다.',
    cards:cards,
    onDone:function(){ G.state='battle'; startWave(G.wave+1); }
  });
}
function takeRelic(r){ P.relics[r.id] = true; G.stats.relics.push(r.id); applyRelic(r.id); }
function applyRelic(id){
  if (id==='eye') P.crit += 0.09;
  if (id==='heart') P.dashCd *= 0.82;
  if (id==='vein'){ P.maxHp += 26; P.hp += 26; }
  if (id==='resonant') P.devourMul *= 1.25;
  if (id==='compass') P.gaugeMul *= 1.1;
  if (id==='frost') P.crit += 0.0;
  if (id==='needle') P.perfectWindow += 0.07;
  if (id==='ring') P.gaugeMul *= 1.3;
  if (id==='pulse') P.atkSpeed *= 1.14;
  if (id==='claw') P.atk *= 1.12;
  if (id==='trail') P.speed *= 1.12;
  if (id==='shatter') P.skillCdMul *= 0.82;
  if (id==='verse') P.healMul *= 1.35;
}
function takeSkill(id, isUp){
  var slot = P.skills.indexOf(null);
  if (slot >= 0 && !isUp){ P.skills[slot] = id; P.cd[slot] = 0; G.stats.skills.push(id); }
  else {
    var idx = Math.max(0, P.skills.indexOf(id));
    P.cd[idx] = Math.max(0, P.cd[idx]*0.94);
    P.skillPower = (P.skillPower||1) * 1.18;
  }
}
function stageClear(){
  G.state = 'card';
  var st = D.STAGES[G.stageIdx];
  if (G.stageIdx >= 2){ victory(); return; }
  var next = D.STAGES[G.stageIdx+1];
  if (G.stageIdx === 0){
    var jobs = D.JOBS.map(function(j){
      return { icon:j.icon, name:j.name, tag:'허상진화', rarity:'legend', desc:j.desc,
        pick:function(){ j.apply(P); G.stats.job = j.id; } };
    });
    showCards({
      kicker:'STAGE 1 CLEAR', title:'허상진화',
      sub:'숲에 남은 잔향을 삼켰다. 첫 번째 잔향이 네 형태를 바꾼다.',
      cards:jobs,
      onDone:function(){
        G.flash = 0.5; G.flashColor='200,160,255';
        addRing(P.x,P.y,20,180,'#c4b5fd',0.9,6);
        snd('levelup','evolve',600);
        G.stageIdx++; G.wave=0; buildStageDecor(); G.state='battle';
        startIntro(function(){ startWave(0); });
      }
    });
  } else {
    showCards({
      kicker:'STAGE 2 CLEAR', title:'심연이 열린다',
      sub:'침묵 속 공명이 깨어났다. 바닥에 닿았다. 여기서 죽은 것은 아무도 기억하지 못한다.',
      cards:[{ icon:'▼', name:'무명의 심연으로', tag:'진행', rarity:'normal',
        desc:'최종 스테이지. 모든 적이 나온다.', pick:function(){} }],
      onDone:function(){
        G.stageIdx++; G.wave=0; buildStageDecor(); G.state='battle';
        startIntro(function(){ startWave(0); });
      }
    });
  }
}
function victory(){
  G.state = 'over';
  if (window.SFX) window.SFX.stopAmbience();
  saveBest(true);
  document.getElementById('overKicker').textContent = 'THE ECHO ENDS';
  document.getElementById('overTitle').textContent = '마지막 잔향까지 삼켰다.';
  document.getElementById('overSub').textContent = '이제 너의 기억이 세계를 이룬다.';
  renderStats();
  showScreen('scr-over');
}
function die(){
  P.alive = false; P.hp = 0;
  G.state = 'over';
  snd('die','die',400);
  G.flash = 0.8; G.flashColor = '120,40,70'; G.shake = 16;
  G.timeScale = 0.3; G.slowT = 1.0;
  if (window.SFX) window.SFX.stopAmbience();
  saveBest(false);
  document.getElementById('overKicker').textContent = 'THE ECHO BREAKS';
  document.getElementById('overTitle').textContent = '잔향이 끊겼다';
  document.getElementById('overSub').textContent = '네 마지막 행동도 누군가 삼키겠지.';
  renderStats();
  showScreen('scr-over');
}
function renderStats(){
  var st = D.STAGES[G.stageIdx];
  var t = Math.floor(G.runTime);
  var mm = Math.floor(t/60), ss = ('0'+(t%60)).slice(-2);
  var rows = [
    ['도달', 'STAGE '+st.id+' · '+(G.wave>=3?'보스':('WAVE '+(G.wave+1)))],
    ['생존 시간', mm+':'+ss],
    ['쓰러뜨린 수', G.kills + '체'],
    ['최대 콤보', G.bestCombo],
    ['레벨', 'Lv.'+G.level],
    ['완벽한 회피', G.stats.perfects + '회'],
    ['포식', G.stats.devours + '회'],
    ['유물', G.stats.relics.length + '개']
  ];
  var html = '';
  rows.forEach(function(r){
    html += '<div class="stat"><div class="k">'+r[0]+'</div><div class="v">'+r[1]+'</div></div>';
  });
  document.getElementById('overStats').innerHTML = html;
}
function saveBest(cleared){
  try{
    var raw = localStorage.getItem('echoRecord');
    var rec = raw ? JSON.parse(raw) : {bestStage:0, clears:0, runs:0, bestKills:0};
    rec.runs = (rec.runs||0) + 1;
    rec.bestStage = Math.max(rec.bestStage||0, D.STAGES[G.stageIdx].id);
    rec.bestKills = Math.max(rec.bestKills||0, G.kills);
    if (cleared) rec.clears = (rec.clears||0) + 1;
    localStorage.setItem('echoRecord', JSON.stringify(rec));
  }catch(e){}
}
function loadBest(){
  var el = document.getElementById('bestLine');
  try{
    var raw = localStorage.getItem('echoRecord');
    if (!raw){ el.textContent = '첫 사냥 · 기록 없음'; return; }
    var rec = JSON.parse(raw);
    el.textContent = '최고 STAGE ' + (rec.bestStage||1) + ' · 클리어 ' + (rec.clears||0) + '회 · 최다 ' + (rec.bestKills||0) + '체';
  }catch(e){ el.textContent=''; }
}

/* ── cards / screens ─────────────────────────────────── */
var screenIds = ['scr-title','scr-card','scr-pause','scr-over'];
function hideScreens(){ screenIds.forEach(function(id){ document.getElementById(id).classList.remove('show'); }); }
function showScreen(id){ hideScreens(); document.getElementById(id).classList.add('show'); }
var cardDismiss = null;
function showCards(cfg){
  document.getElementById('cardKicker').textContent = cfg.kicker || '';
  document.getElementById('cardTitle').textContent = cfg.title || '';
  document.getElementById('cardSub').textContent = cfg.sub || '';
  var list = document.getElementById('cardList');
  list.innerHTML = '';
  document.getElementById('cardHint').textContent = cfg.hint || '하나를 고르면 다음으로 넘어간다.';
  cfg.cards.forEach(function(c){
    var b = document.createElement('button');
    b.className = 'card';
    b.setAttribute('data-r', c.rarity || 'normal');
    b.innerHTML = '<div class="ico">'+(c.icon||'✦')+'</div>'+
      '<div class="body"><div class="name">'+c.name+'<span class="tag">'+(c.tag||'')+'</span></div>'+
      '<div class="desc">'+(c.desc||'')+'</div></div>';
    b.addEventListener('click', function(){
      if (window.SFX) window.SFX.ui();
      try{ c.pick && c.pick(); }catch(e){}
      hideScreens();
      cardDismiss = null;
      if (cfg.onDone) cfg.onDone();
    });
    list.appendChild(b);
  });
  showScreen('scr-card');
}
function flushCards(){
  if (G.state !== 'battle' && G.state !== 'card') return;
  if (!G.cardQueue.length) return;
  if (G.state === 'card') return; // 이미 카드 표시 중
  var q = G.cardQueue.shift();
  G.state = 'card';
  if (q.kind === 'levelup'){
    var ups = D.UPGRADES.slice().sort(function(){ return Math.random()-0.5; }).slice(0,3);
    showCards({
      kicker:'LEVEL '+G.level, title:'단련',
      sub:'잔향이 몸을 조금씩 바꾼다. 한 가지만.',
      cards: ups.map(function(u){
        return { icon:u.icon, name:u.name, tag:'단련', rarity:'normal', desc:u.desc,
          pick:function(){ u.apply(P); } };
      }),
      onDone:function(){
        if (G.cardQueue.length){ G.state='battle'; flushCards(); }
        else G.state='battle';
      }
    });
  }
}
function showBanner(title, sub, line, dur, cb){
  G.state = 'battle';
  G.banner = { title:title, sub:sub, line:line, t:dur, max:dur, big:true, onEnd:cb };
  G.bannerHold = true;
}
function pauseGame(){
  if (G.state !== 'battle') return;
  G.state = 'pause'; showScreen('scr-pause');
}
function resumeGame(){
  if (G.state !== 'pause') return;
  hideScreens(); G.state = 'battle';
}

/* ── update ──────────────────────────────────────────── */
function update(dtReal){
  G.realT += dtReal;
  // 화면 효과는 실시간
  if (G.slowT > 0){ G.slowT -= dtReal; if (G.slowT <= 0) G.timeScale = 1; else G.timeScale = lerp(G.timeScale, 0.35, dtReal*8); }
  else G.timeScale = approach(G.timeScale, 1, dtReal*6);
  G.flash = Math.max(0, G.flash - dtReal*2.6);
  G.shake = Math.max(0, G.shake - dtReal*28);
  G.shakeX = rnd(-1,1)*G.shake; G.shakeY = rnd(-1,1)*G.shake;

  // floaters / particles 는 히트스톱 중에도 약하게
  var dtFx = G.hitstop > 0 ? dtReal*0.25 : dtReal * (G.state==='battle'?1:0.3);
  updateFx(dtFx);

  if (G.banner){
    G.banner.t -= dtReal;
    if (G.banner.t <= 0){
      var cb = G.banner.onEnd; G.banner = null;
      if (cb) cb();
    }
  }
  if (G.state !== 'battle') return;
  if (G.banner && G.banner.onEnd) return; // 인트로 중에는 월드 정지

  if (G.hitstop > 0){ G.hitstop -= dtReal; return; }
  var dt = dtReal * G.timeScale;
  G.runTime += dtReal;
  G.t += dt;

  updatePlayer(dt);
  updateEnemies(dt);
  updateBoss(dt);
  updateShots(dt);
  updateOrbs(dt);
  updateZones(dt);
  updateWave(dt);
  if (G.comboT > 0){ G.comboT -= dt; if (G.comboT<=0) G.combo=0; }
}
function updateFx(dt){
  for (var i=G.parts.length-1;i>=0;i--){
    var p = G.parts[i];
    p.life -= dt;
    p.x += p.vx*dt; p.y += p.vy*dt;
    p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt);
    if (p.life <= 0) G.parts.splice(i,1);
  }
  for (var j=G.floats.length-1;j>=0;j--){
    var f = G.floats[j];
    f.life -= dt; f.y += f.vy*dt; f.vy += 90*dt;
    if (f.life <= 0) G.floats.splice(j,1);
  }
  for (var k=G.rings.length-1;k>=0;k--){
    var r = G.rings[k]; r.life -= dt;
    if (r.life <= 0) G.rings.splice(k,1);
  }
  for (var s=G.slashes.length-1;s>=0;s--){
    var sl = G.slashes[s]; sl.life -= dt;
    if (sl.life <= 0) G.slashes.splice(s,1);
  }
  for (var t=G.tips.length-1;t>=0;t--){
    G.tips[t].t -= dt;
    if (G.tips[t].t <= 0) G.tips.splice(t,1);
  }
}

/* ── render ──────────────────────────────────────────── */
function render(){
  var w = V.w, h = V.h;
  ctx.setTransform(V.dpr,0,0,V.dpr,0,0);
  ctx.clearRect(0,0,w,h);
  drawBackground();
  ctx.save();
  ctx.translate(G.shakeX, G.shakeY);
  if (G.state==='battle' || G.state==='card' || G.state==='pause' || G.state==='over'){
    drawZones();
    drawSlashes();
    drawOrbs();
    drawEnemies();
    drawShots();
    drawBoss();
    drawPlayer();
    drawParticles();
    drawFloaters();
    drawRings();
  }
  ctx.restore();
  if (G.state==='battle' || G.state==='card' || G.state==='pause'){
    drawHUD();
    drawControls();
    drawTips();
  }
  if (G.banner) drawBanner();
  if (G.flash > 0){
    ctx.fillStyle = 'rgba('+G.flashColor+','+(G.flash*0.5)+')';
    ctx.fillRect(0,0,w,h);
  }
  drawVignette();
}

function drawBackground(){
  var st = D.STAGES[Math.min(G.stageIdx,2)];
  var g = ctx.createLinearGradient(0,0,0,V.h);
  g.addColorStop(0, st.tint2); g.addColorStop(0.5, st.tint); g.addColorStop(1, '#05070d');
  ctx.fillStyle = g; ctx.fillRect(0,0,V.w,V.h);

  // 원경 실루엣
  if (G.seedBgs){
    var a = L.arena;
    ctx.save();
    ctx.beginPath(); roundRect(ctx, a.x, a.y, a.w, a.h, 18); ctx.clip();
    for (var i=0;i<G.seedBgs.shapes.length;i++){
      var s = G.seedBgs.shapes[i];
      var x = a.x + s.x*a.w + Math.sin(G.realT*0.2*s.sp + i)*6;
      var y = a.y + s.y*a.h;
      ctx.globalAlpha = 0.10 + 0.08*s.s;
      ctx.fillStyle = G.seedBgs.accent;
      if (s.k === 0){
        ctx.beginPath(); ctx.moveTo(x, y-90*s.s); ctx.lineTo(x+14*s.s, y); ctx.lineTo(x-14*s.s, y); ctx.closePath(); ctx.fill();
      } else if (s.k === 1){
        ctx.beginPath(); ctx.arc(x, y, 26*s.s, 0, TAU); ctx.fill();
      } else {
        ctx.save(); ctx.translate(x,y); ctx.rotate(s.rot + G.realT*0.05*s.sp);
        ctx.fillRect(-4*s.s, -34*s.s, 8*s.s, 68*s.s); ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  // 바닥
  var a2 = L.arena;
  ctx.save();
  ctx.beginPath(); roundRect(ctx, a2.x, a2.y, a2.w, a2.h, 18); ctx.clip();
  var rg = ctx.createRadialGradient(a2.x+a2.w/2, a2.y+a2.h*0.55, 20, a2.x+a2.w/2, a2.y+a2.h*0.55, Math.max(a2.w,a2.h)*0.75);
  rg.addColorStop(0, 'rgba(140,120,220,0.09)');
  rg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = rg; ctx.fillRect(a2.x,a2.y,a2.w,a2.h);
  // 바닥 격자
  ctx.strokeStyle = 'rgba(180,170,255,0.06)'; ctx.lineWidth = 1;
  for (var gx=0; gx<a2.w; gx+=44){ ctx.beginPath(); ctx.moveTo(a2.x+gx, a2.y); ctx.lineTo(a2.x+gx, a2.y+a2.h); ctx.stroke(); }
  for (var gy=0; gy<a2.h; gy+=44){ ctx.beginPath(); ctx.moveTo(a2.x, a2.y+gy); ctx.lineTo(a2.x+a2.w, a2.y+gy); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(170,160,255,0.16)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); roundRect(ctx, a2.x, a2.y, a2.w, a2.h, 18); ctx.stroke();
}

function drawZones(){
  for (var i=0;i<G.zones.length;i++){
    var z = G.zones[i];
    var k = clamp(z.life/z.maxLife, 0, 1);
    var pulse = 0.5 + 0.5*Math.sin(G.t*4 + i);
    ctx.save();
    if (z.kind === 'rift'){
      ctx.globalAlpha = 0.30 + 0.18*pulse;
      var g = ctx.createRadialGradient(z.x,z.y,4,z.x,z.y,z.r);
      g.addColorStop(0,'rgba(255,90,110,0.55)'); g.addColorStop(1,'rgba(255,90,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(z.x,z.y,z.r,0,TAU); ctx.fill();
      ctx.globalAlpha = 0.8; ctx.strokeStyle = '#ff5f7a'; ctx.lineWidth = 2;
      ctx.setLineDash([7,9]); ctx.lineDashOffset = -G.t*26;
      ctx.beginPath(); ctx.arc(z.x,z.y,z.r*0.92,0,TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,190,200,.75)'; ctx.font = '600 10px '+FONT;
      ctx.textAlign='center'; ctx.fillText('잔향 균열', z.x, z.y+3);
    } else if (z.kind === 'altar'){
      ctx.globalAlpha = 0.22 + 0.12*pulse;
      var g2 = ctx.createRadialGradient(z.x,z.y,4,z.x,z.y,z.r);
      g2.addColorStop(0,'rgba(167,139,250,0.65)'); g2.addColorStop(1,'rgba(167,139,250,0)');
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(z.x,z.y,z.r,0,TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(z.x,z.y,z.r*0.9,0,TAU); ctx.stroke();
      // 룬
      ctx.save(); ctx.translate(z.x,z.y); ctx.rotate(G.t*0.5);
      ctx.strokeStyle='rgba(210,190,255,.8)'; ctx.lineWidth=2;
      for (var r=0;r<4;r++){ ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(0,14); ctx.stroke(); ctx.rotate(Math.PI/2); }
      ctx.restore();
    } else {
      ctx.globalAlpha = 0.20 + 0.12*pulse;
      ctx.fillStyle = 'rgba(244,114,182,0.5)';
      ctx.beginPath(); ctx.arc(z.x,z.y,z.r,0,TAU); ctx.fill();
      ctx.globalAlpha = 0.85; ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 2;
      ctx.setLineDash([12,10]); ctx.lineDashOffset = G.t*22;
      ctx.beginPath(); ctx.arc(z.x,z.y,z.r,0,TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle='rgba(255,220,240,.7)'; ctx.font='600 10px '+FONT; ctx.textAlign='center';
      ctx.fillText('역전', z.x, z.y+3);
    }
    ctx.restore();
  }
}

function drawPlayer(){
  if (!P || !P.alive) return;
  // 잔상
  for (var i=0;i<P.trail.length;i++){
    var tr = P.trail[i], k = tr.life/tr.max;
    ctx.globalAlpha = k*0.32;
    ctx.fillStyle = '#a5b4fc';
    ctx.beginPath(); ctx.arc(tr.x, tr.y, P.r*0.9*k+3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(P.x, P.y+P.r*0.85, P.r*0.95, P.r*0.42, 0, 0, TAU); ctx.fill();

  // 역장
  if (P.shieldT > 0){
    ctx.strokeStyle = 'rgba(138,180,255,'+(0.55+0.3*Math.sin(G.t*10))+')';
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(P.x,P.y,P.r+11,0,TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(138,180,255,.10)'; ctx.fill();
  }
  // 코어 글로우
  var glow = ctx.createRadialGradient(P.x,P.y,2,P.x,P.y,40);
  glow.addColorStop(0,'rgba(160,200,255,.42)'); glow.addColorStop(0.5,'rgba(150,120,255,.14)');
  glow.addColorStop(1,'rgba(150,120,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(P.x,P.y,40,0,TAU); ctx.fill();

  if (P.iframes > 0){ ctx.globalAlpha = 0.55 + 0.45*Math.sin(G.t*40); }
  // 몸
  ctx.save(); ctx.translate(P.x,P.y);
  ctx.rotate(P.facing);
  var bodyG = ctx.createLinearGradient(-P.r, -P.r, P.r, P.r);
  bodyG.addColorStop(0, P.hitFlash>0 ? '#ffffff' : '#e6dcff');
  bodyG.addColorStop(0.55, P.hitFlash>0 ? '#ffffff' : '#9b7dff');
  bodyG.addColorStop(1, P.hitFlash>0 ? '#ffffff' : '#4b2fa8');
  ctx.fillStyle = bodyG;
  ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(P.r*1.35, 0);
  ctx.quadraticCurveTo(P.r*0.2, P.r*1.12, -P.r*1.0, P.r*0.6);
  ctx.quadraticCurveTo(-P.r*0.55, 0, -P.r*1.0, -P.r*0.6);
  ctx.quadraticCurveTo(P.r*0.2, -P.r*1.12, P.r*1.35, 0);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f2ecff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(220,240,255,.95)';
  ctx.beginPath(); ctx.arc(P.r*0.25, 0, P.r*0.3, 0, TAU); ctx.fill();
  // 검
  var sw = P.swingT > 0 ? Math.sin((1-P.swingT/0.16)*Math.PI) : 0;
  ctx.rotate(-0.5 + sw*1.1);
  ctx.strokeStyle = '#f2ecff'; ctx.lineWidth = 3.4; ctx.lineCap='round';
  ctx.shadowColor = '#c4b5fd'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(2,0); ctx.lineTo(P.r*2.15, 0); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(216,204,255,.35)'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(4,0); ctx.lineTo(P.r*1.75,0); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  // 코어 점
  ctx.fillStyle = '#f5f3ff';
  ctx.beginPath(); ctx.arc(P.x,P.y,3.2,0,TAU); ctx.fill();
}

function drawSlashes(){
  for (var i=0;i<G.slashes.length;i++){
    var s = G.slashes[i], k = s.life/s.max;
    ctx.save();
    if (s.beam){
      ctx.globalAlpha = k;
      ctx.strokeStyle = s.color; ctx.lineWidth = 3.5;
      ctx.shadowColor = s.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(s.x,s.y); ctx.lineTo(s.x2,s.y2); ctx.stroke();
    } else {
      ctx.globalAlpha = k*0.85;
      ctx.translate(s.x,s.y); ctx.rotate(s.ang);
      var grad = ctx.createLinearGradient(0,0,s.range,0);
      grad.addColorStop(0,'rgba(255,255,255,0)'); grad.addColorStop(0.55,s.color); grad.addColorStop(1,'rgba(255,255,255,0)');
      ctx.strokeStyle = grad; ctx.lineWidth = 6*k+1;
      ctx.beginPath(); ctx.arc(0,0,s.range,-s.arc/2,s.arc/2); ctx.stroke();
      ctx.globalAlpha = k*0.3;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0,0,s.range*0.92,-s.arc/2.4,s.arc/2.4); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawOrbs(){
  for (var i=0;i<G.orbs.length;i++){
    var o = G.orbs[i];
    var k = clamp(o.life/9,0,1);
    var pulse = 0.7 + 0.3*Math.sin(G.t*8 + i);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.5*k;
    var g = ctx.createRadialGradient(o.x,o.y,1,o.x,o.y,18);
    g.addColorStop(0,'rgba(125,211,252,.9)'); g.addColorStop(1,'rgba(125,211,252,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x,o.y,18*pulse,0,TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#bae6fd';
    ctx.save(); ctx.translate(o.x,o.y); ctx.rotate(G.t*2);
    ctx.beginPath(); ctx.moveTo(0,-4.5); ctx.lineTo(4.5,0); ctx.lineTo(0,4.5); ctx.lineTo(-4.5,0); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
  }
}

function enemyShape(e){
  var t = e.type;
  ctx.save();
  ctx.translate(e.x, e.y);
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.34)';
  ctx.beginPath(); ctx.ellipse(0, e.r*0.85, e.r*0.9, e.r*0.38, 0, 0, TAU); ctx.fill();
  ctx.rotate(e.facing);
  var flash = e.hitT > 0;
  var col = flash ? '#ffffff' : t.color;
  var dark = flash ? '#ffffff' : 'rgba(0,0,0,.45)';
  ctx.shadowColor = t.color; ctx.shadowBlur = flash?0:12;
  if (t.id === 'stalker'){
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(e.r*1.5,0); ctx.lineTo(-e.r*0.5,e.r); ctx.lineTo(-e.r*0.1,0); ctx.lineTo(-e.r*0.5,-e.r); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.r*0.45,0,e.r*0.22,0,TAU); ctx.fill();
  } else if (t.id === 'bombard'){
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0,0,e.r,0,TAU); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0,0,e.r*0.42,0,TAU); ctx.fill();
    ctx.rotate(G.t*1.6);
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.arc(0,0,e.r*1.25,0.3,2.2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = col; ctx.fillRect(e.r*0.7,-2.5,e.r*0.55,5);
  } else if (t.id === 'warden'){
    ctx.fillStyle = dark;
    ctx.beginPath();
    for (var i=0;i<6;i++){
      var a = i/6*TAU + G.t*0.3;
      var px = Math.cos(a)*e.r, py = Math.sin(a)*e.r;
      i?ctx.lineTo(px,py):ctx.moveTo(px,py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0,0,e.r*0.34,0,TAU); ctx.fill();
    // 방패 호
    ctx.strokeStyle = 'rgba(200,185,255,.85)'; ctx.lineWidth=3;
    for (var k=0;k<3;k++){
      var aa = -0.9 + k*0.9;
      ctx.beginPath(); ctx.arc(0,0,e.r*1.22, aa-0.28, aa+0.28); ctx.stroke();
    }
  } else {
    // regen
    ctx.fillStyle = dark;
    ctx.beginPath();
    for (var j=0;j<9;j++){
      var ang = j/9*TAU;
      var rr = e.r*(0.86 + 0.14*Math.sin(G.t*3 + j));
      var xx = Math.cos(ang)*rr, yy = Math.sin(ang)*rr;
      j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    var pulse = 0.75 + 0.25*Math.sin(G.t*5);
    ctx.fillStyle = col; ctx.globalAlpha = pulse;
    ctx.beginPath(); ctx.arc(0,0,e.r*0.4,0,TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawEnemies(){
  for (var i=0;i<G.enemies.length;i++){
    var e = G.enemies[i];
    if (e.dead) continue;
    drawTelegraph(e);
    if (e.state === 'spawn'){
      var k = 1 - clamp(e.spawnT/0.35,0,1);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.65*k; ctx.translate(e.x,e.y); ctx.scale(0.6+0.4*k,0.6+0.4*k); ctx.translate(-e.x,-e.y);
      enemyShape(e); ctx.restore();
      continue;
    }
    if (e.slowT > 0){
      ctx.save(); ctx.globalAlpha=.6; ctx.strokeStyle='#7dd3fc'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(e.x,e.y,e.r+5,0,TAU); ctx.stroke(); ctx.restore();
    }
    if (e.stunT > 0){
      ctx.save(); ctx.fillStyle='#fde68a'; ctx.globalAlpha=.9;
      for (var s=0;s<3;s++){
        var a = G.t*8 + s*2.1;
        ctx.beginPath(); ctx.arc(e.x+Math.cos(a)*(e.r+10), e.y+Math.sin(a)*(e.r+10)-6, 2.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    enemyShape(e);
    if (e.elite){
      ctx.save(); ctx.strokeStyle='#fbbf24'; ctx.globalAlpha=.5+0.3*Math.sin(G.t*6);
      ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(e.x,e.y,e.r+7,0,TAU); ctx.stroke(); ctx.restore();
    }
    // hp bar
    if (e.hp < e.maxHp){
      var wbar = e.r*2.2, hp = clamp(e.hp/e.maxHp,0,1);
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(e.x-wbar/2, e.y-e.r-12, wbar, 3.5);
      ctx.fillStyle = e.exposeT>0 ? '#fbbf24' : '#ff6b81';
      ctx.fillRect(e.x-wbar/2, e.y-e.r-12, wbar*hp, 3.5);
    }
    if (e.exposeT > 0){
      ctx.save(); ctx.globalAlpha=.8; ctx.fillStyle='#fbbf24';
      ctx.font='700 9px '+FONT; ctx.textAlign='center';
      ctx.fillText('약점', e.x, e.y-e.r-17);
      ctx.restore();
    }
  }
}

function drawTelegraph(e){
  if (e.state === 'tele'){
    var k = 1 - clamp(e.timer/ (e.teleTotal||0.6), 0, 1);
    ctx.save();
    if (e.type.ai === 'charger'){
      var len = e.type.dashDist;
      var ex = e.x + e.dir.x*len, ey = e.y + e.dir.y*len;
      ctx.globalAlpha = 0.14 + 0.22*k;
      ctx.strokeStyle = '#ff5f7a'; ctx.lineWidth = e.r*2.1;
      ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(ex,ey); ctx.stroke();
      ctx.globalAlpha = 0.5 + 0.4*k;
      ctx.strokeStyle = '#ffd0d8'; ctx.lineWidth = 1.5;
      ctx.setLineDash([6,8]); ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(ex,ey); ctx.stroke(); ctx.setLineDash([]);
    } else if (e.type.ai === 'bomber'){
      var tx = e.dir.x, ty = e.dir.y;
      ctx.globalAlpha = 0.14 + 0.22*k;
      ctx.fillStyle = '#ff7a45';
      ctx.beginPath(); ctx.arc(tx,ty,e.type.blast,0,TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffd9b0'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(tx,ty,e.type.blast,0,TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(tx,ty,e.type.blast*k,0,TAU); ctx.stroke();
    } else if (e.type.ai === 'warden'){
      var half = e.type.cone*Math.PI/360;
      ctx.globalAlpha = 0.13 + 0.2*k;
      ctx.fillStyle = '#c4b5fd';
      ctx.beginPath(); ctx.moveTo(e.x,e.y);
      ctx.arc(e.x,e.y,e.type.coneRange, e.facing-half, e.facing+half); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.8; ctx.strokeStyle = '#e9e2ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x,e.y,e.type.coneRange, e.facing-half, e.facing+half); ctx.stroke();
    } else {
      var h2 = e.type.swipeArc*Math.PI/360;
      ctx.globalAlpha = 0.13 + 0.2*k;
      ctx.fillStyle = '#34d399';
      ctx.beginPath(); ctx.moveTo(e.x,e.y);
      ctx.arc(e.x,e.y,e.type.swipeRange+6, e.facing-h2, e.facing+h2); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.8; ctx.strokeStyle='#a7f3d0'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(e.x,e.y,e.type.swipeRange+6, e.facing-h2, e.facing+h2); ctx.stroke();
    }
    ctx.restore();
  } else if (e.state === 'dash'){
    ctx.save(); ctx.globalAlpha = .5;
    ctx.fillStyle = '#ffb3c0';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r*1.1, 0, TAU); ctx.fill(); ctx.restore();
  }
}

function drawShots(){
  for (var i=0;i<G.shots.length;i++){
    var s = G.shots[i];
    ctx.save();
    var g = ctx.createRadialGradient(s.x,s.y,1,s.x,s.y,11);
    g.addColorStop(0,'#fff7d6'); g.addColorStop(1,'rgba(255,209,102,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x,s.y,11,0,TAU); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(s.x,s.y,4,0,TAU); ctx.fill();
    ctx.restore();
  }
}

function drawBoss(){
  var G_LOW_TOP = L.arena.y + 60;
  var b = G.boss;
  if (!b || b.dead) return;
  // 예고
  if (b.state === 'tele'){
    var cfg = D.BOSS.phases[b.phase];
    var k = 1 - clamp(b.timer/(b.teleTotal||1),0,1);
    ctx.save();
    if (b.phase === 0){
      var half = cfg.arc*Math.PI/360;
      ctx.globalAlpha = .12 + .22*k;
      ctx.fillStyle = '#ff5f7a';
      ctx.beginPath(); ctx.moveTo(b.x,b.y);
      ctx.arc(b.x,b.y,cfg.range, b.facing-half, b.facing+half); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .75; ctx.strokeStyle='#ffc2cd'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(b.x,b.y,cfg.range,b.facing-half,b.facing+half); ctx.stroke();
    } else if (b.phase === 1){
      b.zones.forEach(function(z){
        ctx.globalAlpha = .16 + .25*k;
        ctx.fillStyle = '#ff5f7a';
        ctx.beginPath(); ctx.arc(z.x,z.y,cfg.blast,0,TAU); ctx.fill();
        ctx.globalAlpha = .85; ctx.strokeStyle='#ffd0d8'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.arc(z.x,z.y,cfg.blast*k,0,TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(z.x,z.y,cfg.blast,0,TAU); ctx.stroke();
      });
    } else {
      var ex2 = b.x + b.dir.x*900, ey2 = b.y + b.dir.y*900;
      ctx.globalAlpha = .18 + .3*k;
      ctx.strokeStyle = '#ff5f7a'; ctx.lineWidth = cfg.beamWidth;
      ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(ex2,ey2); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = '#ffe0e6'; ctx.lineWidth = 2;
      ctx.setLineDash([10,10]); ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(ex2,ey2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  if (b.state === 'beam'){
    var cfg2 = D.BOSS.phases[2];
    var ex3 = b.x + b.dir.x*cfg2.beamLen, ey3 = b.y + b.dir.y*cfg2.beamLen;
    ctx.save();
    ctx.globalAlpha = .85;
    var lg = ctx.createLinearGradient(b.x,b.y,ex3,ey3);
    lg.addColorStop(0,'#fff'); lg.addColorStop(0.4,'#ff8b9e'); lg.addColorStop(1,'rgba(255,95,122,0)');
    ctx.strokeStyle = lg; ctx.lineWidth = cfg2.beamWidth; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(b.x,b.y); ctx.lineTo(ex3,ey3); ctx.stroke();
    ctx.restore();
  }
  // 본체
  ctx.save();
  ctx.translate(b.x,b.y);
  var br = b.r;
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(0,br*0.9,br*0.95,br*0.35,0,0,TAU); ctx.fill();
  var glow = ctx.createRadialGradient(0,0,4,0,0,br*1.6);
  glow.addColorStop(0,'rgba(255,95,122,.35)'); glow.addColorStop(1,'rgba(255,95,122,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0,0,br*1.6,0,TAU); ctx.fill();
  ctx.save(); ctx.rotate(G.t*0.4);
  ctx.fillStyle = b.hitT>0 ? '#fff' : '#1b1030';
  ctx.strokeStyle = b.breakT>0 ? '#ffe6a8' : '#ff5f7a'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (var i=0;i<8;i++){
    var a = i/8*TAU;
    var rr = br*(i%2?0.82:1.05);
    var xx = Math.cos(a)*rr, yy = Math.sin(a)*rr;
    i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // 코어
  var corePulse = 0.8 + 0.2*Math.sin(G.t*(b.breakT>0?9:3));
  ctx.fillStyle = b.breakT>0 ? '#ffe6a8' : '#ff8b9e';
  ctx.globalAlpha = corePulse;
  ctx.beginPath(); ctx.arc(0,0,br*0.34,0,TAU); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0,0,br*0.13,0,TAU); ctx.fill();
  ctx.restore();
  if (b.phase === 0 && (b.state === 'tele' || b.state === 'act')){
    var cfgS = D.BOSS.phases[0];
    var remain = Math.max(0, cfgS.hits - b.hits);
    var segW = 16, segH = 5, gapS = 5;
    var startX = b.x - (cfgS.hits*segW + (cfgS.hits-1)*gapS)/2;
    var segY = b.y - b.r - 30;
    if (segY < G_LOW_TOP) segY = b.y + b.r + 14;
    for (var si=0; si<cfgS.hits; si++){
      ctx.fillStyle = si < remain ? (b.state==='act'?'#ffb3c0':'#ff5f7a') : 'rgba(255,255,255,.15)';
      ctx.fillRect(startX + si*(segW+gapS), segY, segW, segH);
    }
  }
  if (b.breakT > 0){
    ctx.save(); ctx.globalAlpha = .9; ctx.fillStyle='#ffe6a8';
    ctx.font='800 12px '+FONT; ctx.textAlign='center';
    ctx.fillText('균열', b.x, b.y-br-14); ctx.restore();
  }
}

function drawParticles(){
  for (var i=0;i<G.parts.length;i++){
    var p = G.parts[i], k = clamp(p.life/p.max,0,1);
    ctx.globalAlpha = k;
    ctx.fillStyle = p.color;
    if (p.glow){ ctx.shadowColor = p.color; ctx.shadowBlur = 6; }
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r*k+0.4,0,TAU); ctx.fill();
  }
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
function drawFloaters(){
  for (var i=0;i<G.floats.length;i++){
    var f = G.floats[i], k = clamp(f.life/f.max,0,1);
    ctx.globalAlpha = Math.min(1, k*1.6);
    ctx.font = (f.crit?'900 ':'800 ')+(f.size)+'px '+FONT;
    ctx.textAlign='center';
    ctx.lineWidth = 3.2; ctx.strokeStyle='rgba(6,8,16,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
function drawRings(){
  for (var i=0;i<G.rings.length;i++){
    var r = G.rings[i], k = 1 - r.life/r.max;
    var rad = lerp(r.r0, r.r1, k);
    ctx.globalAlpha = (1-k)*0.9;
    ctx.strokeStyle = r.color; ctx.lineWidth = r.w*(1-k*0.6);
    ctx.beginPath(); ctx.arc(r.x,r.y,rad,0,TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';

function drawHUD(){
  var a = L.hud;
  // HP
  var hpK = clamp(P.hp/P.maxHp,0,1);
  ctx.save();
  roundRect(ctx, a.x, a.y, a.w*0.62, 12, 6);
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
  ctx.save(); roundRect(ctx, a.x, a.y, a.w*0.62, 12, 6); ctx.clip();
  var g = ctx.createLinearGradient(a.x,0,a.x+a.w*0.62,0);
  g.addColorStop(0,'#ff5f7a'); g.addColorStop(1,'#ff9db1');
  ctx.fillStyle = g; ctx.fillRect(a.x, a.y, a.w*0.62*hpK, 12);
  ctx.restore();
  ctx.strokeStyle='rgba(255,255,255,.18)'; ctx.lineWidth=1;
  roundRect(ctx, a.x, a.y, a.w*0.62, 12, 6); ctx.stroke();
  ctx.font='800 10px '+FONT; ctx.textAlign='left'; ctx.fillStyle='#fff';
  ctx.fillText(Math.ceil(Math.max(0,P.hp))+' / '+Math.round(P.maxHp), a.x+8, a.y+9.5);
  // EXP
  roundRect(ctx, a.x, a.y+16, a.w*0.62, 4, 2);
  ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fill();
  ctx.fillStyle='#7dd3fc';
  ctx.fillRect(a.x, a.y+16, a.w*0.62*clamp(G.xp/G.xpNext,0,1), 4);
  ctx.font='700 9.5px '+FONT; ctx.fillStyle='#9aa5c4';
  ctx.fillText('Lv.'+G.level, a.x, a.y+33);
  ctx.fillStyle='#6b7590';
  ctx.fillText(D.STAGES[G.stageIdx].name, a.x+34, a.y+33);
  // 웨이브 / 콤보
  ctx.textAlign='right';
  ctx.fillStyle='#c9d2ea'; ctx.font='800 11px '+FONT;
  var waveTxt = G.wave>=3 ? 'BOSS' : 'WAVE '+(G.wave+1)+'/3';
  ctx.fillText(waveTxt, a.x+a.w, a.y+10);
  if (G.combo > 1){
    var ck = clamp(G.comboT/2,0,1);
    ctx.globalAlpha = 0.55+0.45*ck;
    ctx.fillStyle = G.combo>20?'#fbbf24':(G.combo>10?'#ffb3c0':'#9aa5c4');
    ctx.font='900 '+(13+Math.min(9,G.combo*0.25))+'px '+FONT;
    ctx.fillText('×'+G.combo, a.x+a.w, a.y+32);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // 보스 바
  var b = G.boss;
  if (b && !b.dead){
    var bw = V.w-68, bx = 34, by = L.arena.y+16;
    ctx.save();
    roundRect(ctx, bx-12, by-14, bw+24, 34, 10);
    ctx.fillStyle = 'rgba(8,6,16,.55)'; ctx.fill();
    ctx.font='800 9.5px '+FONT; ctx.textAlign='left'; ctx.fillStyle='#ffc9d4';
    ctx.fillText(b.name, bx, by-5);
    roundRect(ctx, bx, by, bw, 8, 4); ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fill();
    ctx.save(); roundRect(ctx, bx, by, bw, 8, 4); ctx.clip();
    var bg = ctx.createLinearGradient(bx,0,bx+bw,0);
    bg.addColorStop(0,'#7f1d3a'); bg.addColorStop(1,'#ff5f7a');
    ctx.fillStyle=bg; ctx.fillRect(bx,by,bw*clamp(b.hp/b.maxHp,0,1),8);
    ctx.restore();
    // 브레이크
    roundRect(ctx, bx, by+10, bw, 3.5, 2); ctx.fillStyle='rgba(0,0,0,.5)'; ctx.fill();
    ctx.fillStyle='#fbbf24'; ctx.fillRect(bx,by+10,bw*clamp(b.breakGauge/100,0,1),3.5);
    ctx.restore();
  }
}

function drawControls(){
  var names = ['dash','devour','s1','s2'];
  for (var i=0;i<names.length;i++){
    var n = names[i], r = L.btns[n];
    var cx = r.x + r.w/2, cy = r.y + r.h/2, rad = r.w/2;
    var disabled = false, cdK = 0, cdLabel = '', ico = r.ico, label = r.label, col = r.color;
    if (n === 'dash'){ cdK = P.dashCdTimer/P.dashCd; cdLabel = cdK>0?P.dashCdTimer.toFixed(1):''; disabled = cdK>0; }
    else if (n === 'devour'){
      var gk = P.gauge/100;
      disabled = P.gauge < 30;
      label = '포식';
      // 게이지 링
      ctx.save();
      ctx.strokeStyle='rgba(255,255,255,.10)'; ctx.lineWidth=4;
      ctx.beginPath(); ctx.arc(cx,cy,rad+3,0,TAU); ctx.stroke();
      ctx.strokeStyle = P.gauge>=99.5 ? '#f0abfc' : '#a855f7';
      ctx.lineWidth = 4; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(cx,cy,rad+3,-Math.PI/2, -Math.PI/2 + TAU*gk); ctx.stroke();
      ctx.restore();
    }
    else {
      var slot = n==='s1'?0:1;
      var sid = P.skills[slot];
      if (sid){
        ico = D.SKILLS[sid].icon; label = D.SKILLS[sid].name;
        cdK = P.cd[slot]/(D.SKILLS[sid].cd*P.skillCdMul);
        cdLabel = P.cd[slot]>0?Math.ceil(P.cd[slot]):'';
        disabled = P.cd[slot] > 0;
      } else { label='빈 각인'; disabled = true; ico='·'; col='#5b6480'; }
    }
    // 버튼 본체
    ctx.save();
    var bgr = ctx.createRadialGradient(cx,cy-6,2,cx,cy,rad);
    bgr.addColorStop(0, disabled?'rgba(40,46,66,.9)':'rgba(46,40,80,.92)');
    bgr.addColorStop(1, disabled?'rgba(18,22,34,.92)':'rgba(16,14,30,.94)');
    ctx.fillStyle = bgr;
    ctx.beginPath(); ctx.arc(cx,cy,rad,0,TAU); ctx.fill();
    ctx.strokeStyle = disabled ? 'rgba(255,255,255,.10)' : hexA(col,.55);
    ctx.lineWidth = 1.8; ctx.stroke();
    // 쿨다운 웨지
    if (cdK > 0){
      ctx.save();
      ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,rad,-Math.PI/2,-Math.PI/2+TAU*clamp(cdK,0,1)); ctx.closePath();
      ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fill(); ctx.restore();
    }
    // 아이콘
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle = disabled ? '#68718c' : '#f2eeff';
    ctx.font = '700 '+(rad*0.62)+'px '+FONT;
    ctx.fillText(ico, cx, cy-rad*0.08);
    ctx.font='700 '+(rad*0.24)+'px '+FONT;
    ctx.fillStyle = disabled ? '#5d6580' : hexA(col,.95);
    ctx.fillText(cdLabel || label, cx, cy+rad*0.55);
    ctx.textBaseline='alphabetic';
    ctx.restore();
  }
  // 조이스틱 표시
  if (IN.move){
    var mx = IN.move.x0, my = IN.move.y0;
    var dx = IN.move.x-mx, dy = IN.move.y-my, l = Math.hypot(dx,dy);
    ctx.save(); ctx.globalAlpha=.5;
    ctx.strokeStyle='rgba(200,190,255,.5)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(mx,my,42,0,TAU); ctx.stroke();
    var kx = mx + (l>42?dx/l*42:dx), ky = my + (l>42?dy/l*42:dy);
    ctx.fillStyle='rgba(200,190,255,.35)';
    ctx.beginPath(); ctx.arc(kx,ky,14,0,TAU); ctx.fill();
    ctx.restore();
  }
}
function hexA(hex,a){
  var h = hex.replace('#','');
  if (h.length===3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  var r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  return 'rgba('+r+','+g+','+b+','+a+')';
}

function drawTips(){
  if (!G.tips.length) return;
  ctx.save();
  ctx.textAlign='center';
  for (var i=0;i<G.tips.length;i++){
    var t = G.tips[i];
    var k = clamp(t.t, 0, 1);
    ctx.globalAlpha = Math.min(0.85, k);
    var y = L.arena.y + L.arena.h*(0.5 + t.y*0.55) + i*22;
    ctx.font='700 11.5px '+FONT;
    ctx.fillStyle='rgba(6,8,16,.55)';
    var tw = ctx.measureText(t.text).width;
    roundRect(ctx, V.w/2-tw/2-10, y-13, tw+20, 20, 10); ctx.fill();
    ctx.fillStyle='#cfd6ea';
    ctx.fillText(t.text, V.w/2, y+2);
  }
  ctx.restore();
}

function drawBanner(){
  var b = G.banner, k = clamp(b.t/b.max,0,1);
  var fade = Math.min(1, (1-k)*6, k*4);
  ctx.save();
  ctx.globalAlpha = fade;
  var cy = L.arena.y + L.arena.h*0.42;
  if (b.big){
    ctx.fillStyle='rgba(4,6,14,.55)'; ctx.fillRect(0, cy-70, V.w, 140);
    ctx.textAlign='center';
    ctx.font='900 26px '+FONT; ctx.fillStyle='#f2eeff';
    ctx.fillText(b.title, V.w/2, cy-16);
    ctx.font='700 10px '+FONT; ctx.fillStyle='#a9a2d6';
    ctx.fillText(b.sub||'', V.w/2, cy+4);
    if (b.line){
      ctx.font='600 11px '+FONT; ctx.fillStyle='#8e88b8';
      wrapText(b.line, V.w/2, cy+26, V.w-70, 15);
    }
  } else {
    ctx.textAlign='center';
    ctx.fillStyle='rgba(4,6,14,.5)'; ctx.fillRect(0, cy-24, V.w, 48);
    ctx.font='800 16px '+FONT; ctx.fillStyle='#dfe4f7';
    ctx.fillText(b.title, V.w/2, cy+6);
  }
  ctx.restore();
}
function wrapText(text, x, y, maxW, lh){
  var words = text.split(' ');
  var line = '', lines = [];
  for (var i=0;i<words.length;i++){
    var test = line ? line+' '+words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line){ lines.push(line); line = words[i]; }
    else line = test;
  }
  if (line) lines.push(line);
  for (var j=0;j<lines.length;j++) ctx.fillText(lines[j], x, y + j*lh);
  return lines.length;
}

function drawVignette(){
  var g = ctx.createRadialGradient(V.w/2,V.h/2, Math.min(V.w,V.h)*0.35, V.w/2,V.h/2, Math.max(V.w,V.h)*0.78);
  g.addColorStop(0,'rgba(0,0,0,0)');
  g.addColorStop(1,'rgba(0,0,0,.68)');
  ctx.fillStyle = g; ctx.fillRect(0,0,V.w,V.h);
  if (P && P.alive && P.hp/P.maxHp < 0.3 && (G.state==='battle')){
    var pulse = 0.12 + 0.09*Math.sin(G.realT*5);
    var rg = ctx.createRadialGradient(V.w/2,V.h/2,Math.min(V.w,V.h)*0.3,V.w/2,V.h/2,Math.max(V.w,V.h)*0.7);
    rg.addColorStop(0,'rgba(255,60,90,0)');
    rg.addColorStop(1,'rgba(255,60,90,'+pulse+')');
    ctx.fillStyle = rg; ctx.fillRect(0,0,V.w,V.h);
  }
}

/* ── main loop ───────────────────────────────────────── */
var lastT = 0;
function frame(ts){
  requestAnimationFrame(frame);
  if (!lastT) lastT = ts;
  var dt = Math.min(0.05, (ts-lastT)/1000);
  lastT = ts;
  update(dt);
  render();
}

/* ── boot ────────────────────────────────────────────── */
function boot(){
  resize();
  window.addEventListener('resize', function(){ resize(); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function(){ resize(); });
  document.addEventListener('visibilitychange', function(){
    IN.move = null; IN.ptrs = {}; IN.keys = {};
    if (document.hidden && G.state === 'battle') pauseGame();
  });
  resetPlayer();
  G.state = 'title';
  buildStageDecor();
  loadBest();
  document.getElementById('btnStart').addEventListener('click', function(){
    if (window.SFX){ window.SFX.unlock(); window.SFX.ui(); }
    startRun();
  });
  document.getElementById('btnPause').addEventListener('click', function(){
    if (G.state === 'battle') pauseGame(); else if (G.state === 'pause') resumeGame();
  });
  var sndBtn = document.getElementById('btnSnd');
  function syncSnd(){
    var m = false;
    try{ m = localStorage.getItem('echoMuted') === '1'; }catch(e){}
    if (window.SFX) window.SFX.setMuted(m);
    sndBtn.textContent = m ? '✕' : '♪';
    sndBtn.style.opacity = m ? .5 : 1;
  }
  sndBtn.addEventListener('click', function(){
    var m = false;
    try{ m = localStorage.getItem('echoMuted') === '1'; }catch(e){}
    m = !m;
    try{ localStorage.setItem('echoMuted', m?'1':'0'); }catch(e){}
    syncSnd();
    if (!m && window.SFX){ window.SFX.unlock(); window.SFX.ui(); window.SFX.startAmbience(); }
  });
  syncSnd();
  document.getElementById('btnResume').addEventListener('click', function(){ resumeGame(); });
  document.getElementById('btnQuit').addEventListener('click', function(){
    G.state = 'title'; hideScreens(); showScreen('scr-title'); loadBest();
    if (window.SFX) window.SFX.stopAmbience();
    resetPlayer(); G.stageIdx = 0; G.enemies = []; G.boss = null; G.orbs = []; G.zones=[]; G.shots=[];
    buildStageDecor();
  });
  document.getElementById('btnRetry').addEventListener('click', function(){
    hideScreens(); startRun();
  });
  document.getElementById('btnHome').addEventListener('click', function(){
    G.state='title'; hideScreens(); showScreen('scr-title'); loadBest();
    resetPlayer(); G.stageIdx=0; G.enemies=[]; G.boss=null; G.orbs=[]; G.zones=[]; G.shots=[];
    buildStageDecor();
  });
  requestAnimationFrame(frame);
}
boot();

/* 디버그 훅 (검증용) */
window.__ECHO__ = { G:function(){return G;}, P:function(){return P;}, L:function(){return L;}, V:function(){return V;},
  I:function(){return IN;}, start:function(){ startRun(); }, press:function(n){ pressButton(n); },
  jump:function(stage,wave){ G.stageIdx=stage; G.wave=wave; G.state='battle'; hideScreens();
    G.enemies=[]; G.boss=null; G.orbs=[]; G.zones=[]; G.shots=[]; G.banner=null; startWave(wave); },
  god:function(on){ P.invincible = on!==false; },
  damage:function(n){ hurtPlayer(n,{x:0,y:0}); } };
})();
