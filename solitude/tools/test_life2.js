// 12-09: 나무 창 · 정수 필터 · 망루 · 숯 · 버너 · 공책 · 양초 · 톱 · 통조림 세분화
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=8'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const g = game, L = window.__life, out = {}, pl = g.player;
    if (g.intro) g.intro.phase = 'done';
    const base = g.map.base; pl.x = base.x + 2; pl.y = base.y + base.d + 2; g.today = null;
    const idx = id => g.bag.slots.findIndex(s => s && s.id === id);
    // 나무 창: 제작, 사거리
    g.bag.add('wood', 3); g.bag.add('rope', 1); __sol.craft(g, __sol.RECIPES.find(r => r.id === 'spear')); out.spearCraft = !!g.crafting; g.crafting = null; g.bag.add('spear', 1);
    g.quick[0] = idx('spear'); g.quickSel = 0; pl.dir = 'east';
    const dog = g.animals.list.find(a => a.kind === 'pack') ; if (dog) { dog.gone = false; dog.x = pl.x + 2.3; dog.y = pl.y; dog.hits = 0; out.spearHit = g.animals.swing(); out.dogHits = dog.hits; }
    // 숯: 모닥불이 4시간 넘게 타고 꺼지면
    const fire = makeObject('campfire', pl.x - 2, pl.y); fire.lit = true; fire.fuel = 5; g.objects.push(fire);
    L.lifeTick(g, 4.5); fire.lit = false; L.lifeTick(g, 0.1); out.ash = fire.ash; out.ashLabel = objectLabel(g, fire); useObject(g, fire); out.charcoal = g.bag.count('charcoal');
    // 정수 필터
    const f = makeObject('filter', pl.x + 1, pl.y); g.objects.push(f); g.bag.add('dirty', 3);
    out.filterLabel = L.lifeObjectLabel(g, f); L.lifeUseObject(g, f); L.lifeTick(g, 3.1); out.filter = [f.dirty, f.clean, f.uses]; L.lifeUseObject(g, f); out.water = g.bag.count('water');
    // 망루
    const t = makeObject('tower', pl.x + 4, pl.y - 2); g.objects.push(t); L.climbTower(g, t); out.tower = !!g.onTower;
    g.update(0.016, { hit: () => false, held: () => false, down: () => false, clicks: [], mouse: { x: 0, y: 0 }, pressed: new Set(), wheel: 0 }); out.towerZoom = g.cam.zoom;
    pl.moving = true; L.lifeUpdate(g, 0.01); out.towerLeft = [!!g.onTower, g.cam.zoom]; pl.moving = false;
    // 버너: 스팸 굽기, 더러운 물 끓이기
    g.bag.add('burner', 1); g.bag.add('butane', 2); g.bag.add('spam', 1);
    for (const s of g.bag.slots) if (s && ['ramen','rice','cupramen','instantrice','sausage','fish','spud'].includes(s.id)) s.n = 0;
    g.bag.slots = g.bag.slots.map(s => s && s.n > 0 ? s : null);
    useItem(g, idx('burner')); out.burnSpam = g.bag.count('spam_grilled'); g.bag.add('dirty', 1); const w0 = g.bag.count('water'); useItem(g, idx('burner')); out.burnWater = g.bag.count('water') - w0; out.butane = g.bag.count('butane');
    // 공책: 하루 한 번
    g.bag.add('notebook', 1); const m0 = g.mind.v; useItem(g, idx('notebook')); useItem(g, idx('notebook')); out.diary = [+(g.mind.v - m0).toFixed(1), g.bag.count('notebook')];
    // 양초
    g.bag.add('candle', 1); useItem(g, idx('candle')); out.candle = g.status.candle;
    // 통조림 세분화
    for (const id of ['tuna', 'peach']) { g.bag.add(id, 1); useItem(g, idx(id)); } out.cans = g.bag.count('can');
    out.martHas = ['tuna','spam','peach','butane','burner'].every(id => LOOT_DBG().mart.table.some(t => t[0] === id));
    out.ui = window.__life.BUILD.length;
    return out;
  }).catch(e => 'ERR ' + e.message + ' ' + e.stack);
  console.log(JSON.stringify(r, null, 1));
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
