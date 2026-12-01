// 장기 자동 플레이: 시간 가속 + 매일 카드 고르기 + 거점에서 잠. 오류·멈춤·생존 일수 확인
const { chromium } = require('playwright');
(async () => {
  const seed = +(process.argv[2] || 777), eat = process.argv[3] !== 'starve';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=' + seed);
  await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(300);
  const res = await p.evaluate(async (eat) => {
    const g = game, log = [];
    g.timeScale = 30; let lastDay = 0, guard = 0;
    while (!g.over && g.day < 25 && guard++ < 200000) {
      if (g.cards) g.chooseCard(Math.floor(Math.random() * 3));
      if (g.sleeping == null && g.hour() >= 22 && g.cardsDay !== g.day + 99) { const b = g.map.base; g.player.x = b.x + b.w / 2; g.player.y = b.y + b.d + 0.6; if (g.canSleep()) g.sleep(); }
      if (eat && g.stats.hunger < 35) { g.stats.hunger += 30; } // 부지런히 모으는 플레이어 흉내
      if (eat && g.stats.thirst < 35) { g.stats.thirst += 35; }
      g.update(0.05); if (g.day !== lastDay) { lastDay = g.day; log.push(`d${g.day} hp${g.stats.hp | 0} mind${g.mind.v | 0} ${g.today || '-'}`); }
      if (guard % 2000 === 0) g.render();
    }
    return { day: g.day, over: g.over && g.over.text, log: log.join(' | ') };
  }, eat);
  console.log(JSON.stringify(res));
  console.log(errs.length ? 'ERRORS: ' + errs.slice(0, 5).join(' || ') : 'no errors');
  await b.close();
})();
