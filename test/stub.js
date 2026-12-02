/* headless DOM/Canvas stub for logic testing (not shipped) */
var __clock = 0;
var OPS = [];
var REC = true;

var FONT = '12px sans-serif';
function mat(){ return [1,0,0,1,0,0]; }
function mul(m,n){
  return [ m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1],
           m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3],
           m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5] ];
}
function ap(m,x,y){ return [m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]]; }

function Ctx(){
  this.m = mat(); this.stack = []; this.path = [];
  this.fillStyle='#000'; this.strokeStyle='#000'; this.lineWidth=1; this.globalAlpha=1;
  this.font='12px sans-serif'; this.textAlign='left'; this.textBaseline='alphabetic';
  this.shadowColor=''; this.shadowBlur=0; this.lineCap='butt'; this.lineDashOffset=0;
}
Ctx.prototype = {
  save:function(){ this.stack.push({m:this.m.slice(), fillStyle:this.fillStyle, strokeStyle:this.strokeStyle,
    lineWidth:this.lineWidth, globalAlpha:this.globalAlpha, font:this.font, textAlign:this.textAlign, shadowBlur:this.shadowBlur}); },
  restore:function(){ var s=this.stack.pop(); if(!s) return; this.m=s.m; this.fillStyle=s.fillStyle;
    this.strokeStyle=s.strokeStyle; this.lineWidth=s.lineWidth; this.globalAlpha=s.globalAlpha; this.font=s.font;
    this.textAlign=s.textAlign; this.shadowBlur=s.shadowBlur; },
  setTransform:function(a,b,c,d,e,f){
    if (a===d && b===0 && c===0 && e===0 && f===0) { this.m = [1,0,0,1,0,0]; return; }
    this.m=[a,b,c,d,e,f];
  },
  translate:function(x,y){ this.m = mul(this.m,[1,0,0,1,x,y]); },
  rotate:function(a){ var c=Math.cos(a),s=Math.sin(a); this.m = mul(this.m,[c,s,-s,c,0,0]); },
  scale:function(x,y){ this.m = mul(this.m,[x,0,0,y,0,0]); },
  clearRect:function(){ OPS.length=0; this.path=[]; },
  fillRect:function(x,y,w,h){
    if(!REC) return; var p=ap(this.m,x,y);
    OPS.push({t:'rect',x:p[0],y:p[1],w:w*Math.abs(this.m[0]),h:h*Math.abs(this.m[3]),c:this.fillStyle,a:this.globalAlpha});
  },
  strokeRect:function(x,y,w,h){
    if(!REC) return; var p=ap(this.m,x,y);
    OPS.push({t:'srect',x:p[0],y:p[1],w:w*Math.abs(this.m[0]),h:h*Math.abs(this.m[3]),c:this.strokeStyle,w2:this.lineWidth,a:this.globalAlpha});
  },
  beginPath:function(){ this.path=[]; },
  moveTo:function(x,y){ var p=ap(this.m,x,y); this.path.push([p[0],p[1]]); },
  lineTo:function(x,y){ var p=ap(this.m,x,y); this.path.push([p[0],p[1]]); },
  quadraticCurveTo:function(cx,cy,x,y){
    var p0=this.path[this.path.length-1]||[0,0]; var c=ap(this.m,cx,cy), p=ap(this.m,x,y);
    for(var i=1;i<=6;i++){ var t=i/6, mt=1-t;
      this.path.push([ mt*mt*p0[0]+2*mt*t*c[0]+t*t*p[0], mt*mt*p0[1]+2*mt*t*c[1]+t*t*p[1] ]); }
  },
  bezierCurveTo:function(){},
  arc:function(x,y,r,a0,a1){
    var s=Math.sqrt(Math.abs(this.m[0]*this.m[3]-this.m[1]*this.m[2]))||1;
    var c=ap(this.m,x,y), rr=r*s;
    var span=(a1-a0); if(span<0) span+=Math.PI*2; if(span>Math.PI*2) span=Math.PI*2;
    var n=Math.max(4,Math.min(48,Math.round(span/0.3)));
    for(var i=0;i<=n;i++){ var a=a0+span*i/n; this.path.push([c[0]+Math.cos(a)*rr, c[1]+Math.sin(a)*rr]); }
  },
  arcTo:function(x1,y1,x2,y2){ var p=ap(this.m,x2,y2); this.path.push([p[0],p[1]]); },
  ellipse:function(x,y,rx,ry){
    var c=ap(this.m,x,y);
    for(var i=0;i<=18;i++){ var a=i/18*Math.PI*2; this.path.push([c[0]+Math.cos(a)*rx, c[1]+Math.sin(a)*ry]); }
  },
  closePath:function(){},
  fill:function(){
    if(!REC) return;
    if(!this.path.length) return;
    OPS.push({t:'poly',pts:this.path.slice(),c:this.fillStyle,a:this.globalAlpha});
  },
  stroke:function(){
    if(!REC) return;
    if(!this.path.length) return;
    OPS.push({t:'line',pts:this.path.slice(),c:this.strokeStyle,w2:this.lineWidth,a:this.globalAlpha,dash:this.__dash});
  },
  clip:function(){},
  createLinearGradient:function(){ var g={stops:[],addColorStop:function(o,c){ g.stops.push(c); }}; return g; },
  createRadialGradient:function(){ var g={stops:[],addColorStop:function(o,c){ g.stops.push(c); }}; return g; },
  createPattern:function(){ return {}; },
  measureText:function(t){
    var m=/([0-9.]+)px/.exec(this.font); var s=m?parseFloat(m[1]):12;
    var len=String(t).replace(/[^\x00-\x7F]/g,'x').length;
    return {width:len*s*0.56};
  },
  fillText:function(t,x,y){
    if(!REC) return; var p=ap(this.m,x,y);
    var m=/([0-9.]+)px/.exec(this.font);
    OPS.push({t:'text',text:String(t),x:p[0],y:p[1],font:this.font,size:m?parseFloat(m[1]):12,
      c:this.fillStyle,align:this.textAlign,a:this.globalAlpha});
  },
  strokeText:function(t,x,y){
    if(!REC) return; var p=ap(this.m,x,y);
    var m=/([0-9.]+)px/.exec(this.font);
    OPS.push({t:'text',text:String(t),x:p[0],y:p[1],font:this.font,size:m?parseFloat(m[1]):12,
      c:'#000',align:this.textAlign,a:this.globalAlpha*0.8});
  },
  setLineDash:function(d){ this.__dash=d; }
};
Ctx.prototype.constructor = Ctx;

var RECT = { width:390, height:844, left:0, top:0 };
function El(id){
  this.id=id; this.events={}; this.className=''; this.textContent='';
  this.style={}; this.children=[]; this.attrs={};
  this._innerHTML='';
  var self=this;
  Object.defineProperty(this,'innerHTML',{
    get:function(){ return self._innerHTML; },
    set:function(v){ self._innerHTML=String(v); self.children=[]; }
  });
  this.classList = {
    add:function(c){ this._c=(this._c||'')+' '+c; },
    remove:function(c){ this._c=(this._c||'').replace(' '+c,''); },
    contains:function(c){ return (this._c||'').indexOf(c)>=0; }
  };
}
El.prototype.addEventListener=function(t,f){ (this.events[t]=this.events[t]||[]).push(f); };
El.prototype.getBoundingClientRect=function(){ return RECT; };
El.prototype.appendChild=function(c){ this.children.push(c); return c; };
El.prototype.setAttribute=function(k,v){ this.attrs[k]=v; };
El.prototype.click=function(){ (this.events.click||[]).forEach(function(f){ f({}); }); };
El.prototype.getContext=function(){ if(!this._ctx) this._ctx=new Ctx(); return this._ctx; };

var ELEMENTS = {};
var document = {
  getElementById:function(id){
    if(!ELEMENTS[id]){ ELEMENTS[id]=new El(id); }
    return ELEMENTS[id];
  },
  createElement:function(tag){ return new El('el-'+tag); },
  addEventListener:function(){},
  documentElement:new El('html'),
  hidden:false,
  body:new El('body')
};
var localStorage = { _d:{}, getItem:function(k){ return this._d[k]===undefined?null:this._d[k]; },
  setItem:function(k,v){ this._d[k]=String(v); }, removeItem:function(k){ delete this._d[k]; } };
var performance = { now:function(){ return __clock*1000; } };
var __raf = null;
function requestAnimationFrame(cb){ __raf = cb; return 1; }
function getComputedStyle(){ return { getPropertyValue:function(){ return '0'; } }; }

var window = globalThis;
Object.defineProperty(window, 'devicePixelRatio', { value: 2, writable:true });
Object.defineProperty(window, 'innerHeight', { value: 844, writable:true });
Object.defineProperty(window, 'innerWidth', { value: 390, writable:true });
window.addEventListener = function(){};
window.setTimeout = function(){ return 0; };
window.visualViewport = null;
window.requestAnimationFrame = requestAnimationFrame;
window.document = document;

/* 드라이버 */
function __step(dtMs){
  __clock += dtMs/1000;
  if (__raf){ var f = __raf; __raf = null; f(__clock*1000); }
}
function __clickCard(i){
  var list = ELEMENTS['cardList'];
  if (!list || !list.children.length) return 'no-card';
  var idx = i||0;
  if (idx >= list.children.length) idx = 0;
  list.children[idx].click();
  return 'clicked';
}
function __state(){
  var g = window.__ECHO__.G(), p = window.__ECHO__.P();
  return {
    state:g.state, stage:g.stageIdx, wave:g.wave, waveState:g.waveState,
    enemies:g.enemies.length, boss: g.boss? {hp:Math.round(g.boss.hp), phase:g.boss.phase, state:g.boss.state, breakG:Math.round(g.boss.breakGauge)}:null,
    hp:Math.round(p.hp), maxHp:Math.round(p.maxHp), px:Math.round(p.x), py:Math.round(p.y), gauge:Math.round(p.gauge), lvl:g.level,
    kills:g.kills, orbs:g.orbs.length, zones:g.zones.length, parts:g.parts.length,
    skills:p.skills, relics:Object.keys(p.relics), combo:g.combo, time:+g.runTime.toFixed(1),
    banner: !!g.banner, cardChildren:(ELEMENTS['cardList']?ELEMENTS['cardList'].children.length:0)
  };
}
