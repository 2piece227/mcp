// 겉과 속: 2층집(1층↔2층), 빌라(계단실 → 호수, 잠긴 집, 옥탑). 칸마다 물건 따로
const { chromium } = require('playwright');
(async () => {
  const S = process.argv[2]; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=7'); await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(1200);
  const shot = async n => { await p.waitForTimeout(700); await p.screenshot({ path: `${S}/room_${n}.png` }); };
  const r1 = await p.evaluate(() => {
    const g = game, h = g.map.buildings.find(b => b.roomType === 'house2'); enterBuilding(g, h);
    const out = { kinds: g.map.buildings.reduce((a, b) => (a[b.roomType || '-'] = (a[b.roomType || '-'] || 0) + 1, a), {}), f1: g.inside.room.name };
    const st = g.inside.room.links[0]; g.player.x = st.x + 0.8; g.player.y = st.iy; out.label = linkLabel(g, st.link); useRoomLink(g, st);
    out.f2 = g.inside.room.name; out.beds = g.inside.room.furn.filter(f => f.furn === 'bedf').length; out.stack = g.inside.stack.length;
    return out;
  });
  await shot('house2f');
  const r2 = await p.evaluate(() => {
    const g = game, out = {};
    const down = g.inside.room.links[0]; out.downLabel = linkLabel(g, down.link); useRoomLink(g, down); out.back = g.inside.room.name;
    // 1층 냉장고 뒤진 흔적이 2층에 섞이지 않는지
    const fr = g.inside.room.furn.find(f => f.furn === 'fridge'); fr.searched = true; fr.loot = [];
    const st = g.inside.room.links[0]; useRoomLink(g, st); out.f2fridge = g.inside.room.furn.some(f => f.furn === 'fridge');
    leaveRoom(g); out.f1searched = g.inside.room.furn.find(f => f.furn === 'fridge').searched;
    return out;
  });
  await shot('house1f');
  const r3 = await p.evaluate(() => {
    const g = game, out = {}; exitBuilding(g);
    const v = g.map.buildings.find(b => b.roomType === 'villa'); enterBuilding(g, v); out.hall = g.inside.room.name; out.key = g.inside.key;
    out.doors = g.inside.room.links.map(L => linkLabel(g, L.link));
    const open = g.inside.room.links.find(L => L.link.slot != null && L.link.slot < 5 && !villaUnits(g, v)[L.link.slot].locked);
    g.player.x = open.x + 0.6; g.player.y = open.iy; useRoomLink(g, open); out.unit = g.inside.key + ' ' + g.inside.room.name;
    return out;
  });
  await shot('villa_unit');
  const r4 = await p.evaluate(() => {
    const g = game, out = {}; out.exitLabel = interactLabel(g, { type: 'prop', o: g.map.props.find(q => q.act === 'roomexit' && q.room === g.inside.type) });
    leaveRoom(g); out.backTo = g.inside.room.name;
    const locked = g.inside.room.links.find(L => L.link.slot != null && villaUnits(g, g.inside.b)[L.link.slot].locked); useRoomLink(g, locked); out.lockedStay = g.inside.room.name; out.say = g.dlg.cur && g.dlg.cur.text;
    return out;
  });
  await shot('villa_hall');
  const r5 = await p.evaluate(() => { const g = game; leaveRoom(g); return { outside: !g.inside }; });
  console.log(JSON.stringify({ r1, r2, r3, r4, r5 }, null, 1)); console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no errors'); await b.close();
})();
