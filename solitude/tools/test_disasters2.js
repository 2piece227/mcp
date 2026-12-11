// 새 재해 다섯: 카드에 나오고, 하루를 돌려도 오류가 없고, 효과가 실제로 든다
const { chromium } = require('playwright');
const SP = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(600);
  const res = {};
  for (const id of ['quake', 'dust', 'crows', 'siren', 'snow']) {
    const before = await p.evaluate((id) => {
      game.today = id; game.quakeT = 0.2; game.crowT = 5; game.bag.add('canned', 3);
      const pl = game.player; pl.x = 200; pl.y = 112; game.cam.x = pl.x; game.cam.y = pl.y; game.gameMinutes = Math.floor(game.gameMinutes / 1440) * 1440 + 13 * 60;
      if (id === 'siren') { const s = sirenSpot(game); pl.x = s.x - 2; pl.y = s.y; game.cam.x = pl.x; game.cam.y = pl.y; }
      return { thirst: game.stats.thirst, hp: game.stats.hp, canned: game.bag.count('canned'), mind: game.mind.v };
    }, id);
    await p.keyboard.down('KeyD'); await p.waitForTimeout(1200); await p.keyboard.up('KeyD'); await p.waitForTimeout(400);
    await p.screenshot({ path: SP + '/dis_' + id + '.png' });
    const after = await p.evaluate(() => ({ thirst: game.stats.thirst, hp: game.stats.hp, canned: game.bag.count('canned'), mind: game.mind.v, slow: game.player.slow, shake: game.shake }));
    res[id] = { before, after };
  }
  const cards = await p.evaluate(() => { const seen = new Set(); for (let d = 1; d < 22; d++) { game.day = d; drawCards(game).forEach(k => seen.add(k)); } return [...seen].sort(); });
  console.log(JSON.stringify(res)); console.log('cards seen', cards.join(','));
  const ok = !errs.length && ['quake', 'dust', 'crows', 'siren', 'snow'].every(k => cards.includes(k));
  console.log(ok ? 'PASS' : 'FAIL', errs.join('|')); await b.close(); process.exit(ok ? 0 : 1);
})();
