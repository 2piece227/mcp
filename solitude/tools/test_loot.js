// 직접 줍는 파밍: 가구를 뒤지면 물건이 바닥에 튀어나오고, E로 하나씩 줍는다
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11'); await p.waitForTimeout(700);
  const info = await p.evaluate(() => { for (const a of game.animals.list) a.x += 500;
    const t = game.map.buildings.find(b => b.enterable && !b.isBase && roomTypeOf(b) === 'home') || game.map.buildings.find(b => b.enterable && roomTypeOf(b) === 'home'); if (t.state === 'shuttered') t.state = 'opened'; t.state = 'intact'; enterBuilding(game, t);
    const f = game.inside.room.furn.filter(q => q.searchable); const q = f[0];
    // 물건이 있게 미리 채운다
    q.loot = [{ id: 'canned', n: 1 }, { id: 'water', n: 2 }, { id: 'cloth', n: 1 }];
    game.player.x = q.x + q.w / 2; game.player.y = q.y + q.h + 0.6; game.player.dir = 'north'; return q.label; });
  await p.waitForTimeout(300);
  console.log('furniture', info, 'target', await p.evaluate(() => game.target && game.target.o.label));
  await p.keyboard.press('KeyE');
  await p.waitForTimeout(3500);
  const drops = await p.evaluate(() => game.drops.filter(d => d.loot).map(d => d.items[0].id + 'x' + d.items[0].n));
  console.log('spilled', drops.join(','), 'ui', await p.evaluate(() => game.ui.open));
  if (drops.length !== 3) errs.push('expected 3 drops');
  await p.screenshot({ path: SP + '/loot_spill.png' });
  // 하나씩 줍기
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { const d = game.drops.find(d => d.loot); game.player.x = d.x; game.player.y = d.y + 0.3; });
    await p.waitForTimeout(250);
    const lab = await p.evaluate(() => game.target && game.target.type === 'drop' ? dropLabelDbg(game.target.o) : (game.target && game.target.type));
    await p.keyboard.press('KeyE'); await p.waitForTimeout(250);
    console.log('pick', lab);
  }
  const bag = await p.evaluate(() => ['canned', 'water', 'cloth'].map(id => id + game.bag.count(id)).join(' '));
  console.log('bag', bag, 'left', await p.evaluate(() => game.drops.filter(d => d.loot).length));
  await p.screenshot({ path: SP + '/loot_after.png' });
  // 다시 E: 이미 뒤졌다
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
