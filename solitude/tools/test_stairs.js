// 계단: 느려지고, 카메라가 물러나고, 혼잣말이 나온다. 새 맵 동선 점검
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2]; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  await p.evaluate(() => { game.player.x = 31.5; game.player.y = 36; game.cam.x = 31.5; game.cam.y = 35; game.gameMinutes = 9 * 60; });
  await p.keyboard.down('KeyS'); await p.waitForTimeout(2600); 
  const mid = await p.evaluate(() => ({ y: game.player.y, zoom: game.cam.zoom, said: game.saidStairs }));
  await p.screenshot({ path: S + '/stairs_mid.png' });
  await p.waitForTimeout(9000); await p.keyboard.up('KeyS'); await p.waitForTimeout(2500);
  const end = await p.evaluate(() => ({ y: game.player.y, zoom: game.cam.zoom, place: game.currentPlace && game.currentPlace.name }));
  // 집 안 구조가 여러 가지인지
  const rooms = await p.evaluate(() => { const c = {}; for (const b of game.map.buildings) if (b.enterable) { const t = roomTypeOf(b); c[t] = (c[t] || 0) + 1; } return c; });
  // 원룸에 들어가 보기
  const inside = await p.evaluate(() => { const b = game.map.buildings.find(b => b.enterable && roomTypeOf(b) === 'stairhall'); enterBuilding(game, b); return { room: game.inside && game.inside.room.name, units: game.inside.room.furn.filter(f => f.act === 'roomlink').length }; });
  await p.waitForTimeout(600); await p.screenshot({ path: S + '/room_banjiha.png' });
  console.log(JSON.stringify({ mid, end, rooms, inside })); console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
