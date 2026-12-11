// 잠긴 문을 열 쇠파이프를 실제로 구할 수 있는지: 공사 자재 더미 → 뒤지기 → 쇠파이프
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  const piles = await p.evaluate(() => { const m = game.map, S = m.colS; return m.props.filter(q => q.kind === 'pipepile').map(q => { const cx = Math.floor((q.x + q.w / 2) * S), cy = Math.floor((q.y + q.h + 0.6) * S); let r = false; for (let oy = 0; oy < 4; oy++) for (let ox = -3; ox <= 3; ox++) if (m.reach[(cy + oy) * m.colW + cx + ox]) r = true; return { x: q.x, y: q.y, r, pipe: q.loot.some(l => l.id === 'pipe') }; }); });
  ok(piles.length >= 2 && piles.every(q => q.r && q.pipe), 'material piles reachable, each with a pipe: ' + JSON.stringify(piles));
  // 걸어가서 E로 뒤지고 가방에 넣는다
  await p.evaluate(() => { game.intro = null; game.tut = null; const q = game.map.props.find(o => o.kind === 'pipepile'); game.player.x = q.x + q.w / 2; game.player.y = q.y + q.h + 0.55; game.player.dir = 'north'; game.cam.x = game.player.x; game.cam.y = game.player.y; game.dlg.cur = null; game.dlg.queue = []; });
  await p.waitForTimeout(300);
  const tgt = await p.evaluate(() => { const t = game.target; return t && t.o && (t.o.kind + ' ' + t.o.label); });
  ok(/pipepile/.test(tgt || ''), 'pile is the target: ' + tgt);
  await p.keyboard.press('KeyE'); await p.waitForTimeout(3500);
  const got = await p.evaluate(() => { const q = game.map.props.find(o => o.kind === 'pipepile'); if (!q.searched) return 'not searched'; const c = __sol.containerOf(game, { type: 'prop', o: q }); const i = c.findIndex(l => l.id === 'pipe'); if (i >= 0) { game.bag.add('pipe', 1); c.splice(i, 1); } else { const d = game.drops.find(d => d.items.some(e => e.id === 'pipe')); if (!d) return 'no pipe: ' + JSON.stringify(c) + ' drops ' + JSON.stringify(game.drops.map(d => d.items)); game.bag.add('pipe', 1); } return game.bag.has('pipe'); });
  ok(got === true, 'searched pile, pipe in the bag: ' + got);
  ok(await p.evaluate(() => game.shutterTool() === 'pipe'), 'pipe counts as a prying tool');
  console.log(errs.length ? errs : 'no errors'); console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close(); })();
