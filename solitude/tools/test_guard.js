// 길들인 개가 지켜 주는지: 들개가 달려드는데 가만히 서 있을 때, 개가 없으면 물리고 개가 있으면 막아서 쫓아낸다
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  const run = (withFriend) => p.evaluate(async (withFriend) => {
    const g = game, pl = g.player; g.intro = null; g.tut = null; pl.x = 160; pl.y = 186; g.cam.x = pl.x; g.cam.y = pl.y; g.stats.hp = 100; g.gameMinutes = 10 * 60; g.today = null; g.saidGuard = false;
    const keep = g.animals.list.find(a => a.kind === 'pack') || g.animals._keep; g.animals._keep = keep;
    keep.x = pl.x + 5; keep.y = pl.y; keep.state = 'threat'; keep.chase = true; keep.chaseT = 0; keep.charging = true; keep.cool = 0; keep.ignoreT = 0; keep.gone = false; keep.alpha = 1;
    const pk = g.animals.packs[keep.pack]; pk.x = pl.x + 10; pk.y = pl.y;
    g.animals.list = [keep];
    if (withFriend) g.animals.list.push(new keep.constructor('friend', pl.x - 1.2, pl.y + 0.6, { fedDays: [1, 2, 3], lastFed: g.day, hungryDays: 0, state: 'follow' }));
    const toasts = [], tw = g.toast.bind(g); g.toast = m => { toasts.push(m); tw(m); };
    await new Promise(r => setTimeout(r, 4000)); g.toast = tw;
    return { hp: g.stats.hp, state: keep.state, dist: +Math.hypot(keep.x - pl.x, keep.y - pl.y).toFixed(1), toasts };
  }, withFriend);
  const alone = await run(false); console.log('alone', JSON.stringify(alone));
  const guarded = await run(true); console.log('with dog', JSON.stringify(guarded));
  ok(alone.hp < 100, 'without a dog the stray bites');
  ok(guarded.hp > 95 && !guarded.toasts.some(t => /물렸다/.test(t)), 'with the tamed dog, no bite');
  ok(guarded.toasts.some(t => /막아선다/.test(t)), 'the dog steps in (message shown)');
  console.log(errs.length ? errs : 'no errors'); console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close(); })();
