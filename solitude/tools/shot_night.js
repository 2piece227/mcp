const { chromium } = require('playwright');
(async () => {
  const [seed, out, hour, lantern] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=' + seed);
  await p.waitForTimeout(500);
  await p.evaluate(([h, l]) => { game.gameMinutes = h * 60; if (l === '1') game.lantern.on = true; }, [+hour, lantern]);
  await p.waitForTimeout(400);
  await p.screenshot({ path: out });
  console.log(errs.length ? 'ERRORS ' + errs.join('|') : 'ok');
  await b.close();
})();
