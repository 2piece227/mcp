// 자동 저장: 아침이 오기 전에 창을 닫아도 타이틀에 이어하기가 뜬다. 지도가 바뀐 옛 저장도 몸·가방은 살려서 이어진다
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/web/index.html';
  await p.goto(url + '?seed=42'); await p.waitForTimeout(600);
  const out = {};
  out.before = await p.evaluate(() => { localStorage.clear(); game.intro = null; game.realTime += 25; game.bag.add('water', 3); game.player.x += 2; return game.clockText(); });
  await p.waitForTimeout(300);
  out.saved = await p.evaluate(() => !!localStorage.getItem('solitude.run.v2'));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.goto(url); await p.waitForTimeout(600);
  out.titleHasSave = await p.evaluate(() => game.mode === 'title' && !!localStorage.getItem('solitude.run.v2'));
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  out.cont = await p.evaluate(() => ({ mode: game.mode, water: game.bag.count ? game.bag.count('water') : null }));
  // 옛 저장(지도 표시 없음)
  await p.evaluate(() => { game.mode = 'title'; const s = JSON.parse(localStorage.getItem('solitude.run.v2')); delete s.nb; delete s.np; s.pos = [1, 1]; s.bld = [[0, 1, null, 'opened', null]]; localStorage.setItem('solitude.run.v2', JSON.stringify(s)); });
  await p.goto(url); await p.waitForTimeout(600); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  out.old = await p.evaluate(() => ({ mode: game.mode, atStart: Math.hypot(game.player.x - game.map.start.x, game.player.y - game.map.start.y) < 1, b0: !!game.map.buildings[0].searched }));
  out.errs = errs;
  console.log(JSON.stringify(out));
  await b.close();
})();
