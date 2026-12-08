const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2]; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1500);
  await p.screenshot({ path: S + '/s1_start.png' });
  // 가장 가까운 집 앞으로 가서 뒤지기
  await p.evaluate(() => { const g = game, m = g.map, P = g.player; let best, bd = 1e9; for (const b of m.buildings) if (b.enterable && !b.isBase) { const d = Math.hypot(b.x - P.x, b.y - P.y); if (d < bd) { bd = d; best = b; } } P.x = best.x + best.w / 2; P.y = best.y + best.d + 0.4; });
  await p.waitForTimeout(500); await p.keyboard.press('KeyE'); await p.waitForTimeout(6500);
  await p.screenshot({ path: S + '/s2_search.png' });
  await p.keyboard.press('Escape'); await p.keyboard.press('Tab'); await p.waitForTimeout(400); await p.screenshot({ path: S + '/s3_bag.png' }); await p.keyboard.press('Tab');
  await p.evaluate(() => { game.gameMinutes = 22 * 60; }); await p.waitForTimeout(800); await p.screenshot({ path: S + '/s4_night.png' });
  await p.keyboard.press('KeyF'); await p.waitForTimeout(500); await p.screenshot({ path: S + '/s5_lantern.png' });
  await p.evaluate(() => { game.gameMinutes = 23.99 * 60; }); await p.waitForTimeout(1500); await p.screenshot({ path: S + '/s6_cards.png' });
  await b.close();
})();
