const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=1');
  const out = [];
  for (const seed of [42, 777, 2024]) {
    out.push(await p.evaluate((seed) => {
      game.newRun(seed); const g = game, m = g.map, tot = {}, byKind = {};
      const add = (L, k) => { for (const e of L) { tot[e.id] = (tot[e.id] || 0) + e.n; } byKind[k] = (byKind[k] || 0) + 1; };
      const bp = { x: m.base.x, y: m.base.y };
      const ring = [0, 0, 0, 0]; // 거점에서 거리별 음식 가치 0-100,100-200,200-400,400+
      for (const b of m.buildings.filter(b => b.enterable && !b.isBase)) { const t = { type: 'bldg', o: b }; const L = __sol.containerOf(g, t); add(L, b.facility || b.kind + ':' + b.state); const d = Math.hypot(b.x - bp.x, b.y - bp.y); const fv = L.reduce((a, e) => a + (['canned', 'ramen', 'snack', 'rice'].includes(e.id) ? e.n * (ITEMS[e.id].use ? ITEMS[e.id].use.hunger : 40) : 0), 0); ring[d < 100 ? 0 : d < 200 ? 1 : d < 400 ? 2 : 3] += fv; }
      for (const o of m.props.filter(p => p.searchable)) add(__sol.containerOf(g, { type: 'prop', o }), o.kind);
      const states = {}; for (const b of m.buildings.filter(b => b.enterable)) states[b.state] = (states[b.state] || 0) + 1;
      const traces = m.props.filter(p => p.trace).length;
      return { seed, tot, states, traces, ring, enter: m.buildings.filter(b => b.enterable).length, all: m.buildings.length, fac: m.buildings.filter(b => b.facility && b.facility !== 'home').map(b => b.facility).join(',') };
    }, seed));
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
