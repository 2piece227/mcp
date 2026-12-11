// 하나아파트 (2026-12-12): 판상형 12층 · 라인마다 출입구 · 1층 현관(우편함·게시판·멈춘 엘리베이터) → 계단으로 층마다
// 두 집 · 대부분 잠김 · 쇠파이프로 비틀어 열면 그 집은 늘 열려 있다 · 저장·불러오기 뒤에도.
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2] || '.';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], fails = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const E = async () => { await p.keyboard.press('KeyE'); await p.waitForTimeout(450); };
  const st = () => p.evaluate(() => ({ type: game.inside && game.inside.type, key: game.inside && game.inside.key, floor: game.inside && game.inside.floor, target: game.target && (game.target.type === 'prop' ? interactLabel(game, game.target) : game.target.type), dlg: game.dlg.cur && game.dlg.cur.text }));
  const apts = await p.evaluate(() => game.map.buildings.filter(b => b.roomType === 'aptslab').map(b => ({ no: b.aptNo, doors: b.doors.map(f => [b.x + b.w * f, b.y + b.d + 0.5]), en: b.enterable })));
  ok(apts.length === 5 && apts.every(a => a.en), `5 apartment blocks enterable: ${apts.map(a => a.no)}`);
  // 오른쪽 출입구(2라인)로 들어간다
  const A = apts[1];
  await p.evaluate(([x, y]) => { game.player.x = x; game.player.y = y; game.player.dir = 'north'; }, A.doors[1]); await p.waitForTimeout(300);
  ok(await p.evaluate(() => game.target && game.target.type === 'bldg' && game.target.door === 1), 'second entrance targeted');
  await E(); await p.waitForTimeout(600);
  let s = await st(); console.log(JSON.stringify(s)); await p.screenshot({ path: `${S}/apt_lobby.png` });
  ok(s.type === 'aptlobby' && /2라인 1층/.test(s.key), 'lobby of line 2');
  // 엘리베이터: 못 탄다
  await p.evaluate(() => { const e = game.inside.room && game.map.props.find(q => q.room === 'aptlobby' && q.act === 'aptelev'); game.player.x = e.x + 1; game.player.y = e.iy + 0.2; }); await p.waitForTimeout(250); await E();
  ok(await p.evaluate(() => /버튼|표시등|승강로/.test(JSON.stringify(game.dlg))), 'elevator is dead');
  // 층마다 두 집: 대부분 잠김
  const units = await p.evaluate(() => { const b = game.inside.b, out = []; for (let f = 1; f <= 12; f++) out.push(...floorUnits(game, b, f).map(u => [u.short, u.locked])); return out; });
  const locked = units.filter(u => u[1]).length; console.log('units', JSON.stringify(units));
  ok(units.length === 24 && /^\d+0[34]호$/.test(units[0][0]) && locked >= 12 && locked < 24, `line-2 units 03/04호, locked ${locked}/24`);
  // 계단으로 3층까지
  for (let i = 0; i < 2; i++) { await p.evaluate(() => { const L = game.inside.room.links.find(q => q.link.up); game.player.x = L.x + L.w / 2; game.player.y = L.iy + 0.1; }); await p.waitForTimeout(250); await E(); await p.waitForTimeout(400); }
  s = await st(); console.log(JSON.stringify(s)); await p.screenshot({ path: `${S}/apt_hall.png` });
  ok(s.type === 'apthall' && s.floor === 3, 'climbed to 3F');
  // 잠긴 집 하나 → 맨손이면 안 열린다 → 쇠파이프로 비틀어 연다
  const slot = await p.evaluate(() => { const us = floorUnits(game, game.inside.b, game.inside.floor); let i = us.findIndex(u => u.locked && !pried(game.inside.b, u.key)); return i; });
  let opened = false;
  if (slot >= 0) {
    const go = () => p.evaluate(sl => { const L = game.inside.room.links.find(q => q.link.slot === sl); game.player.x = L.x + L.w / 2; game.player.y = L.iy + 0.1; }, slot);
    await go(); await p.waitForTimeout(250); await E();
    ok((await st()).type === 'apthall', 'locked without tool');
    await p.evaluate(() => game.bag.add('pipe', 1)); await go(); await p.waitForTimeout(250);
    console.log('label', (await st()).target);
    await E(); await p.waitForTimeout(3800);
    ok(await p.evaluate(sl => { const us = floorUnits(game, game.inside.b, game.inside.floor); return pried(game.inside.b, us[sl].key); }, slot), 'pried open with pipe');
    await go(); await p.waitForTimeout(250); await E(); await p.waitForTimeout(600);
    s = await st(); console.log(JSON.stringify(s)); await p.screenshot({ path: `${S}/apt_unit.png` }); opened = s.type === 'aptunit';
    ok(opened, 'entered the pried unit');
    // 집 구조: 뒤질 가구가 모두 손 닿는 곳에
    ok(await p.evaluate(() => roomReachableDbg(game)), 'unit furniture reachable');
  } else ok(false, 'no locked unit on 3F to test');
  // 저장 → 불러오기 뒤에도 그 문은 열려 있다
  ok(await p.evaluate(no => { saveRun(game); const s = storeGet(SAVE_KEY); const b = game.map.buildings.find(q => q.aptNo === no); b.interior = null; loadRun(game, s); const b2 = game.map.buildings.find(q => q.aptNo === no); return !!(b2.interior && b2.interior.pried && b2.interior.pried.length); }, A.no), 'pried door kept after load');
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors');
  console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close();
})();
