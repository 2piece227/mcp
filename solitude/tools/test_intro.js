// 시작 튜토리얼 따라가기: 연구소 → 손전등 → 비상구 → 철문 → 타이틀 (스크린샷)
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2] || '.'; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42&intro'); await p.evaluate(() => localStorage.clear());
  const st = () => p.evaluate(() => ({ phase: game.intro && game.intro.phase, x: +game.player.x.toFixed(1), y: +game.player.y.toFixed(1), clock: game.clockText(), lantern: game.lantern.have + '/' + game.lantern.on, target: game.target && (game.target.o.actLabel || game.target.o.label || game.target.type), say: game.speech && game.speech.text }));
  const walkTo = async (x, y) => { for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => ({ x: game.player.x, y: game.player.y, ph: game.intro && game.intro.phase })); if (s.ph === 'title') break; const dx = x - s.x, dy = y - s.y; if (Math.hypot(dx, dy) < 0.5) break; const keys = []; if (dx > 0.3) keys.push('KeyD'); if (dx < -0.3) keys.push('KeyA'); if (dy > 0.3) keys.push('KeyS'); if (dy < -0.3) keys.push('KeyW'); for (const k of keys) await p.keyboard.down(k); await p.waitForTimeout(60); for (const k of keys) await p.keyboard.up(k); } };
  await p.waitForTimeout(3200); await p.screenshot({ path: S + '/in1_wake.png' }); console.log('wake', JSON.stringify(await st()));
  await walkTo(338, 25.9); await p.waitForTimeout(200); console.log('at flashlight', JSON.stringify(await st()));
  await p.keyboard.press('KeyE'); await p.waitForTimeout(600); await p.screenshot({ path: S + '/in2_flash.png' }); { const sp = await st(); console.log('picked', JSON.stringify(sp)); if (sp.lantern !== 'true/true') errs.push('flashlight not picked (stuck in lab?)'); }
  await walkTo(339.5, 32.9); await p.waitForTimeout(200); console.log('at exit', JSON.stringify(await st()));
  await p.screenshot({ path: S + '/in3_exit.png' });
  await p.keyboard.press('KeyE'); await p.waitForTimeout(1500); await p.screenshot({ path: S + '/in4_slam.png' }); console.log('outside', JSON.stringify(await st()));
  await p.waitForTimeout(2000); await walkTo(31, 15.9);
  await p.waitForTimeout(300); console.log('door', JSON.stringify(await st())); await p.keyboard.press('KeyE'); await p.waitForTimeout(400); console.log('door2', JSON.stringify(await st()));
  await walkTo(31.5, 28); await p.waitForTimeout(1200); await p.screenshot({ path: S + '/in5a_pan.png' }); await p.waitForTimeout(2600); await p.screenshot({ path: S + '/in5_title.png' }); console.log('title', JSON.stringify(await st()));
  await p.waitForTimeout(4500); await p.screenshot({ path: S + '/in6_after.png' }); console.log('after', JSON.stringify(await st())); console.log('tut', await p.evaluate(() => JSON.stringify({ step: game.tut && game.tut.step, owned: game.map.base.owned, label: game.map.base.label })));
  console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors'); await b.close();
})();
