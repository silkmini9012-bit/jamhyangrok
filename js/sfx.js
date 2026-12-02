/* 잔향록 — 절차 생성 사운드 엔진 (외부 음원 없음) */
(function(){
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, comp = null, noiseBuf = null;
  var muted = false, ambNodes = null;

  function ensure(){
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return !!ctx; }
    if (!AC) return false;
    try { ctx = new AC(); } catch(e){ return false; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 8;
    comp.attack.value = 0.003; comp.release.value = 0.22;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(comp); comp.connect(ctx.destination);
    // 1초 화이트 노이즈 재사용
    var len = Math.floor(ctx.sampleRate * 1.0);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i=0;i<len;i++) d[i] = Math.random()*2-1;
    return true;
  }
  function now(){ return ctx.currentTime; }
  function env(g, a, d, peak, t0){
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak,0.0002), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  function noise(dur, filterType, f0, f1, peak, t0){
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = filterType; f.Q.value = 1.1;
    f.frequency.setValueAtTime(f0, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(60,f1), t0 + dur);
    var g = ctx.createGain();
    env(g, 0.004, dur, peak, t0);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + dur + 0.06);
    return g;
  }
  function tone(type, f0, f1, dur, peak, t0, detune){
    var o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20,f1), t0 + dur);
    if (detune) o.detune.value = detune;
    var g = ctx.createGain(); env(g, 0.005, dur, peak, t0);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }

  var SFX = {
    unlock: function(){ ensure(); },
    setMuted: function(m){ muted = !!m; if (master) master.gain.value = muted?0:0.85; },
    isMuted: function(){ return muted; },

    slash: function(pitch){
      if (!ensure() || muted) return;
      var t = now(), p = pitch || 1;
      noise(0.12, 'bandpass', 2600*p, 900*p, 0.16, t);
      tone('triangle', 620*p, 220*p, 0.1, 0.05, t);
    },
    hit: function(heavy){
      if (!ensure() || muted) return;
      var t = now();
      noise(0.09, 'lowpass', 900, 200, heavy?0.28:0.17, t);
      tone('square', heavy?120:170, 60, 0.09, heavy?0.16:0.09, t);
    },
    crit: function(){
      if (!ensure() || muted) return;
      var t = now();
      noise(0.16, 'bandpass', 3200, 700, 0.24, t);
      tone('triangle', 1180, 620, 0.18, 0.13, t);
      tone('sine', 2360, 1400, 0.14, 0.07, t);
    },
    dash: function(){
      if (!ensure() || muted) return;
      var t = now();
      noise(0.19, 'bandpass', 480, 2000, 0.14, t);
    },
    absorb: function(){
      if (!ensure() || muted) return;
      var t = now();
      tone('sine', 320, 980, 0.16, 0.1, t);
      tone('sine', 640, 1960, 0.12, 0.05, t + 0.02);
      noise(0.1, 'highpass', 3000, 6000, 0.05, t);
    },
    devour: function(){
      if (!ensure() || muted) return;
      var t = now();
      tone('sawtooth', 180, 48, 0.36, 0.2, t);
      noise(0.34, 'lowpass', 1600, 180, 0.24, t);
      tone('sine', 900, 120, 0.3, 0.1, t);
    },
    levelup: function(){
      if (!ensure() || muted) return;
      var t = now(), seq = [523,659,784,1047];
      for (var i=0;i<seq.length;i++){
        tone('triangle', seq[i], seq[i], 0.22, 0.11, t + i*0.075);
      }
    },
    ui: function(){
      if (!ensure() || muted) return;
      tone('sine', 760, 520, 0.06, 0.07, now());
    },
    die: function(){
      if (!ensure() || muted) return;
      var t = now();
      tone('sawtooth', 300, 40, 0.5, 0.13, t);
      noise(0.5, 'lowpass', 1200, 120, 0.14, t);
    },
    perfect: function(){
      if (!ensure() || muted) return;
      var t = now();
      tone('sine', 1320, 1980, 0.2, 0.1, t);
      tone('sine', 1980, 2640, 0.24, 0.06, t + 0.03);
      noise(0.2, 'highpass', 2600, 5200, 0.06, t);
    },
    bossRoar: function(){
      if (!ensure() || muted) return;
      var t = now();
      var o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(70, t);
      o.frequency.linearRampToValueAtTime(48, t + 0.9);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 9;
      var lg = ctx.createGain(); lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
      var g = ctx.createGain(); env(g, 0.08, 0.85, 0.24, t);
      o.connect(g); g.connect(master); o.start(t); lfo.start(t);
      o.stop(t+1.0); lfo.stop(t+1.0);
      noise(0.9, 'lowpass', 700, 150, 0.18, t);
    },
    shatter: function(){
      if (!ensure() || muted) return;
      var t = now();
      noise(0.45, 'bandpass', 2400, 400, 0.22, t);
      tone('triangle', 420, 90, 0.4, 0.12, t);
    },

    startAmbience: function(){
      if (!ensure() || muted || ambNodes) return;
      var t = now();
      var g = ctx.createGain(); g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.055, t + 2.5);
      var lp = ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value = 520;
      g.connect(lp); lp.connect(master);
      var oscs = [];
      [55, 82.5, 110.3].forEach(function(f, i){
        var o = ctx.createOscillator(); o.type = i===2?'sine':'sawtooth';
        o.frequency.value = f; o.detune.value = (i-1)*7;
        var og = ctx.createGain(); og.gain.value = i===2?0.35:0.18;
        o.connect(og); og.connect(g); o.start(t); oscs.push(o);
      });
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      var lg = ctx.createGain(); lg.gain.value = 0.022;
      lfo.connect(lg); lg.connect(g.gain); lfo.start(t);
      ambNodes = { g: g, oscs: oscs, lfo: lfo };
    },
    stopAmbience: function(){
      if (!ambNodes) return;
      var t = now(), n = ambNodes; ambNodes = null;
      try{
        n.g.gain.cancelScheduledValues(t);
        n.g.gain.setValueAtTime(n.g.gain.value, t);
        n.g.gain.linearRampToValueAtTime(0.0001, t + 0.6);
        n.oscs.forEach(function(o){ try{ o.stop(t+0.7); }catch(e){} });
        try{ n.lfo.stop(t+0.7); }catch(e){}
      }catch(e){}
    }
  };
  window.SFX = SFX;
})();
