// 거점 살림 테스트: 낚싯대 제작·낚시(데크)·생선 상함·건조대·장작더미·경보줄·흔들의자·라디오·큰 배낭·새 건물(관리동 대여함)·이정표
const { chromium } = require('playwright');
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/web/index.html?seed=5'); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const g = game, L = window.__life, out = {}, pl = g.player;
    if (g.intro) g.intro.phase = 'done';
    const hold = id => { const i = g.bag.slots.findIndex(s => s && s.id === id); g.quick[0] = i; g.quickSel = 0; return i; };
    // 관리동: 낚시 대여함에 늘 채비 2개
    const office = g.map.buildings.find(b => b.facility === 'campoffice');
    enterBuilding(g, office); out.roomType = roomTypeOf(office);
    const rental = g.inside.room.furn.find(f => f.furn === 'rental'); out.rental = JSON.stringify(rental.loot);
    for (const e of rental.loot) g.bag.add(e.id, e.n); rental.loot = [];
    exitBuilding(g);
    // 낚싯대 제작
    g.bag.add('wood', 1); const R = __sol.RECIPES.find(r => r.id === 'rod'); __sol.craft(g, R); g.crafting.t = 99;
    for (let i = 0; i < 3; i++) g.update(0.016, { hit: () => false, held: () => false, down: () => false, clicks: [], mouse: { x: 0, y: 0 }, pressed: new Set(), wheel: 0 });
    out.rod = g.bag.count('rod');
    // 데크 끝으로
    pl.x = 100.5; pl.y = 190.5; pl.dir = 'south'; hold('rod');
    const env = g.envTarget(); out.env = env && env.type;
    out.cast = L.startFishing(g); out.phase = g.fishing && g.fishing.phase;
    g.fishing.t = g.fishing.wait; pl.moving = false; L.fishingUpdate(g, 0.01); out.bite = g.fishing.phase;
    Math.random = (r => () => 0.1)(Math.random);
    L.fishingPress(g); out.fish = g.bag.count('fish'); out.rodDur = g.bag.slots[hold('rod')].dur;
    // 너무 일찍 당기면 빈손
    L.startFishing(g); L.fishingPress(g); out.early = g.bag.count('fish');
    // 하루 지나면 상함
    g.bag.add('fish', 2); L.lifeMorning(g); out.afterMorning = [g.bag.count('fish'), g.bag.count('spoiled')];
    // 건조대
    const base = g.map.base; pl.x = base.x + 2; pl.y = base.y + base.d + 2;
    const rack = makeObject('rack', pl.x + 1, pl.y); g.objects.push(rack);
    g.bag.add('fish', 3); out.rackLabel = L.lifeObjectLabel(g, rack); L.lifeUseObject(g, rack);
    g.today = null; L.lifeTick(g, 8.1); out.rack = [rack.fish.length, rack.dried]; L.lifeUseObject(g, rack); out.dried = g.bag.count('fish_dried');
    L.lifeMorning(g); out.driedAfterMorning = g.bag.count('fish_dried');
    // 장작더미 → 곁의 모닥불에 알아서
    const pile = makeObject('woodpile', pl.x - 1, pl.y); g.objects.push(pile); g.bag.add('wood', 5); L.lifeUseObject(g, pile);
    const fire = makeObject('campfire', pl.x - 2, pl.y); fire.lit = true; fire.fuel = 0.5; g.objects.push(fire);
    L.lifeTick(g, 0.01); out.pile = [pile.wood, +fire.fuel.toFixed(2)];
    // 흔들의자: 시간 4배, 정신력 회복
    const chair = makeObject('chair', pl.x, pl.y + 2); g.objects.push(chair);
    L.lifeUseObject(g, chair); out.sit = [!!g.sitting, g.timeScale];
    const m0 = g.mind.v; L.lifeTick(g, 1); out.chairMind = +(g.mind.v - m0).toFixed(2);
    pl.moving = true; L.lifeUpdate(g, 0.01); out.stood = [!!g.sitting, g.timeScale]; pl.moving = false;
    // 라디오
    g.bag.add('radio_broken', 1); g.bag.add('battery', 1); g.bag.add('tape', 1);
    const benchO = makeObject('workbench', pl.x + 1, pl.y + 1); g.objects.push(benchO);
    const RR = __sol.RECIPES.find(r => r.id === 'radio'); out.canRadio = __sol.RECIPES && (() => { __sol.craft(g, RR); return !!g.crafting; })();
    g.crafting = null; g.bag.add('radio', 1);
    const radio = makeObject('radio', pl.x + 0.5, pl.y); g.objects.push(radio);
    L.lifeUseObject(g, radio); out.radioOn = radio.on; const m1 = g.mind.v; L.lifeTick(g, 2); out.radio = [+radio.power.toFixed(1), +(g.mind.v - m1).toFixed(2)];
    radio.power = 0.01; L.lifeTick(g, 0.1); out.radioDead = radio.on;
    // 경보줄: 들개가 지나가면 흩어진다
    const al = makeObject('alarm', pl.x + 6, pl.y); al.rot = false; g.objects.push(al);
    const dog = g.animals.list.find(a => a.kind === 'pack');
    if (dog) { dog.gone = false; dog.x = al.x; dog.y = al.y - 0.1; dog.state = 'wander'; L.lifeUpdate(g, 0.01); out.alarm = [dog.state, al.cool]; }
    // 밤 습격: 경보줄이 있으면 하나만 잃는다
    fire.lit = false; for (const q of g.objects) if (q.kind === 'torchpost') q.fuel = 0;
    g.day = 5; base.loot = [{ id: 'canned', n: 4 }]; out.raid = nightRaid(g, 'dogs'); out.raidLeft = base.loot.map(e => e.id + e.n).join(',');
    // 큰 배낭
    g.bag.add('backpack', 1); const bi = g.bag.slots.findIndex(s => s && s.id === 'backpack'); useItem(g, bi); out.slots = g.bag.slots.length;
    g.bag.add('backpack', 1); useItem(g, g.bag.slots.findIndex(s => s && s.id === 'backpack')); out.slots2 = g.bag.slots.length;
    // 깡통: 통조림 먹으면 남는다
    g.bag.add('canned', 1); useItem(g, g.bag.slots.findIndex(s => s && s.id === 'canned')); out.can = g.bag.count('can');
    // 이정표
    const sign = g.map.props.find(q => q.act === 'read'); out.sign = sign && sign.text.slice(0, 12);
    // 새 건물 방에 들어가 볼 수 있는가 (문에서 방 안 모든 칸으로)
    out.rooms = ['camper', 'restroom', 'bus', 'kiosk'].map(f => { const b = g.map.buildings.find(b => b.facility === f); enterBuilding(g, b); const ok = g.inside && g.inside.room.type; exitBuilding(g); return f + ':' + ok; });
    // 짓기 목록 두 줄
    const LL = L.buildCardLayout(); out.buildUI = [L.BUILD.length, LL.per, LL.W <= 1900];
    return out;
  }).catch(e => 'ERR ' + e.message + ' ' + e.stack);
  console.log(JSON.stringify(r, null, 1));
  await p.evaluate(() => { game.build = { sel: 13, rot: false, ghost: null }; });
  await p.waitForTimeout(300); await p.screenshot({ path: SP + '/life_build.png' });
  console.log('errors', errs.length ? errs : 'none');
  await b.close();
})();
