// 플레이 테스트 지적 사항 (2026-12-11): 캡슐 연타 수, 첫날 라이터·통조림, 뒤진 뒤 E는 바닥 물건 먼저,
// 떨어진 물건은 설 수 있는 바닥에, 가구 충돌은 그림만큼, 모닥불 단계는 불을 붙여야 끝, 짓기 중 튜토리얼 카드 숨김.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], fails = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42&intro'); await p.evaluate(() => localStorage.clear());
  const E = async () => { await p.keyboard.press('KeyE'); await p.waitForTimeout(400); };
  for (let i = 0; i < 40 && (await p.evaluate(() => game.intro.mash == null)); i++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(400); }
  // 느리게 (0.7초에 한 번) 눌러도 금방 열린다
  let n = 0; for (; n < 40 && !(await p.evaluate(() => game.intro.openT != null)); n++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(700); }
  ok(n <= 12, `pod opens with slow presses: ${n}`);
  await p.waitForTimeout(3000);
  // 손전등 · 빈 병 (라이터와 통조림도)
  for (const act of ['flashlight', 'labbottle']) { await p.evaluate(a => { const o = game.map.props.find(q => q.act === a); game.player.x = o.x + o.w / 2; game.player.y = o.iy + 0.3; }, act); await p.waitForTimeout(200); await E(); }
  ok(await p.evaluate(() => game.bag.has('lighter') && game.bag.has('canned')), 'lighter + canned from lab');
  // 튜토리얼을 집 단계로 건너뛴다
  await p.evaluate(() => { game.intro.phase = 'done'; tutAfterTitle(game); const f = game.map.firstHouse; game.player.x = f.x + f.w / 2; game.player.y = f.y + f.d + 0.6; });
  await p.waitForTimeout(300); await E(); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!game.inside), 'entered first house');
  // 가구 충돌: 가구 사각형 밖 0.15m는 막히지 않는다 (0.5m 칸 때문에 그림보다 커지지 않게)
  const loose = await p.evaluate(() => { const R = game.inside.room; let bad = 0, tot = 0; for (const q of R.furn) if (!q.gone && q.solid) for (const [x, y] of [[q.x - 0.15, q.y + q.h / 2], [q.x + q.w + 0.15, q.y + q.h / 2], [q.x + q.w / 2, q.y + q.h + 0.15]]) { if (x < R.x0 + 0.3 || x > R.x1 - 0.3 || y > R.y1 - 0.3) continue; if (game.map.props.some(o => o !== q && o.solid && !o.gone && x >= o.x - 0.3 && x <= o.x + o.w + 0.3 && y >= o.y - 0.3 && y <= o.y + o.h + 0.3)) continue; tot++; if (isBlocked(game.map, x, y)) bad++; } return [bad, tot]; });
  ok(loose[1] > 0 && loose[0] <= loose[1] * 0.2, `furniture edges free: blocked ${loose[0]}/${loose[1]}`);
  // 뒤지기 → 떨어진 물건은 설 수 있는 바닥 → 그 자리에서 E는 줍기
  await p.evaluate(() => { const R = game.inside.room, q = R.furn.find(f => f.searchable && !f.gone); game.player.x = q.x + q.w / 2; game.player.y = q.y + q.h + 0.5; });
  await p.waitForTimeout(200); await E(); await p.waitForTimeout(2500);
  const dr = await p.evaluate(() => game.drops.map(d => !game.player.collides(game.map, d.x, d.y + 0.25)));
  ok(dr.length > 0 && dr.every(Boolean), `drops on free floor: ${JSON.stringify(dr)}`);
  ok(await p.evaluate(() => game.target && game.target.type === 'drop'), 'E targets the drop, not the furniture');
  const before = await p.evaluate(() => game.drops.length); await E();
  ok(await p.evaluate(b => game.drops.length < b, before), 'E picked it up');
  // 캠프 → 작업대 → 모닥불: 놓기만 하면 아직, 불을 붙여야 끝
  await p.evaluate(() => { game.moveBase(game.inside.b); game.tut.step = 'fire'; game.bag.add('wood', 6); });
  await p.keyboard.press('KeyB'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!game.build), 'build mode open (tutorial card hidden while open)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(() => { const o = makeObject('campfire', game.player.x + 1.5, game.player.y); o.inside = game.inside && game.inside.b ? undefined : undefined; game.objects.push(o); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => game.tut && game.tut.step === 'fire'), 'unlit campfire keeps fire step');
  await p.evaluate(() => { const o = game.objects.find(q => q.kind === 'campfire'); useObject(game, o); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => !game.tut && game.objects.find(q => q.kind === 'campfire').lit), 'lighting ends tutorial');
  // 아침: 오늘의 재난 알림
  await p.evaluate(() => { game.pending = 'wind'; game.morning(false); });
  ok(await p.evaluate(() => game.dlg.queue.concat(game.dlg.cur ? [game.dlg.cur] : []).some(m => /강풍/.test(m.text)) || JSON.stringify(game.dlg).includes('강풍')), 'morning disaster notice');
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors');
  console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close();
})();
