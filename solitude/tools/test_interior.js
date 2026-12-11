// 건물 안 테스트: 편의점 문 앞 E → 안으로 → 가구 뒤지기 → 의자 부수기 → 문간으로 나오기 → 저장에 남는지
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11');
  await p.waitForTimeout(600);
  const rooms = await p.evaluate(() => Object.values(game.map.rooms).map(r => r.type + '@' + r.x0 + ',' + r.y0 + '-' + r.y1).join(' '));
  console.log('rooms', rooms, 'valid', await p.evaluate(() => game.map.valid));
  for (const want of ['home', 'store']) {
    const info = await p.evaluate((want) => {
      const m = game.map, pl = game.player;
      const t = m.buildings.find(b => b.enterable && roomTypeOf(b) === want); if (t.state === 'shuttered') t.state = 'opened';
      pl.x = t.x + t.w / 2; pl.y = t.y + t.d + 0.6; game.cam.x = pl.x; game.cam.y = pl.y; game._b = t;
      for (const a of game.animals.list) a.x += 500;
      return { kind: t.kind, fac: t.facility, state: t.state };
    }, want);
    await p.waitForTimeout(200);
    console.log('\n==', want, JSON.stringify(info), 'target:', await p.evaluate(() => game.target && game.target.type));
    await p.keyboard.press('KeyE'); await p.waitForTimeout(500);
    console.log('inside?', await p.evaluate(() => !!game.inside && game.inside.room.type + ' at ' + game.player.x.toFixed(1) + ',' + game.player.y.toFixed(1)));
    await p.screenshot({ path: SP + `/in_${want}.png` });
    // 뒤질 수 있는 가구마다 다가가 E
    const furn = await p.evaluate(() => game.inside.room.furn.filter(q => q.searchable && !q.gone).length);
    let got = 0;
    for (let i = 0; i < furn; i++) {
      const ok = await p.evaluate((i) => { const q = game.inside.room.furn.filter(q => q.searchable && !q.gone)[i]; const pl = game.player; pl.x = q.x + q.w / 2; pl.y = q.y + q.h + 0.45; return q.label; }, i);
      await p.waitForTimeout(80); await p.keyboard.press('KeyE');
      await p.waitForTimeout(3400);
      const r = await p.evaluate(() => ({ open: game.ui.open, n: game.ui.container ? game.ui.container.items.reduce((a, e) => a + e.n, 0) : -1, t: game.ui.container && game.ui.container.title }));
      got += Math.max(0, r.n);
      if (i === 0) await p.screenshot({ path: SP + `/in_${want}_container.png` });
      await p.keyboard.press('Escape'); await p.waitForTimeout(50);
      console.log('  ', ok, JSON.stringify(r));
    }
    // 부술 수 있는 것
    const br = await p.evaluate(() => { const q = game.inside.room.furn.find(q => q.breakable); if (!q) return null; game.bag.add('axe', 1); const i = game.bag.slots.findIndex(s => s && s.id === 'axe'); game.quick[0] = i; game.quickSel = 0; const pl = game.player; pl.x = q.x + q.w / 2; pl.y = q.y + q.h + 0.5; pl.dir = 'north'; return q.label; });
    if (br) { for (let k = 0; k < 3; k++) { await p.evaluate(() => { game.player.stamina = 100; game.player.dir = 'north'; }); await p.mouse.click(640, 300); await p.waitForTimeout(500); } }
    console.log('  break', br, await p.evaluate(() => game.inside.room.furn.filter(q => q.gone).map(q => q.label).join(',') + ' wood=' + game.bag.count('wood')));
    // 문간으로 걸어 나가기
    await p.evaluate(() => { const r = game.inside.room; game.player.x = r.door.x; game.player.y = r.door.y; });
    await p.keyboard.down('KeyS'); await p.waitForTimeout(700); await p.keyboard.up('KeyS');
    console.log('  out?', await p.evaluate(() => !game.inside && Math.hypot(game.player.x - (game._b.x + game._b.w / 2), game.player.y - (game._b.y + game._b.d)) < 3), 'searched', await p.evaluate(() => game._b.searched));
  }
  const sv = await p.evaluate(() => { saveRun(game); const s = storeGet(SAVE_KEY); return s.bld.filter(x => x[4]).length; });
  console.log('saved interiors', sv);
  // 같은 방 틀을 다른 집으로: 가구가 새것인지
  const other = await p.evaluate(() => { const m = game.map; const t = m.buildings.filter(b => b.enterable && !b.isBase && b.state !== 'shuttered' && ['home', 'oldhouse', 'house1f'].includes(roomTypeOf(b)))[1]; enterBuilding(game, t);
    const r = game.inside.room.furn.filter(q => q.searchable && !q.gone).map(q => q.searched ? 1 : 0).join(''); const g2 = game.inside.room.furn.filter(q => q.gone && !q.deco).length; exitBuilding(game); return r + ' gone=' + g2; });
  console.log('other home furniture searched flags', other);
  await p.waitForTimeout(1200);
  const fd = await p.evaluate(() => game.fade);
  console.log('fade after exit (should be 0)', fd);
  if (fd > 0.01) errs.push('fade stuck ' + fd);
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
