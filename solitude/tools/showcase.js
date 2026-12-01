// 결과 확인용 스크린샷 모음 (1280×720): 타이틀, 낮 거리, 시장, 밤, 들개, 동료 개, 제작·모닥불, 카드, 별, 비 오는 날
const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async (n) => { await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/${n}.png` }); };
  const go = async (seed, fn, arg) => { await p.goto('file://' + process.cwd() + '/web/index.html' + (seed ? '?seed=' + seed : '')); await p.waitForTimeout(600); if (fn) await p.evaluate(fn, arg); };
  await go(null, () => localStorage.clear()); await go(null); await shot('01_title');
  await go(99999, () => { game.gameMinutes = 9.5 * 60; game.hint = null; }); await p.keyboard.down('KeyS'); await p.waitForTimeout(1200); await p.keyboard.up('KeyS'); await shot('02_day_apartment');
  await go(42, () => { const b = game.map.buildings.find(b => b.dong === 'jangteo' && b.sprite); game.player.x = b.x + b.w / 2; game.player.y = b.y + b.d + 2; game.cam.x = game.player.x; game.cam.y = game.player.y; game.gameMinutes = 15 * 60; game.hint = null; }); await shot('03_market');
  await go(42, () => { game.gameMinutes = 21.7 * 60; game.lantern.on = true; game.hint = null; }); await shot('04_night_lantern');
  await go(42, () => { const a = game.animals.list.find(a => a.kind === 'pack'); game.player.x = a.x + 7; game.player.y = a.y + 1; game.cam.x = a.x + 3; game.cam.y = a.y; game.gameMinutes = 11 * 60; game.hint = null; }); await shot('05_dog_pack');
  await go(42, () => { const a = game.animals.list.find(a => a.kind === 'lone'); a.kind = 'friend'; a.state = 'follow'; const b = game.map.base, pl = game.player; pl.x = b.x + b.w / 2 + 2; pl.y = b.y + b.d + 3; a.x = pl.x - 1.5; a.y = pl.y + 0.5;
    ['wood', 'scrap', 'cloth', 'plastic'].forEach(id => game.bag.add(id, 9)); game.bag.add('lighter', 1); game.objects.push(makeObjectForShow('workbench', pl.x - 3, pl.y - 1.5), makeObjectForShow('campfire', pl.x + 2.5, pl.y - 0.5), makeObjectForShow('pot', pl.x - 4, pl.y + 1));
    function makeObjectForShow(k, x, y) { const o = { kind: k, x, y }; if (k === 'campfire') { o.fuel = 6; o.lit = true; o.boil = 0; } if (k === 'pot') o.crop = { type: 'potato', stage: 2, wateredDay: 1, dry: 0 }; return o; }
    game.gameMinutes = 20.3 * 60; game.hint = null; game.cam.x = pl.x; game.cam.y = pl.y; }); await shot('06_base_companion_fire');
  await go(42, () => { game.day = 9; game.gameMinutes = 23 * 60 + 59.8; }); await p.waitForTimeout(2000); await shot('07_midnight_cards');
  await go(42, () => { game.today = 'rain'; game.gameMinutes = 14 * 60; game.hint = null; }); await shot('08_rain');
  await go(42, () => { game.today = 'fog'; game.gameMinutes = 8 * 60; game.hint = null; }); await shot('09_fog');
  await go(42, () => { game.day = 16; game.gameMinutes = 13 * 60; game.mind.v = 25; game.hint = null; }); await shot('10_winter_low_mind');
  await go(42, () => { game.stargazing = { t: 3 }; }); await shot('11_stargazing');
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors');
  await b.close();
})();
