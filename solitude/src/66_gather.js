// 채집 (2026-12-08): 나무 베기 · 나뭇가지 꺾기
// 손도끼로 나무를 몇 번 찍으면 쓰러지고 장작이 나온다. 그루터기는 며칠 뒤 다시 자란다.
// 맨손이면 하루 한 번 나뭇가지를 꺾을 수 있다. 찍는 소리는 멀리 퍼져 들개를 부른다.

// 도구 닳기: 내구도가 없는 도구(소방도끼)는 닳지 않는다
function wearTool(game, tool) {
  if (!tool || !CONFIG.toolDurability[tool.id]) return;
  tool.dur = (tool.dur || 1) - 1;
  if (tool.dur <= 0) { const i = game.bag.slots.indexOf(tool); game.bag.slots[i] = null; game.bag.add('scrap', 1); game.toast(`${ITEMS[tool.id].name}가 부러졌다.`); }
}
function toolPower(tool) { return tool ? (CONFIG.toolPower[tool.id] || 1) : 0; }
const isAxe = tool => !!tool && (tool.id === 'axe' || tool.id === 'fireaxe');

// 손에 든 것을 휘둘렀는데 동물을 맞히지 못했을 때 앞의 나무를 찾는다
function treeInFront(game) {
  const p = game.player, m = game.map;
  let best = null, bd = 2.1;
  for (const t of game.nearbyTrees(5)) {
    if (t.felled != null) continue;
    // 줄기 상자의 가장 가까운 점까지 (큰 나무도 옆에 붙으면 닿는다)
    const cx = clamp(p.x, t.x, t.x + t.w), cy = clamp(p.y - 0.2, t.y, t.y + t.h), dx = cx - p.x, dy = cy - (p.y - 0.2), d = Math.hypot(dx, dy);
    if (d > bd || !inSwing(game, dx, dy, d, 2.1)) continue;
    bd = d; best = t;
  }
  return best;
}

// 휘두르기에서 부른다. 나무를 건드렸으면 true
function swingAtTree(game, tool) {
  const t = treeInFront(game); if (!t) return false;
  t.shakeT = 0.3;
  if (isAxe(tool)) {
    t.hp = (t.hp == null ? CONFIG.treeHits : t.hp) - toolPower(tool);
    SND.play('chop'); game.shake = Math.max(game.shake || 0, 0.08);
    game.noise(t.x, t.y, CONFIG.chopNoise);
    wearTool(game, tool);
    if (t.hp <= 0) fellTree(game, t);
    else if (!game.saidChop) { game.saidChop = true; game.say('한 번 더.'); }
    return true;
  }
  if (tool) { SND.play('boop'); game.say('이걸로는 안 된다. 도끼가 있어야 해.'); return true; }
  // 맨손: 하루 한 번 가지를 꺾는다
  game.showHint('axecraft');
  if (t.branchDay === game.day) { game.say('꺾을 만한 가지가 더 없다.'); return true; }
  t.branchDay = game.day;
  if (Math.random() < CONFIG.branchChance) {
    SND.play('snap'); giveOrDrop(game, 'wood', 1);
    game.toast('나뭇가지를 꺾었다. (나무 +1)');
  } else { SND.play('snap'); game.say('가지가 너무 굵다.'); }
  return true;
}

function fellTree(game, t) {
  t.felled = game.day; t.hp = null; t.solid = false; t.fallT = 0.9;
  setCollision(game.map, t.x, t.y, t.w, t.h, 0);
  SND.play('timber'); game.noise(t.x, t.y, CONFIG.chopNoise * 1.5);
  const R = CONFIG.treeWood, n = R[0] + Math.floor(Math.random() * (R[1] - R[0] + 1));
  giveOrDrop(game, 'wood', n);
  game.toast(`나무가 쓰러졌다. (나무 +${n})`);
  game.stats.chopped = (game.stats.chopped || 0) + 1;
  if (!game.saidFell) { game.saidFell = true; game.say('…소리가 너무 컸나.'); }
}

function giveOrDrop(game, id, n) {
  const k = game.bag.add(id, n);
  if (k < n) { game.dropItem(id, n - k); game.toast('가방이 꽉 찼다. 발밑에 두었다.'); }
}

// 충돌 격자의 한 칸 영역을 비우거나 막는다
function setCollision(map, x, y, w, h, v, tight) {
  const S = map.colS;
  // tight: 칸 가운데가 사각형 안에 드는 칸만 (가구처럼 작은 것이 0.5m 칸 때문에 그림보다 커지지 않게, 최소 1칸)
  let cx0 = Math.floor(x * S), cx1 = Math.ceil((x + w) * S), cy0 = Math.floor(y * S), cy1 = Math.ceil((y + h) * S);
  if (tight) { cx0 = Math.round(x * S); cx1 = Math.max(cx0 + 1, Math.round((x + w) * S)); cy0 = Math.round(y * S); cy1 = Math.max(cy0 + 1, Math.round((y + h) * S)); }
  for (let cy = cy0; cy < cy1; cy++) for (let cx = cx0; cx < cx1; cx++)
    if (cx >= 0 && cy >= 0 && cx < map.colW && cy < map.colH) {
      if (v === 0 && G_SOLID.has(map.ground[Math.floor(cy / S) * map.W + Math.floor(cx / S)])) continue;
      map.col[cy * map.colW + cx] = v;
    }
}

// 아침: 쓰러진 지 며칠 지난 나무는 어린 나무로 돌아온다
function gatherMorning(game) {
  const p = game.player;
  for (const t of game.map.props) {
    if (t.kind !== 'tree' || t.felled == null) continue;
    if (game.day - t.felled < CONFIG.treeRegrowDays) continue;
    if (Math.hypot(t.x - p.x, t.y - p.y) < 2) continue;
    t.felled = null; t.solid = true; t.young = 1;
    setCollision(game.map, t.x, t.y, t.w, t.h, 1);
  }
}

function gatherUpdate(game, dt) {
  for (const t of game.nearbyTrees(30)) {
    if (t.shakeT > 0) t.shakeT -= dt;
    if (t.fallT > 0) t.fallT -= dt;
  }
}

// 휘두르기 조준: 클릭한 쪽을 바라본다. 그쪽에 아무것도 없으면 손 닿는 곳의 가장 가까운 대상(동물·나무·가구)으로 돈다
// 휘두르는 방향: 마우스 쪽 그대로 (8방향으로 깎지 않는다). 휘두르는 동안 이 방향으로 고정된다
function swingVec(game) { const p = game.player; if (p.swingVec) return p.swingVec; const f = DIR_VEC[p.dir] || [0, 1], l = Math.hypot(f[0], f[1]) || 1; return [f[0] / l, f[1] / l]; }
// 맞았는지: 손 닿는 거리 안, 겨눈 쪽 좌우 약 75° 안이면 맞는다 (몸에 붙은 것은 어느 쪽이든)
function inSwing(game, dx, dy, d, reach) { const f = swingVec(game); return d <= reach && (d < 0.9 || (dx * f[0] + dy * f[1]) / d > 0.26); }
function aimSwing(game, c) {
  const p = game.player, v = game.view;
  let aimed = false;
  if (v && c && c.x != null) {
    const wx = v.left + c.x / 2 / v.P, wy = v.top + c.y / 2 / v.P, dx = wx - p.x, dy = wy - (p.y - 0.6), l = Math.hypot(dx, dy);
    if (l > 0.3) { p.swingVec = [dx / l, dy / l]; aimed = true; }
  }
  if (!aimed) { const f = DIR_VEC[p.dir] || [0, 1], l = Math.hypot(f[0], f[1]) || 1; p.swingVec = [f[0] / l, f[1] / l]; }
  p.dir = dir8From(p.swingVec[0], p.swingVec[1]); p.swingDir = p.dir;
  if (aimed) return; // 마우스로 겨눴으면 그쪽으로만 (멋대로 돌지 않는다)
  const f = p.swingVec, cands = [];
  for (const a of game.animals.list) if (!a.gone && (a.kind === 'pack' || a.kind === 'boar' || a.kind === 'hostile')) cands.push([a.x, a.y]);
  if (!game.inside) for (const t of game.nearbyTrees(4)) if (t.felled == null) cands.push([clamp(p.x, t.x, t.x + t.w), clamp(p.y - 0.2, t.y, t.y + t.h)]);
  if (game.inside) for (const q of game.inside.room.furn) if (q.breakable && !q.gone) cands.push([clamp(p.x, q.x, q.x + q.w), clamp(p.y - 0.2, q.y, q.y + q.h)]);
  let best = null, bd = 2.2, front = false;
  for (const [x, y] of cands) {
    const dx = x - p.x, dy = y - (p.y - 0.2), d = Math.hypot(dx, dy); if (d > 2.2) continue;
    if (d < 0.9 || (dx * f[0] + dy * f[1]) / d > 0.35) { front = true; break; }
    if (d < bd) { bd = d; best = [dx, dy]; }
  }
  if (!front && best) { const l = Math.hypot(best[0], best[1]) || 1; p.swingVec = [best[0] / l, best[1] / l]; p.dir = p.swingDir = dir8From(best[0], best[1]); }
}
