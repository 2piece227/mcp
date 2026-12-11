const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(1200);
console.log(await p.evaluate(() => { const m = game.map, T = m.town, s = 0.5, W = Math.round(m.W / s), H = Math.round(m.H / s), seen = new Uint8Array(W * H);
 const sx = Math.round(m.start.x / s), sy = Math.round(m.start.y / s), q = [sx + sy * W]; seen[q[0]] = 1; const out = {}; let n = 0;
 while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; n++;
  const wx = x * s, wy = y * s; if (wx < 1.5 || wy < 2 || wx > T.x1 - 1 || wy > T.y1 + 0.5 || wx >= m.W - 1 || wy >= m.H - 1) { const k = Math.round(wx / 10) * 10 + ',' + Math.round(wy / 10) * 10; out[k] = (out[k] || 0) + 1; }
  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) { out['EDGE'] = (out['EDGE'] || 0) + 1; continue; } const j = nx + ny * W; if (seen[j]) continue; if (isBlocked(m, nx * s + 0.25, ny * s + 0.25)) continue; seen[j] = 1; q.push(j); } }
 return JSON.stringify({ n, town: T, W: m.W, H: m.H, out }); }));
await b.close(); })();
