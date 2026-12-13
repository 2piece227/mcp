// 시작 튜토리얼 (2026-12-11): 연구소 → 손전등 → 빈 병 → 비상구 → 철문 → 약수터에서 마심 → 클로즈 아웃 → 타이틀
// → 첫 집 → 뒤지기 → 침대로 캠프 → 작업대 → 모닥불. 걷기는 순간이동으로 줄이고 E는 진짜 키로 누른다.
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2] || '.'; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42&intro'); await p.evaluate(() => localStorage.clear());
  const st = () => p.evaluate(() => ({ phase: game.intro && game.intro.phase, step: game.tut && game.tut.step, x: +game.player.x.toFixed(1), y: +game.player.y.toFixed(1), clock: game.clockText(), target: game.target && (game.target.o.actLabel || game.target.o.label || game.target.type), bag: game.bag.slots.filter(Boolean).map(s => s.id + s.n).join(','), dlg: game.dlg.cur && game.dlg.cur.kind + ':' + game.dlg.cur.text, panel: game.tutPanel && game.tutPanel.n + ' ' + game.tutPanel.title, mark: game.tut && game.tut.mark && game.tut.mark.label }));
  const tp = (x, y) => p.evaluate(([x, y]) => { game.player.x = x; game.player.y = y; game.player.dir = 'north'; }, [x, y]);
  const E = async () => { await p.keyboard.press('KeyE'); await p.waitForTimeout(500); };
  const log = async (n, shot) => { const s = await st(); console.log(n, JSON.stringify(s)); if (shot) await p.screenshot({ path: `${S}/in_${n}.png` }); return s; };
  // 프롤로그: 글이 찍히는 동안 한 장, E로 넘긴다
  await p.waitForTimeout(2600); await log('prologue', 1);
  for (let i = 0; i < 8 && (await st()).phase === 'prologue'; i++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(350); }
  await p.waitForTimeout(1800); await log('pod_wait', 1);
  await p.waitForTimeout(5500); await log('pod_mash', 1);
  for (let i = 0; i < 30 && !(await p.evaluate(() => game.intro.openT != null)); i++) { await p.keyboard.press('KeyE'); await p.waitForTimeout(70); }
  await p.waitForTimeout(500); await log('pod_open', 1);
  await p.waitForTimeout(2600); await log('wake', 1);
  if ((await st()).phase !== 'lab') errs.push('pod did not open');
  { // 연구소 안에서 실제로 걸어지는지 (바닥이 막히면 시작부터 갇힌다)
    const a = await p.evaluate(() => [game.player.x, game.player.y]);
    for (const k of ['KeyD', 'KeyS']) { await p.keyboard.down(k); await p.waitForTimeout(500); await p.keyboard.up(k); }
    const b2 = await p.evaluate(() => [game.player.x, game.player.y]);
    if (Math.hypot(b2[0] - a[0], b2[1] - a[1]) < 1) errs.push('cannot walk in lab'); console.log('lab walk', a, '->', b2);
  }
  // 불 꺼진 연구소: 비상계단 문은 손전등 없이는 못 연다 → 책상 서랍에서 꺼진 손전등 → F로 켠다
  const pos = act => p.evaluate(a => { const o = game.map.props.find(q => q.act === a); return [o.x + o.w / 2, o.iy + 0.3]; }, act);
  await p.waitForTimeout(3200); await log('dark_lab', 1);
  await tp(...(await pos('labdesk'))); await p.waitForTimeout(200); await E(); await log('desk', 1);
  if (await p.evaluate(() => game.lantern.on || !game.lantern.have)) errs.push('flashlight should be found switched off');
  await p.keyboard.press('KeyF'); await p.waitForTimeout(400); await log('flash', 1);
  if ((await st()).step !== 'exit') errs.push('turning the light on should point at the stair door');
  const ex = await p.evaluate(() => { const o = game.map.props.find(q => q.act === 'labexit'); return [o.x + o.w / 2, o.iy]; });
  // 비상계단 문이 휘어 안 열린다 → 바닥의 쇠파이프 → 비틀어 연다
  await tp(...ex); await p.waitForTimeout(200); await E(); await log('jammed', 1);
  if ((await st()).step !== 'pipe' || (await st()).phase !== 'lab') errs.push('door should be jammed without a pipe');
  await tp(...(await pos('labpipe'))); await p.waitForTimeout(400); await log('pipe_seen', 1); await E(); await log('pipe', 1);
  if (!(await p.evaluate(() => game.bag.has('pipe')))) errs.push('pipe not picked up');
  await tp(...ex); await p.waitForTimeout(200); await E(); await p.waitForTimeout(1200); await log('prying', 1);
  await p.waitForTimeout(2200); await log('pried', 1);
  if ((await st()).step !== 'bottle') errs.push('door should open after prying');
  // 열린 문으로 계단을 올라 복도를 진짜로 걷는다 (막혀 있으면 여기서 걸린다)
  const walkTo = async (tx, ty, n) => { for (let i = 0; i < (n || 400); i++) { const s = await p.evaluate(() => ({ x: game.player.x, y: game.player.y })); const dx = tx - s.x, dy = ty - s.y; if (Math.hypot(dx, dy) < 0.5) return true; const keys = []; if (dx > 0.25) keys.push('KeyD'); if (dx < -0.25) keys.push('KeyA'); if (dy > 0.25) keys.push('KeyS'); if (dy < -0.25) keys.push('KeyW'); for (const k of keys) await p.keyboard.down(k); await p.waitForTimeout(60); for (const k of keys) await p.keyboard.up(k); } return false; };
  if (!(await walkTo(329, 12.2))) errs.push('could not walk through the stair door'); await log('stairs', 1);
  if (!(await walkTo(329, 5))) errs.push('could not climb the stairs'); await log('hall', 1);
  const bo = await pos('labbottle');
  if (!(await walkTo(bo[0], bo[1], 900))) errs.push('could not walk down the corridor'); await log('bottle_reach', 1);
  await E(); await log('bottle', 1);
  if (!(await p.evaluate(() => game.bag.has('bottle') && game.bag.has('lighter')))) errs.push('bottle not picked');
  const out = await pos('labout'); await walkTo(out[0], out[1]); await E(); await p.waitForTimeout(1500); await log('outside', 1);
  if ((await st()).phase !== 'outside') errs.push('did not get out');
  await p.waitForTimeout(5200); await log('thirst', 1);
  // 약수터까지는 진짜로 걸어 본다 (길이 막혀 있으면 여기서 걸린다)
  const sp = await p.evaluate(() => { const o = game.map.props.find(q => q.act === 'spring'); return [o.x + o.w / 2, o.iy + 0.2]; });
  for (let i = 0; i < 600; i++) { const s = await p.evaluate(() => ({ x: game.player.x, y: game.player.y })); const dx = sp[0] - s.x, dy = sp[1] - s.y; if (Math.hypot(dx, dy) < 0.6) break; const keys = []; if (dx > 0.3) keys.push('KeyD'); if (dx < -0.3) keys.push('KeyA'); if (dy > 0.3) keys.push('KeyS'); if (dy < -0.3) keys.push('KeyW'); for (const k of keys) await p.keyboard.down(k); await p.waitForTimeout(50); for (const k of keys) await p.keyboard.up(k); }
  await log('at_spring', 1); await E(); await p.waitForTimeout(500); await log('drink', 1); await p.waitForTimeout(3300); await log('close_a', 1); await p.waitForTimeout(1300); await log('close', 1);
  await p.waitForTimeout(1700); await log('title0', 1); await p.waitForTimeout(2500); await log('title', 1);
  await p.waitForTimeout(5000); await log('after', 1); await p.waitForTimeout(2500); await log('after2', 1);
  const fh = await p.evaluate(() => { const f = game.map.firstHouse; return [f.x + f.w / 2, f.y + f.d + 2.5]; });
  await tp(fh[0], fh[1] + 6); await p.waitForTimeout(400); await log('house_arrow', 1);
  await tp(...fh); await p.waitForTimeout(300); await tp(fh[0], fh[1] - 1.6); await p.waitForTimeout(300); await log('door', 1); await E(); await p.waitForTimeout(800); await log('inside', 1);
  // 가구 하나 뒤지기 (나무·고철이 든 첫 가구)
  await p.evaluate(() => { const R = game.inside.room, q = R.furn.find(f => f.searchable); game.player.x = q.x + q.w / 2; game.player.y = q.y + q.h + 0.5; });
  await p.waitForTimeout(200); await E(); await p.waitForTimeout(2500); await log('search', 1); console.log('cont0', await p.evaluate(() => JSON.stringify({ open: game.ui.open, c: game.ui.container && game.ui.container.items })));
  for (let i = 0; i < 6; i++) { const d = await p.evaluate(() => game.drops[0] && [game.drops[0].x, game.drops[0].y]); if (!d) break; await tp(d[0], d[1] + 0.2); await p.waitForTimeout(150); await E(); }
  await p.waitForTimeout(300); await log('took'); console.log('cont', await p.evaluate(() => JSON.stringify({ open: game.ui.open, c: game.ui.container && game.ui.container.items, drops: game.drops.map(d => d.items) })));
  await p.evaluate(() => { const R = game.inside.room, q = R.furn.find(f => f.furn === 'bedf'); game.player.x = q.x + q.w / 2; game.player.y = q.y + q.h + 0.5; });
  await p.waitForTimeout(300); await log('bed'); await E(); await p.waitForTimeout(400); await log('claim', 1);
  const bed = await p.evaluate(() => { const R = game.inside.room, q = R.furn.find(f => f.furn === 'bedf'); return [q.x - 0.6, q.y + q.h / 2]; });
  await p.keyboard.press('KeyB'); await p.waitForTimeout(300); await log('build', 1);

  console.log('base', await p.evaluate(() => !!game.map.base && game.map.base === game.map.firstHouse));
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors'); await b.close();
})();
