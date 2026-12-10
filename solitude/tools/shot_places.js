// 장소별 낮 스크린샷: node tools/shot_places.js <outdir> [zoom]
const { chromium } = require('playwright');
const SPOTS = [['gyedan', 50, 60], ['stairs', 31, 44], ['villa', 48, 100], ['market', 140, 96], ['northeast', 134, 72], ['road', 100, 118]];
(async () => {
  const [out, zoom] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=3'); await p.waitForTimeout(1500);
  for (const [name, x, y] of SPOTS) {
    await p.evaluate(([x, y, z]) => { game.player.x = x; game.player.y = y; game.cam.x = x; game.cam.y = y; game.clock = 12 * 60; if (game.time) game.time = 12; if (z) { game.zoomPick = +z; game.cam.zoom = +z; } }, [x, y, zoom || 0]);
    await p.waitForTimeout(700); await p.screenshot({ path: `${out}/place_${name}.png` });
  }
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
