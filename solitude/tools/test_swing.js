// 휘두르기 조준: 옆을 보고 서 있어도 마우스 쪽(또는 가까운 나무)으로 돌아서 맞힌다
const { chromium } = require('playwright');
const SP = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7'); await p.waitForTimeout(600);
  const setup = () => p.evaluate(() => {
    game.bag.add('axe', 1); const i = game.bag.slots.findIndex(s => s && s.id === 'axe'); game.quick[0] = i; game.quickSel = 0;
    const pl = game.player; const t = game.nearbyTrees(80).filter(t => t.felled == null).sort((a, c) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(c.x - pl.x, c.y - pl.y))[0];
    pl.x = t.x + t.w + 0.7; pl.y = t.y + t.h; pl.dir = 'south'; game.cam.x = pl.x; game.cam.y = pl.y; game._t = t; t.hp = null;
    for (const a of game.animals.list) a.x += 500; return true;
  });
  await setup(); await p.waitForTimeout(300);
  // 1) 나무 쪽(왼쪽)을 클릭
  const hp0 = await p.evaluate(() => game._t.hp);
  await p.mouse.click(560, 330); await p.waitForTimeout(90);
  await p.screenshot({ path: SP + '/swing_mid.png' });
  await p.waitForTimeout(500);
  const r1 = await p.evaluate(() => ({ hp: game._t.hp, dir: game.player.dir }));
  console.log('click toward tree', hp0, '->', JSON.stringify(r1));
  // 2) 반대쪽(오른쪽 허공)을 클릭해도 가까운 나무로 돈다
  await p.evaluate(() => { game.player.stamina = 100; game.player.dir = 'south'; });
  await p.mouse.click(900, 600); await p.waitForTimeout(550);
  const r2 = await p.evaluate(() => ({ hp: game._t.hp, felled: game._t.felled, dir: game.player.dir }));
  console.log('click away (auto-aim)', JSON.stringify(r2));
  await p.screenshot({ path: SP + '/swing_hold.png' });
  const ok = r1.hp != null && (r2.hp < r1.hp || r2.felled != null);
  console.log(ok ? 'PASS' : 'FAIL', errs.join('|'));
  await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
