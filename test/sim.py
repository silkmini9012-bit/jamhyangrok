#!/usr/bin/env python3
"""Simulate a full run with the headless bot and print a report."""
import quickjs, json, sys, os, statistics

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'test/stub.js')).read()
for f in ['js/sfx.js', 'js/data.js', 'js/game.js']:
    src += '\n' + open(os.path.join(ROOT, f)).read()

RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 1
MAX_S = float(sys.argv[2]) if len(sys.argv) > 2 else 900
BOT = open(os.path.join(ROOT, 'test/bot.js')).read()

results = []
for run in range(RUNS):
    c = quickjs.Context()
    c.eval(src)
    c.eval("function __safestep(ms){ try { __step(ms); return ''; } catch(e){ return String(e&&e.stack||e); } }")
    c.eval("REC=false; window.__ECHO__.start();")
    pick = run % 3
    c.eval("var __pickIndex = %d;" % pick)
    hitstop_err = None
    marks = {}
    frames = int(MAX_S * 60)
    for i in range(frames):
        c.eval(BOT)
        err = c.eval("__safestep(16.7)")
        if err:
            hitstop_err = (round(i/60,1), err[:400]); break
        st = json.loads(c.eval("JSON.stringify(__state())"))
        if st['wave'] not in marks:
            marks[st['wave']] = round(i/60,1)
            print('   wave %s at %ss hp=%s/%s lvl=%s' % (st['wave'], round(i/60,1), st['hp'], st['maxHp'], st['lvl']))
        if st['state'] == 'over':
            results.append(st); break
    else:
        results.append(json.loads(c.eval("JSON.stringify(__state())")))
    if hitstop_err: print("ERR", hitstop_err)
    fin = results[-1] if results else {}
    print("run %d pick=%d -> stage %s wave %s | t=%ss lvl=%s kills=%s hp=%s/%s relics=%d skills=%s" % (
        run, pick, fin.get('stage'), fin.get('wave'), fin.get('time'), fin.get('lvl'),
        fin.get('kills'), fin.get('hp'), fin.get('maxHp'), len(fin.get('relics') or []), fin.get('skills')))

print("\n=== summary ===")
print("runs:", len(results))
for r in results:
    print(" stage", r.get('stage'), "wave", r.get('wave'), "time", r.get('time'), "lvl", r.get('lvl'),
          "kills", r.get('kills'), "hp", r.get('hp'), "/", r.get('maxHp'))
