// 가방, 상호작용(뒤지기·줍기·잠), 생존 수치 (기획서 5·8·13장)

class Bag {
  constructor(size = 12) { this.slots = new Array(size).fill(null); }
  // 들어간 개수를 돌려준다
  add(id, n) {
    const st = ITEMS[id].stack; let left = n;
    for (const s of this.slots) if (s && s.id === id && s.n < st && left > 0) { const k = Math.min(st - s.n, left); s.n += k; left -= k; }
    for (let i = 0; i < this.slots.length && left > 0; i++) if (!this.slots[i]) {
      const k = Math.min(st, left); this.slots[i] = { id, n: k };
      if (CONFIG.toolDurability[id]) this.slots[i].dur = CONFIG.toolDurability[id]; // 도구 내구도
      left -= k;
    }
    return n - left;
  }
  count(id) { return this.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); }
  has(id) { return this.count(id) > 0; }
  take(i, n = 1) { const s = this.slots[i]; if (!s) return 0; const k = Math.min(n, s.n); s.n -= k; if (s.n <= 0) this.slots[i] = null; return k; }
  takeId(id, n = 1) { let left = n; for (let i = 0; i < this.slots.length && left > 0; i++) if (this.slots[i] && this.slots[i].id === id) left -= this.take(i, left); return n - left; }
}

// 상호작용 대상 찾기: 발밑에서 가까운 것 하나만
function findInteractable(game) {
  const p = game.player, m = game.map, R = 1.7;
  let best = null, bd = R;
  const consider = (o, x, y) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = o; } };
  for (const b of m.buildings) {
    if (!b.enterable || game.inside || b.packed) continue;
    if (Math.abs(b.x + b.w / 2 - p.x) > 30 || Math.abs(b.y + b.d - p.y) > 4) continue;
    if (b.doors) { b.doors.forEach((f, i) => { const dx = b.x + b.w * f; consider({ type: 'bldg', o: b, x: dx, y: b.y + b.d, door: i }, dx, b.y + b.d + 0.4); }); continue; } // 판상형 아파트: 라인마다 출입구
    consider({ type: 'bldg', o: b, x: b.x + b.w / 2, y: b.y + b.d }, b.x + b.w / 2, b.y + b.d + 0.4);
  }
  for (const pr of game.nearbyProps) if (pr.kind === 'furn' && pr.furn === 'bedf') { const cx = clamp(p.x, pr.x, pr.x + pr.w), cy = clamp(p.y, pr.y, pr.y + pr.h + 0.3); consider({ type: 'prop', o: pr, x: cx, y: cy }, cx, cy + 0.35); }
  else if (pr.kind === 'furn' && pr.searchable && !(pr.searched && !(pr.loot && pr.loot.length))) { const cx = clamp(p.x, pr.x, pr.x + pr.w), cy = clamp(p.y, pr.y, pr.y + pr.h + 0.3); consider({ type: 'prop', o: pr, x: cx, y: cy }, cx, cy + 0.35); }
  else if (pr.around && pr.act && !pr.gone) { const cx = clamp(p.x, pr.x, pr.x + pr.w), cy = clamp(p.y, pr.y - 0.3, pr.y + pr.h + 0.3); consider({ type: 'prop', o: pr, x: cx, y: cy }, cx, cy); } // 어느 쪽에서든 (약수터)
  else if ((pr.searchable || pr.act) && !pr.gone && !(pr.searched && !pr.act && !(pr.loot && pr.loot.length))) consider({ type: 'prop', o: pr, x: pr.x + pr.w / 2, y: pr.y }, pr.x + pr.w / 2, pr.iy != null ? pr.iy : pr.y + pr.h + 0.3);
  // 바닥의 물건이 손 닿는 곳에 있으면 가구보다 먼저 (뒤지고 나서 E를 또 누르면 줍게)
  for (const d of game.drops) if (dropHere(game, d)) { const dd = Math.hypot(p.x - d.x, p.y - d.y); if (dd < R + 0.3 && dd - 1.2 < bd) { bd = Math.max(0, dd - 1.2); best = { type: 'drop', o: d, x: d.x, y: d.y }; } }
  for (const o of game.objects) if (objHere(game, o) && o.kind !== 'fence' && o.kind !== 'shelter' && o.kind !== 'alarm') { const r = o.rot && objRect(o); consider({ type: 'obj', o, x: o.x, y: o.y }, o.x, r ? r.y + r.d / 2 : o.y); }
  return best;
}

function interactLabel(game, t) {
  if (t.type === 'pry' || t.type === 'labpry') return '문 비트는 중';
  if (t.type === 'drop') return dropLabel(t.o);
  if (t.type === 'cat') return catLabel(game);
  if (t.type === 'obj') return objectLabel(game, t.o);
  if (t.type === 'river') return t.icy ? '강이 얼었다' : rodInHand(game) ? (game.fishing ? (game.fishing.phase === 'bite' ? '당기기!' : '줄 걷기') : '낚시하기') : '강물 뜨기';
  if (t.type === 'sky') return '하늘 보기';
  if (t.type === 'prop' && t.o.furn === 'bedf') return game.canSleep() ? '잠자기' : game.inside && game.inside.b !== game.camp() && CAMP_KINDS.includes(game.inside.b.kind) ? '여기를 캠프로 삼기' : '침대 (21시부터)';
  if (t.type === 'prop' && t.o.act === 'roomlink') return linkLabel(game, t.o.link);
  if (t.type === 'prop' && t.o.act === 'roomexit') return game.inside && game.inside.stack.length ? (game.inside.type === 'apthall' ? '아래층으로 내려가기' : game.inside.b.roomType === 'villa' || game.inside.b.roomType === 'aptslab' ? '계단실로 나가기' : '나가기') : '밖으로 나가기';
  if (t.type === 'prop' && t.o.act) return t.o.actLabel;
  if (t.type === 'prop') return t.o.searched ? '다시 열기' : '뒤지기';
  const b = t.o;
  if (b.isBase && game.map.rooms) return '캠프로 들어가기';
  if (b.state === 'shuttered') return game.shutterTool() ? '셔터 열기' : '셔터가 잠겨 있다';
  if (!b.isBase && game.map.rooms) return b.searched ? '들어가기 (다 뒤졌다)' : '들어가기';
  return b.searched ? '다시 열기' : '뒤지기';
}

function containerOf(game, t) { // 대상의 물건 목록 (처음 열 때 만든다)
  const o = t.o;
  if (t.type === 'drop') return o.items;
  if (!o.loot && o.kind === 'furn') return (o.loot = []); // 방 가구는 들어설 때 물건이 정해진다 (기록이 없으면 빈 칸)
  if (!o.loot) {
    const kind = t.type === 'bldg' ? lootKind(o) : o.kind;
    const seed = (game.map.seed * 31 + Math.floor(o.x * 7) * 131 + Math.floor(o.y * 3)) >>> 0;
    o.loot = rollLoot(kind, t.type === 'bldg' ? o.state : 'intact', seed);
  }
  return o.loot;
}

function searchDuration(t) {
  if (t.type === 'drop') return 0;
  if (t.type === 'prop') return t.o.searched ? 0 : SEARCH_SEC[LOOT[t.o.kind] ? LOOT[t.o.kind].size : (t.o.size || 'tiny')];
  if (t.o.searched) return 0;
  const kind = lootKind(t.o);
  return SEARCH_SEC[LOOT[kind].size];
}

// 먹기·마시기·치료는 시간이 걸린다 (막대가 차는 동안 움직이면 취소)
function useDuration(it) {
  const u = it.use; if (!u || u.burner || u.diary || u.candle || u.backpack || u.torch || u.battery) return 0;
  if (it.cat === 'water') return 1.3;
  if (u.heal || u.cure) return 2.2;
  if (u.hunger) return 1.8;
  return 1.2;
}
function startUse(game, slot) {
  const s = game.bag.slots[slot]; if (!s) return false;
  const it = ITEMS[s.id];
  if (game.using) return false;
  const dur = useDuration(it); if (!dur) return useItem(game, slot);
  const label = it.cat === 'water' ? '마시는 중' : (it.use.heal || it.use.cure) ? '치료하는 중' : it.cat === 'food' ? '먹는 중' : '쓰는 중';
  game.using = { id: s.id, slot, t: 0, dur, label: label + ' · ' + it.name };
  game.sfx(it.cat === 'water' ? 'drink' : 'use');
  return true;
}
function tickUse(game, dt) {
  const u = game.using; if (!u) return;
  if (game.player.moving || game.search) { game.using = null; game.say('…나중에 먹자.'); return; }
  u.t += dt; if (u.t < u.dur) return;
  game.using = null;
  let i = game.bag.slots[u.slot] && game.bag.slots[u.slot].id === u.id ? u.slot : game.bag.slots.findIndex(s => s && s.id === u.id);
  if (i >= 0) useItem(game, i, true);
}

// 아이템 사용 (먹기·마시기·치료·건전지)
function useItem(game, slot, quiet) {
  const s = game.bag.slots[slot]; if (!s) return false;
  const it = ITEMS[s.id], u = it.use; if (!u) { game.say(it.cat === 'food' ? '그냥은 먹을 수 없다.' : '지금은 쓸 수 없다.'); return false; }
  if (u.burner) return useBurner(game);
  if (u.diary) return writeDiary(game);
  if (u.candle) { if (!game.bag.has('lighter')) { game.say('라이터가 있어야 한다.'); return false; } if (game.today === 'wind' && !game.inside) { game.say('바람 때문에 붙지 않는다.'); return false; } game.status.candle = u.candle; game.bag.take(slot, 1); SND.play('fire'); game.say('작은 불 하나에 방이 사람 사는 데 같아졌다.'); return true; }
  if (u.backpack) { if (!wearBackpack(game)) return false; game.bag.take(slot, 1); SND.play('craft'); return true; }
  const st = game.stats, sick = game.status.sick > 0;
  if (u.hunger) st.hunger = clamp(st.hunger + u.hunger * (sick ? 0.5 : 1), 0, 100);
  if (u.thirst) st.thirst = clamp(st.thirst + u.thirst, 0, 100);
  if (u.heal) st.hp = clamp(st.hp + u.heal, 0, 100);
  if (u.sick && Math.random() < u.sick * (game.status.vitamin > 0 ? 0.4 : 1)) { game.status.sick = 12; game.say('속이 좋지 않다.'); }
  if (u.cure === 'sick') game.status.sick = 0;
  if (u.cure === 'wound') game.status.wound = 0;
  if (u.battery) game.lantern.spare += 1;
  if (u.warm) game.status.warm = u.warm;
  if (u.torch) { if (game.today === 'rain' || game.today === 'wind') { game.say('바람과 비 때문에 불이 붙지 않는다.'); return false; } if (!game.bag.has('lighter')) { game.say('라이터가 있어야 한다.'); return false; } game.status.torch = u.torch; SND.play('fire'); }
  const S = game.status;
  if (u.cure === 'flu') S.flu = 0;
  if (u.cure === 'infect') { if (S.infect) S.infect = 'treated'; else if (S.wound > 0) S.clean = true; }
  if (u.cure === 'all') { S.sick = 0; S.flu = 0; S.wound = 0; S.infect = false; S.clean = false; game.say('…살 것 같다.'); }
  if (u.painkill) S.painkill = u.painkill;
  if (u.vitamin) S.vitamin = u.vitamin;
  if (u.stamina) game.player.stamina = Math.min(100, game.player.stamina + u.stamina);
  if (u.wake) S.tired = false;
  if (u.mind) game.mind.add(u.mind);
  if (s.id === 'medicine') { S.flu = 0; if (S.infect) S.infect = 'treated'; }
  game.bag.take(slot, 1);
  if (it.leaves) { if (!game.bag.add(it.leaves, 1)) game.dropItem(it.leaves, 1); }
  if (!quiet) game.sfx(it.cat === 'water' ? 'drink' : 'use');
  return true;
}
