// 지은 것 옮기기: B → 작업대 짓기 → G로 들어 → 다른 자리에 내려놓기 / 취소하면 제자리 / 옮기는 중 저장해도 사라지지 않음
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7'); await p.waitForTimeout(600);
  await p.evaluate(() => { const B = game.map.base, pl = game.player; pl.x = B.x + B.w / 2; pl.y = B.y + B.d + 3; game.cam.x = pl.x; game.cam.y = pl.y; game.bag.add('wood', 20); game.bag.add('scrap', 6); for (const a of game.animals.list) a.x += 500; });
  await p.waitForTimeout(200);
  const W = async (wx, wy, click = true) => { const pt = await p.evaluate(([wx, wy]) => { const v = game.view; return { x: (wx - v.left) * v.P * 2, y: (wy - v.top) * v.P * 2 }; }, [wx, wy]);
    await p.mouse.move(pt.x / 1920 * 1280, pt.y / 1080 * 720); await p.waitForTimeout(80); if (click) { await p.mouse.click(pt.x / 1920 * 1280, pt.y / 1080 * 720); await p.waitForTimeout(80); } };
  const base = await p.evaluate(() => { const B = game.map.base; return { cx: B.x + B.w / 2, fy: B.y + B.d }; });
  await p.keyboard.press('KeyB'); await p.keyboard.press('Digit3'); await p.waitForTimeout(50);
  await W(base.cx + 2.5, base.fy + 2);
  const r0 = await p.evaluate(() => game.objects.filter(o => o.kind === 'workbench').map(o => [o.x, o.y]));
  // 들기
  await W(base.cx + 2.5, base.fy + 1.8, false); await p.keyboard.press('KeyG'); await p.waitForTimeout(80);
  const lifted = await p.evaluate(() => ({ moving: !!(game.build && game.build.moving), n: game.objects.length, freed: !isBlocked(game.map, game.build.movingFrom.x, game.build.movingFrom.y - 0.3) }));
  // 들고 있는 중 저장 → 원래 자리로 저장
  const saved = await p.evaluate(() => { saveRun(game); return storeGet(SAVE_KEY).objects.filter(o => o.kind === 'workbench').length; });
  await W(base.cx - 2.5, base.fy + 3);
  const r1 = await p.evaluate(() => ({ at: game.objects.filter(o => o.kind === 'workbench').map(o => [o.x, o.y]), moving: !!game.build.moving, blocked: (() => { const o = game.objects.find(o => o.kind === 'workbench'); return isBlocked(game.map, o.x, o.y - 0.3); })(), wood: game.bag.count('wood') }));
  // 다시 들고 취소
  await W(r1.at[0][0], r1.at[0][1] - 0.2, false); await p.keyboard.press('KeyG'); await p.waitForTimeout(60); await p.keyboard.press('Escape'); await p.waitForTimeout(60);
  const r2 = await p.evaluate(() => ({ at: game.objects.filter(o => o.kind === 'workbench').map(o => [o.x, o.y]), build: !!game.build }));
  console.log(JSON.stringify({ r0, lifted, saved, r1, r2 }));
  const ok = r0.length === 1 && lifted.moving && lifted.freed && saved === 1 && r1.at.length === 1 && r1.at[0][0] !== r0[0][0] && r1.blocked && !r1.moving && r2.at.length === 1 && r2.at[0][0] === r1.at[0][0] && !errs.length;
  console.log(errs.length ? errs : 'no errors', ok ? 'PASS' : 'FAIL');
  await b.close();
})();
