// 플레이 테스트에서 걸린 것들: 낮 손전등 자동 끄기, 손에 든 음식 클릭으로 먹기, 개보다 가까운 문이 먼저
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=11'); await p.waitForTimeout(1200);
  // 1. 낮 바깥: 손전등이 저절로 꺼진다
  await p.evaluate(() => { game.gameMinutes = 12 * 60; game.lantern.have = true; game.lantern.on = true; game.lantern.charge = 10; game.player.x = 70; game.player.y = 154; });
  await p.waitForTimeout(800);
  const lamp = await p.evaluate(() => ({ on: game.lantern.on, said: !!game.saidLanternDay }));
  console.log('lantern at noon', JSON.stringify(lamp)); if (lamp.on || !lamp.said) errs.push('lantern stays on in daylight');
  // 2. 손에 든 통조림: 왼쪽 클릭으로 먹는다
  const before = await p.evaluate(() => { game.bag.add('canned', 1); const slot = game.bag.slots.findIndex(s => s && s.id === 'canned'); game.quick[0] = slot; game.quickSel = 0; game.stats.hunger = 30; return game.stats.hunger; });
  await p.mouse.click(640, 300); await p.waitForTimeout(2300); // 먹는 데 1.8초
  const after = await p.evaluate(() => game.stats.hunger);
  console.log('hunger', before, '->', after); if (!(after > before)) errs.push('click did not eat');
  // 3. 문 앞에 서 있으면 E는 문 (곁에 떠돌이 개가 있어도)
  const pri = await p.evaluate(() => { const bd = game.map.buildings.find(b => b.kind === 'villa' && b.enterable); const dog = game.animals.list.find(a => a.kind === 'lone') || game.animals.list[0];
    game.player.x = bd.x + bd.w / 2; game.player.y = bd.y + bd.d + 0.6; if (dog) { dog.kind = 'lone'; dog.gone = false; dog.x = game.player.x + 4; dog.y = game.player.y + 1; } return !!dog; });
  await p.waitForTimeout(300);
  const tg = await p.evaluate(() => ({ t: game.target && game.target.type, dog: !!game.dogTarget }));
  console.log('door vs dog', pri, JSON.stringify(tg)); if (pri && (tg.t !== 'bldg' || tg.dog)) errs.push('dog steals E from door');
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
