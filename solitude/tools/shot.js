// 로컬 스크린샷: node tools/shot.js <seed> <out.png> [keys...]   예) KeyD:2 ShiftLeft+KeyW:1.5
const { chromium } = require('playwright');
(async () => {
  const [seed, out, ...steps] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?debug&seed=' + seed);
  await p.waitForTimeout(800);
  for (const s of steps) {
    const [keys, sec] = s.split(':'); const ks = keys.split('+');
    for (const k of ks) await p.keyboard.down(k);
    await p.waitForTimeout(+sec * 1000);
    for (const k of ks) await p.keyboard.up(k);
  }
  await p.waitForTimeout(300);
  await p.screenshot({ path: out });
  const info = await p.evaluate(() => ({ x: game.player.x, y: game.player.y, fps: game.fps, place: game.placeName(), zoom: game.cam.zoom }));
  console.log(JSON.stringify(info), errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
