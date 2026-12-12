// 들개 AI: (1) 쫓아와도 영역 끝이나 지칠 때 포기한다 (2) 밤에 손전등을 켜면 멀리서 다가오고, 끄면 안 온다
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  // 1. 추격: 강변북로를 따라 동쪽으로 계속 달린다 (사람이 끌고 가는 위치)
  const chase = await p.evaluate(async () => {
    const g = game, pl = g.player; g.intro = null; g.tut = null; g.today = null; g.gameMinutes = 12 * 60; g.stats.hp = 100;
    const keep = g.animals.list.find(a => a.kind === 'pack'); const pk = g.animals.packs[keep.pack];
    pl.x = 40; pl.y = 186; pk.x = 40; pk.y = 186; g.animals.list = [keep];
    Object.assign(keep, { x: 33, y: 186, state: 'threat', chase: true, chaseT: 0, charging: false, cool: 99, ignoreT: 0, gone: false, alpha: 1 });
    const t0 = performance.now(); let gaveUp = null, maxHome = 0;
    await new Promise(res => { const iv = setInterval(() => { const t = (performance.now() - t0) / 1000; pl.x = Math.min(285, 40 + t * 6.5); pl.running = true; pl.moving = true; g.cam.x = pl.x; g.cam.y = pl.y;
      maxHome = Math.max(maxHome, Math.hypot(keep.x - pk.x, keep.y - pk.y)); if (!keep.chase && gaveUp == null) gaveUp = +t.toFixed(1); if (t > 16) { clearInterval(iv); res(); } }, 50); });
    pl.running = false; pl.moving = false;
    return { gaveUp, maxHome: +maxHome.toFixed(1), state: keep.state, hp: g.stats.hp };
  });
  console.log('chase', JSON.stringify(chase));
  ok(chase.gaveUp != null && chase.gaveUp < 13, 'chase ends (territory or tired)');
  ok(chase.maxHome < 46, 'dog does not leave its territory far behind');
  // 2. 밤의 손전등
  const light = async on => p.evaluate(async on => {
    const g = game, pl = g.player; g.gameMinutes = 23 * 60; g.today = null; g.saidLight = false;
    const keep = g.animals.list.find(a => a.kind === 'pack') ; const pk = g.animals.packs[keep.pack];
    pl.x = 150; pl.y = 186; pk.x = 150 + 30; pk.y = 186; Object.assign(keep, { x: 180, y: 186, state: 'wander', chase: false, chaseT: 0, ignoreT: 0, gone: false, alpha: 1, cool: 99 });
    g.animals.list = [keep]; await new Promise(r => setTimeout(r, 400)); g.lantern.on = on; g.lantern.charge = 99; keep.x = 180; keep.y = 186;
    const d0 = Math.hypot(keep.x - pl.x, keep.y - pl.y); await new Promise(r => setTimeout(r, 6000));
    const d1 = Math.hypot(keep.x - pl.x, keep.y - pl.y); g.lantern.on = false; return { d0: +d0.toFixed(1), d1: +d1.toFixed(1), state: keep.state };
  }, on);
  const lit = await light(true), dark = await light(false);
  console.log('light on', JSON.stringify(lit), 'light off', JSON.stringify(dark));
  ok(lit.d1 < lit.d0 - 8, 'flashlight at night draws the dog closer');
  ok(dark.d1 > 20, 'without light it stays away');
  console.log(errs.length ? errs : 'no errors'); console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close(); })();
