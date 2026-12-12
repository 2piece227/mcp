// 캠프 짓기 (2026-12-08): B로 짓기 모드. 마우스 자리에 반투명 그림이 뜨고 왼쪽 클릭으로 놓는다.
// 울타리·문·횃대·비가림 천막으로 캠프가 눈에 보이게 커지고, 지을수록 캠프 영역이 넓어진다.
// 기존 설치물(작업대·모닥불·보관함·잠자리·빗물받이·화분)도 여기서 짓는다.

// w·d: 바닥 크기(m, 회전 전). solid: 길을 막는다(들개도). bench: 캠프에 작업대가 있어야
const BUILD = [
  { id: 'fence', name: '나무 울타리', need: { wood: 2 }, w: 2, d: 0.4, solid: true, rot: true, score: 1, desc: '들개가 넘지 못한다' },
  { id: 'gate', name: '울타리 문', need: { wood: 3, scrap: 1 }, w: 2, d: 0.4, solid: true, rot: true, score: 2, desc: 'E로 여닫는다' },
  { id: 'workbench', name: '작업대', need: { wood: 3, scrap: 2 }, w: 1.4, d: 0.6, solid: true, score: 3, desc: '큰 물건 제작' },
  { id: 'campfire', name: '모닥불', need: { wood: 3 }, w: 1, d: 0.6, solid: false, bench: true, score: 2, desc: '요리·물 끓이기. 들개가 다가오지 않는다' },
  { id: 'torchpost', name: '횃대', need: { wood: 2, cloth: 1 }, w: 0.4, d: 0.4, solid: true, score: 2, desc: '해가 지면 스스로 타오른다. 들개를 쫓는다' },
  { id: 'storage', name: '보관함', need: { wood: 2, scrap: 1 }, w: 1, d: 0.6, solid: true, bench: true, score: 2, desc: '식량을 쥐·들개로부터 지킨다' },
  { id: 'bed', name: '잠자리', need: { cloth: 3 }, w: 1.8, d: 0.8, solid: false, bench: true, score: 2, desc: '잠을 푹 잔다' },
  { id: 'shelter', name: '비가림 천막', need: { wood: 4, cloth: 3 }, w: 3, d: 2, solid: false, bench: true, score: 4, desc: '아래 모닥불은 비에도 꺼지지 않는다' },
  { id: 'collector', name: '빗물받이', need: { plastic: 2 }, w: 0.8, d: 0.6, solid: true, bench: true, score: 1, desc: '비 오는 날 물이 모인다' },
  { id: 'pot', name: '화분', need: { plastic: 1 }, w: 0.6, d: 0.5, solid: false, bench: true, score: 1, desc: '작물 심기' },
  { id: 'plot', name: '텃밭 상자', need: { wood: 3 }, w: 1.4, d: 1, solid: false, bench: true, score: 2, desc: '큰 밭. 비가 오면 저절로 물을 먹는다' },
];
const BUILD_BY = Object.fromEntries(BUILD.map(b => [b.id, b]));
// 방 안에 둔 물건은 그 집 그 칸에서만 보인다 (방 틀을 같은 종류 건물끼리 같이 쓰므로)
// 캠프에 작업대가 하나라도 있으면 (집 안이든 현관 앞이든) 큰 것을 지을 수 있다. 작업대는 집 안, 모닥불은 밖이라 '작업대 곁' 조건은 둘 수 없다.
function campHasBench(game) {
  const base = game.map.base; if (!base) return false; const bi = game.map.buildings.indexOf(base);
  return game.objects.some(q => q.kind === 'workbench' && (q.room ? q.room.bi === bi : game.inBaseArea(q.x, q.y)));
}
function roomTag(game) { const S = game.inside; return S ? { bi: game.map.buildings.indexOf(S.b), key: S.key } : null; }
// 바닥에 놓인 물건도 같은 규칙: 방 안에서 떨군 것은 그 집 그 칸에만 있다
function dropHere(game, d) { return objHere(game, d); }
function tagDrop(game, d) { const t = roomTag(game); if (t) d.room = t; return d; }
// 예전 저장의 꼬리표 없는 방 안 더미는, 그 방 틀에 처음 들어선 집의 것으로 붙인다
function claimRoomDrops(game) {
  const S = game.inside, r = S && S.room; if (!r) return;
  for (const d of game.drops) if (!d.room && d.x >= r.x0 - 1 && d.x <= r.x1 + 1 && d.y >= r.y0 - 1 && d.y <= r.y1 + 2) tagDrop(game, d);
}
function objHere(game, o) {
  if (!o.room) return true;
  const S = game.inside; return !!S && game.map.buildings.indexOf(S.b) === o.room.bi && S.key === o.room.key;
}
// 방에 들어설 때: 이 방 틀의 다른 집 물건 충돌은 끄고, 이 집 물건 충돌을 켠다
function roomObjCollision(game) {
  for (const o of game.objects) if (o.room && objSolid(o)) applyObjCollision(game, o, false);
  for (const o of game.objects) if (o.room && objSolid(o) && objHere(game, o)) applyObjCollision(game, o, true);
}
const INDOOR = new Set(['workbench', 'storage', 'bed', 'chair', 'radio', 'pot', 'woodpile', 'filter', 'rack']);

Object.assign(OBJ_NAME, { fence: '울타리', gate: '울타리 문', torchpost: '횃대', shelter: '비가림 천막' });
const TORCH_HOURS_PER_FUEL = 6;

function baseRadius(game) { return CONFIG.baseRadius; }

// 물체의 바닥 사각형 (발 = 아래 가운데)
function objRect(o) {
  const B = BUILD_BY[o.kind]; if (!B) return null;
  const w = o.rot ? B.d : B.w, d = o.rot ? B.w : B.d;
  return { x: o.x - w / 2, y: o.y - d, w, d };
}
function objSolid(o) { const B = BUILD_BY[o.kind]; return !!B && B.solid && !(o.kind === 'gate' && o.open); }
function applyObjCollision(game, o, on) { const r = objRect(o); if (r) setCollision(game.map, r.x, r.y, r.w, r.d, on ? 1 : 0); }
// 불러온 뒤 충돌 다시 그리기
function rebuildObjCollision(game) { for (const o of game.objects) if (objSolid(o)) applyObjCollision(game, o, true); }

function buildCanAfford(game, B) { return Object.entries(B.need).every(([id, n]) => game.bag.count(id) >= n); }

function buildToggle(game) {
  if (game.build) { if (game.build.moving) cancelMove(game); game.build = null; return; }
  if (!game.camp()) { { game.say('어디 머물 데부터 정하자.'); game.toast('아무 빈집에 들어가 침대에서 E — 그 집이 캠프가 된다.'); }; return; }
  if (game.inside && !game.inCampHouse()) { { game.say('남의 집에 못 박을 순 없지.'); game.toast('짓기는 캠프로 삼은 집 안, 또는 그 현관 앞 14m 안에서.'); }; return; }
  game.ui.open = null;
  game.build = { sel: 0, rot: false, ghost: null };
  game.showHint('build');
}

// 매 프레임. 짓기 모드에서 쓴 클릭은 true (휘두르기로 넘기지 않는다)
function buildUpdate(game, inp) {
  const S = game.build; if (!S) return false;
  if (game.inside && !game.inCampHouse()) { if (S.moving) cancelMove(game); game.build = null; return false; }
  for (let i = 0; i < 10; i++) if (inp.hit('Digit' + ((i + 1) % 10)) && BUILD[i]) S.sel = i;
  { const L = buildCardLayout(); for (const c of inp.clicks) if (c.button === 0) for (let i = 0; i < BUILD.length; i++) { const q = buildCardPos(L, i); if (inp.mouse.x >= q.x && inp.mouse.x <= q.x + L.cw && inp.mouse.y >= q.y && inp.mouse.y <= q.y + L.ch) { S.sel = i; c.card = true; } } }
  if (inp.wheel) S.sel = (S.sel + (inp.wheel > 0 ? 1 : -1) + BUILD.length) % BUILD.length;
  if (inp.hit('KeyR')) S.rot = !S.rot;
  if (inp.hit('Escape')) { if (S.moving) cancelMove(game); else game.build = null; return true; }
  const M = S.moving, B = M ? moveSpec(M) : BUILD[S.sel], v = game.view;
  if (!v) return false;
  // 마우스 → 월드 (월드 캔버스는 UI의 절반 해상도)
  const mx = v.left + inp.mouse.x / 2 / v.P, my = v.top + inp.mouse.y / 2 / v.P;
  const snap = 0.5, gx = Math.round(mx / snap) * snap, gy = Math.round(my / snap) * snap;
  const o = { kind: B.id, x: gx, y: gy, rot: B.rot ? S.rot : false };
  if (M) Object.assign(o, M, { x: gx, y: gy, rot: o.rot }); // 그리기용: 옮기는 물건 그대로 (불·작물 상태 포함)
  S.ghost = o; S.why = buildBlockReason(game, B, o, !!M);
  // 지어진 것 위에 마우스: X로 허물기
  S.hover = game.objects.find(q => { if (!objHere(game, q)) return false; const r = objRect(q) || { x: q.x - 0.5, y: q.y - 0.6, w: 1, d: 0.6 }; return mx >= r.x - 0.2 && mx <= r.x + r.w + 0.2 && my >= r.y - 0.4 && my <= r.y + r.d + 0.2; }) || null;
  if (inp.hit('KeyX') && S.hover && !M) { demolish(game, S.hover); return true; }
  if (inp.hit('KeyG')) { if (M) { cancelMove(game); return true; } if (S.hover) { pickUpObject(game, S.hover); return true; } }
  let used = false;
  for (const c of inp.clicks) {
    if (c.button === 2) { if (M) cancelMove(game); else game.build = null; return true; }
    if (c.card) { used = true; if (M) cancelMove(game); continue; }
    if (c.button !== 0 || c.ui) continue;
    used = true;
    if (S.why) { game.say(S.why); SND.play('boop'); continue; }
    if (M) { dropMoved(game, o); continue; }
    for (const [id, n] of Object.entries(B.need)) game.bag.takeId(id, n);
    placeObject(game, o);
  }
  return used;
}

function buildBlockReason(game, B, o, moving) {
  const p = game.player, r = objRect(o) || { x: o.x - 0.5, y: o.y - 0.6, w: 1, d: 0.6 };
  if (!moving && !buildCanAfford(game, B)) return '재료가 모자라다.';
  if (game.inside && !INDOOR.has(B.id)) return '이건 밖에 지어야 한다.';
  if (!game.inside && !game.inBaseArea(o.x, o.y)) return '캠프에서 너무 멀다. (현관에서 14m 안)';
  if (!moving && B.bench && !campHasBench(game)) return '캠프에 작업대가 있어야 한다. (캠프 집 안이나 현관 앞에 먼저 작업대)';
  if (Math.hypot(o.x - p.x, o.y - r.d / 2 - p.y) > 4.5) return '너무 멀다.';
  const m = game.map;
  for (let y = r.y + 0.05; y < r.y + r.d; y += 0.25) for (let x = r.x + 0.05; x < r.x + r.w; x += 0.25) {
    if (isBlocked(m, x, y)) return '자리가 막혀 있다.';
    const gr = m.ground[(y | 0) * m.W + (x | 0)]; if (gr === m.G.WATER) return '물 위에는 못 짓는다.';
  }
  for (const q of game.objects) { if (!objHere(game, q)) continue; const qr = objRect(q) || { x: q.x - 0.4, y: q.y - 0.4, w: 0.8, d: 0.4 }; if (rectsOverlap({ x: r.x, y: r.y, w: r.w, h: r.d }, { x: qr.x, y: qr.y, w: qr.w, h: qr.d })) return '다른 것과 겹친다.'; }
  if (B.solid && rectsOverlap({ x: r.x, y: r.y, w: r.w, h: r.d }, { x: p.x - 0.3, y: p.y - 0.3, w: 0.6, h: 0.4 })) return '내가 서 있는 자리다.';
  const base = game.map.base;
  if (!game.inside && base && B.solid && rectsOverlap({ x: r.x, y: r.y, w: r.w, h: r.d }, { x: base.x + base.w / 2 - 1, y: base.y + base.d, w: 2, h: 1.4 })) return '현관을 막으면 안 된다.';
  if (game.inside && game.inside.room && game.inside.room.door && Math.hypot(o.x - game.inside.room.door.x, o.y - game.inside.room.door.y) < 1.6) return '문 앞은 비워 두자.';
  return null;
}

function placeObject(game, o) {
  const obj = makeObject(o.kind, o.x, o.y); obj.rot = o.rot;
  if (game.inside) obj.room = roomTag(game);
  if (o.kind === 'torchpost') obj.fuel = TORCH_HOURS_PER_FUEL;
  if (o.kind === 'gate') obj.open = false;
  game.objects.push(obj);
  if (objSolid(obj)) applyObjCollision(game, obj, true);
  SND.play('craft'); game.toast(`${BUILD_BY[o.kind].name}을(를) 지었다.`);
  game.stats.built = (game.stats.built || 0) + 1;
  if (game.stats.built === 1) game.say('하나 지었다. 조금은 내 자리 같다.');
  if (game.stats.built === 8) { game.mind.add(4); game.say('아무도 없는 도시에, 사람 사는 집이 하나 생겼다.'); }
}

// 옮기기: 지은 것(만든 것)을 들어 올려 다른 자리에 내려놓는다. 재료는 그대로, 안에 든 것도 그대로
function moveSpec(o) {
  const B = BUILD_BY[o.kind];
  return B ? { ...B, need: {} } : { id: o.kind, name: OBJ_NAME[o.kind] || '물건', need: {}, w: 1, d: 0.6, solid: false, desc: '' };
}
function pickUpObject(game, o) {
  const S = game.build; if (!S) return;
  if (game.sitting && game.sitting.o === o) standUp(game);
  if (objSolid(o)) applyObjCollision(game, o, false);
  game.objects = game.objects.filter(q => q !== o);
  S.moving = o; S.movingFrom = { x: o.x, y: o.y, rot: o.rot, room: o.room }; S.rot = !!o.rot; S.hover = null;
  SND.play('pickup'); game.toast(`${OBJ_NAME[o.kind] || '물건'}을(를) 들었다. 내려놓을 자리에서 왼쪽 클릭 (G·오른쪽 클릭: 취소)`);
}
function dropMoved(game, at) {
  const S = game.build, o = S.moving; if (!o) return;
  o.x = at.x; o.y = at.y; o.rot = at.rot;
  if (game.inside) o.room = roomTag(game); else delete o.room;
  game.objects.push(o); if (objSolid(o)) applyObjCollision(game, o, true);
  S.moving = null; S.movingFrom = null;
  SND.play('craft'); game.toast(`${OBJ_NAME[o.kind] || '물건'}을(를) 옮겼다.`);
}
function buildClose(game) { if (game.build && game.build.moving) cancelMove(game); game.build = null; }
function cancelMove(game) { // 원래 자리로
  const S = game.build, o = S && S.moving; if (!o) return;
  Object.assign(o, { x: S.movingFrom.x, y: S.movingFrom.y, rot: S.movingFrom.rot }); if (S.movingFrom.room) o.room = S.movingFrom.room; else delete o.room;
  game.objects.push(o); if (objSolid(o)) applyObjCollision(game, o, true);
  S.moving = null; S.movingFrom = null;
}

function demolish(game, o) {
  if (o.kind === 'storage' && o.items && o.items.length) { game.say('보관함을 먼저 비워야 한다.'); return; }
  if ((o.kind === 'woodpile' && o.wood) || (o.kind === 'rack' && (o.fish.length || o.dried))) { game.say('안에 든 것부터 꺼내야 한다.'); return; }
  if (game.sitting && game.sitting.o === o) standUp(game);
  if (objSolid(o)) applyObjCollision(game, o, false);
  game.objects = game.objects.filter(q => q !== o);
  const B = BUILD_BY[o.kind];
  if (B) for (const [id, n] of Object.entries(B.need)) { const k = Math.floor(n / 2); if (k) giveOrDrop(game, id, k); }
  SND.play('snap'); game.toast(`${OBJ_NAME[o.kind] || '물건'}을(를) 허물었다. 재료 절반을 돌려받았다.`);
}


// 문·횃대 상호작용
function buildObjectLabel(game, o) {
  const ll = lifeObjectLabel(game, o); if (ll) return ll;
  if (o.kind === 'gate') return o.open ? '문 닫기' : '문 열기';
  if (o.kind === 'torchpost') return game.bag.has('wood') ? `나무 넣기 (${Math.round(o.fuel)}시간)` : `횃대 (${Math.round(o.fuel)}시간)`;
  return null;
}
function buildUseObject(game, o) {
  if (lifeUseObject(game, o)) return true;
  if (o.kind === 'gate') {
    if (o.open) { // 문 자리에 누가 서 있으면 닫히지 않는다
      const r = objRect(o), p = game.player;
      if (rectsOverlap({ x: r.x, y: r.y, w: r.w, h: r.d }, { x: p.x - 0.3, y: p.y - 0.3, w: 0.6, h: 0.4 })) { game.say('문 사이에 서 있다.'); return true; }
    }
    o.open = !o.open; applyObjCollision(game, o, !o.open); SND.play('open'); return true;
  }
  if (o.kind === 'torchpost') {
    if (o.fuel >= 12) { game.say('충분히 타겠다.'); return true; }
    if (game.bag.takeId('wood', 1)) { o.fuel = Math.min(12, o.fuel + TORCH_HOURS_PER_FUEL); SND.play('fire'); game.toast('횃대에 나무를 넣었다.'); }
    else game.say('넣을 나무가 없다.');
    return true;
  }
  return false;
}
function torchLit(game, o) { const h = game.hour(); return o.kind === 'torchpost' && o.fuel > 0 && (h >= 18.5 || h < 6); }
// 게임 시간 흐름 (gh = 지난 게임 시간)
function buildTick(game, gh) { for (const o of game.objects) if (torchLit(game, o)) o.fuel = Math.max(0, o.fuel - gh); lifeTick(game, gh); }
// 비가림 천막 아래인가
function underShelter(game, x, y) { return game.objects.some(o => o.kind === 'shelter' && (r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.d + 0.3)(objRect(o))); }

// ---- 그리기 ----
function drawBuildPiece(ctx, o, sx, sy, P, game) {
  const r = objRect(o); if (!r) return false;
  const x0 = sx(r.x), y0 = sy(r.y), w = Math.max(2, r.w * P), d = Math.max(2, r.d * P);
  switch (o.kind) {
    case 'fence': case 'gate': {
      const post = '#5a4230', rail = o.kind === 'gate' ? '#8a6a42' : '#7a5a3a', hh = P * 1.1;
      if (!o.rot) {
        const n = Math.max(2, Math.round(r.w / 1) + 1);
        if (!(o.kind === 'gate' && o.open)) { ctx.fillStyle = rail; ctx.fillRect(x0, y0 + d / 2 - hh * 0.75, w, P * 0.14); ctx.fillRect(x0, y0 + d / 2 - hh * 0.35, w, P * 0.14); }
        if (o.kind === 'gate' && !o.open) { ctx.fillStyle = '#6a5034'; ctx.fillRect(x0 + w * 0.12, y0 + d / 2 - hh * 0.8, w * 0.76, P * 0.6); ctx.fillStyle = rail; ctx.fillRect(x0 + w * 0.12, y0 + d / 2 - hh * 0.55, w * 0.76, 2); }
        ctx.fillStyle = post; for (let i = 0; i < n; i++) { const px = x0 + (w - P * 0.16) * i / (n - 1); ctx.fillRect(Math.round(px), Math.round(y0 + d / 2 - hh), Math.round(P * 0.16), Math.round(hh)); }
      } else {
        ctx.fillStyle = rail; if (!(o.kind === 'gate' && o.open)) ctx.fillRect(x0 + w / 2 - P * 0.07, y0 - hh * 0.75, P * 0.14, d + hh * 0.4);
        if (o.kind === 'gate' && !o.open) { ctx.fillStyle = '#6a5034'; ctx.fillRect(x0 + w / 2 - P * 0.1, y0 - hh * 0.5, P * 0.2, d); }
        ctx.fillStyle = post; for (const py of [y0, y0 + d / 2, y0 + d]) ctx.fillRect(Math.round(x0 + w / 2 - P * 0.08), Math.round(py - hh), Math.round(P * 0.16), Math.round(hh));
      }
      return true;
    }
    case 'torchpost': {
      const cx = sx(o.x); ctx.fillStyle = '#5a4230'; ctx.fillRect(cx - P * 0.07, sy(o.y) - P * 1.7, P * 0.14, P * 1.7);
      ctx.fillStyle = '#3a2e24'; ctx.fillRect(cx - P * 0.16, sy(o.y) - P * 1.85, P * 0.32, P * 0.2);
      if (torchLit(game, o)) { const f = 1 + Math.sin(game.realTime * 14 + o.x) * 0.15; ctx.fillStyle = '#f0b050'; ctx.beginPath(); ctx.moveTo(cx - P * 0.14, sy(o.y) - P * 1.85); ctx.lineTo(cx, sy(o.y) - P * (2.4 * f)); ctx.lineTo(cx + P * 0.14, sy(o.y) - P * 1.85); ctx.fill(); }
      return true;
    }
    case 'shelter': { // 기둥 네 개와 방수포 지붕
      const hh = P * 1.9, p = game.player, under = p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.d + 0.3;
      ctx.fillStyle = '#5a4230'; for (const px of [x0, x0 + w - P * 0.14]) { ctx.fillRect(px, y0 - hh * 0.8, P * 0.14, hh * 0.8); ctx.fillRect(px, y0 + d - hh, P * 0.14, hh); }
      ctx.globalAlpha *= under ? 0.35 : 1;
      ctx.fillStyle = '#4a6a7a'; ctx.beginPath(); ctx.moveTo(x0 - P * 0.2, y0 - hh * 0.85); ctx.lineTo(x0 + w + P * 0.2, y0 - hh * 0.85); ctx.lineTo(x0 + w + P * 0.3, y0 + d - hh); ctx.lineTo(x0 - P * 0.3, y0 + d - hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x0, y0 - hh * 0.85, w, 3);
      ctx.globalAlpha = 1;
      return true;
    }
    case 'plot': {
      ctx.fillStyle = '#5a4230'; ctx.fillRect(x0, y0, w, d); ctx.fillStyle = o.crop && o.crop.wateredDay === game.day ? '#2e241a' : '#4a3828'; ctx.fillRect(x0 + 3, y0 + 3, w - 6, d - 6);
      return false; // 작물은 원래 그림에 맡긴다
    }
  }
  return drawLifePiece(ctx, o, sx, sy, P, game);
}

// 짓기 모드: 놓을 자리 미리 보기 (월드 위)
function buildDrawWorld(game, g, view) {
  const S = game.build; if (!S || !S.ghost) return;
  const sx = wx => Math.round((wx - view.left) * view.P), sy = wy => Math.round((wy - view.top) * view.P), P = view.P;
  const r = objRect(S.ghost) || { x: S.ghost.x - 0.5, y: S.ghost.y - 0.6, w: 1, d: 0.6 };
  g.save(); g.globalAlpha = 0.55;
  drawBuildPiece(g, S.ghost, sx, sy, P, game) || drawObject(g, S.ghost, sx, sy, P, game);
  g.globalAlpha = 1;
  g.strokeStyle = S.why ? 'rgba(230,90,70,0.9)' : 'rgba(150,220,120,0.9)'; g.lineWidth = 2; g.setLineDash([4, 3]);
  g.strokeRect(sx(r.x), sy(r.y), r.w * P, r.d * P); g.setLineDash([]);
  if (S.hover) { const hr = objRect(S.hover) || { x: S.hover.x - 0.5, y: S.hover.y - 0.6, w: 1, d: 0.6 }; g.strokeStyle = 'rgba(240,200,120,0.8)'; g.strokeRect(sx(hr.x) - 2, sy(hr.y) - 2, hr.w * P + 4, hr.d * P + 4); }
  g.restore();
}

// 카드 위 미리보기: 실제 그림 함수로 작게 그린다
const PREVIEW_H = { tower: 6.8, shelter: 2.2, torchpost: 2.6, rack: 1.7, woodpile: 1.4, chair: 1.5, workbench: 1.2, storage: 1.2, filter: 1.6, bed: 0.8, gate: 1.3, fence: 1.3 };
function buildPreview(g, game, B, x, y, w, h) {
  const o = makeObject(B.id, 0, 0); o.rot = false; if (B.id === 'torchpost') o.fuel = 6; if (B.id === 'woodpile') o.wood = 12; if (B.id === 'campfire') { o.lit = true; o.fuel = 5; }
  const hw = Math.max(B.w, 1), hh = (PREVIEW_H[B.id] || 1.2) + B.d;
  const P = Math.min(48, (w - 20) / hw, (h - 10) / hh);
  const cx = x + w / 2, by = y + h - 4 - B.d * P * 0.5;
  g.save(); g.beginPath(); g.rect(x + 2, y + 2, w - 4, h); g.clip();
  g.fillStyle = 'rgba(90,110,60,0.18)'; g.beginPath(); g.ellipse(cx, by, Math.min(w / 2 - 6, hw * P * 0.7), 6, 0, 0, 6.283); g.fill();
  try { drawObject(g, o, wx => cx + wx * P, wy => by + wy * P, P, game); } catch (e) { /* 그림이 없으면 비워 둔다 */ }
  g.restore();
}

// 짓기 모드: 아래쪽 목록 (UI) — 두 줄
function buildCardLayout() { const per = Math.ceil(BUILD.length / 2), cw = 130, ch = 136, gap = 8, W = per * (cw + gap) - gap, H = ch * 2 + gap; return { per, cw, ch, gap, W, H, x0: Math.max(350, (1920 - W) / 2), y0: 74 }; } // 화면 위쪽 (놓을 자리는 플레이어 둘레라 가리지 않게)
function buildCardPos(L, i) { return { x: L.x0 + (i % L.per) * (L.cw + L.gap), y: L.y0 + Math.floor(i / L.per) * (L.ch + L.gap) }; }
function buildDrawUI(game, g) {
  const S = game.build; if (!S) return;
  const L = buildCardLayout(), { cw, ch, W, x0 } = L, y0 = L.y0;
  g.save();
  g.fillStyle = 'rgba(16,15,13,0.94)'; roundRect(g, x0 - 16, y0 - 50, W + 32, L.H + 100, 10); g.fill();
  g.font = `600 20px ${UI_FONT_BODY}`; g.fillStyle = UI.accent; g.textBaseline = 'top'; g.textAlign = 'left';
  g.fillText(game.inside ? '짓기 · 캠프 집 안' : '짓기 · 캠프 현관에서 14m (점선 원 안)', x0, y0 - 38);
  g.font = `400 15px ${UI_FONT_BODY}`; g.fillStyle = UI.dim; g.textAlign = 'right';
  g.fillText('숫자·휠·클릭 고르기 · R 돌리기 · 왼쪽 클릭 짓기 · G 옮기기 · X 허물기 · B/오른쪽 클릭 닫기', x0 + W, y0 - 34); g.textAlign = 'left';
  BUILD.forEach((B, i) => {
    const { x, y: cy } = buildCardPos(L, i), ok = buildCanAfford(game, B), sel = i === S.sel, y0 = cy;
    g.fillStyle = sel ? 'rgba(216,181,106,0.22)' : 'rgba(255,255,255,0.04)'; roundRect(g, x, y0, cw, ch, 6); g.fill();
    if (sel) { g.strokeStyle = UI.accent; g.lineWidth = 2; roundRect(g, x, y0, cw, ch, 6); g.stroke(); }
    g.globalAlpha = ok ? 1 : 0.45;
    buildPreview(g, game, B, x, y0, cw, 74);
    g.fillStyle = UI.dim; g.font = `400 13px ${UI_FONT_BODY}`; if (i < 10) g.fillText(String((i + 1) % 10), x + 7, y0 + 5);
    g.fillStyle = UI.text; g.font = `600 16px ${UI_FONT_BODY}`; g.textAlign = 'center'; g.fillText(B.name, x + cw / 2, y0 + 76); g.textAlign = 'left';
    const need = Object.entries(B.need), iw = 26, step = Math.min(42, (cw - 8) / need.length);
    need.forEach(([id, k], j) => { const ix = x + (cw - step * need.length) / 2 + j * step, have = game.bag.count(id);
      drawItemIcon(g, id, ix - 2, y0 + 98, iw); g.fillStyle = have >= k ? UI.text : UI.danger; g.font = `600 12px ${UI_FONT_BODY}`; g.fillText(String(k), ix + iw - 6, y0 + 114); });
    if (B.bench) { g.fillStyle = UI.dim; g.font = `400 12px ${UI_FONT_BODY}`; g.textAlign = 'right'; g.fillText(campHasBench(game) ? '작업대 ✓' : '작업대 필요', x + cw - 6, y0 + 5); g.textAlign = 'left'; }
    g.globalAlpha = 1;
  });
  const B = S.moving ? moveSpec(S.moving) : BUILD[S.sel];
  g.font = `400 17px ${UI_FONT_BODY}`; g.fillStyle = S.why ? UI.danger : UI.text;
  const nm = S.moving ? `${OBJ_NAME[S.moving.kind] || B.name} 옮기는 중` : B.name;
  g.fillText(S.why ? `${nm}: ${S.why}` : S.moving ? `${nm} — 왼쪽 클릭으로 내려놓기 · R 돌리기 · G/오른쪽 클릭 취소` : `${B.name} — ${B.desc}`, x0, y0 + L.H + 14);
  if (S.hover && !S.moving) { g.textAlign = 'right'; g.fillStyle = UI.dim; g.fillText(`G: ${OBJ_NAME[S.hover.kind] || ''} 옮기기 · X: 허물기`, x0 + W, y0 + L.H + 14); }
  g.restore();
}
