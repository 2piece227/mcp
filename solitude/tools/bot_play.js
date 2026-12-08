// 자동 플레이 측정: 가까운 곳부터 뒤지고, 배고프면 먹고, 해 지면 거점으로
const { chromium } = require('playwright');
(async () => {
  const seed = +(process.argv[2] || 42), days = +(process.argv[3] || 15), pickMode = process.argv[4] || 'random';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=' + seed);
  await p.evaluate(() => localStorage.clear()); await p.waitForTimeout(300);
  const res = await p.evaluate(({ days, pickMode }) => {
    const g = game, m = g.map, P = g.player, dt = 0.05, log = [];
    const base = () => ({ x: m.base.x + m.base.w / 2, y: m.base.y + m.base.d + 0.6 });
    const enterables = m.buildings.filter(b => b.enterable && !b.isBase);
    const props = m.props.filter(p => p.searchable);
    let day = { searched: 0, empty: 0, walked: 0, got: {}, hurt: 0, eaten: 0, drunk: 0, idle: 0, firstFind: null, nearestDist: [] };
    const days_ = []; let cardLog = [];
    let tgt = null, waitT = 0, guard = 0, lastDay = g.day, dmgPrev = g.stats.hp;
    const foodIds = ['canned', 'ramen', 'snack', 'tomato', 'rice_cooked', 'ramen_cooked', 'spud_cooked', 'spud'];
    const stock = () => { const c = {}; for (const s of g.bag.slots) if (s) c[s.id] = (c[s.id] || 0) + s.n; for (const e of (m.base.loot || [])) c[e.id] = (c[e.id] || 0) + e.n; return c; };
    const foodVal = c => foodIds.reduce((a, k) => a + (c[k] || 0) * (ITEMS[k].use.hunger || 0), 0);
    function nextTarget() {
      let best = null, bd = 1e9;
      for (const b of enterables) if (!b.searched && (b.state !== 'shuttered' || g.shutterTool())) { const x = b.x + b.w / 2, y = b.y + b.d + 0.4, d = Math.hypot(x - P.x, y - P.y); if (d < bd) { bd = d; best = { type: 'bldg', o: b, x, y }; } }
      for (const o of props) if (!o.searched) { const x = o.x + o.w / 2, y = o.y + o.h + 0.3, d = Math.hypot(x - P.x, y - P.y); if (d < bd) { bd = d; best = { type: 'prop', o, x, y }; } }
      if (best) day.nearestDist.push(Math.round(bd));
      return best;
    }
    function eatDrink() {
      const st = g.stats;
      if (st.hunger < 45) for (const id of foodIds) { const i = g.bag.slots.findIndex(s => s && s.id === id); if (i >= 0) { useItem(g, i); day.eaten++; break; } }
      if (st.thirst < 45) { let i = g.bag.slots.findIndex(s => s && s.id === 'water'); if (i < 0 && st.thirst < 20) i = g.bag.slots.findIndex(s => s && s.id === 'dirty'); if (i >= 0) { useItem(g, i); day.drunk++; } }
      if (g.status.sick > 0) { const i = g.bag.slots.findIndex(s => s && s.id === 'medicine'); if (i >= 0) useItem(g, i); }
      if (g.status.wound > 0) { const i = g.bag.slots.findIndex(s => s && s.id === 'bandage'); if (i >= 0) useItem(g, i); }
    }
    function moveToward(t) { const dx = t.x - P.x, dy = t.y - P.y, d = Math.hypot(dx, dy); const s = CONFIG.walkSpeed * dt / 1.3; /* 길 돌아가는 몫 */ if (d <= s) { P.x = t.x; P.y = t.y; P.moving = false; return true; } P.x += dx / d * s; P.y += dy / d * s; P.moving = true; day.walked += s * 1.3; return false; }
    function stashAtBase() { if (!m.base.loot) m.base.loot = []; for (let i = 0; i < g.bag.slots.length; i++) { const s = g.bag.slots[i]; if (!s) continue; if (['water', 'canned', 'medicine', 'bandage', 'lighter', 'pipe', 'hammer', 'bottle'].includes(s.id)) continue; const e = m.base.loot.find(e => e.id === s.id); if (e) e.n += s.n; else m.base.loot.push({ id: s.id, n: s.n }); g.bag.slots[i] = null; } }
    function refillFromBase() { const L = m.base.loot || []; for (const e of L) if (foodIds.includes(e.id) || e.id === 'water') { const k = g.bag.add(e.id, Math.min(e.n, 4)); e.n -= k; } m.base.loot = L.filter(e => e.n > 0); }
    while (!g.over && g.day <= days && guard++ < 3e6) {
      if (g.cards) { const ids = g.cards.ids; let i = Math.floor(Math.random() * 3); if (pickMode === 'calm') { const j = ids.indexOf('calm'); if (j >= 0) i = j; } cardLog.push(ids.join('/') + '→' + ids[i]); g.chooseCard(i); continue; }
      if (g.sleeping) { g.update(dt); continue; }
      if (g.day !== lastDay) { const c = stock(); days_.push({ d: lastDay, ...day, nearestDist: day.nearestDist.length ? Math.round(day.nearestDist.reduce((a, b) => a + b) / day.nearestDist.length) : null, walked: Math.round(day.walked), hp: g.stats.hp | 0, hunger: g.stats.hunger | 0, thirst: g.stats.thirst | 0, mind: g.mind.v | 0, foodStock: foodVal(c), water: (c.water || 0), today: g.today }); day = { searched: 0, empty: 0, walked: 0, got: {}, hurt: 0, eaten: 0, drunk: 0, idle: 0, nearestDist: [] }; lastDay = g.day; refillFromBase(); tgt = null; }
      eatDrink();
      const h = g.hour(), bp = base();
      const distHome = Math.hypot(P.x - bp.x, P.y - bp.y);
      const mustReturn = h >= 6 && (h + (distHome * 1.3 / CONFIG.walkSpeed) / CONFIG.secPerGameHour + 0.5 >= 21);
      g.lantern.on = !!(g.lightInfo && g.lightInfo.dark > 0.6) && !g.inBaseArea(P.x, P.y) && (g.lantern.charge > 0 || g.lantern.spare > 0);
      if (mustReturn || h < 6) {
        if (moveToward(bp)) { stashAtBase(); if (g.canSleep()) g.sleep(); else { P.moving = false; day.idle += dt; } }
      } else {
        if (!tgt) tgt = nextTarget();
        if (!tgt) { day.idle += dt; }
        else if (moveToward(tgt)) {
          waitT += dt; const dur = searchDuration(tgt) || 0.1;
          if (waitT >= dur) {
            waitT = 0; if (tgt.type === 'bldg' && tgt.o.state === 'shuttered') tgt.o.state = 'opened';
            g.openContainer(tgt); const c = g.ui.container; day.searched++; if (!c.items.length) day.empty++;
            for (let i = c.items.length - 1; i >= 0; i--) { const e = c.items[i], id = e.id, n0 = e.n; g.takeFromContainer(i); const got = n0 - (c.items[i] && c.items[i].id === id ? c.items[i].n : 0); if (got > 0) day.got[id] = (day.got[id] || 0) + got; }
            g.ui.open = null; if (g.bag.slots.every(s => s)) { tgt = base(); tgt.type = 'home'; } else tgt = null;
          }
        }
        if (tgt && tgt.type === 'home' && Math.hypot(P.x - tgt.x, P.y - tgt.y) < 0.5) { stashAtBase(); tgt = null; }
      }
      const hp0 = g.stats.hp; g.update(dt); if (g.stats.hp < hp0 - 0.5) day.hurt += hp0 - g.stats.hp;
    }
    return { day: g.day, over: g.over && g.over.text, days: days_, cards: cardLog, mind: g.mind.v | 0, bldgs: enterables.length, props: props.length, mapDim: [m.W, m.H] };
  }, { days, pickMode });
  console.log(JSON.stringify(res, null, 0));
  console.log(errs.length ? 'ERRORS: ' + errs.slice(0, 5).join(' || ') : 'no errors');
  await b.close();
})();
