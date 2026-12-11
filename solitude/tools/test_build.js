// 거점 짓기 테스트: B → 울타리 여러 개 → 문 여닫기 → 작업대 → 횃대 → 단계 오름 → 저장·불러오기 후 충돌 유지
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7');
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const B = game.map.base; const pl = game.player; pl.x = B.x + B.w / 2; pl.y = B.y + B.d + 3; game.cam.x = pl.x; game.cam.y = pl.y;
    game.bag.add('wood', 40); game.bag.add('scrap', 6); game.bag.add('cloth', 4);
    for (const a of game.animals.list) a.x += 500;
  });
  await p.waitForTimeout(200);
  await p.keyboard.press('KeyB'); await p.waitForTimeout(100);
  // UI 좌표 → 화면 좌표: 월드 지점(wx,wy)을 클릭
  const clickWorld = async (wx, wy) => {
    const pt = await p.evaluate(([wx, wy]) => { const v = game.view; return { x: (wx - v.left) * v.P * 2, y: (wy - v.top) * v.P * 2 }; }, [wx, wy]);
    await p.mouse.move(pt.x / 1920 * 1280, pt.y / 1080 * 720); await p.waitForTimeout(60);
    await p.mouse.click(pt.x / 1920 * 1280, pt.y / 1080 * 720); await p.waitForTimeout(80);
  };
  const base = await p.evaluate(() => { const B = game.map.base; return { cx: B.x + B.w / 2, fy: B.y + B.d }; });
  console.log('build open', await p.evaluate(() => !!game.build));
  // 울타리 4개 (가로), 문 1개
  for (let i = 0; i < 3; i++) await clickWorld(base.cx - 4 + i * 2, base.fy + 5);
  await p.keyboard.press('Digit2'); await p.waitForTimeout(50);
  await clickWorld(base.cx + 2, base.fy + 5);
  await p.keyboard.press('Digit1'); await p.keyboard.press('KeyR'); await p.waitForTimeout(50);
  await clickWorld(base.cx - 5, base.fy + 3.5);
  await p.keyboard.press('Digit3'); await clickWorld(base.cx + 3, base.fy + 2);  // 작업대
  await p.keyboard.press('Digit5'); await clickWorld(base.cx - 3, base.fy + 1.5); // 횃대
  await p.keyboard.press('Digit4'); await clickWorld(base.cx + 1.5, base.fy + 3); // 모닥불
  const st = await p.evaluate(() => ({ objs: game.objects.map(o => o.kind + (o.rot ? 'R' : '')).join(','), why: game.build && game.build.why, wood: game.bag.count('wood') }));
  console.log('placed', JSON.stringify(st));
  await p.screenshot({ path: SP + '/build1.png' });
  const coll = await p.evaluate(() => { const f = game.objects.find(o => o.kind === 'fence'); const g = game.objects.find(o => o.kind === 'gate');
    const r = objRect(f), gr = objRect(g); const a = isBlocked(game.map, r.x + r.w / 2, r.y + r.d / 2), b1 = isBlocked(game.map, gr.x + gr.w / 2, gr.y + gr.d / 2);
    buildUseObject(game, g); const b2 = isBlocked(game.map, gr.x + gr.w / 2, gr.y + gr.d / 2); return { fence: a, gateClosed: b1, gateOpen: b2 }; });
  console.log('collision', JSON.stringify(coll));
  await p.keyboard.press('KeyB');
  // 밤: 횃대가 켜지는지
  await p.evaluate(() => { game.gameMinutes = 21 * 60; });
  await p.waitForTimeout(400);
  console.log('torch lit', await p.evaluate(() => game.objects.filter(o => torchLit(game, o)).length + ' fires ' + game.fireSources().length));
  await p.screenshot({ path: SP + '/build2_night.png' });
  const r5 = await p.evaluate(() => { saveRun(game); const s = storeGet(SAVE_KEY); return s.objects.length; });
  console.log('saved objects', r5);
  // 캠프 옮기기: 다른 집 침대 → 그 집이 캠프, 지은 것은 남는다
  const mv = await p.evaluate(() => {
    const old = game.map.base, nb = game.map.buildings.find(b => b.enterable && b !== old && ['house', 'shack'].includes(b.kind));
    const n0 = game.objects.length; game.moveBase(nb, true); const d = game.campDoor();
    game.player.x = d.x; game.player.y = d.y + 1;
    return { moved: game.map.base === nb, inBase: game.inBaseArea(game.player.x, game.player.y), kept: game.objects.length === n0 };
  });
  console.log('camp move', JSON.stringify(mv));
  const re = await p.evaluate(() => { saveRun(game); const s = storeGet(SAVE_KEY); const b0 = game.map.base; loadRun(game, s); return game.map.base && game.map.base.x === b0.x && game.map.base.y === b0.y; });
  console.log('after load same camp', re);
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
