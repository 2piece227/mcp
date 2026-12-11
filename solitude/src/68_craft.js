// 제작, 캠프 오브젝트(작업대·모닥불·빗물받이·화분·보관함·잠자리), 재배, 체온·질병 (기획서 9·10·11·13장)

// 제작 목록: where = 'bag'(가방에서 바로) | 'bench'(작업대 앞) ; place = 캠프 영역에 놓는 물건
const RECIPES = [
  { id: 'bandage', name: '붕대', where: 'bag', need: { cloth: 2 }, give: 'bandage', desc: '상처 치료' },
  { id: 'torch', name: '횃불', where: 'bag', need: { wood: 1, cloth: 1 }, give: 'torch', desc: '4시간 타는 빛. 비와 바람에 꺼진다' },
  { id: 'axe', name: '손도끼', where: 'bag', need: { wood: 2, scrap: 2 }, give: 'axe', desc: '투박하지만 나무를 벨 수 있다. 쓰면 닳는다' },
  { id: 'repair', name: '도구 수리', where: 'bag', need: { scrap: 1 }, special: 'repair', desc: '손에 든 도구의 내구도 회복' },
  { id: 'workbench', name: '작업대', where: 'bag', need: { wood: 3, scrap: 2 }, place: 'workbench', desc: '밖 어디든 설치. 큰 물건 제작' },
  { id: 'campfire', name: '모닥불', where: 'bench', need: { wood: 3 }, place: 'campfire', desc: '몸 녹이기, 물 끓이기, 요리. 들개가 다가오지 않는다' },
  { id: 'collector', name: '빗물받이', where: 'bench', need: { plastic: 2 }, place: 'collector', desc: '비 오는 날 더러운 물이 모인다' },
  { id: 'pot', name: '화분', where: 'bench', need: { plastic: 1 }, place: 'pot', desc: '작물 심기' },
  { id: 'storage', name: '보관함', where: 'bench', need: { wood: 2, scrap: 1 }, place: 'storage', desc: '식량을 쥐로부터 지킨다' },
  { id: 'bed', name: '잠자리', where: 'bench', need: { cloth: 3 }, place: 'bed', desc: '잠을 푹 잔다 (회복이 커진다)' },
];
const OBJ_NAME = { workbench: '작업대', campfire: '모닥불', collector: '빗물받이', pot: '화분', storage: '보관함', bed: '잠자리', plot: '텃밭' };

// 분해: 쓸모없는 물건 → 재료
const SALVAGE = { umbrella: { scrap: 1, cloth: 1 }, bottle: { plastic: 1 }, spoiled: { seed: 1 } };

function canCraft(game, r) {
  if (r.where === 'bench' && !game.nearObject('workbench', 3)) return false;
  return Object.entries(r.need).every(([id, n]) => game.bag.count(id) >= n);
}

function craft(game, r) {
  if (!canCraft(game, r)) return;
  if (r.place && game.inside) { game.say('밖에 놓아야 한다.'); return; }
  if (r.special === 'repair') {
    const t = game.toolInHand(); if (!t) { game.say('손에 든 도구가 없다.'); return; }
    if (!CONFIG.toolDurability[t.id]) { game.say('이건 고칠 데가 없다.'); return; }
    t.dur = CONFIG.toolDurability[t.id];
  }
  for (const [id, n] of Object.entries(r.need)) game.bag.takeId(id, n);
  game.crafting = { r, t: 0, dur: CONFIG.craftSec };
  SND.play('craft');
}

function finishCraft(game, r) {
  if (r.give) { if (!game.bag.add(r.give, 1)) game.dropItem(r.give, 1); game.toast(`${r.name}을(를) 만들었다.`); }
  if (r.give === 'axe') game.showHint('axe');
  if (r.place) {
    const p = game.player, v = DIR_VEC[p.dir] || [0, 1];
    game.objects.push(makeObject(r.place, p.x + v[0] * 1.4, p.y + v[1] * 1.0));
    game.toast(`${r.name}을(를) 놓았다.`);
  }
}

function makeObject(kind, x, y) {
  const o = { kind, x, y, id: Math.random().toString(36).slice(2) };
  if (kind === 'campfire') { o.fuel = CONFIG.fireHoursPerWood * 2; o.lit = false; o.boil = 0; }
  if (kind === 'collector') o.water = 0;
  if (kind === 'pot' || kind === 'plot') { o.crop = null; }
  if (kind === 'storage') o.items = [];
  lifeMake(o);
  return o;
}

// 작물 (11장): 하루 한 번 물, 날마다 한 단계, 이틀 거르면 시든다
// 모닥불 조리: 손에 들고 E. water = 물 1병이 든다
const COOK = {
  ramen: { out: 'ramen_cooked', water: true, label: '라면 끓이기' }, rice: { out: 'rice_cooked', water: true, label: '밥 짓기' }, spud: { out: 'spud_cooked', label: '감자 익히기' },
  cupramen: { out: 'cupramen_cooked', water: true, label: '뜨거운 물 붓기' }, instantrice: { out: 'rice_hot', label: '즉석밥 데우기' }, sausage: { out: 'sausage_grilled', label: '소시지 굽기' },
  spam: { out: 'spam_grilled', label: '스팸 굽기' }, fish: { out: 'fish_grilled', label: '생선 굽기' },
};
const CROPS = { potato: { name: '감자', days: 4, yield: ['spud', 3] }, tomato: { name: '토마토', days: 3, yield: ['tomato', 2] } };

function objectLabel(game, o) {
  const bl = buildObjectLabel(game, o); if (bl) return bl;
  const held = game.bag.slots[game.quick[game.quickSel]];
  switch (o.kind) {
    case 'campfire':
      if (!o.lit && o.ash > 0) return `숯 줍기 (${o.ash})`;
      if (!o.lit) return !game.bag.has('lighter') ? '라이터가 필요하다' : o.fuel > 0.1 ? '불 붙이기' : game.bag.has('wood') ? '나무 넣고 불 붙이기' : '태울 나무가 없다';
      if (held && held.id === 'dirty') return '물 끓이기';
      if (held && COOK[held.id]) return COOK[held.id].label;
      return game.bag.has('wood') ? '나무 넣기' : '몸 녹이는 중';
    case 'collector': return o.water > 0 ? `물 뜨기 (${o.water})` : '비가 오면 물이 모인다';
    case 'pot': case 'plot':
      if (!o.crop) return held && (held.id === 'potato' || held.id === 'seed') ? '심기' : '심을 것(싹 난 감자·씨앗)을 손에 들어야 한다';
      if (o.crop.dead) return '시들었다 (치우기)';
      if (o.crop.stage >= CROPS[o.crop.type].days) return '수확하기';
      return o.crop.wateredDay === game.day ? '물을 줬다' : (held && (held.id === 'water' || held.id === 'dirty') ? '물 주기' : '물을 손에 들어야 한다');
    case 'storage': return '열기';
    case 'workbench': return '제작 (Tab)';
    case 'bed': return game.canSleep() ? '잠자기' : '잠자리 (21시부터)';
  }
  return '';
}

function useObject(game, o) {
  if (buildUseObject(game, o)) return;
  const held = game.bag.slots[game.quick[game.quickSel]], hi = game.quick[game.quickSel];
  switch (o.kind) {
    case 'campfire':
      if (!o.lit && o.ash > 0) { const k = game.bag.add('charcoal', o.ash); o.ash -= k; game.toast(k ? `숯 ${k}개를 주웠다.` : '가방에 자리가 없다.'); return; }
      if (!o.lit) { // 다 타서 꺼진 불은 나무를 하나 넣어야 다시 붙는다
        if (!game.bag.has('lighter')) { game.say('라이터가 있어야 한다.'); return; }
        if (o.fuel <= 0.1) { if (!game.bag.takeId('wood', 1)) { game.say('태울 게 없다. 나무가 있어야 한다.'); return; } o.fuel = CONFIG.fireHoursPerWood; }
        if (game.today === 'rain' && !underShelter(game, o.x, o.y)) { game.say('비 때문에 붙지 않는다. 지붕이 있어야 한다.'); return; }
        o.lit = true; SND.play('fire'); game.say('불이 붙었다.'); return;
      }
      if (held && held.id === 'dirty') { game.bag.take(hi, 1); o.boil++; game.toast('물을 끓인다. (30분)'); return; }
      if (held && COOK[held.id]) {
        const out = COOK[held.id].out;
        if (COOK[held.id].water) { if (!game.bag.takeId('water', 1) && !game.bag.takeId('dirty', 1)) { game.say('물이 있어야 한다.'); return; } game.bag.add('bottle', 1); }
        game.bag.take(hi, 1); if (!game.bag.add(out, 1)) game.dropItem(out, 1); SND.play('fire'); game.toast(`${ITEMS[out].name}을(를) 만들었다.`); return;
      }
      if (game.bag.takeId('wood', 1)) { o.fuel += CONFIG.fireHoursPerWood; SND.play('fire'); game.toast('불이 다시 살아난다.'); }
      return;
    case 'collector':
      if (o.water <= 0) return;
      { let k = 0; while (o.water > 0 && game.bag.takeId('bottle', 1)) { game.bag.add('dirty', 1); o.water--; k++; } game.toast(k ? `더러운 물 ${k}병을 담았다.` : '빈 병이 있어야 한다.'); }
      return;
    case 'pot': case 'plot':
      if (!o.crop) {
        if (held && (held.id === 'potato' || held.id === 'seed')) { const type = held.id === 'potato' ? 'potato' : 'tomato'; game.bag.take(hi, 1); o.crop = { type, stage: 0, wateredDay: -1, dry: 0, planted: game.day }; game.toast(`${CROPS[type].name}을(를) 심었다.`); if (!game.saidPlant) { game.saidPlant = true; game.say('잘 자라라. 나도 잘 버틸게.'); } }
        return;
      }
      if (o.crop.dead) { o.crop = null; return; }
      if (o.crop.stage >= CROPS[o.crop.type].days) { // 수확
        const [id, n] = CROPS[o.crop.type].yield; game.bag.add(id, n); o.crop = null;
        if (!game.firstHarvest) { game.firstHarvest = game.day; game.mind.add(CONFIG.mindFirstHarvest); game.say('내가 키운 거다. 이 도시에 살아 있는 게 하나 늘었다.'); game.zoomPulse = 1.5; }
        else game.toast('수확했다.');
        return;
      }
      if (o.crop.wateredDay !== game.day && held && (held.id === 'water' || held.id === 'dirty')) {
        game.bag.take(hi, 1); game.bag.add('bottle', 1); o.crop.wateredDay = game.day; SND.play('drink');
        // 일과: 매일 비슷한 시간(±2시간)에 물 주기
        const h = game.hour(), r = game.routine;
        if (r.lastDay === game.day - 1 && Math.abs(h - r.lastHour) <= 2) r.streak++; else if (r.lastDay !== game.day) r.streak = 1;
        if (r.lastDay !== game.day) { game.mind.add(Math.min(CONFIG.routineMax, CONFIG.routineBase + (r.streak - 1))); r.lastDay = game.day; r.lastHour = h; }
        game.toast('물을 줬다. 흙 색이 짙어진다.');
      }
      return;
    case 'storage': game.openStorage(o); return;
    case 'workbench': game.ui.open = 'bag'; game.ui.tab = 'craft'; return;
    case 'bed': if (game.canSleep()) game.sleep(); return;
  }
}

// 아침: 작물 자라기, 빗물 모이기
function objectsMorning(game, ended) {
  const season = seasonOf(game.day);
  for (const o of game.objects) {
    if ((o.kind === 'pot' || o.kind === 'plot') && o.crop && !o.crop.dead) {
      const rained = ended === 'rain' && o.kind === 'plot';
      const cold = ended === 'cold' || (season === 2 && o.kind === 'plot');
      if (o.crop.wateredDay === game.day - 1 || rained) { if (!cold) o.crop.stage++; o.crop.dry = 0; }
      else { o.crop.dry++; if (o.crop.dry >= 2) o.crop.dead = true; }
    }
  }
}

// 만든 물건 그림 (PixelLab). 상태에 따라 그림이 맞지 않으면(빈 건조대·빈 장작더미) 예전 그림으로 그린다
const OBJ_SPR_H = { workbench: 1.0, campfire: 0.5, storage: 0.9, bed: 0.3, collector: 1.0, woodpile: 1.3, chair: 1.3, radio: 0.9, rack: 1.4, filter: 1.6, tower: 6.8 };
function drawObjSprite(ctx, o, sx, sy, P, game) {
  const H = OBJ_SPR_H[o.kind], s = H && SPRITES['ob_' + o.kind]; if (!s || !s.ready) return false;
  if (o.kind === 'rack' && !((o.fish || []).length + (o.dried || 0))) return false;
  if (o.kind === 'woodpile' && !(o.wood > 0)) return false;
  const r = objRect(o); if (!r) return false;
  const rock = o.kind === 'chair' && game.sitting && game.sitting.o === o ? Math.sin(game.realTime * 2.2) * P * 0.05 : 0;
  ctx.save(); if (rock) ctx.translate(0, rock);
  drawFurnSprite(ctx, { x: r.x, y: r.y, w: r.w, h: r.d, hgt: H }, s, sx, sy, P);
  ctx.restore();
  const x = sx(o.x), y = sy(o.y);
  if (o.kind === 'campfire') {
    if (o.lit && o.fuel > 0) drawFlame(ctx, x, y - P * 0.28, P, game.realTime, 1);
    else if (o.ash > 0) { ctx.fillStyle = 'rgba(200,90,40,0.6)'; for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(x - P * 0.2 + i * P * 0.18), Math.round(y - P * 0.3), 2, 2); }
  }
  if (o.kind === 'radio' && o.on) { ctx.fillStyle = 'rgba(240,220,160,0.75)'; const k = (game.realTime * 1.5) % 1; ctx.fillRect(x + P * 0.4 + k * P * 0.5, y - P * (1.0 + k * 0.5), 2, 2); }
  if (o.kind === 'filter' && o.dirty > 0 && Math.sin(game.realTime * 6) > 0.6) { ctx.fillStyle = '#a0c0d0'; ctx.fillRect(x - 1, y - P * 0.6, 2, 3); }
  return true;
}
// 일렁이는 불꽃: 바깥(주황)·속(노랑) 혀 몇 갈래 + 튀는 불티
function drawFlame(ctx, x, y, P, t, k) {
  const tongue = (cx, w, h, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.quadraticCurveTo(cx - w * 0.6, y - h * 0.5, cx + Math.sin(t * 9 + cx) * w * 0.4, y - h); ctx.quadraticCurveTo(cx + w * 0.6, y - h * 0.5, cx + w, y); ctx.fill(); };
  for (const [dx, ph] of [[-0.18, 0], [0.18, 1.7], [0, 3.1]]) tongue(x + dx * P * k, P * 0.2 * k, P * k * (0.75 + Math.sin(t * 11 + ph) * 0.15 + (dx ? 0 : 0.25)), '#e07a30');
  for (const [dx, ph] of [[-0.08, 0.5], [0.08, 2.2]]) tongue(x + dx * P * k, P * 0.12 * k, P * k * (0.5 + Math.sin(t * 13 + ph) * 0.12), '#f6c860');
  ctx.fillStyle = '#fff0b0'; ctx.fillRect(Math.round(x - P * 0.05 * k), Math.round(y - P * 0.22 * k), Math.max(2, P * 0.1 * k), Math.max(2, P * 0.12 * k));
  for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i * 0.37) % 1; ctx.fillStyle = `rgba(255,180,80,${1 - q})`; ctx.fillRect(Math.round(x + Math.sin(t * 3 + i * 2) * P * 0.25 * k), Math.round(y - P * k * (0.6 + q * 1.1)), 2, 2); }
}
function drawObject(ctx, o, sx, sy, P, game) {
  if (drawObjSprite(ctx, o, sx, sy, P, game)) return;
  if (drawBuildPiece(ctx, o, sx, sy, P, game)) return;
  const x = sx(o.x), y = sy(o.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y, P * 0.55, P * 0.18, 0, 0, 6.283); ctx.fill();
  switch (o.kind) {
    case 'workbench': ctx.fillStyle = '#6a5038'; ctx.fillRect(x - P * 0.7, y - P * 0.9, P * 1.4, P * 0.5); ctx.fillStyle = '#4a3828'; ctx.fillRect(x - P * 0.6, y - P * 0.4, P * 0.15, P * 0.4); ctx.fillRect(x + P * 0.45, y - P * 0.4, P * 0.15, P * 0.4); ctx.fillStyle = '#8a8a80'; ctx.fillRect(x - P * 0.3, y - P * 1.0, P * 0.4, P * 0.12); break;
    case 'campfire':
      ctx.fillStyle = '#4a4440'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; ctx.fillRect(x + Math.cos(a) * P * 0.45 - 3, y - P * 0.2 + Math.sin(a) * P * 0.18 - 2, 6, 4); }
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x - P * 0.35, y - P * 0.3, P * 0.7, P * 0.12);
      if (o.lit && o.fuel > 0) { const f = Math.sin(game.realTime * 13) * 0.15 + 1; ctx.fillStyle = '#e0a050'; ctx.beginPath(); ctx.moveTo(x - P * 0.25, y - P * 0.25); ctx.lineTo(x, y - P * (0.9 * f)); ctx.lineTo(x + P * 0.25, y - P * 0.25); ctx.fill(); ctx.fillStyle = '#f0d080'; ctx.beginPath(); ctx.moveTo(x - P * 0.1, y - P * 0.25); ctx.lineTo(x, y - P * 0.55 * f); ctx.lineTo(x + P * 0.1, y - P * 0.25); ctx.fill(); }
      break;
    case 'collector': ctx.fillStyle = '#5a6a7a'; ctx.fillRect(x - P * 0.4, y - P * 0.6, P * 0.8, P * 0.6); ctx.fillStyle = o.water ? '#6a8fa0' : '#3a4048'; ctx.fillRect(x - P * 0.32, y - P * 0.55, P * 0.64, P * 0.15); break;
    case 'pot': case 'plot': {
      if (o.kind === 'pot') { ctx.fillStyle = '#7a5a42'; ctx.fillRect(x - P * 0.3, y - P * 0.45, P * 0.6, P * 0.45); }
      ctx.fillStyle = o.crop && o.crop.wateredDay === game.day ? '#3a2c20' : '#5a4430'; ctx.fillRect(x - P * 0.28, y - P * (o.kind === 'pot' ? 0.5 : 0.25), P * 0.56, P * 0.12);
      if (o.crop) {
        const st = o.crop.stage, max = CROPS[o.crop.type].days, h = P * (0.15 + 0.6 * Math.min(1, st / max));
        ctx.fillStyle = o.crop.dead ? '#7a6a4a' : '#5a7a3a'; ctx.fillRect(x - 2, y - P * 0.5 - h, 4, h);
        if (st >= 1) { ctx.fillRect(x - P * 0.25, y - P * 0.5 - h * 0.6, P * 0.22, 4); ctx.fillRect(x + 3, y - P * 0.5 - h * 0.8, P * 0.22, 4); }
        if (st >= max && !o.crop.dead) { ctx.fillStyle = o.crop.type === 'tomato' ? '#b05a3a' : '#c0a070'; ctx.fillRect(x - P * 0.2, y - P * 0.5 - h, 6, 6); ctx.fillRect(x + P * 0.1, y - P * 0.5 - h * 0.7, 6, 6); }
      }
      break;
    }
    case 'storage': ctx.fillStyle = '#6a5038'; ctx.fillRect(x - P * 0.5, y - P * 0.7, P, P * 0.7); ctx.fillStyle = '#8a8a80'; ctx.fillRect(x - P * 0.5, y - P * 0.45, P, 3); break;
    case 'bed': ctx.fillStyle = '#6a6a5a'; ctx.fillRect(x - P * 0.9, y - P * 0.5, P * 1.8, P * 0.5); ctx.fillStyle = '#8a8070'; ctx.fillRect(x - P * 0.85, y - P * 0.48, P * 0.45, P * 0.4); break;
  }
}
