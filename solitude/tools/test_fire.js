// 모닥불: 다 탄 불도 나무를 넣으면 다시 붙는다 · 불에 닿으면 덴다
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const pl = game.player; const o = makeObject('campfire', pl.x + 3, pl.y); o.lit = true; o.fuel = 0.0001; game.objects.push(o);
    game.today = 'clear'; game.bag.add('lighter', 1); game.bag.add('wood', 3);
    for (let i = 0; i < 30 && o.lit; i++) game.update(0.2); const out = { wentOut: !o.lit, ash: o.ash };
    out.label = objectLabel(game, o); useObject(game, o); out.relit = o.lit; out.fuel = o.fuel;
    game.update(0.1); out.stillLit = o.lit;
    return out;
  });
  console.log('relight', JSON.stringify(r));
  if (!r.wentOut || !r.relit || !r.stillLit) errs.push('campfire relight');
  const hp0 = await p.evaluate(() => { const o = game.objects.find(q => q.kind === 'campfire'); game.player.x = o.x; game.player.y = o.y - 0.1; return game.stats.hp; });
  await p.waitForTimeout(300);
  const after = await p.evaluate(() => { const o = game.objects.find(q => q.kind === 'campfire'); return { hp: game.stats.hp, d: Math.hypot(game.player.x - o.x, game.player.y - o.y) }; });
  console.log('burn', hp0, JSON.stringify(after)); if (!(after.hp < hp0) || after.d < 0.45) errs.push('no burn');
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
