// 하늘 보기: 실내에서는 안 되고, 밤마다 달 모양·하늘 일이 달라진다. 화면 캡처는 날마다 하나씩
const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const fails = []; const ok = (c, m) => { if (!c) fails.push(m); console.log(c ? 'ok  ' : 'FAIL', m); };
  const skies = await p.evaluate(() => Array.from({ length: 10 }, (_, i) => { game.day = i + 1; return nightSky(game).label; }));
  console.log(skies.join(' | '));
  ok(new Set(skies.map(s => s.split(' · ')[0])).size >= 8, 'moon phase changes night by night');
  ok(new Set(skies.map(s => s.split(' · ')[1] || 'clear')).size >= 3, 'night events vary');
  // 밤, 빈터에서는 하늘 보기 / 실내에서는 안 됨
  const r = await p.evaluate(() => {
    const g = game; g.intro = null; g.tut = null; g.day = 2; g.gameMinutes = 23 * 60; g.today = null; g.lantern.on = false; g.player.x = 150; g.player.y = 200; g.cam.x = 150; g.cam.y = 200; return true; });
  await p.waitForTimeout(800);
  const out = await p.evaluate(() => { const g = game; const t1 = g.target && g.target.type; const b = g.map.buildings.find(q => q.enterable && q.roomType === 'house2'); enterBuilding(g, b); g.gameMinutes = 23 * 60; return { t1, dark: g.lightInfo && g.lightInfo.dark }; });
  await p.waitForTimeout(800);
  const t2 = await p.evaluate(() => { const g = game; const t = g.target && g.target.type; exitBuilding(g); return t; });
  console.log(JSON.stringify(out), 'inside target', t2);
  ok(out.t1 === 'sky', 'stargazing offered outdoors at night');
  ok(t2 !== 'sky', 'no stargazing indoors');
  for (const d of [1, 3, 5, 6]) {
    await p.evaluate(d => { const g = game; g.day = d; g.gameMinutes = 23 * 60; g.player.x = 150; g.player.y = 200; g.stargazing = { t: 3, mind: nightSky(g).mind }; g.fade = 0; }, d);
    await p.waitForTimeout(1500); if (S) await p.screenshot({ path: `${S}/sky_day${d}.png` });
  }
  console.log(errs.length ? errs : 'no errors'); console.log(fails.length || errs.length ? 'FAIL' : 'PASS'); await b.close(); })();
