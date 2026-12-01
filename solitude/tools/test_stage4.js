// 4단계 시나리오: 들개 무리 / 휘두르기 / 외톨이 개 길들이기 / 멧돼지 / 제작·모닥불·재배 / 별 보기
const { chromium } = require('playwright');
const SP = process.argv[2];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42');
  await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(600);
  const info = await p.evaluate(() => ({ packs: game.animals.packs.length, animals: game.animals.list.map(a => a.kind).join(',') }));
  console.log('animals', JSON.stringify(info));
  // 1) 들개 무리 근처
  await p.evaluate(() => { const a = game.animals.list.find(a => a.kind === 'pack'); const pl = game.player; pl.x = a.x + 9; pl.y = a.y + 1; if (isBlockedTest(pl)) {} game.cam.x = pl.x; game.cam.y = pl.y; game.gameMinutes = 10 * 60; function isBlockedTest() {} });
  await p.waitForTimeout(2500);
  console.log('pack states', await p.evaluate(() => game.animals.list.filter(a => a.kind === 'pack').slice(0, 5).map(a => a.state + '@' + Math.hypot(a.x - game.player.x, a.y - game.player.y).toFixed(1)).join(' ')));
  await p.screenshot({ path: SP + '/s4_pack.png' });
  // 휘두르기: 가장 가까운 개를 바라보게 하고 클릭 여러 번
  for (let i = 0; i < 6; i++) {
    await p.evaluate(() => { const pl = game.player; const a = game.animals.nearest(pl.x, pl.y, 30); if (a) { pl.x = a.x - 0.9; pl.y = a.y; pl.dir = 'east'; } });
    await p.mouse.click(640, 300); await p.waitForTimeout(500);
  }
  console.log('after swings', await p.evaluate(() => ({ hp: game.stats.hp.toFixed(0), wound: game.status.wound.toFixed(1), gone: game.animals.list.filter(a => a.gone).length, toasts: game.toasts.map(t => t.text).join('/') })));
  await p.screenshot({ path: SP + '/s4_swing.png' });
  // 2) 외톨이 개 길들이기: 서로 다른 날 3번
  for (let d = 0; d < 3; d++) {
    await p.evaluate((d) => {
      const a = game.animals.list.find(a => a.kind === 'lone' || a.kind === 'friend'); const pl = game.player;
      pl.x = a.x + 3; pl.y = a.y; game.bag.add('canned', 1); game.quick[0] = game.bag.slots.findIndex(s => s && s.id === 'canned'); game.quickSel = 0; game.day = 1 + d;
    }, d);
    await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForTimeout(200);
  }
  console.log('dog', await p.evaluate(() => { const a = game.animals.list.find(a => a.kind === 'lone' || a.kind === 'friend'); return a.kind + ' fedDays=' + (a.fedDays || []).join(','); }));
  await p.waitForTimeout(1500); await p.screenshot({ path: SP + '/s4_friend.png' });
  // 3) 제작: 재료를 주고 작업대 → 모닥불 → 화분
  await p.evaluate(() => { game.day = 3; const bb = game.map.base, pl = game.player; pl.x = bb.x + bb.w / 2; pl.y = bb.y + bb.d + 2; ['wood', 'scrap', 'cloth', 'plastic'].forEach(id => game.bag.add(id, 8)); game.bag.add('lighter', 1); game.bag.add('potato', 1); game.bag.add('dirty', 2); });
  await p.keyboard.press('Tab'); await p.waitForTimeout(150);
  await p.evaluate(() => { game.ui.tab = 'craft'; }); await p.waitForTimeout(150);
  await p.screenshot({ path: SP + '/s4_craft.png' });
  await p.evaluate(() => { __sol.craft(game, __sol.RECIPES.find(r => r.id === 'workbench')); }); await p.waitForTimeout(2300);
  await p.evaluate(() => { game.player.x += 2.5; __sol.craft(game, __sol.RECIPES.find(r => r.id === 'campfire')); }); await p.waitForTimeout(2300);
  await p.evaluate(() => { game.player.x -= 2.5; game.player.y += 0.8; __sol.craft(game, __sol.RECIPES.find(r => r.id === 'pot')); }); await p.waitForTimeout(2300);
  await p.keyboard.press('Tab');
  const objs = await p.evaluate(() => game.objects.map(o => o.kind).join(','));
  console.log('objects', objs);
  // 화분에 감자 심기, 물 주기
  await p.evaluate(() => { const pot = game.objects.find(o => o.kind === 'pot'); const pl = game.player; pl.x = pot.x; pl.y = pot.y + 1; game.quick[1] = game.bag.slots.findIndex(s => s && s.id === 'potato'); game.quickSel = 1; });
  await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForTimeout(150);
  await p.evaluate(() => { game.quick[1] = game.bag.slots.findIndex(s => s && s.id === 'dirty'); });
  await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForTimeout(150);
  console.log('pot', await p.evaluate(() => JSON.stringify(game.objects.find(o => o.kind === 'pot').crop)));
  // 모닥불: 불 붙이기, 밤
  await p.evaluate(() => { const f = game.objects.find(o => o.kind === 'campfire'); const pl = game.player; pl.x = f.x; pl.y = f.y + 1; game.quickSel = 4; game.gameMinutes = 21.5 * 60; });
  await p.waitForTimeout(150); await p.keyboard.press('KeyE'); await p.waitForTimeout(900);
  await p.screenshot({ path: SP + '/s4_fire_night.png' });
  // 4) 멧돼지
  await p.evaluate(() => { game.gameMinutes = 11 * 60; game.today = 'boar'; game.animals.spawnBoar(0); const bo = game.animals.list.find(a => a.kind === 'boar'); if (bo) { game.player.x = bo.x + 10; game.player.y = bo.y; } });
  await p.waitForTimeout(400); await p.screenshot({ path: SP + '/s4_boar.png' });
  await p.evaluate(() => { const bo = game.animals.list.find(a => a.kind === 'boar'); if (bo) { game.player.x = bo.x + 6; game.player.y = bo.y; } });
  await p.waitForTimeout(2500);
  console.log('boar', await p.evaluate(() => { const bo = game.animals.list.find(a => a.kind === 'boar'); return bo ? bo.state + ' hp=' + game.stats.hp.toFixed(0) : 'none'; }));
  // 5) 별 보기
  await p.evaluate(() => { game.animals.list = game.animals.list.filter(a => a.kind === 'friend'); game.today = null; game.gameMinutes = 22.5 * 60; game.lantern.on = false; const m = game.map; const pk = m.buildings.find(b => b.isBase); });
  const sky = await p.evaluate(() => { const m = game.map; for (let y = 60; y < m.H - 60; y += 3) for (let x = 60; x < m.W - 60; x += 3) { const g = m.ground[y * m.W + x]; if (g === __sol.G.PARK && !__sol.isBlocked(m, x, y) && game.fireSources().every(f => Math.hypot(f.x - x, f.y - y) > 8)) { game.player.x = x + 0.5; game.player.y = y + 0.5; game.cam.x = x; game.cam.y = y; return [x, y]; } } return null; });
  await p.waitForTimeout(500);
  const tgt = await p.evaluate(() => game.target && game.target.type);
  await p.keyboard.press('KeyE'); await p.waitForTimeout(1500);
  console.log('sky', JSON.stringify(sky), 'target', tgt, 'stargazing', await p.evaluate(() => !!game.stargazing), 'mind', await p.evaluate(() => game.mind.v.toFixed(1)));
  await p.screenshot({ path: SP + '/s4_stars.png' });
  console.log(errs.length ? 'ERRORS: ' + errs.slice(0, 5).join(' | ') : 'no errors');
  await b.close();
})();
