// 나무 베기 테스트: 텐트 옆 손도끼 줍기 → 손에 들기 → 나무 찍기 → 쓰러짐·장작 → 사흘 뒤 다시 자람
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7');
  await p.waitForTimeout(600);
  const r0 = await p.evaluate(() => {
    const free = !game.drops.some(d => d.items.some(e => e.id === 'axe'));
    game.bag.add('wood', 2); game.bag.add('scrap', 2);
    __sol.craft(game, __sol.RECIPES.find(r => r.id === 'axe')); return free;
  });
  console.log('no free axe at start', r0);
  await p.waitForTimeout(2400);
  const st = await p.evaluate(() => {
    const i = game.bag.slots.findIndex(s => s && s.id === 'axe'); game.quick[0] = i; game.quickSel = 0;
    // 가장 가까운 나무 남쪽에 서서 북쪽을 본다
    const pl = game.player; const t = game.nearbyTrees(60).sort((a, c) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(c.x - pl.x, c.y - pl.y))[0];
    pl.x = t.x + t.w / 2; pl.y = t.y + t.h + 0.6; pl.dir = 'north'; game.cam.x = pl.x; game.cam.y = pl.y; game._t = t;
    for (const a of game.animals.list) a.x += 500; // 개는 치운다
    return { axe: i, hint: game.hint && game.hint.text, wood: game.bag.count('wood') };
  });
  console.log('holding', JSON.stringify(st));
  for (let k = 0; k < 5; k++) {
    await p.evaluate(() => { game.player.stamina = 100; game.player.dir = 'north'; });
    await p.mouse.click(640, 300); await p.waitForTimeout(520);
    console.log('hit', k, await p.evaluate(() => JSON.stringify({ hp: game._t.hp, felled: game._t.felled, wood: game.bag.count('wood'), dur: game.bag.slots[game.quick[0]] && game.bag.slots[game.quick[0]].dur })));
    if (k === 1) await p.screenshot({ path: SP + '/chop1.png' });
  }
  await p.waitForTimeout(400);
  await p.screenshot({ path: SP + '/chop2_stump.png' });
  const walk = await p.evaluate(() => { const t = game._t; return isBlocked(game.map, t.x + t.w / 2, t.y + t.h / 2); });
  console.log('stump blocked?', walk);
  // 맨손 가지 꺾기
  const r2 = await p.evaluate(() => {
    game.quickSel = 1; const pl = game.player; const t = game.nearbyTrees(60).filter(t => t.felled == null).sort((a, c) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(c.x - pl.x, c.y - pl.y))[0];
    pl.x = t.x + t.w / 2; pl.y = t.y + t.h + 0.6; pl.dir = 'north'; game._t2 = t; return game.bag.count('wood');
  });
  await p.mouse.click(640, 300); await p.waitForTimeout(520);
  await p.evaluate(() => { game.player.stamina = 100; });
  await p.mouse.click(640, 300); await p.waitForTimeout(520);
  console.log('branch', r2, '->', await p.evaluate(() => game.bag.count('wood') + ' day=' + game._t2.branchDay + ' say=' + (game.speech && game.speech.text)));
  // 사흘 뒤
  const r3 = await p.evaluate(() => { game.player.x += 5; for (let i = 0; i < 3; i++) game.morning(); const t = game._t; return { felled: t.felled, blocked: isBlocked(game.map, t.x + t.w / 2, t.y + t.h / 2) }; });
  console.log('after 3 mornings', JSON.stringify(r3));
  // 저장·불러오기
  const r4 = await p.evaluate(() => { const t = game._t; game.player.x -= 5; t.hp = 1; saveRun(game); const i = game.map.props.indexOf(t); const s = storeGet(SAVE_KEY); return { trees: s.trees.length, idx: i }; });
  console.log('save', JSON.stringify(r4));
  // 소방서: 셔터 → 안 → 도끼 걸이 → 소방도끼 (닳지 않고 두 번에 쓰러뜨림)
  const fs = await p.evaluate(() => {
    const b = game.map.buildings.find(b => b.facility === 'firestation'); b.state = 'opened'; enterBuilding(game, b);
    const q = game.inside.room.furn.find(f => f.furn === 'axerack'); const loot = q.loot.map(e => e.id).join(',');
    game.bag.add('fireaxe', 1); exitBuilding(game);
    const i = game.bag.slots.findIndex(s => s && s.id === 'fireaxe'); game.quick[0] = i; game.quickSel = 0;
    const pl = game.player; const t = game.nearbyTrees(60).filter(t => t.felled == null).sort((a, c) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(c.x - pl.x, c.y - pl.y))[0];
    pl.x = t.x + t.w / 2; pl.y = t.y + t.h + 0.6; pl.dir = 'north'; game.cam.x = pl.x; game.cam.y = pl.y; game._t3 = t; return { room: game.map.rooms.firestation ? 'yes' : 'no', loot, state: b.state };
  });
  console.log('firestation', JSON.stringify(fs));
  for (let k = 0; k < 2; k++) { await p.evaluate(() => { game.player.stamina = 100; game.player.dir = 'north'; }); await p.mouse.click(640, 300); await p.waitForTimeout(520); }
  console.log('fireaxe 2 hits felled', await p.evaluate(() => game._t3.felled != null), 'dur', await p.evaluate(() => JSON.stringify(game.bag.slots[game.quick[0]])));
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
