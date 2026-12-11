// 고정 맵 배치도(위에서 본 평면) + 주요 장소 게임 화면
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2]; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const info = await p.evaluate(() => {
    const m = game.map, k = 6, c = document.createElement('canvas'); c.width = (m.town ? m.town.x1 : m.W) * k; c.height = (m.town ? m.town.y1 : m.H) * k; const g = c.getContext('2d');
    const col = { 0: '#8a7f62', 1: '#4a4a48', 2: '#8a867c', 3: '#7a7468', 4: '#2c3a28', 5: '#3a5a6a', 6: '#7a7058', 7: '#5f7046', 8: '#7a6440', 9: '#9a968a', 10: '#555', 11: '#5a4a3a', 12: '#6a7a4a', 13: '#6a6a66' };
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { g.fillStyle = col[m.ground[y * m.W + x]] || '#f0f'; g.fillRect(x * k, y * k, k, k); }
    for (const pr of m.props) { if (pr.kind === 'weeds' || pr.kind === 'leaves') continue; g.fillStyle = pr.kind === 'tree' ? '#1f2e1a' : pr.label ? (pr.color || '#ccc') : pr.searchable ? '#d8c070' : '#aaa'; g.fillRect(pr.x * k, pr.y * k, Math.max(2, pr.w * k), Math.max(2, pr.h * k)); }
    for (const bd of m.buildings) { const md = ASSET_DATA_DBG && ASSET_DATA_DBG[bd.sprite]; if (md) { const top = bd.y + bd.d - md.meta.h / 32; g.fillStyle = 'rgba(150,90,60,0.45)'; g.fillRect(bd.x * k, top * k, bd.w * k, (bd.y - top) * k); } }
    for (const bd of m.buildings) { g.fillStyle = bd.isBase ? '#ffd060' : bd.label ? '#c9b89a' : bd.enterable ? '#c9a27a' : '#8a7a6a'; g.fillRect(bd.x * k, bd.y * k, bd.w * k, bd.d * k); g.strokeStyle = '#222'; g.strokeRect(bd.x * k + .5, bd.y * k + .5, bd.w * k - 1, bd.d * k - 1); if (bd.enterable) { g.fillStyle = bd.reachable === false ? '#f00' : '#fff'; g.fillRect((bd.x + bd.w / 2) * k - 2, (bd.y + bd.d) * k - 2, 4, 4); } }
    g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
    for (const r of m.regions) { g.fillStyle = 'rgba(0,0,0,0.55)'; const t = r.name, w = g.measureText(t).width + 10; const cx = (r.x0 + r.x1) / 2 * k, cy = (r.y0 + 8) * k; g.fillRect(cx - w / 2, cy - 22, w, 28); g.fillStyle = '#fff'; g.fillText(t, cx, cy); }
    g.font = '13px sans-serif';
    const lab = [...m.buildings.filter(b => b.label || (b.facility && b.facility !== 'home')).map(b => ({ t: b.label || ({ conv: '편의점', pharmacy: '약국', hardware: '철물점', mart: '대형마트', school: '학교', gas: '주유소', industrial: '공장' })[b.facility] || b.facility, x: b.x + b.w / 2, y: b.y + b.d / 2 })), ...m.props.filter(p => p.label && !['노점', '버려진 텐트', '골대'].includes(p.label)).map(p => ({ t: p.label, x: p.x + p.w / 2, y: p.y - 1 }))];
    for (const l of lab) { const w = g.measureText(l.t).width + 6; g.fillStyle = 'rgba(255,255,240,0.85)'; g.fillRect(l.x * k - w / 2, l.y * k - 12, w, 16); g.fillStyle = '#222'; g.fillText(l.t, l.x * k, l.y * k + 1); }
    g.fillStyle = '#ff0'; g.font = 'bold 16px sans-serif'; g.fillText('★ 시작(연구소)', m.start.x * k, m.start.y * k + 22);
    for (const br of m.bridges) { g.fillStyle = br.blocked ? '#f66' : '#6f6'; g.fillText(br.blocked ? '막힌 다리' : '다리', br.x * k, (br.y1 + 4) * k); }
    for (const t of m.tunnels) { g.fillStyle = '#f66'; g.fillText('터널(막힘)', (t.x + (t.side ? 12 : 0)) * k, (t.y + 6) * k); }
    window.__ov = c.toDataURL();
    const enter = m.buildings.filter(b => b.enterable), unreach = m.buildings.filter(b => b.kind !== 'apt' && b.reachable === false);
    return { valid: m.valid, bldgs: m.buildings.length, enter: enter.length, unreach: unreach.map(b => b.kind + '@' + b.x + ',' + b.y), searchProps: m.props.filter(p => p.searchable).length };
  });
  const data = await p.evaluate(() => window.__ov); require('fs').writeFileSync(S + '/fixed_overview.png', Buffer.from(data.split(',')[1], 'base64'));
  const spots = await p.evaluate(() => { const m = game.map, f = m.firstHouse, c = b => [b.x + b.w / 2, b.y + b.d + 2]; const o = { start: [m.start.x, m.start.y + 2], spring: [m.spring.x, m.spring.y + 1.5], first: c(f), church: c(m.churchB), tower: c(m.towerB) };
    const pick = (k) => m.buildings.find(b => b.kind === k); for (const k of ['conv', 'mart', 'office', 'villa', 'cafe', 'subway']) { const b = pick(k); if (b) o[k] = c(b); }
    o.stream = [150, 207]; o.park = [240, 180]; return o; });
  for (const [n, [x, y]] of Object.entries(spots)) { await p.evaluate(([x, y]) => { game.player.x = x; game.player.y = y; game.cam.x = x; game.cam.y = y - 0.9; game.gameMinutes = 10 * 60; }, [x, y]); await p.waitForTimeout(500); await p.screenshot({ path: `${S}/fx_${n}.png` }); }
  console.log(JSON.stringify(info)); console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join(' | ') : 'no errors'); await b.close();
})();
