// 집마다 다른 살림: 같은 방 틀이라도 호수마다 살던 사람·배치·덧놓인 살림·한마디가 다르다. 덧놓인 살림이 길을 막지 않는다
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(700);
  const r = await p.evaluate(() => {
    game.intro = null; game.tut = null; game.tutPanel = null;
    const out = { kinds: {}, sigs: new Set(), mirror: 0, n: 0, deco: 0, unreach: 0, lines: new Set() };
    const homes = game.map.buildings.filter(b => b.enterable && ['stairhall', 'home', 'homeB', 'homeC', 'homeD', 'oldhouse', 'house1f'].includes(roomTypeOf(b)));
    for (const bd of homes.slice(0, 40)) {
      enterBuilding(game, bd);
      const visit = () => {
        const S = game.inside, H = householdOf(game, bd, S.key, S.type); if (!H) return;
        out.n++; out.kinds[H.id] = (out.kinds[H.id] || 0) + 1; if (H.mirror) out.mirror++;
        const vis = S.room.furn.filter(q => !q.gone);
        out.deco += vis.filter(q => q.deco).length;
        out.sigs.add(S.type + ':' + vis.map(q => q.label + '@' + q.x.toFixed(1) + ',' + q.y.toFixed(1)).join('|'));
        out.lines.add(H.line);
        // 걸어서 닿는가 (충돌 칸 기준): 문에서 BFS
        const R = S.room, m = game.map, cs = m.colS, seen = new Set(), q = [[Math.floor(R.door.x * cs), Math.floor(R.door.y * cs)]];
        while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k)) continue; if (x < R.x0 * cs || x >= R.x1 * cs || y < R.y0 * cs || y >= R.y1 * cs) continue; if (m.col[y * m.colW + x]) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
        for (const f of vis.filter(f => f.searchable)) { let ok = false; for (const k of seen) { const [x, y] = k.split(',').map(Number); const wx = (x + 0.5) / cs, wy = (y + 0.5) / cs; if (wx > f.x - 1 && wx < f.x + f.w + 1 && wy > f.y - 1 && wy < f.y + f.h + 1) { ok = true; break; } } if (!ok) { out.unreach++; (out.bad = out.bad || []).push(S.type + ':' + f.label + (f.deco ? '(deco)' : '') + (H.mirror ? ' M' : '')); } }
      };
      if (game.inside.type === 'stairhall') {
        const doors = game.inside.room.links.filter(l => !l.link.up);
        for (const d of doors) { const t = linkTarget(game, bd, d.link); if (t.locked) continue; useRoomLink(game, d); visit(); leaveRoom(game); }
      } else visit();
      while (game.inside) leaveRoom(game);
    }
    return { ...out, sigs: out.sigs.size, lines: out.lines.size };
  });
  console.log(JSON.stringify(r));
  const ok = r.n > 20 && Object.keys(r.kinds).length >= 5 && r.sigs > r.n * 0.6 && r.mirror > 0 && r.deco > 0 && r.unreach === 0 && !errs.length;
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
