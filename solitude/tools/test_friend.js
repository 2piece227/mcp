// 길들인 개: 휘둘러도 맞지 않고, 저장·이어하기 뒤에도 곁에 있고, 길들인 날 밥을 먹은 것으로 친다
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const A = game.animals, a = A.list.find(a => a.kind === 'lone'); if (!a) return { err: 'no lone' };
    game.bag.add('canned', 3); const sl = game.bag.slots.findIndex(s => s && s.id === 'canned'); game.quick[0] = sl; game.quickSel = 0;
    a.fedDays = [game.day - 2, game.day - 1]; A.interact(a);
    const out = { kind: a.kind, lastFed: a.lastFed, day: game.day };
    a.x = game.player.x + 1; a.y = game.player.y; a.state = 'follow'; a.bowl = null;
    game.quickSel = 1; game.player.dir = 'east'; game.player.stamina = 100; A.swing(); out.afterSwing = a.kind;
    game.morning(); out.afterMorning = { kind: a.kind, hungry: a.hungryDays };
    saveRun(game); return out;
  });
  console.log(JSON.stringify(r));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(600);
  const r2 = await p.evaluate(() => { loadRun(game, storeGet(SAVE_KEY)); const f = game.animals.friend(); return f ? { kind: f.kind, fed: f.fedDays.length } : null; });
  console.log('after load', JSON.stringify(r2));
  const ok = r.kind === 'friend' && r.afterSwing === 'friend' && r.afterMorning.kind === 'friend' && r.afterMorning.hungry === 0 && r2 && r2.kind === 'friend';
  console.log(ok ? 'PASS' : 'FAIL', errs.join('|')); await b.close(); process.exit(ok && !errs.length ? 0 : 1);
})();
