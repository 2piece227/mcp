// 도시의 생물: 비둘기 떼가 날아오르고, 고양이에게 먹이를 주고, 집 안 쥐, 첫날 들개 무리
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11'); await p.waitForTimeout(700);
  await p.evaluate(() => { for (const a of game.animals.list) a.x += 500; game.player.x = 150; game.player.y = 120; game.cam.x = 150; game.cam.y = 120; });
  await p.waitForTimeout(6000);
  const w = await p.evaluate(() => ({ flocks: game.wild.flocks.length, birds: game.wild.flocks.reduce((a, f) => a + f.birds.length, 0), cats: game.wild.cats.length, passers: game.wild.passers.length }));
  console.log('spawned', JSON.stringify(w));
  // 비둘기 옆으로 순간이동 → 날아오름
  await p.evaluate(() => { const f = game.wild.flocks[0]; if (f) { game.player.x = f.x + 6; game.player.y = f.y + 1; game.cam.x = game.player.x; game.cam.y = game.player.y; } });
  await p.waitForTimeout(300); await p.screenshot({ path: SP + '/wild_birds.png' });
  await p.evaluate(() => { const f = game.wild.flocks[0]; if (f) { game.player.x = f.x + 2; } });
  await p.waitForTimeout(400);
  console.log('flock state', await p.evaluate(() => game.wild.flocks[0] && game.wild.flocks[0].state));
  await p.screenshot({ path: SP + '/wild_fly.png' });
  // 고양이 앞에 생선 들고
  await p.evaluate(() => { const pl = game.player; game.wild.cats = [{ x: pl.x + 1.8, y: pl.y, state: 'sit', t: 0, col: ['#c98a4a', '#e0a866'], face: -1, calm: 3, alpha: 1 }]; game.wild.flocks = []; game.bag.add('tuna', 1); const i = game.bag.slots.findIndex(s => s && s.id === 'tuna'); game.quick[0] = i; game.quickSel = 0; });
  await p.waitForTimeout(300);
  console.log('target', await p.evaluate(() => game.target && game.target.type), 'mind', await p.evaluate(() => game.mind.v.toFixed(1)));
  await p.screenshot({ path: SP + '/wild_cat.png' });
  await p.keyboard.press('KeyE'); await p.waitForTimeout(400);
  const fed = await p.evaluate(() => ({ state: game.wild.cats[0] && game.wild.cats[0].state, tuna: game.bag.count('tuna'), mind: game.mind.v.toFixed(1) }));
  console.log('fed', JSON.stringify(fed)); if (fed.state !== 'fed') errs.push('cat not fed');
  // 큰길 근처: 들개 무리
  await p.evaluate(() => { game.wild.passedOnce = false; game.player.x = 60; game.player.y = 118.5; game.cam.x = 60; game.cam.y = 118; });
  await p.waitForTimeout(9000);
  console.log('passers', await p.evaluate(() => game.wild.passers.length));
  await p.screenshot({ path: SP + '/wild_pack.png' });
  // 집 안 쥐
  await p.evaluate(() => { const t = game.map.buildings.find(b => b.enterable && !b.isBase && roomTypeOf(b) === 'home') || game.map.buildings.find(b => b.enterable && !b.isBase && ['oldhouse', 'banjiha', 'house1f'].includes(roomTypeOf(b))); t.state = 'looted'; enterBuilding(game, t); });
  await p.waitForTimeout(1500);
  console.log('rats', await p.evaluate(() => game.wild.rats.length));
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
