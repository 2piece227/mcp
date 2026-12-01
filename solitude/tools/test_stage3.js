// 3단계 시나리오: 타이틀 → 자정 카드(밖/안) → 아침 재해 → 정신력 낮음 → 정신력 0 결과 화면
const { chromium } = require('playwright');
const SP = process.argv[2];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const st = () => p.evaluate(() => ({ day: game.day, clock: game.clockText(), today: game.today, pending: game.pending, mind: +game.mind.v.toFixed(1), cards: game.cards && game.cards.ids, hidden: game.cards && game.cards.hidden, mode: game.mode, over: game.over && game.over.text }));
  // 타이틀
  await p.goto('file://' + process.cwd() + '/web/index.html');
  await p.evaluate(() => localStorage.clear());
  await p.waitForTimeout(800); await p.screenshot({ path: SP + '/s3_title.png' });
  // 개발용 시드로 바로 시작
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42');
  await p.waitForTimeout(500);
  // 1) 거점 밖에서 자정
  await p.evaluate(() => { game.gameMinutes = 23 * 60 + 59.5; });
  await p.waitForTimeout(1600);
  console.log('midnight outside', JSON.stringify(await st()));
  await p.screenshot({ path: SP + '/s3_cards_hidden.png' });
  await p.keyboard.press('Digit1'); await p.waitForTimeout(100); await p.keyboard.press('Digit1'); await p.waitForTimeout(200);
  console.log('chosen', JSON.stringify(await st()));
  // 06:00까지 깨어 있음 → 밤샘
  await p.evaluate(() => { game.gameMinutes = 29 * 60 + 59.8; });
  await p.waitForTimeout(500);
  console.log('morning (skipped sleep)', JSON.stringify(await st()));
  await p.evaluate(() => { game.gameMinutes = 9 * 60; });
  await p.waitForTimeout(800);
  await p.screenshot({ path: SP + '/s3_day2_weather.png' });
  // 2) 거점에서 22시에 잠 → 자정에 앞면 카드
  await p.evaluate(() => { const b = game.map.base, pl = game.player; pl.x = b.x + b.w / 2; pl.y = b.y + b.d + 0.6; game.cam.x = pl.x; game.cam.y = pl.y; game.gameMinutes = 22 * 60; });
  await p.waitForTimeout(300); await p.keyboard.press('KeyE'); await p.waitForTimeout(2600);
  console.log('sleep → midnight', JSON.stringify(await st()));
  await p.screenshot({ path: SP + '/s3_cards_face.png' });
  await p.keyboard.press('Digit2'); await p.waitForTimeout(100); await p.keyboard.press('Enter'); await p.waitForTimeout(2600);
  console.log('after sleep', JSON.stringify(await st()));
  const saved = await p.evaluate(() => !!localStorage.getItem('solitude.run.v1'));
  console.log('autosaved', saved);
  // 3) 정신력 낮음 화면
  await p.evaluate(() => { game.mind.v = 12; game.gameMinutes = 11 * 60; });
  await p.waitForTimeout(1500); await p.screenshot({ path: SP + '/s3_mind_low.png' });
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(300);
  // 4) 정신력 0 → 결과
  await p.evaluate(() => { game.mind.v = 0.01; });
  await p.waitForTimeout(3600);
  console.log('over', JSON.stringify(await st()));
  await p.screenshot({ path: SP + '/s3_result.png' });
  console.log('save deleted', !(await p.evaluate(() => !!localStorage.getItem('solitude.run.v1'))), 'best', await p.evaluate(() => localStorage.getItem('solitude.meta.v1')));
  console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
