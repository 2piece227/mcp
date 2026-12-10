// 제작법 책: 재료별 거르기 · 재료 칸 → 쓰임 · 가방의 '쓰임 보기' · 짓기 모드로
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11');
  await p.waitForTimeout(600);
  await p.evaluate(() => { game.bag.add('wood', 7); game.bag.add('scrap', 3); game.bag.add('cloth', 2); for (const a of game.animals.list) a.x += 500; game.ui.open = 'bag'; game.ui.tab = 'craft'; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/cb_all.png' });
  // 화면 좌표 → 클릭 (UI 1920x1080 → 뷰포트 1600x900)
  const k = 1600 / 1920;
  const clickUI = (x, y) => p.mouse.click(x * k, y * k);
  const x0 = (1920 - 1640) / 2, y0 = (1080 - 880) / 2 - 20;
  // '지금 만들 수 있는 것'
  await clickUI(x0 + 24 + 100, y0 + 84 + 42 + 19); await p.waitForTimeout(200);
  const fc = await p.evaluate(() => game.ui.craftFilter); console.log('filter can', fc); if (fc !== '@can') errs.push('can filter');
  await p.screenshot({ path: SP + '/cb_can.png' });
  // 재료: 나무 (가진 재료가 먼저 정렬됨)
  await p.evaluate(() => { game.ui.craftFilter = 'wood'; game.ui.craftSel = null; }); await p.waitForTimeout(200);
  await p.screenshot({ path: SP + '/cb_wood.png' });
  const n = await p.evaluate(() => craftEntriesDbg().filter(e => e.need.wood).length);
  console.log('wood uses', n);
  // 가방 탭에서 '쓰임 보기'
  await p.evaluate(() => { game.ui.tab = 'bag'; game.ui.bagSel = game.bag.slots.findIndex(s => s && s.id === 'cloth'); }); await p.waitForTimeout(200);
  await p.screenshot({ path: SP + '/cb_bag.png' });
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
