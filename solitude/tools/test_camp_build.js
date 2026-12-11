// 캠프 짓기: 작업대는 캠프 집 안에, 모닥불은 현관 앞에 (작업대가 집 안에 있어도 밖에서 지을 수 있어야 한다)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const g = game, S = __sol, B = id => S.BUILD.find(x => x.id === id), out = {};
    g.bag.add('wood', 12); g.bag.add('scrap', 4);
    // 1) 집 안: 작업대
    g.objects = []; enterBuilding(g, g.map.base); const R = g.inside.room, pl = g.player;
    g.build = { sel: 0, rot: false, ghost: null };
    let spot = null; for (let y = R.y0 + 1.5; y < R.y1 - 1 && !spot; y += 0.5) for (let x = R.x0 + 1.5; x < R.x1 - 1.5 && !spot; x += 0.5) { pl.x = x; pl.y = y + 1.5; const o = { kind: 'workbench', x, y, rot: false }; if (!S.buildBlockReason(g, B('workbench'), o)) spot = o; }
    out.benchSpot = !!spot; if (spot) S.placeObject(g, spot);
    out.fireInside = S.buildBlockReason(g, B('campfire'), { kind: 'campfire', x: pl.x, y: pl.y - 1.5, rot: false });
    exitBuilding(g);
    // 2) 밖, 현관 앞: 모닥불
    const d = g.campDoor(); let fire = null;
    for (let k = 2; k < 10 && !fire; k += 0.5) for (const dx of [0, 2, -2, 3, -3]) { pl.x = d.x + dx; pl.y = d.y + k + 1; const o = { kind: 'campfire', x: d.x + dx, y: d.y + k, rot: false }; const why = S.buildBlockReason(g, B('campfire'), o); if (!why) { fire = o; break; } out.lastWhy = why; }
    out.fireOutside = !!fire; if (fire) S.placeObject(g, fire);
    out.hasBench = S.campHasBench(g); out.objs = g.objects.map(o => o.kind);
    return out;
  });
  console.log(JSON.stringify(r));
  if (!r.benchSpot || !r.fireOutside) errs.push('camp build flow broken');
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
