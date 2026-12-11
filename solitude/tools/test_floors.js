// 층 오르내리기: 빌라에 들어가 맨 위층까지 → 옥탑 → 내려와 집 하나 → 밖으로. 방 틀이 서로 겹치지 않는지
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=42'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const out = {}, R = Object.values(game.map.rooms);
    out.overlap = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], c = R[j]; if (a.x0 - 1 < c.x1 + 1 && c.x0 - 1 < a.x1 + 1 && a.y0 - 1.2 < c.y1 + 2 && c.y0 - 1.2 < a.y1 + 2) out.overlap.push(a.type + '/' + c.type); }
    out.oob = R.filter(r => r.x1 + 1 > game.map.W || r.y1 + 2 > game.map.H).map(r => r.type);
    const bd = game.map.buildings.find(b => b.enterable && roomTypeOf(b) === 'stairhall' && b.roomType === 'villa');
    enterBuilding(game, bd); out.floors = bd.floors;
    const hallUp = game.map.rooms.stairhall.links.find(l => l.link.up); const up = () => game.inside.type === 'stairhall' ? game.inside.room.links.find(l => l.link.up) : hallUp;
    const seen = [];
    for (let k = 0; k < 10; k++) { const u = up(); seen.push(game.inside.type + ':' + game.inside.key + ':' + (game.inside.floor)); if (game.inside.type !== 'stairhall' || game.roofView) break; useRoomLink(game, u); }
    out.path = seen;
    out.roof = !!game.roofView; out.camNear = game.roofView ? Math.hypot(game.cam.x - (bd.x + bd.w / 2), game.cam.y - (bd.y + bd.d)) < 20 : false;
    roofEnd(game); out.roofEnded = !game.roofView;
    out.depth = game.inside.stack.length;
    out.back = game.inside.key + ':' + game.inside.floor;
    const door = game.inside.room.links.find(l => l.link.slot === 0 && !linkTarget(game, bd, l.link).locked) || game.inside.room.links.find(l => l.link.slot === 1);
    out.label = linkLabel(game, door.link);
    useRoomLink(game, door); out.unit = game.inside.type + ' ' + game.inside.key;
    out.labelInUnit = linkLabel(game, up().link); // 방이 바뀐 순간 계단실 링크 이름을 물어도 터지지 않는다 (배포판 오류)
    while (game.inside) leaveRoom(game);
    out.outside = !game.inside;
    // 사무실 빌딩
    const of = game.map.buildings.find(b => b.enterable && b.kind === 'tower' && roomTypeOf(b) === 'stairhall');
    if (of) { enterBuilding(game, of); out.office = floorUnits(game, of, 2).map(u => u.type + (u.locked ? '(잠김)' : '')).join(','); exitBuilding(game); }
    out.homes = {}; for (const b of game.map.buildings) { const t = roomTypeOf(b); out.homes[t] = (out.homes[t] || 0) + 1; }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  const ok = r.roof && r.camNear && r.roofEnded && !r.overlap.length && !r.oob.length && r.outside && r.path.length >= 3 && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', errs.join('|')); await b.close(); process.exit(ok ? 0 : 1);
})();
