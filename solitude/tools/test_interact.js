// 상호작용 시나리오 테스트: 뒤지기 → 물건 창 → 모두 가져가기 → 가방 → 먹기 → 거점에서 잠
const { chromium } = require('playwright');
const SP = process.argv[2];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42');
  await p.waitForTimeout(600);
  // 가까운 편의점(없으면 아무 들어갈 수 있는 건물) 문 앞으로 순간이동
  const info = await p.evaluate(() => {
    const m = game.map, pl = game.player;
    const cands = m.buildings.filter(b => b.enterable && b.reachable && !b.isBase && b.state !== 'shuttered' && b.state !== 'looted');
    cands.sort((a, c) => (a.facility === 'conv' ? -1000 : 0) + Math.hypot(a.x - pl.x, a.y - pl.y) - ((c.facility === 'conv' ? -1000 : 0) + Math.hypot(c.x - pl.x, c.y - pl.y)));
    const t = cands[0]; pl.x = t.x + t.w / 2; pl.y = t.y + t.d + 0.6; game.cam.x = pl.x; game.cam.y = pl.y;
    return { facility: t.facility, kind: t.kind, state: t.state };
  });
  console.log('target', JSON.stringify(info));
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/it1_prompt.png' });
  await p.keyboard.press('KeyE');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: SP + '/it2_searching.png' });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: SP + '/it3_container.png' });
  // '모두 가져가기' 버튼 클릭 (UI 좌표 → 화면 좌표)
  const btn = await p.evaluate(() => { const r = game.ui.regions.find(r => r.w === 200 && r.h === 44); return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null; });
  if (btn) await p.mouse.click(btn.x / 1920 * 1280, btn.y / 1080 * 720);
  await p.waitForTimeout(300);
  const bagStr = () => p.evaluate(() => game.bag.slots.map(s => s ? s.id + 'x' + s.n : '-').join(' ') + ' | open=' + game.ui.open);
  console.log('after take-all', await bagStr());
  await p.keyboard.press('KeyE'); await p.waitForTimeout(100);
  console.log('after E', await bagStr());
  await p.keyboard.press('Tab'); await p.waitForTimeout(100);
  console.log('after Tab', await bagStr());
  await p.waitForTimeout(200);
  // 첫 칸 선택 후 '쓰기'
  const slot0 = await p.evaluate(() => { const r = game.ui.regions[0]; return { x: r.x + 40, y: r.y + 40 }; });
  await p.mouse.click(slot0.x / 1920 * 1280, slot0.y / 1080 * 720);
  await p.waitForTimeout(200);
  await p.screenshot({ path: SP + '/it4_bag.png' });
  const before = await p.evaluate(() => ({ ...game.stats, bag: game.bag.slots.filter(Boolean).map(s => s.id + 'x' + s.n).join(' ') }));
  const use = await p.evaluate(() => { const r = game.ui.regions.find(r => r.w === 150); return r ? { x: r.x + 75, y: r.y + 20 } : null; });
  if (use) await p.mouse.click(use.x / 1920 * 1280, use.y / 1080 * 720);
  await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({ ...game.stats, bag: game.bag.slots.filter(Boolean).map(s => s.id + 'x' + s.n).join(' ') }));
  console.log('before', JSON.stringify(before)); console.log('after ', JSON.stringify(after));
  await p.keyboard.press('Tab');
  // 거점에서 잠
  await p.evaluate(() => { const b = game.map.base, pl = game.player; pl.x = b.x + b.w / 2; pl.y = b.y + b.d + 0.6; game.cam.x = pl.x; game.cam.y = pl.y; game.gameMinutes = 22 * 60; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: SP + '/it5_sleep_prompt.png' });
  await p.keyboard.press('KeyE');
  await p.waitForTimeout(4000);
  const morning = await p.evaluate(() => ({ day: game.day, clock: game.clockText(), ...game.stats }));
  console.log('morning', JSON.stringify(morning));
  await p.screenshot({ path: SP + '/it6_morning.png' });
  console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
