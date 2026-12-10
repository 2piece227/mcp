// 새 HUD: 아래 대화 상자(혼잣말·알림 줄 서기) · 왼쪽 아래 상태 카드 · 날씨 그림
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11');
  await p.waitForTimeout(800);
  await p.evaluate(() => { for (const a of game.animals.list) a.x += 500; game.dlg = { cur: null, queue: [] }; game.say('그 모든 일이 있었음에도, 아직 살아 있다.'); game.toast('물을 마셨다.'); game.today = 'rain'; });
  await p.waitForTimeout(700); await p.screenshot({ path: SP + '/hud_say.png' });
  const q = await p.evaluate(() => ({ cur: game.dlg.cur && game.dlg.cur.text, queue: game.dlg.queue.length }));
  console.log('dialog', JSON.stringify(q));
  await p.waitForTimeout(3600);
  const q2 = await p.evaluate(() => game.dlg.cur && game.dlg.cur.text);
  console.log('next', q2); if (q2 !== '물을 마셨다.') errs.push('queue did not advance: ' + q2);
  await p.waitForTimeout(500); await p.screenshot({ path: SP + '/hud_info.png' });
  await p.evaluate(() => { game.today = 'dogs'; game.gameMinutes = 22 * 60; game.say('아주 긴 혼잣말이 두 줄을 넘어가면 어떻게 보이는지 확인해 보자. 줄바꿈이 제대로 되어야 하고, 글자가 상자 밖으로 나가면 안 된다.'); });
  await p.waitForTimeout(4500); await p.screenshot({ path: SP + '/hud_long.png' });
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
