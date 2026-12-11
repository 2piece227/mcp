// 실내 스크린샷: node tools/shot_room.js <방종류,...> <출력 폴더>   예) home,oneroom /tmp/out
const { chromium } = require('playwright');
(async () => {
  const [types, out] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(900);
  for (const t of types.split(',')) {
    const ok = await p.evaluate((t) => {
      if (game.inside) exitBuilding(game);
      const bd = game.map.buildings.find(b => b.enterable && b.state !== 'shuttered' && roomTypeOf(b) === t);
      if (!bd) return false; enterBuilding(game, bd);
      const r = game.inside && game.inside.room; if (r) { game.player.x = (r.x0 + r.x1) / 2; game.player.y = r.y1 - 1.2; }
      game.gameMinutes = 12 * 60; return true;
    }, t);
    await p.waitForTimeout(700);
    if (ok) await p.screenshot({ path: `${out}/room_${t}.png` }); else console.log('no', t);
  }
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
