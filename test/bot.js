/* headless test bot: plays roughly like a careful player */
(function(){
  var E = window.__ECHO__, g = E.G(), p = E.P();
  if (g.state === 'card' && ELEMENTS['cardList'] && ELEMENTS['cardList'].children.length){
    var n = ELEMENTS['cardList'].children.length;
    var pick = (typeof __pickIndex === 'number') ? __pickIndex : 0;
    __clickCard(pick % n);
    return 'card';
  }
  if (g.state !== 'battle') return '';
  var list = g.enemies.slice(); if (g.boss && !g.boss.dead) list.push(g.boss);
  var near = null, nd = 1e9, tele = false;
  for (var i = 0; i < list.length; i++){
    var e = list[i], d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < nd || near === null){ nd = d; near = e; }
    if (e.state === 'tele' && d < 235 && (e.timer || 0) < 0.30) tele = true;
  }
  var dx = 0, dy = 0;
  if (near){
    var vx = near.x - p.x, vy = near.y - p.y, l = Math.hypot(vx, vy) || 1;
    var want = tele ? -1 : ((nd < 105) ? -1 : (nd > 118 ? 1 : 0));
    dx = vx / l * want; dy = vy / l * want;
    dx += -vy / l * 0.45; dy += vx / l * 0.45;
    var a = E.L().arena;
    if (p.x < a.x + 60) dx += 0.7;
    if (p.x > a.x + a.w - 60) dx -= 0.7;
    if (p.y < a.y + 60) dy += 0.7;
    if (p.y > a.y + a.h - 60) dy -= 0.7;
  }
  E.I().move = { id: -1, x0: 0, y0: 0, x: dx * 90, y: dy * 90 };
  if (tele && Math.random() < 0.85) E.press('dash');
  if (p.hp / p.maxHp < 0.35 && p.cd[1] <= 0) E.press('s2');
  if (p.gauge >= 30 && nd < 140) E.press('devour');
  if (p.cd[1] <= 0) E.press('s2');
  if (p.cd[0] <= 0 && nd < 220) E.press('s1');
  return '';
})()
