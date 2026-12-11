// 옥상 살림: 건물마다 다르고, 숫자 키로 한 번씩 쓰며, 저장·불러오기 뒤에도 쓴 것은 쓴 채로
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(700);
  const r = await p.evaluate(() => {
    game.intro = null; game.tut = null; game.tutPanel = null; game.gameMinutes = 11 * 60;
    const stairs = game.map.buildings.filter(b => b.enterable && roomTypeOf(b) === 'stairhall');
    const sets = new Set(stairs.map(b => roofFeats(game, b).map(f => f.id).join(',')));
    const bd = stairs.find(b => roofFeats(game, b).some(f => f.give));
    enterBuilding(game, bd);
    for (let k = 0; k < 30 && !game.roofView; k++) useRoomLink(game, game.inside.room.links.find(l => l.link.up));
    const F = roofFeats(game, bd), i = F.findIndex(f => f.give);
    const before = game.bag.slots.filter(Boolean).reduce((a, s) => a + s.n, 0);
    window.__k = i;
    return { kinds: sets.size, n: stairs.length, roof: !!game.roofView, feats: F.map(f => f.id), i, before, bi: game.map.buildings.indexOf(bd) };
  });
  await p.waitForTimeout(500);
  await p.keyboard.press('Digit' + (r.i + 1)); await p.waitForTimeout(200);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/roof.png' });
  const r2 = await p.evaluate((bi) => {
    const bd = game.map.buildings[bi], F = roofFeats(game, bd);
    const after = game.bag.slots.filter(Boolean).reduce((a, s) => a + s.n, 0);
    roofUse(game, window.__k); // 두 번째는 안 된다
    const after2 = game.bag.slots.filter(Boolean).reduce((a, s) => a + s.n, 0);
    roofEnd(game); while (game.inside) leaveRoom(game);
    saveRun(game); loadRun(game, storeGet(SAVE_KEY));
    return { used: F[window.__k].used, after, after2, usedAfterLoad: roofFeats(game, game.map.buildings[bi])[window.__k].used, quick: game.quickSel };
  }, r.bi);
  console.log(JSON.stringify({ ...r, ...r2 }));
  const ok = r.kinds >= 8 && r.roof && r2.used && r2.after > r.before && r2.after2 === r2.after && r2.usedAfterLoad && !errs.length;
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
