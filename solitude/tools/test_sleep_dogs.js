// 잠 연출(밤하늘·시계·N일차) + 들개: 가만히 서 있으면 결국 물린다 / 몸통이 벽·물건에 박히지 않는다
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2] || '.'; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(800);
  // --- 잠 ---
  await p.evaluate(() => { for (const a of game.animals.list) a.x += 900; game.gameMinutes = 22 * 60; game.sleep(); });
  await p.waitForTimeout(700); await p.screenshot({ path: S + '/sl1_close.png' });
  await p.waitForTimeout(900); const c = await p.evaluate(() => !!game.cards); console.log('cards at midnight', c);
  await p.keyboard.press('Digit1'); await p.keyboard.press('Digit1'); await p.waitForTimeout(300);
  await p.waitForTimeout(1300); await p.screenshot({ path: S + '/sl2_night.png' });
  await p.waitForTimeout(1800); await p.screenshot({ path: S + '/sl3_late.png' });
  await p.waitForTimeout(1300); await p.screenshot({ path: S + '/sl4_dawn.png' });
  await p.waitForTimeout(2500); const w = await p.evaluate(() => ({ day: game.day, clock: game.clockText(), sleeping: !!game.sleeping, fade: game.fade })); console.log('woke', JSON.stringify(w));
  if (w.day !== 2 || w.sleeping) errs.push('did not wake on day 2');
  // --- 들개: 열린 곳에서 가만히 서 있기 ---
  const r = await p.evaluate(() => {
    const g = game, A = g.animals, dog = A.list.find(a => a.kind === 'pack'); g.today = null;
    A.list = A.list.filter(a => a === dog); const pl = g.player;
    // 넓은 대로 위
    pl.x = 200; pl.y = g.map.roads.ave ? 0 : 0; const sp = g.map.roads.ave.sp[Math.floor(g.map.roads.ave.sp.length * 0.6)]; pl.x = sp[0]; pl.y = sp[1]; pl.moving = false; pl.running = false;
    dog.x = pl.x + 7; dog.y = pl.y; A.packs[dog.pack].x = pl.x + 10; A.packs[dog.pack].y = pl.y; // 무리 영역 안에서 dog.state = 'wander'; dog.gone = false; dog.alpha = 1; dog.chase = false; dog.ignoreT = 0; dog.cool = 0;
    g.gameMinutes = 14 * 60; const hp0 = g.stats.hp; let bit = -1;
    for (let i = 0; i < 60 * 20; i++) { A.update(1 / 60); if (g.stats.hp < hp0) { bit = i / 60; break; } }
    return { bitAfterSec: bit, hp0, hp: g.stats.hp };
  });
  console.log('stand still', JSON.stringify(r)); if (r.bitAfterSec < 0) errs.push('dog never bit a player standing still');
  // --- 들개: 집·벽 쪽으로 몰아도 몸통이 막힌 칸에 들어가지 않는다 ---
  const r2 = await p.evaluate(() => {
    const g = game, A = g.animals, m = g.map, bd = m.buildings.find(b => b.enterable && b.w > 8); let bad = 0, steps = 0;
    const dogs = []; for (let i = 0; i < 4; i++) { const a = new (A.list[0].constructor)('pack', bd.x + bd.w / 2 + (i - 1.5) * 2, bd.y + bd.d + 3, { pack: 0 }); dogs.push(a); }
    A.list = dogs; const pl = g.player; pl.x = bd.x + bd.w / 2; pl.y = bd.y + 1; // 플레이어를 건물 '안쪽'에 두어 개들이 벽으로 밀어붙이게
    for (let i = 0; i < 60 * 8; i++) { for (const a of dogs) { a.state = 'threat'; a.chase = true; a.cool = 99; } A.update(1 / 60); for (const a of dogs) { steps++; if (isBlocked(m, a.x, a.y)) bad++; } }
    // 맞아서 밀려날 때
    for (const a of dogs) { a.state = 'knock'; a.t = 0.6; a.vx = 0; a.vy = -12; a.gone = false; }
    for (let i = 0; i < 60; i++) { A.update(1 / 60); for (const a of dogs) { steps++; if (isBlocked(m, a.x, a.y)) bad++; } }
    return { bad, steps };
  });
  console.log('walls', JSON.stringify(r2)); if (r2.bad) errs.push('dog centre inside blocked cells');
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors'); await b.close();
})();
