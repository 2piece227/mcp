// 캠프 꾸리기 튜토리얼: 텐트로 → 뒤지기 → 작업대 → 모닥불 · 징조는 캠프 밖에서도 보인다
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11');
  await p.waitForTimeout(600);
  const step = () => p.evaluate(() => game.tut && game.tut.step);
  await p.evaluate(() => { tutStart(game); for (const a of game.animals.list) a.x += 500; });
  console.log('start', await step(), await p.evaluate(() => game.hint && game.hint.text));
  await p.screenshot({ path: SP + '/tut_go.png' });
  await p.evaluate(() => { const bs = game.map.base; game.player.x = bs.x + bs.w / 2; game.player.y = bs.y + bs.d + 1.5; game.cam.x = game.player.x; game.cam.y = game.player.y; });
  await p.waitForTimeout(300);
  console.log('near tent', await step());
  await p.evaluate(() => { game.openContainer({ type: 'bldg', o: game.map.base }); const c = game.ui.container; while (c.items.length) game.takeFromContainer ? game.takeFromContainer(0) : c.items.shift(); game.ui.open = null; game.ui.container = null; });
  await p.waitForTimeout(300);
  console.log('after search', await step(), 'wood', await p.evaluate(() => game.bag.count('wood')), 'scrap', await p.evaluate(() => game.bag.count('scrap')));
  const place = (k) => p.evaluate((k) => { const r = __sol.RECIPES.find(r => r.id === k); const pl = game.player; game.player.x += k === 'campfire' ? 0 : 0; __sol.craft(game, r); return !!game.crafting; }, k);
  console.log('craft bench started', await place('workbench'));
  await p.waitForTimeout(4500);
  console.log('objects', await p.evaluate(() => game.objects.map(o => o.kind).join(',')), 'step', await step());
  if (await step() === 'bench') await p.evaluate(() => { const pl = game.player; game.objects.push(makeObject('workbench', pl.x + 2, pl.y)); });
  await p.waitForTimeout(300);
  console.log('step', await step());
  await p.evaluate(() => { if (!game.objects.some(o => o.kind === 'campfire')) { const pl = game.player; game.objects.push(makeObject('campfire', pl.x - 2, pl.y + 1)); } });
  await p.waitForTimeout(300);
  console.log('done?', await step(), await p.evaluate(() => game.hint && game.hint.text));
  await p.screenshot({ path: SP + '/tut_done.png' });
  // 징조: 캠프에서 멀리 떨어져도 앞면
  const c = await p.evaluate(() => { game.player.x = 200; game.player.y = 120; game.openCards(); const r = game.cards.hidden; game.chooseCard(0); return r; });
  console.log('cards hidden far from camp', c);
  if (c) errs.push('cards hidden');
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
