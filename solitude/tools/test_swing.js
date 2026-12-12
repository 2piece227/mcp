// 휘두르기: 마우스로 겨눈 쪽으로 휘두르고, 휘두르는 동안 걸어도 몸이 돌지 않는다. 겨눈 쪽 비스듬한 개는 맞고, 등 뒤 개는 안 맞는다.
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11'); await p.waitForTimeout(700);
  const setup = () => p.evaluate(() => {
    const g = game, pl = g.player; g.mode = 'play';
    pl.x = 150; pl.y = 66; pl.dir = 'south'; pl.stamina = 100; g.swingCool = 0;
    g.bag.add('axe', 1); const i = g.bag.slots.findIndex(s => s && s.id === 'axe'); g.quick[0] = i; g.quickSel = 0;
    const A = g.animals.list.filter(a => a.kind === 'pack');
    for (const a of g.animals.list) a.x += 900;
    const front = A[0], back = A[1];
    Object.assign(front, { x: pl.x + 1.0, y: pl.y - 0.6 - 1.3, state: 'idle', hits: 0, gone: false, flash: 0 }); // 위쪽 비스듬히 (북북동)
    Object.assign(back, { x: pl.x, y: pl.y + 1.6, state: 'idle', hits: 0, gone: false, flash: 0 }); // 등 뒤 (남쪽)
    g._f = front; g._b = back; g.cam.x = pl.x; g.cam.y = pl.y;
  });
  await setup(); await p.waitForTimeout(150);
  // 화면에서 주인공 위쪽 지점에 마우스 클릭 (북쪽으로 겨눔), 동시에 D(동쪽)로 걷는다
  const scr = await p.evaluate(() => { const v = game.view, pl = game.player; return { x: (pl.x - v.left) * v.P * 2 / (game.worldCanvas ? 1 : 1), y: (pl.y - 0.6 - 3 - v.top) * v.P * 2 }; });
  const box = await p.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, cw: c.width }; });
  const k = box.w / box.cw;
  await p.keyboard.down('KeyD');
  await p.mouse.click(box.l + scr.x * k / 2 * 2 / 2, box.t + scr.y * k / 2 * 2 / 2);
  const dirs = [];
  for (let i = 0; i < 5; i++) { await p.waitForTimeout(40); dirs.push(await p.evaluate(() => game.player.dir + (game.player.swingFx > 0 ? '*' : ''))); }
  await p.screenshot({ path: SP + '/swing.png' });
  await p.keyboard.up('KeyD');
  const r = await p.evaluate(() => ({ vec: game.player.swingVec && game.player.swingVec.map(v => +v.toFixed(2)), frontHit: game._f.hits, frontState: game._f.state, backHit: game._b.hits, backState: game._b.state }));
  console.log('dirs during swing', dirs.join(' '), JSON.stringify(r));
  const swinging = dirs.filter(d => d.endsWith('*'));
  const ok = swinging.length >= 2 && swinging.every(d => d.startsWith('north')) && r.frontHit > 0 && r.backHit === 0;
  console.log(ok ? 'PASS' : 'FAIL', 'errors:', errs.length ? errs : 'none');
  await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
