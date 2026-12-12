// 직접 줍는 파밍 (2026-12-10): 뒤지기가 끝나면 목록 창 대신, 안에 든 물건이 하나씩 튀어나와 바닥에 놓인다.
// 다가가 E로 하나씩 줍는다. 그림이 바닥에 보이므로 무엇을 찾았는지 눈으로 안다.
// (텐트 보관함·내려놓은 더미는 예전처럼 창을 연다)

// 서랍·상자 앞에 물건을 흩어 놓는다. 튀어나오는 연출: from → (x, y), t0부터 0.35초
function spillLoot(game, t) {
  const o = t.o, items = containerOf(game, t);
  const cx = t.type === 'prop' ? o.x + (o.w || 1) / 2 : t.x, cy = t.type === 'prop' ? o.y + (o.h || 0.6) + 0.55 : t.y + 0.5;
  const list = items.splice(0, items.length);
  if (!list.length) { game.say(t.type === 'bldg' && o.state === 'looted' ? '싹 비어 있다. 사람 손이 아닌 것 같다.' : pickLine(EMPTY_LINES)); return 0; }
  const n = list.length;
  list.forEach((e, i) => {
    const ang = (n === 1 ? 0.5 : i / (n - 1)) * Math.PI * 0.9 + Math.PI * 0.05, r = 0.55 + (i % 2) * 0.35;
    let x = cx + Math.cos(ang) * r * (n === 1 ? 0 : 1.3), y = cy + Math.sin(ang) * r * 0.6;
    [x, y] = freeFloor(game, x, y, cx, cy);
    game.drops.push(tagDrop(game, { x, y, items: [e], loot: true, from: { x: cx, y: cy - 0.5 }, t0: game.realTime + i * 0.12 }));
  });
  SND.play('open');
  return n;
}
// 사람이 설 수 있는 빈 바닥 (벽·가구 속에 떨어지지 않게): 가까운 곳부터 둘러본다
function freeFloor(game, x, y, cx, cy) {
  const ok = (a, b) => !game.player.collides(game.map, a, b + 0.25) && !isBlocked(game.map, a, b);
  if (ok(x, y)) return [x, y];
  for (let r = 0.25; r <= 2.5; r += 0.25) for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2 + Math.PI / 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
    if (ok(nx, ny)) return [nx, ny];
  }
  return [game.player.x, game.player.y];
}
const EMPTY_LINES = ['텅 비었다.', '먼지뿐이다.', '…꽝.', '누가 먼저 챙겨 갔나. 그럴 사람도 없을 텐데.', '영수증 한 장. 그게 다다.'];
function pickLine(a) { return a[Math.floor(Math.random() * a.length)]; }

// 바닥의 물건 줍기 (한 더미를 통째로)
function pickDrop(game, d) {
  let any = false;
  for (let i = d.items.length - 1; i >= 0; i--) {
    const e = d.items[i], k = game.bag.add(e.id, e.n);
    if (k > 0) { any = true; onPickup(game, e.id, k); e.n -= k; if (e.n <= 0) d.items.splice(i, 1); }
  }
  if (!any) { game.say('가방이 꽉 찼다.'); return; }
  SND.play('pickup'); game.pickFx = { x: d.x, y: d.y, t0: game.realTime };
  game.drops = game.drops.filter(q => q.items.length);
}

// 처음 주운 물건에 대한 짧은 반응 (정보는 알림, 감정은 혼잣말)
function onPickup(game, id, n) {
  game.collected[id] = (game.collected[id] || 0) + n;
  const it = ITEMS[id], seen = game.seenItems || (game.seenItems = new Set());
  if (id === 'axe' || id === 'fireaxe') game.showHint('axe');
  if (seen.has(id)) { game.toast(`${it.name}${n > 1 ? ' ×' + n : ''}`); return; }
  seen.add(id);
  const line = FIRST_PICK[id];
  if (line) game.say(line); else game.toast(`${it.name}${n > 1 ? ' ×' + n : ''} — 처음 주운 물건. Tab 가방에서 쓰임을 볼 수 있다.`);
}
const FIRST_PICK = {
  wood: '나무. 뭐든 짜 맞출 수 있겠다.',
  scrap: '고철. 무겁지만 버리긴 아깝다.',
  cloth: '깨끗한 천. 상처라도 나면 요긴하겠다.',
  canned: '통조림. 유통기한은… 보지 말자.',
  water: '생수다. 뚜껑이 안 따져 있다. 고마워라.',
  bottle: '빈 병. 물 떠 담기 딱 좋다.',
  ramen: '컵라면. 뜨거운 물만 있으면 오늘은 잔치다.',
  snack: '과자. 부스럭 소리가 반갑다.',
  battery: '건전지. 손전등이 조금 더 버티겠다.',
  potato: '싹 난 감자. 먹긴 글렀고, 심을 수는 있겠다.',
  rope: '밧줄. 묶을 일은 생기게 마련이다.',
  lighter: '라이터. 불이 있으면 밤이 덜 무섭다.',
  axe: '손도끼. 이제 나무를 벨 수 있다.',
  fishkit: '낚시 채비. 개천에 뭐라도 살고 있을까.',
};

// 바닥에 놓인 물건: 그림 + 그림자, 튀어나오는 동안은 포물선
function drawLootDrop(ctx, d, sx, sy, P, game) {
  const at = SPRITES.icons, e = d.items[0];
  let x = d.x, y = d.y, lift = 0;
  if (d.from && d.t0 != null) {
    const k = clamp((game.realTime - d.t0) / 0.35, 0, 1);
    if (k < 1) { x = lerp(d.from.x, d.x, k); y = lerp(d.from.y, d.y, k); lift = Math.sin(k * Math.PI) * 0.6; }
    if (game.realTime < d.t0) return;
  }
  const bob = d.loot ? Math.sin(game.realTime * 3 + d.x * 7) * 0.04 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(sx(x), sy(y), P * 0.28, P * 0.1, 0, 0, 6.283); ctx.fill();
  const s = Math.round(P * 0.8);
  if (at && at.ready && e && at.meta.map[e.id] != null) {
    const i = at.meta.map[e.id], n = at.meta.size, cols = at.meta.cols;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(at.img, (i % cols) * n, Math.floor(i / cols) * n, n, n, Math.round(sx(x) - s / 2), Math.round(sy(y) - s - (lift + bob) * P), s, s);
    if (d.items.length > 1 || (e && e.n > 1)) { ctx.fillStyle = '#e6dfcc'; ctx.font = `600 ${Math.max(8, P * 0.22)}px sans-serif`; ctx.fillText(d.items.length > 1 ? '…' : '×' + e.n, sx(x) + s * 0.25, sy(y) - P * 0.05); }
  } else {
    ctx.fillStyle = '#6a5a44'; ctx.fillRect(sx(x) - P * 0.35, sy(y) - P * 0.45, P * 0.7, P * 0.45);
    ctx.fillStyle = '#4a3e30'; ctx.fillRect(sx(x) - P * 0.35, sy(y) - P * 0.45, P * 0.7, 2);
  }
}
function dropLabel(d) {
  if (d.items.length === 1) { const e = d.items[0]; return `줍기 · ${ITEMS[e.id].name}${e.n > 1 ? ' ×' + e.n : ''}`; }
  return `줍기 · ${d.items.length}가지`;
}
