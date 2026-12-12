// 집마다 다른 살림 (2026-12-11): 같은 방 틀이라도 호수·집마다 살던 사람이 다르다.
// 살던 사람(가구 유형)이 가구 배치(좌우 뒤집기)·가구 이름·덧놓인 살림(택배 상자, 장난감, 약 바구니…)·물건·처음 들어설 때의 한마디를 정한다.
// 늘 같은 결과: 건물 번호·호수로 정해지므로 저장할 필요가 없다.

const HOME_LIKE = new Set(['home', 'homeB', 'homeC', 'homeD', 'oneroom', 'banjiha', 'rooftop', 'oldhouse', 'house1f', 'house2f']);
const DECO_SLOTS = 4; // 방 틀마다 덧놓을 살림 자리 (평소엔 치워져 있다)

// 덧놓는 살림: [가구 키(물건 표), 이름, 너비, 깊이, 높이]
const DECO = {
  parcel: ['box', '택배 상자 더미', 1.2, 0.8, 0.8],
  movebox: ['box', '이삿짐 상자', 1.2, 0.9, 0.9],
  laundry: ['clothbox', '빨래 건조대', 1.8, 0.5, 1.2],
  hanger: ['clothbox', '옷 행거', 1.6, 0.5, 1.6],
  books: ['cabinet', '작은 책장', 1.2, 0.5, 1.6],
  ramen: ['ramenbox', '라면 박스', 1.0, 0.7, 0.6],
  vanity: ['drawer', '화장대', 1.3, 0.6, 1.1],
  toys: ['toybox', '장난감 바구니', 1.0, 0.7, 0.7],
  shoes: ['drawer', '신발장', 1.4, 0.6, 1.1],
  rice: ['jarin', '쌀독', 0.8, 0.7, 0.8],
  meds: ['medcab', '약 바구니', 0.9, 0.6, 0.6],
  quilt: ['futon', '이불 더미', 1.4, 0.8, 0.7],
  petfood: ['box', '사료 포대', 0.9, 0.7, 0.7],
};

// 살던 사람: 방 구조마다 어울리는 것만
const HOUSEHOLDS = {
  single: { name: '혼자 살던 직장인의 집', types: ['home', 'homeB', 'oneroom', 'banjiha', 'rooftop'], deco: ['parcel', 'laundry', 'hanger'],
    lines: ['현관에 택배 상자가 탑처럼 쌓여 있다. 뜯지도 못했다.', '빨래 건조대에 셔츠가 그대로 말라 있다.', '혼자 살던 집이다. 나처럼.'],
    labels: { '식탁': '1인용 식탁' }, extra: { box: [['battery', 2], ['coffee', 2], ['snack', 1]] } },
  student: { name: '자취하던 학생의 방', types: ['oneroom', 'banjiha', 'rooftop', 'homeB'], deco: ['books', 'ramen', 'parcel'],
    lines: ['책상 위에 전공책과 컵라면 용기. 시험 기간이었나.', '벽에 붙은 시간표. 월요일 1교시.', '침대 밑에 라면 박스. 아껴 먹던 거다.'],
    labels: { '식탁': '접이식 밥상', '침대': '매트리스' }, extra: { cupboard: [['ramen', 3], ['cupramen', 3]], ramenbox: [['cupramen', 2]] } },
  newlywed: { name: '신혼부부의 집', types: ['home', 'homeB'], deco: ['vanity', 'laundry'],
    lines: ['벽에 웨딩 사진. 둘은 어디로 갔을까.', '커플 머그잔 두 개가 나란히 엎어져 있다.'],
    labels: { '침대': '안방 침대' }, extra: { drawer: [['hotpack', 1], ['candle', 1]] } },
  family: { name: '아이가 있던 집', types: ['home', 'homeB', 'homeD', 'house1f', 'house2f'], deco: ['toys', 'laundry', 'shoes'],
    lines: ['문틀에 키를 잰 눈금. 작년 여름이 마지막이다.', '냉장고에 크레파스 그림. 엄마, 아빠, 나, 강아지.', '현관에 작은 운동화 한 켤레.'],
    labels: { '침대': '안방 침대' }, extra: { toybox: [['chocolate', 2], ['snack', 2]], cupboard: [['snack', 2]] } },
  elderly: { name: '노부부가 살던 집', types: ['home', 'homeC', 'oldhouse', 'banjiha', 'house1f'], deco: ['rice', 'meds', 'quilt'],
    lines: ['달력에 병원 가는 날마다 동그라미가 쳐져 있다.', '벽에 손주 사진이 빼곡하다.', '약봉지에 아침·저녁이 큰 글씨로 적혀 있다.'],
    labels: { '식탁': '밥상', '침대': '깔아 둔 요' }, extra: { medcab: [['painkiller', 2], ['coldmed', 2]], drawer: [['painkiller', 1], ['candle', 1]], jarin: [['rice', 2]] } },
  pet: { name: '개와 살던 집', types: ['home', 'homeB', 'oneroom', 'oldhouse', 'homeC'], deco: ['petfood', 'parcel'],
    lines: ['현관에 빈 밥그릇과 목줄. …그 애는 어디 있을까.', '소파에 개털이 잔뜩. 같이 살던 녀석이 있었다.'],
    labels: {}, extra: { box: [['canned', 2], ['sausage', 2]] } },
  moving: { name: '이사 가려던 집', types: ['home', 'homeB', 'oneroom', 'house1f'], deco: ['movebox', 'movebox', 'movebox'],
    lines: ['짐을 반쯤 싸다 말았다. 떠나려던 참이었구나.', '상자마다 매직으로 "주방", "옷", "깨짐 주의".'],
    labels: {}, extra: { box: [['cloth', 2], ['tape', 2], ['rope', 1], ['bottle', 1]] } },
};

// 이 칸(건물·호수)에 살던 사람
function householdOf(game, b, key, type) {
  if (!HOME_LIKE.has(type)) return null;
  const bi = game.map.buildings.indexOf(b), salt = [...(key || type)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  if (b.first) return { id: 'single', ...HOUSEHOLDS.single, mirror: false, deco: [] }; // 첫 집(튜토리얼): 늘 같게
  const opts = Object.entries(HOUSEHOLDS).filter(([, H]) => H.types.includes(type));
  const r = hash2(bi * 7 + 3, salt % 100003, 6161);
  const [id, H] = opts[Math.floor(r * opts.length) % opts.length];
  const room = game.map.rooms[type], T = ROOM_TYPES[type];
  const mirror = !(T.links && T.links.length) && !T.noDoor && hash2(bi, salt % 9973, 6262) < 0.5;
  const n = Math.min(DECO_SLOTS, H.deco.length), deco = [];
  for (let i = 0; i < n; i++) if (i === 0 || hash2(bi + i, salt % 7919, 6363) < 0.75) deco.push(DECO[H.deco[i]]);
  return { id, ...H, mirror, deco, line: H.lines[Math.floor(hash2(bi, salt % 5003, 6464) * H.lines.length) % H.lines.length], room };
}

// 방 틀에 살림을 차린다: 가구 위치·이름, 덧놓인 살림 (충돌 칸도 다시 그린다)
function applyHousehold(game, b, key, type, I) {
  const room = game.map.rooms[type], map = game.map, H = householdOf(game, b, key, type);
  const walls = map.props.filter(p => p.room === type && p.kind === 'labwall');
  for (const q of room.furn) if (q.solid) setCollision(map, q.x, q.y, q.w, q.h, 0); // 처음 맵을 만들 때 넉넉히 찍힌 칸까지 지운다
  for (const w of walls) if (w.inner) setCollision(map, w.x, w.y, w.w, w.h, 0);
  const mx = (x, w) => room.x0 + room.x1 - x - w;
  for (const w of walls) if (w.inner) { if (w.bx == null) w.bx = w.x; w.x = H && H.mirror ? mx(w.bx, w.w) : w.bx; }
  const placed = [];
  for (const q of room.furn) {
    if (q.bx == null) { q.bx = q.x; q.by = q.y; q.blabel = q.label; q.bw = q.w; q.bh = q.h; }
    if (q.deco) { q.gone = true; continue; }
    q.x = H && H.mirror ? mx(q.bx, q.w) : q.bx;
    const lb = H && H.labels[q.blabel]; if ((lb || q.blabel) !== q.label) { q.label = lb || q.blabel; q._fs = undefined; }
    if (!q.gone) placed.push(q);
  }
  // 덧놓인 살림: 벽에 붙여, 문간을 막지 않고, 가구에 손이 닿게
  for (const q of placed) if (q.solid) setCollision(map, q.x, q.y, q.w, q.h, 1, true);
  for (const w of walls) if (w.inner) setCollision(map, w.x, w.y, w.w, w.h, 1);
  if (H && H.deco.length) {
    const slots = room.furn.filter(q => q.deco);
    H.deco.forEach((D, i) => {
      const q = slots[i]; if (!q) return;
      const [furn, label, w, h, hgt] = D;
      Object.assign(q, { furn, label, w, h, hgt, _fs: undefined, color: FURN_COLOR[furn] || '#8a7050', size: (FURN_LOOT[furn] || { size: 'small' }).size, searchable: true });
      const cands = [];
      for (let x = room.x0 + 0.3; x <= room.x1 - w - 0.3; x += 0.5) { cands.push([x, room.y0 + 0.2]); cands.push([x, room.y1 - h - 0.15]); }
      for (let y = room.y0 + 1; y <= room.y1 - h - 0.2; y += 0.5) { cands.push([room.x0 + 0.2, y]); cands.push([room.x1 - w - 0.2, y]); }
      const bi = map.buildings.indexOf(b);
      cands.sort((A, B) => hash2(A[0] * 4 | 0, A[1] * 4 | 0, bi * 13 + i) - hash2(B[0] * 4 | 0, B[1] * 4 | 0, bi * 13 + i));
      for (const [x, y] of cands) {
        if (Math.abs(x + w / 2 - room.door.x) < w / 2 + 1.4 && y + h > room.y1 - 2.4) continue; // 문간
        if (placed.some(o => { // 바짝 붙이거나(35cm 안), 사람이 지나갈 만큼(95cm) 띄운다. 어중간한 틈은 지나갈 수 있어 보이는데 막힌다
          const gx = Math.max(o.x - (x + w), x - (o.x + o.w)), gy = Math.max(o.y - (y + h), y - (o.y + o.h)), gap = Math.max(gx, gy);
          return gap < 0.35 || gap < 0.95 && (gx < 0.35 || gy < 0.35) && gap > 0.45;
        })) continue;
        if (room.links.some(o => x < o.x + o.w + 0.8 && o.x - 0.8 < x + w && y < o.y + o.h + 0.8 && o.y - 0.8 < y + h)) continue;
        q.x = x; q.y = y; q.gone = false; placed.push(q); setCollision(map, x, y, w, h, 1, true);
        if (roomReachable(map, room, placed)) break;
        placed.pop(); q.gone = true; setCollision(map, x, y, w, h, 0, true);
        for (const o of placed) if (o.solid) setCollision(map, o.x, o.y, o.w, o.h, 1, true); // 겹친 칸 되살리기
      }
    });
  }
  for (const q of room.furn) if (q.solid && !q.gone) setCollision(map, q.x, q.y, q.w, q.h, 1, true);
  for (const w of walls) setCollision(map, w.x, w.y, w.w, w.h, 1);
  for (const L of room.links) if (L.solid) setCollision(map, L.x, L.y, L.w, L.h, 1);
  return H;
}

// 문간에서 걸어서 모든 뒤질 가구·계단에 손이 닿는가 (실제 충돌 칸으로 채우기)
function roomReachable(map, room, placed) {
  const cs = map.colS, X0 = Math.floor(room.x0 * cs), X1 = Math.ceil(room.x1 * cs), Y0 = Math.floor(room.y0 * cs), Y1 = Math.ceil(room.y1 * cs);
  const seen = new Set(), q = [[Math.floor(room.door.x * cs), Math.floor(room.door.y * cs)]];
  while (q.length) {
    const [x, y] = q.pop(), k = y * map.colW + x;
    if (x < X0 || x >= X1 || y < Y0 || y >= Y1 || seen.has(k) || !footFree(map, (x + 0.5) / cs, (y + 0.5) / cs)) continue; // 사람이 실제로 지나갈 수 있는 틈만
    seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const near = (o, d) => { for (const k of seen) { const wx = (k % map.colW + 0.5) / cs, wy = (Math.floor(k / map.colW) + 0.5) / cs; if (wx > o.x - d && wx < o.x + o.w + d && wy > o.y - d && wy < o.y + o.h + d) return true; } return false; };
  return placed.every(o => !o.searchable || near(o, 0.9)) && room.links.every(o => near(o, 1.0));
}
