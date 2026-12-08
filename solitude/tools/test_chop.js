// 나무 베기 테스트: 텐트 옆 손도끼 줍기 → 손에 들기 → 나무 찍기 → 쓰러짐·장작 → 사흘 뒤 다시 자람
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7');
  await p.waitForTimeout(600);
  const r0 = await p.evaluate(() => {
    const d = game.drops.find(d => d.items.some(e => e.id === 'axe'));
    game.player.x = d.x; game.player.y = d.y - 0.3; return !!d;
  });
  console.log('axe drop', r0);
  await p.keyboard.press('KeyE'); await p.waitForTimeout(300);
  const btn = await p.evaluate(() => { const r = game.ui.regions.find(r => r.w === 200 && r.h === 44); return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; });
  if (btn) await p.mouse.click(btn.x / 1920 * 1280, btn.y / 1080 * 720);
  await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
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
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
