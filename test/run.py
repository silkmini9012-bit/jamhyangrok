#!/usr/bin/env python3
"""Headless run of the game in QuickJS with a recording canvas stub."""
import json, sys, os, time, argparse
import quickjs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ['js/sfx.js', 'js/data.js', 'js/game.js']

ap = argparse.ArgumentParser()
ap.add_argument('--secs', type=float, default=120)
ap.add_argument('--god', action='store_true')
ap.add_argument('--stage', type=int, default=None)
ap.add_argument('--wave', type=int, default=0)
ap.add_argument('--smart', action='store_true', default=True)
ap.add_argument('--capture', default=None, help='capture draw ops at this second')
ap.add_argument('--out', default='test/frame.json')
args = ap.parse_args()

src = open(os.path.join(ROOT,'test/stub.js'), encoding='utf-8').read()
for f in FILES:
    src += '\n/* ==== %s ==== */\n' % f + open(os.path.join(ROOT,f), encoding='utf-8').read()

ctx = quickjs.Context()
try:
    ctx.eval(src)
except Exception as e:
    print("BOOT ERROR:", str(e)[:3000]); sys.exit(1)

ctx.eval("function __safestep(ms){ try { __step(ms); return ''; } catch(e){ return String(e && e.stack || e); } }")

BOT = r"""
(function(){
  var E = window.__ECHO__, g = E.G(), p = E.P();
  if (g.state === 'card' && ELEMENTS['cardList'] && ELEMENTS['cardList'].children.length){
    __clickCard(0); return 'card';
  }
  if (g.state !== 'battle') return '';
  var list = g.enemies.slice(); if (g.boss && !g.boss.dead) list.push(g.boss);
  var near=null, nd=1e9, tele=false;
  for (var i=0;i<list.length;i++){
    var e=list[i], d=Math.hypot(e.x-p.x,e.y-p.y);
    if (d<nd || near===null){ nd=d; near=e; }
    if (e.state==='tele' && d<230 && (e.timer||0)<0.30) tele = true;
  }
  var dx=0, dy=0;
  if (near){
    var vx=near.x-p.x, vy=near.y-p.y, l=Math.hypot(vx,vy)||1;
    var want = (nd < 105) ? -1 : (nd > 115 ? 1 : 0);
    dx = vx/l*want; dy = vy/l*want;
    dx += -vy/l*0.45; dy += vx/l*0.45;
    var L = E.L(), a=L.arena;
    if (p.x < a.x+60) dx += 0.7; if (p.x > a.x+a.w-60) dx -= 0.7;
    if (p.y < a.y+60) dy += 0.7; if (p.y > a.y+a.h-60) dy -= 0.7;
  }
  E.I().move = { id:-1, x0:0, y0:0, x:dx*90, y:dy*90 };
  if (tele && Math.random() < 0.4) E.press('dash');
  if (p.gauge >= 30 && nd < 150) E.press('devour');
  if (p.cd[1] <= 0) E.press('s2');
  if (p.cd[0] <= 0 && nd < 220) E.press('s1');
  return '';
})()
"""

ctx.eval("REC=false")
ctx.eval("window.__ECHO__.start()")
if args.stage is not None:
    ctx.eval("window.__ECHO__.jump(%d, %d)" % (args.stage, args.wave))
if args.god:
    ctx.eval("window.__ECHO__.god(true)")

dt = 16.7
frames = int(args.secs * 60)
errs = []
cap_done = False
cap_frame = int(float(args.capture)*60) if args.capture else -1
t0 = time.time()
for i in range(frames):
    ctx.eval(BOT)
    err = ctx.eval("__safestep(%f)" % dt)
    if err:
        errs.append((round(i*dt/1000,1), err))
        print("ERR at", round(i*dt/1000,1), err[:600])
        break
    if cap_frame >= 0 and i >= cap_frame and not cap_done:
        ctx.eval("REC=true")
        ctx.eval("__safestep(%f)" % dt)
        ops = ctx.eval("JSON.stringify(OPS)")
        json.dump(json.loads(ops), open(os.path.join(ROOT, args.out), 'w'))
        st = json.loads(ctx.eval("JSON.stringify(__state())"))
        json.dump(st, open(os.path.join(ROOT, args.out.replace('.json','.state.json')), 'w'), ensure_ascii=False, indent=1)
        print("captured", len(json.loads(ops)), "ops at", round(i*dt/1000,1), "s", st)
        ctx.eval("REC=false")
        cap_done = True
    if i % 600 == 0:
        st = json.loads(ctx.eval("JSON.stringify(__state())"))
        print(round(i*dt/1000,1), st)
    if ctx.eval("window.__ECHO__.G().state") == 'over':
        print("run ended at", round(i*dt/1000,1), "s")
        break

print("elapsed", round(time.time()-t0,1), "s")
print("final", json.loads(ctx.eval("JSON.stringify(__state())")))
