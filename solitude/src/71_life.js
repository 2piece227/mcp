// 캠프 살림 (2026-12-08): 낚시 · 건조대 · 장작더미 · 깡통 경보줄 · 흔들의자 · 라디오 · 큰 배낭
// "도시에서 하는 Raft식 파밍": 주운 부품(밧줄·못·청테이프·낚시 채비·빈 깡통·고장난 라디오)으로 살림을 늘린다.

BUILD.push(
  { id: 'rack', name: '건조대', need: { wood: 3, rope: 1 }, w: 1.6, d: 0.5, solid: true, bench: true, score: 2, desc: '날생선을 걸어 말린다 (8시간). 말린 생선은 상하지 않는다' },
  { id: 'woodpile', name: '장작더미', need: { wood: 2, nails: 2 }, w: 1.4, d: 0.6, solid: true, score: 1, desc: '나무 20개 보관. 곁의 모닥불·횃대에 알아서 장작을 넣는다' },
  { id: 'alarm', name: '깡통 경보줄', need: { can: 3, rope: 1 }, w: 2, d: 0.3, solid: false, rot: true, score: 1, desc: '들개가 건드리면 요란하게 울려 쫓아낸다. 밤에 깨워 준다' },
  { id: 'chair', name: '흔들의자', need: { wood: 4, nails: 4, cloth: 1 }, w: 0.9, d: 0.7, solid: true, bench: true, score: 2, desc: '앉아서 쉬면 시간이 빨리 가고 마음이 놓인다' },
  { id: 'radio', name: '라디오', need: { radio: 1 }, w: 0.6, d: 0.4, solid: true, score: 1, desc: '켜 두면 덜 외롭다. 건전지 하나로 하루. 밤에는 소리가 멀리 간다' },
);
for (const B of BUILD) BUILD_BY[B.id] = B;
Object.assign(OBJ_NAME, { rack: '건조대', woodpile: '장작더미', alarm: '깡통 경보줄', chair: '흔들의자', radio: '라디오' });
RECIPES.splice(3, 0,
  { id: 'rod', name: '낚싯대', where: 'bag', need: { wood: 1, fishkit: 1 }, give: 'rod', desc: '강가나 데크 끝에서 E. 찌가 잠기면 다시 E' },
  { id: 'backpack', name: '큰 배낭', where: 'bench', need: { cloth: 4, rope: 2, tape: 1 }, give: 'backpack', desc: '메면 가방이 5칸 늘어난다' },
  { id: 'radio', name: '라디오 고치기', where: 'bench', need: { radio_broken: 1, battery: 1, tape: 1 }, give: 'radio', desc: '짓기(B)에서 놓는다' },
);

const RACK_CAP = 4, RACK_HOURS = 8, WOODPILE_CAP = 20, RADIO_HOURS = 24;
const RADIO_LINES = [
  '…지직… 여기는… 대피소… 반복합니다…',
  '…오늘 서울 낮 기온… 지지직…',
  '(잔잔한 피아노 곡이 흘러나온다)',
  '…생존자는… 강을 따라… 지직…',
  '(누군가 웃는 소리. 오래전 녹음 같다)',
  '…마트 창고는… 비상… 지지직…',
  '(옛날 가요. 따라 부를 뻔했다)',
];

let lifeMake = function (o) {
  if (o.kind === 'rack') { o.fish = []; o.dried = 0; }
  if (o.kind === 'woodpile') o.wood = 0;
  if (o.kind === 'radio') { o.on = false; o.power = RADIO_HOURS; o.lineT = 0; o.noiseT = 0; }
};

let lifeObjectLabel = function (game, o) {
  const held = game.bag.slots[game.quick[game.quickSel]];
  switch (o.kind) {
    case 'rack':
      if (o.dried > 0) return `말린 생선 걷기 (${o.dried})`;
      if (game.bag.has('fish') && o.fish.length < RACK_CAP) return `생선 걸기 (${o.fish.length}/${RACK_CAP})`;
      return o.fish.length ? `말리는 중 (${o.fish.length}) · ${Math.max(0, Math.ceil(RACK_HOURS - Math.max(...o.fish.map(f => f.t))))}시간` : '건조대 (날생선이 필요하다)';
    case 'woodpile': return game.bag.has('wood') && o.wood < WOODPILE_CAP ? `장작 쌓기 (${o.wood}/${WOODPILE_CAP})` : o.wood ? `장작 꺼내기 (${o.wood})` : '장작더미 (비었다)';
    case 'alarm': return null;
    case 'chair': return game.sitting ? '일어나기' : '앉기';
    case 'radio': return o.on ? '라디오 끄기' : o.power > 0 ? '라디오 켜기' : game.bag.has('battery') ? '건전지 넣기' : '건전지가 다 됐다';
  }
  return null;
};

let lifeUseObject = function (game, o) {
  switch (o.kind) {
    case 'rack': {
      if (o.dried > 0) { const k = game.bag.add('fish_dried', o.dried); if (k < o.dried) game.dropItem('fish_dried', o.dried - k); o.dried = 0; SND.play('pickup'); game.toast('말린 생선을 걷었다.'); return true; }
      let n = 0; while (o.fish.length < RACK_CAP && game.bag.takeId('fish', 1)) { o.fish.push({ t: 0 }); n++; }
      if (n) { SND.play('craft'); game.toast(`생선 ${n}마리를 걸었다. 비를 맞으면 덜 마른다.`); } else game.say(o.fish.length >= RACK_CAP ? '더 걸 자리가 없다.' : '걸 생선이 없다.');
      return true;
    }
    case 'woodpile': {
      if (game.bag.has('wood') && o.wood < WOODPILE_CAP) { let n = 0; while (o.wood < WOODPILE_CAP && game.bag.takeId('wood', 1)) { o.wood++; n++; } SND.play('chop'); game.toast(`장작 ${n}개를 쌓았다.`); }
      else if (o.wood > 0) { const k = game.bag.add('wood', Math.min(3, o.wood)); o.wood -= k; game.toast(k ? `장작 ${k}개를 꺼냈다.` : '가방에 자리가 없다.'); }
      return true;
    }
    case 'chair': if (game.sitting) standUp(game); else sitDown(game, o); return true;
    case 'radio': {
      if (o.on) { o.on = false; SND.play('click'); return true; }
      if (o.power <= 0) { if (game.bag.takeId('battery', 1)) { o.power = RADIO_HOURS; game.toast('건전지를 갈아 끼웠다.'); } else { game.say('건전지가 있어야 한다.'); return true; } }
      o.on = true; o.lineT = 0.2; SND.play('static');
      if (!game.saidRadio) { game.saidRadio = true; game.say('사람 목소리…! 아니, 녹음이다. 그래도, 그래도.'); }
      return true;
    }
  }
  return false;
};

// ---- 흔들의자 ----
function sitDown(game, o) {
  const p = game.player;
  game.sitting = { o, x: o.x, y: o.y + 0.25 };
  p.x = game.sitting.x; p.y = game.sitting.y; p.dir = 'south';
  game.timeScale = 4;
  if (!game.saidChair) { game.saidChair = true; game.say('삐걱, 삐걱. 이 소리가 좋다. 할머니 집 같다.'); }
}
function standUp(game) { game.sitting = null; game.timeScale = 1; }

// ---- 낚시 ----
// 앞쪽 물을 찾는다 (찌 던질 자리)
function waterAhead(game) {
  const p = game.player, m = game.map, v = DIR_VEC[p.dir] || [0, 1];
  const dirs = [v, [0, 1], [0, -1], [1, 0], [-1, 0]];
  for (const [dx, dy] of dirs) for (const k of [1.2, 2, 2.8]) {
    const x = p.x + dx * k, y = p.y + dy * k;
    if (m.ground[(y | 0) * m.W + (x | 0)] === G.WATER) return { x: p.x + dx * (k + 1), y: p.y + dy * (k + 1), pond: y < 40 };
  }
  return null;
}
function rodInHand(game) { const s = game.bag.slots[game.quick[game.quickSel]]; return s && s.id === 'rod' ? s : null; }

function startFishing(game) {
  const w = waterAhead(game); if (!w) return false;
  if (game.today === 'cold') { game.say('강이 얼었다.'); return true; }
  const fast = game.today === 'rain' ? 0.7 : 1;
  game.fishing = { x: w.x, y: w.y, pond: w.pond, t: 0, wait: (4 + Math.random() * 9) * fast, phase: 'wait' };
  SND.play('splash'); game.showHint('fish');
  return true;
}

// E를 눌렀을 때: 입질이면 낚고, 아니면 걷는다
function fishingPress(game) {
  const F = game.fishing; game.fishing = null;
  const rod = rodInHand(game);
  if (F.phase !== 'bite') { game.toast(F.t < 1 ? '줄을 걷었다.' : '너무 일렀다. 줄을 걷었다.'); return; }
  if (rod) wearTool(game, rod);
  const R = Math.random();
  const fishP = F.pond ? 0.55 : 0.78;
  if (R < fishP) {
    giveOrDrop(game, 'fish', 1); SND.play('pickup');
    game.stats.fish = (game.stats.fish || 0) + 1;
    if (game.stats.fish === 1) { game.mind.add(4); game.say('잡았다…! 손이 떨린다. 미안, 고마워.'); } else game.toast('물고기를 낚았다.');
  } else {
    const junk = [['can', 3], ['bottle', 2], ['cloth', 2], ['scrap', 2], ['rope', 1]];
    const id = weightedPick(junk); giveOrDrop(game, id, 1);
    game.toast(`${ITEMS[id].name}… 물고기는 아니다.`);
  }
}
function weightedPick(t) { const sum = t.reduce((a, [, w]) => a + w, 0); let r = Math.random() * sum; for (const [id, w] of t) { r -= w; if (r <= 0) return id; } return t[0][0]; }

function fishingUpdate(game, dt) {
  const F = game.fishing; if (!F) return;
  if (game.player.moving || !rodInHand(game) || game.ui.open) { game.fishing = null; return; }
  F.t += dt;
  if (F.phase === 'wait' && F.t >= F.wait) { F.phase = 'bite'; F.bt = 0; SND.play('bite'); }
  else if (F.phase === 'bite') { F.bt += dt; if (F.bt > 1.1) { F.phase = 'wait'; F.t = 0; F.wait = 3 + Math.random() * 8; F.missed = (F.missed || 0) + 1; game.toast('놓쳤다. 다시 기다린다.'); } }
}

// ---- 매 프레임 ----
let lifeUpdate = function (game, dt) {
  fishingUpdate(game, dt);
  if (game.sitting) {
    const p = game.player;
    if (p.moving || !game.objects.includes(game.sitting.o)) standUp(game);
    else { p.x = game.sitting.x; p.y = game.sitting.y; }
  }
  // 깡통 경보줄: 들개가 건드리면 울리고, 무리는 놀라 흩어진다
  for (const o of game.objects) {
    if (o.kind !== 'alarm') continue;
    o.cool = Math.max(0, (o.cool || 0) - dt);
    if (o.cool > 0) continue;
    const r = objRect(o);
    const hit = game.animals.list.find(a => (a.kind === 'pack' || a.kind === 'boar') && !a.gone && a.x > r.x - 1 && a.x < r.x + r.w + 1 && a.y > r.y - 1 && a.y < r.y + r.d + 1);
    if (!hit) continue;
    o.cool = 15; SND.play('rattle', { d: Math.hypot(o.x - game.player.x, o.y - game.player.y) });
    for (const a of game.animals.list) if (a.kind === 'pack' && !a.gone && Math.hypot(a.x - o.x, a.y - o.y) < 10) { a.state = 'scatter'; a.t = CONFIG.dogScatterSec; a.chase = false; }
    if (Math.hypot(o.x - game.player.x, o.y - game.player.y) < 45) game.say('깡통이 울렸다! 누구야!');
  }
};

// ---- 게임 시간 (gh = 지난 게임 시간) ----
let lifeTick = function (game, gh) {
  const p = game.player;
  for (const o of game.objects) {
    if (o.kind === 'rack' && o.fish.length) {
      const wet = game.today === 'rain' && !underShelter(game, o.x, o.y);
      for (const f of o.fish) f.t += gh * (wet ? 0.25 : 1);
      const done = o.fish.filter(f => f.t >= RACK_HOURS).length;
      if (done) { o.fish = o.fish.filter(f => f.t < RACK_HOURS); o.dried += done; }
    }
    if (o.kind === 'woodpile' && o.wood > 0) {
      for (const q of game.objects) {
        if (o.wood <= 0) break;
        if (q.kind === 'campfire' && q.lit && q.fuel < 1.5 && Math.hypot(q.x - o.x, q.y - o.y) < 4) { o.wood--; q.fuel += CONFIG.fireHoursPerWood; }
        else if (q.kind === 'torchpost' && q.fuel < 2 && Math.hypot(q.x - o.x, q.y - o.y) < 6) { o.wood--; q.fuel = Math.min(12, q.fuel + TORCH_HOURS_PER_FUEL); }
      }
    }
    if (o.kind === 'radio' && o.on) {
      o.power -= gh; if (o.power <= 0) { o.power = 0; o.on = false; if (Math.hypot(o.x - p.x, o.y - p.y) < 12) game.toast('라디오가 꺼졌다. 건전지가 다 됐다.'); continue; }
      const near = Math.hypot(o.x - p.x, o.y - p.y) < 10;
      if (near) game.mind.add(gh * 1);
      o.lineT -= gh; if (o.lineT <= 0) { o.lineT = 1.5 + Math.random() * 2; if (near) { game.toast(RADIO_LINES[Math.floor(Math.random() * RADIO_LINES.length)]); SND.play('static'); } }
      const h = game.hour(); o.noiseT -= gh;
      if ((h >= 20 || h < 5) && o.noiseT <= 0) { o.noiseT = 1; game.noise(o.x, o.y, 28); } // 밤에는 소리가 멀리 간다
    }
  }
  if (game.sitting) {
    const fire = game.objects.some(q => q.kind === 'campfire' && q.lit && q.fuel > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 4);
    game.mind.add(gh * (fire ? 2.5 : 1.2));
  }
};

// ---- 아침: 생선은 하루가 지나면 상한다 ----
function lifeMorning(game) {
  let n = 0;
  const spoil = list => { if (!list) return; for (let i = 0; i < list.length; i++) { const s = list[i]; if (s && (s.id === 'fish' || s.id === 'fish_grilled')) { n += s.n; list[i] = { id: 'spoiled', n: s.n }; } } };
  spoil(game.bag.slots);
  for (const o of game.objects) if (o.items) spoil(o.items);
  for (const d of game.drops) spoil(d.items);
  if (n) game.toast(`생선 ${n}마리가 상했다. 말려 둘 걸.`);
}

// 밤 습격: 경보줄이 있으면 깨서 쫓아낸다
function alarmNearBase(game) {
  const b = game.map.base; if (!b) return false; const cx = b.x + b.w / 2, cy = b.y + b.d;
  return game.objects.some(o => o.kind === 'alarm' && Math.hypot(o.x - cx, o.y - cy) < 14);
}

// 큰 배낭 메기
function wearBackpack(game) {
  if (game.bag.slots.length >= CONFIG.bagSlots + CONFIG.backpackSlots) { game.say('이미 큰 배낭을 메고 있다.'); return false; }
  for (let i = 0; i < CONFIG.backpackSlots; i++) game.bag.slots.push(null);
  game.say('어깨가 묵직하다. 그래도 든든하다.');
  return true;
}

// ---- 그리기 ----
function drawLifePiece(ctx, o, sx, sy, P, game) {
  const r = objRect(o); const x0 = sx(r.x), y0 = sy(r.y), w = r.w * P, d = r.d * P, cx = sx(o.x), fy = sy(o.y);
  switch (o.kind) {
    case 'filter': {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x0 + P * 0.05, fy - P * 0.6, P * 0.1, P * 0.6); ctx.fillRect(x0 + w - P * 0.15, fy - P * 0.6, P * 0.1, P * 0.6);
      ctx.fillStyle = '#8aa0a8'; ctx.fillRect(x0 + P * 0.15, fy - P * 1.5, w - P * 0.3, P * 0.7); ctx.fillStyle = '#2a2a28'; ctx.fillRect(x0 + P * 0.2, fy - P * 1.1, w - P * 0.4, P * 0.15);
      ctx.fillStyle = '#c0d0d8'; ctx.fillRect(x0 + P * 0.25, fy - P * 0.55, w - P * 0.5, P * 0.4);
      if (o.dirty > 0 && Math.sin(game.realTime * 6) > 0.6) { ctx.fillStyle = '#a0c0d0'; ctx.fillRect(cx - 1, fy - P * 0.75, 2, 3); }
      return true;
    }
    case 'tower': {
      const hh = P * 4.2;
      ctx.fillStyle = '#5a4230'; for (const px of [x0, x0 + w - P * 0.18]) ctx.fillRect(px, fy - hh, P * 0.18, hh);
      ctx.fillStyle = '#6a5034'; for (let i = 1; i < 5; i++) ctx.fillRect(x0, fy - hh * i / 5, w, P * 0.08);
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x0 - P * 0.3, fy - hh - P * 0.2, w + P * 0.6, P * 0.3);
      ctx.fillStyle = '#4a6a7a'; ctx.beginPath(); ctx.moveTo(x0 - P * 0.5, fy - hh - P * 1.4); ctx.lineTo(x0 + w + P * 0.5, fy - hh - P * 1.4); ctx.lineTo(cx, fy - hh - P * 2.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x0 - P * 0.3, fy - hh - P * 1.4, P * 0.12, P * 1.3); ctx.fillRect(x0 + w + P * 0.18, fy - hh - P * 1.4, P * 0.12, P * 1.3);
      return true;
    }
    case 'rack': {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x0, fy - P * 1.5, P * 0.12, P * 1.5); ctx.fillRect(x0 + w - P * 0.12, fy - P * 1.5, P * 0.12, P * 1.5);
      ctx.fillRect(x0, fy - P * 1.5, w, P * 0.1);
      const all = (o.fish || []).length + (o.dried || 0);
      for (let i = 0; i < all; i++) { const dry = i >= (o.fish || []).length; ctx.fillStyle = dry ? '#a08050' : '#8aa0a8'; ctx.fillRect(x0 + P * 0.25 + i * P * 0.3, fy - P * 1.4, P * 0.16, P * 0.55); }
      return true;
    }
    case 'woodpile': {
      const n = Math.ceil((o.wood || 0) / 4);
      ctx.fillStyle = '#4a3828'; ctx.fillRect(x0, fy - P * 0.15, w, P * 0.15);
      for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? '#7a5a3a' : '#8a6a44'; ctx.fillRect(x0 + P * 0.05, fy - P * (0.3 + i * 0.22), w - P * 0.1, P * 0.2); ctx.fillStyle = '#b89a6a'; ctx.fillRect(x0 + P * 0.05, fy - P * (0.3 + i * 0.22), P * 0.18, P * 0.2); }
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x0, fy - P * 1.3, P * 0.1, P * 1.3); ctx.fillRect(x0 + w - P * 0.1, fy - P * 1.3, P * 0.1, P * 1.3);
      return true;
    }
    case 'alarm': {
      ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1;
      const a = o.rot ? [cx, y0, cx, y0 + d] : [x0, y0 + d / 2, x0 + w, y0 + d / 2];
      ctx.fillStyle = '#5a4230'; ctx.fillRect(a[0] - 1, a[1] - P * 0.7, 2, P * 0.7); ctx.fillRect(a[2] - 1, a[3] - P * 0.7, 2, P * 0.7);
      ctx.beginPath(); ctx.moveTo(a[0], a[1] - P * 0.5); ctx.lineTo(a[2], a[3] - P * 0.5); ctx.stroke();
      const shake = o.cool > 12 ? Math.sin(game.realTime * 40) * 2 : 0;
      ctx.fillStyle = '#b0b0a8'; for (let i = 1; i < 4; i++) { const t = i / 4; ctx.fillRect(a[0] + (a[2] - a[0]) * t - 2 + shake, a[1] + (a[3] - a[1]) * t - P * 0.5, 4, 5); }
      return true;
    }
    case 'chair': {
      const rock = game.sitting && game.sitting.o === o ? Math.sin(game.realTime * 2.2) * P * 0.06 : 0;
      ctx.fillStyle = '#5a4230'; ctx.beginPath(); ctx.ellipse(cx, fy, w / 2, P * 0.1, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#7a5a3a'; ctx.fillRect(x0 + P * 0.1, fy - P * 0.6 + rock, w - P * 0.2, P * 0.12); ctx.fillRect(x0 + P * 0.1, fy - P * 1.4 + rock, P * 0.1, P * 0.9); ctx.fillRect(x0 + w - P * 0.2, fy - P * 1.4 + rock, P * 0.1, P * 0.9);
      ctx.fillStyle = '#8a6a5a'; ctx.fillRect(x0 + P * 0.2, fy - P * 1.35 + rock, w - P * 0.4, P * 0.6);
      return true;
    }
    case 'radio': {
      ctx.fillStyle = '#3a3a38'; ctx.fillRect(x0, fy - P * 0.5, w, P * 0.5); ctx.fillStyle = '#6a6a60'; ctx.fillRect(x0 + 2, fy - P * 0.42, w * 0.45, P * 0.32);
      ctx.fillStyle = o.on ? '#e0b050' : '#4a4a44'; ctx.fillRect(x0 + w * 0.65, fy - P * 0.4, 3, 3);
      ctx.fillStyle = '#5a5a56'; ctx.fillRect(x0 + w - 3, fy - P * 1.1, 1, P * 0.6);
      if (o.on) { ctx.fillStyle = 'rgba(240,220,160,0.7)'; const k = (game.realTime * 1.5) % 1; ctx.fillRect(cx + P * 0.4 + k * P * 0.5, fy - P * (0.9 + k * 0.5), 2, 2); }
      return true;
    }
  }
  return false;
}

// 낚시 찌 (월드)
function lifeDrawWorld(game, g, view) {
  const F = game.fishing; if (!F) return;
  const sx = wx => Math.round((wx - view.left) * view.P), sy = wy => Math.round((wy - view.top) * view.P), P = view.P, p = game.player;
  const bx = sx(F.x), by = sy(F.y) + (F.phase === 'bite' ? Math.sin(game.realTime * 30) * 2 + 2 : Math.sin(game.realTime * 2) * 1);
  g.save();
  g.strokeStyle = 'rgba(230,230,220,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx(p.x), sy(p.y) - P * 1.6); g.quadraticCurveTo((sx(p.x) + bx) / 2, Math.min(sy(p.y), by) - P * 1.8, bx, by); g.stroke();
  g.fillStyle = '#e04a3a'; g.fillRect(bx - 2, by - 3, 4, 3); g.fillStyle = '#f0f0e8'; g.fillRect(bx - 2, by, 4, 2);
  if (F.phase === 'bite') { g.fillStyle = '#f0d060'; g.font = `800 ${Math.max(22, Math.round(P * 1.6))}px sans-serif`; g.textAlign = 'center'; g.strokeStyle = '#2a2418'; g.lineWidth = 3; g.strokeText('!', sx(p.x), sy(p.y) - P * 2.3); g.fillText('!', sx(p.x), sy(p.y) - P * 2.3); }
  g.restore();
}

// ==== 2026-12-09: 나무 창 · 정수 필터 · 망루, 가게별 세부 물건(참치·스팸·황도, 부탄가스·버너, 양초, 공책, 톱, 철사, 숯) ====
BUILD.push(
  { id: 'filter', name: '정수 필터', need: { plastic: 2, cloth: 2, charcoal: 2 }, w: 0.8, d: 0.6, solid: true, bench: true, score: 2, desc: '더러운 물을 불 없이 걸러 낸다 (1병에 1시간 반). 12병마다 숯을 갈아야 한다' },
  { id: 'tower', name: '망루', need: { wood: 8, nails: 6, wire: 2 }, w: 2, d: 2, solid: true, bench: true, score: 4, desc: '올라가면 멀리까지 보인다. 들개 무리가 어디 있는지 안다' },
);
for (const B of BUILD) BUILD_BY[B.id] = B;
Object.assign(OBJ_NAME, { filter: '정수 필터', tower: '망루' });
RECIPES.splice(4, 0, { id: 'spear', name: '나무 창', where: 'bag', need: { wood: 3, rope: 1 }, give: 'spear', desc: '멀리서 찔러 들개를 쫓는다. 나무는 못 벤다' });
const FILTER_HOURS = 1.5, FILTER_USES = 12, FILTER_CAP = 4;
const _lifeMake0 = lifeMake;
lifeMake = function (o) { _lifeMake0(o); if (o.kind === 'filter') { o.dirty = 0; o.clean = 0; o.t = 0; o.uses = FILTER_USES; } };
const _lifeLabel0 = lifeObjectLabel;
lifeObjectLabel = function (game, o) {
  if (o.kind === 'filter') {
    if (o.clean > 0) return `깨끗한 물 받기 (${o.clean})`;
    if (o.uses <= 0) return game.bag.has('charcoal') ? '숯 갈기' : '숯이 다 됐다 (숯이 필요하다)';
    if (game.bag.has('dirty') && o.dirty < FILTER_CAP) return `더러운 물 붓기 (${o.dirty}/${FILTER_CAP})`;
    return o.dirty ? `거르는 중 (${o.dirty})` : '정수 필터 (더러운 물이 필요하다)';
  }
  if (o.kind === 'tower') return game.onTower ? '내려가기' : '망루 오르기';
  return _lifeLabel0(game, o);
};
const _lifeUse0 = lifeUseObject;
lifeUseObject = function (game, o) {
  if (o.kind === 'filter') {
    if (o.clean > 0) { let k = 0; while (o.clean > 0 && game.bag.add('water', 1)) { o.clean--; k++; } game.toast(k ? `깨끗한 물 ${k}병.` : '가방에 자리가 없다.'); if (k) SND.play('drink'); return true; }
    if (o.uses <= 0) { if (game.bag.takeId('charcoal', 1)) { o.uses = FILTER_USES; SND.play('craft'); game.toast('숯을 갈았다.'); } else { game.say('숯이 없다.'); game.toast('모닥불이 다 타고 나면 숯이 남는다.'); }; return true; }
    let n = 0; while (o.dirty < FILTER_CAP && game.bag.takeId('dirty', 1)) { o.dirty++; n++; game.bag.add('bottle', 1); }
    if (n) { SND.play('drink'); game.toast(`더러운 물 ${n}병을 부었다. 천천히 걸러진다.`); } else game.say('부을 더러운 물이 없다.');
    return true;
  }
  if (o.kind === 'tower') { if (game.onTower) leaveTower(game); else climbTower(game, o); return true; }
  return _lifeUse0(game, o);
};
const _lifeTick0 = lifeTick;
lifeTick = function (game, gh) {
  _lifeTick0(game, gh);
  for (const o of game.objects) if (o.kind === 'filter' && o.dirty > 0 && o.uses > 0) {
    o.t += gh; while (o.t >= FILTER_HOURS && o.dirty > 0 && o.uses > 0) { o.t -= FILTER_HOURS; o.dirty--; o.clean++; o.uses--; }
    if (o.dirty === 0) o.t = 0;
  }
  // 양초
  const S = game.status;
  if (S.candle > 0) { S.candle -= gh; if (game.today === 'wind' && !game.inside) { S.candle = 0; game.toast('바람에 촛불이 꺼졌다.'); } }
  // 모닥불이 다 타면 숯이 남는다
  for (const o of game.objects) if (o.kind === 'campfire') { if (o.lit && o.fuel > 0) o.burned = (o.burned || 0) + gh; if (!o.lit && o.burned >= 4) { o.burned = 0; o.ash = Math.min(5, (o.ash || 0) + 1); } }
};
const _lifeUpdate0 = lifeUpdate;
lifeUpdate = function (game, dt) {
  _lifeUpdate0(game, dt);
  if (game.onTower) {
    const p = game.player, T = game.onTower;
    if (p.moving || !game.objects.includes(T.o)) leaveTower(game);
    else { p.x = T.x; p.y = T.y; game.minimap.reveal(p.x, p.y, 90); }
  }
};

// ---- 망루 ----
function climbTower(game, o) {
  const p = game.player;
  game.onTower = { o, x: o.x, y: o.y + 0.3 };
  p.x = o.x; p.y = o.y + 0.3; SND.play('open');
  const packs = game.animals.list.filter(a => a.kind === 'pack' && !a.gone && Math.hypot(a.x - p.x, a.y - p.y) < 90);
  const dirName = a => { const dx = a.x - p.x, dy = a.y - p.y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '동쪽' : '서쪽') : (dy > 0 ? '남쪽' : '북쪽'); };
  game.say(packs.length ? `들개 무리가 보인다: ${[...new Set(packs.map(dirName))].join(', ')}.` : '멀리까지 조용하다. 움직이는 건 나뿐이다.');
  if (!game.saidTower) { game.saidTower = true; game.mind.add(3); }
}
function leaveTower(game) { game.onTower = null; game.cam.zoom = CONFIG.zoomDefault; }

// ---- 휴대용 버너: 불 없이 조리 (부탄가스 1개 = 한 번) ----
function useBurner(game) {
  if (!game.bag.has('butane')) { game.say('부탄가스가 있어야 한다.'); return false; }
  const held = game.bag.slots.find(s => s && COOK[s.id]);
  if (held) {
    const c = COOK[held.id];
    if (c.water && !game.bag.takeId('water', 1) && !game.bag.takeId('dirty', 1)) { game.say('물이 있어야 한다.'); return false; }
    if (c.water) game.bag.add('bottle', 1);
    game.bag.takeId(held.id, 1); game.bag.takeId('butane', 1); giveOrDrop(game, c.out, 1);
    SND.play('fire'); game.toast(`버너로 ${ITEMS[c.out].name}을(를) 만들었다.`); return true;
  }
  if (game.bag.takeId('dirty', 1)) { game.bag.takeId('butane', 1); game.bag.add('water', 1); SND.play('fire'); game.toast('물을 끓였다. 깨끗한 물 1병.'); return true; }
  game.say('끓이거나 익힐 게 없다.'); return false;
}

// ---- 공책: 하루 한 번 일기 ----
function writeDiary(game) {
  if (game.diaryDay === game.day) { game.say('오늘 일기는 이미 썼다.'); return false; }
  game.diaryDay = game.day; game.mind.add(6); SND.play('search');
  const st = game.stats, lines = [
    `${game.day}일째. 아직 살아 있다.`,
    st.hunger < 30 ? `${game.day}일째. 배가 고프다. 내일은 마트까지 가 봐야겠다.` : `${game.day}일째. 오늘은 배불리 먹었다. 그것만으로 됐다.`,
    game.stats.fish ? `${game.day}일째. 물고기를 ${game.stats.fish}마리 잡았다. 아버지가 보셨으면 웃으셨을 거다.` : `${game.day}일째. 강가에 가면 뭐라도 잡히지 않을까.`,
    game.raids ? `${game.day}일째. 들개들이 또 왔었다. 울타리를 더 쳐야 한다.` : `${game.day}일째. 밤이 조용했다. 그게 더 무섭다.`,
  ];
  game.say(lines[game.day % lines.length]);
  return false; // 공책은 닳지 않는다
}
