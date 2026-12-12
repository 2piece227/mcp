// 같은 방 틀을 쓰는 두 집: A 집에 버린 물건이 B 집에 보이면 안 된다. 다시 A에 가면 있어야 하고, 저장 뒤에도 남아야 한다.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11');
  await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const g = game, m = g.map, out = {};
    const by = {}; for (const b of m.buildings) if (b.enterable) (by[roomTypeOf(b)] = by[roomTypeOf(b)] || []).push(b);
    const type = Object.keys(by).find(k => by[k].length >= 2 && !by[k][0].doors); const [A, B] = by[type]; out.type = type;
    const seen = () => g.drops.filter(d => dropHere(g, d)).reduce((a, d) => a + d.items.filter(e => e.id === 'stone').reduce((x, e) => x + e.n, 0), 0);
    enterBuilding(g, A); g.dropItem('stone', 3); out.inA = seen(); out.tag = JSON.stringify(g.drops[g.drops.length - 1].room);
    // 뒤진 가구에서 튀어나온 물건도 이 집 것
    exitBuilding(g);
    out.outside = seen();
    enterBuilding(g, B); out.inB = seen(); out.targetB = g.target && g.target.type === 'drop'; exitBuilding(g);
    enterBuilding(g, A); out.backA = seen(); exitBuilding(g);
    saveRun(g); const s = storeGet(SAVE_KEY); loadRun(g, s);
    const A2 = g.map.buildings[m.buildings.indexOf(A)], B2 = g.map.buildings[m.buildings.indexOf(B)];
    enterBuilding(g, B2); out.loadB = seen(); exitBuilding(g);
    enterBuilding(g, A2); out.loadA = seen(); exitBuilding(g);
    return out;
  });
  console.log(JSON.stringify(r));
  const ok = r.inA === 3 && r.outside === 0 && r.inB === 0 && r.backA === 3 && r.loadB === 0 && r.loadA === 3 && !r.targetB;
  console.log(ok ? 'PASS' : 'FAIL', 'errors:', errs.length ? errs : 'none');
  await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
