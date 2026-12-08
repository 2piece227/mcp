// 들개 테스트: 경계 자세로 물러나면 풀린다 / 뛰면 쫓아온다(더 빠르다) / 밤의 습격과 울타리
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=5');
  await p.waitForTimeout(600);
  // 탁 트인 강변공원에 개 한 마리만
  const setup = () => p.evaluate(() => {
    const pl = game.player; pl.x = 200; pl.y = 172; game.cam.x = pl.x; game.cam.y = pl.y; pl.stamina = 100;
    const keep = game.animals.list.find(a => a.kind === 'pack');
    game.animals.list = [keep]; keep.x = 200; keep.y = 172 - 11; keep.state = 'wander'; keep.chase = false; keep.ignoreT = 0; keep.calm = 0; keep.gone = false; keep.alpha = 1;
    const pk = game.animals.packs[keep.pack]; pk.x = 200; pk.y = 160; game._d = keep; game.gameMinutes = 10 * 60; game.today = null;
    return true;
  });
  await setup(); await p.waitForTimeout(700);
  console.log('alert near', await p.evaluate(() => game._d.state + ' faceTo=' + !!game.player.faceTo + ' dir=' + game.player.dir));
  await p.keyboard.down('KeyS'); await p.waitForTimeout(3800); await p.keyboard.up('KeyS');
  console.log('backed off slowly ->', await p.evaluate(() => game._d.state + ' ignore=' + (game._d.ignoreT || 0).toFixed(1) + ' hp=' + game.stats.hp + ' dist=' + Math.hypot(game._d.x - game.player.x, game._d.y - game.player.y).toFixed(1)));
  await p.screenshot({ path: SP + '/dogs_stance.png' });
  await setup(); await p.waitForTimeout(700);
  await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyS'); await p.waitForTimeout(2500); await p.keyboard.up('KeyS'); await p.keyboard.up('ShiftLeft');
  console.log('ran ->', await p.evaluate(() => game._d.state + ' chase=' + game._d.chase + ' hp=' + game.stats.hp + ' dist=' + Math.hypot(game._d.x - game.player.x, game._d.y - game.player.y).toFixed(1)));
  // 밤의 습격
  const r = await p.evaluate(() => {
    const out = {}; const B = game.map.base; game.day = 3; B.loot = [{ id: 'canned', n: 4 }];
    const rnd = Math.random; Math.random = () => 0.01;
    out.open = baseEnclosed(game); out.msg1 = nightRaid(game, null); out.left1 = B.loot.reduce((a, e) => a + e.n, 0);
    // 울타리로 두른다 (반경 5m 사각형, 문 닫힘)
    const cx = B.x + B.w / 2, fy = B.y + B.d;
    for (let x = cx - 6; x < cx + 6; x += 2) { placeObject(game, { kind: 'fence', x: x + 1, y: B.y - 2, rot: false }); placeObject(game, { kind: x === cx ? 'gate' : 'fence', x: x + 1, y: fy + 5, rot: false }); }
    for (let y = B.y - 2; y < fy + 5; y += 2) { placeObject(game, { kind: 'fence', x: cx - 6.2, y: y + 2, rot: true }); placeObject(game, { kind: 'fence', x: cx + 6.2, y: y + 2, rot: true }); }
    B.loot = [{ id: 'canned', n: 4 }];
    out.enclosed = baseEnclosed(game); out.msg2 = nightRaid(game, null); out.left2 = B.loot.reduce((a, e) => a + e.n, 0);
    Math.random = rnd; return out;
  });
  console.log('raid', JSON.stringify(r));
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
