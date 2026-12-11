// 외톨이 개 길들이기: 하루 한 번씩 사흘. 같은 날 두 번째 먹이는 거절되고 음식이 줄지 않는다. 진행이 보인다
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  const r = await p.evaluate(() => {
    const g = game, A = g.animals; let a = A.list.find(q => q.kind === 'lone');
    if (!a) { A.list.push(new A.list[0].constructor('lone', g.player.x + 6, g.player.y, { fed: 0, fedDays: [], hungryDays: 0, lastFed: -1 })); a = A.list[A.list.length - 1]; }
    g.bag.add('canned', 6); const si = g.bag.slots.findIndex(s => s && s.id === 'canned'); g.quick[0] = si; g.quickSel = 0;
    const cnt = () => g.bag.count('canned'), toasts = [], tw = g.toast.bind(g); g.toast = m => { toasts.push(m); tw(m); };
    const out = { c0: cnt() };
    A.interact(a); out.c1 = cnt(); out.d1 = a.fedDays.length;
    A.interact(a); out.c2 = cnt(); out.same = a.fedDays.length;
    g.day += 1; a.state = 'wander'; a.bowl = null; A.interact(a); out.d2 = a.fedDays.length; out.k2 = a.kind;
    g.day += 1; a.state = 'wander'; a.bowl = null; A.interact(a); out.k3 = a.kind;
    out.toasts = toasts; return out; });
  console.log(JSON.stringify(r));
  ok(r.c1 === r.c0 - 1 && r.d1 === 1, 'first feeding counts (1/3)');
  ok(r.c2 === r.c1 && r.same === 1, 'second feeding same day refused, food kept');
  ok(r.toasts.some(t => /1\/3/.test(t)) && r.toasts.some(t => /이미 먹였다/.test(t)), 'progress and refusal shown');
  ok(r.d2 === 2 && r.k2 === 'lone' && r.k3 === 'friend', 'tamed on the third day');
  console.log(errs.length ? errs : 'no errors'); console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close(); })();
