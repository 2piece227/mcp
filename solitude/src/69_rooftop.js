// 옥상마다 다른 살림 (2026-12-11): 물탱크·빨랫줄·스티로폼 텃밭·장독대·평상·안테나·태양광·흡연 구역·옥상 창고.
// 건물마다 둘셋이 정해져 있고(늘 같게), 옥상 그림 위에 작게 그려진다. 숫자 키(또는 눌러서)로 한 번씩 쓸 수 있다.

const ROOF_FEATS = {
  tank: { name: '물탱크', act: '뚜껑 열어 물 뜨기', give: [['dirty', 2, 3]], line: '고인 빗물. 끓이면 마실 수 있겠다.' },
  laundry: { name: '빨랫줄', act: '빨래 걷기', give: [['cloth', 2, 3]], line: '다섯 달째 마르던 빨래. 이제야 쓸모가 생겼다.' },
  garden: { name: '스티로폼 텃밭', act: '텃밭 뒤지기', give: [['seed', 1, 2], ['tomato', 0, 2]], line: '상추는 꽃대가 올랐고, 방울토마토가 몇 알 남았다.' },
  jars: { name: '장독대', act: '장독 열어 보기', give: [['rice', 1, 2]], line: '된장 냄새가 훅 올라온다. 맨 끝 독엔 쌀이 들어 있다.' },
  pyeong: { name: '평상', act: '누워서 하늘 보기 (30분)', daily: true, mind: 5, minutes: 30, line: '구름이 천천히 지나간다. 아무것도 하지 않아도 되는 30분.' },
  antenna: { name: '안테나', act: '안테나 선 걷기', give: [['wire', 1, 2]], line: '끊긴 안테나 선. 철사로는 쓸 만하다.' },
  solar: { name: '태양광 패널', act: '패널 배선 뜯기', give: [['wire', 1, 1], ['battery', 1, 2]], line: '패널 뒤 보조 배터리. 아직 살아 있다.' },
  smoke: { name: '흡연 구역', act: '재떨이 옆 뒤지기', give: [['lighter', 1, 1], ['coffee', 0, 1]], line: '누가 두고 간 라이터와 캔커피.' },
  shed: { name: '옥상 창고', act: '창고 열기', give: [['nails', 1, 2], ['plastic', 1, 2], ['rope', 0, 1], ['tape', 0, 1]], line: '이사 때 못 버린 잡동사니가 가득하다.' },
};
const ROOF_POOL = {
  villa: ['tank', 'laundry', 'garden', 'jars', 'pyeong', 'shed', 'laundry', 'garden'],
  apt: ['tank', 'antenna', 'laundry', 'smoke', 'shed', 'solar'],
  tower: ['tank', 'antenna', 'solar', 'smoke', 'shed'],
};

function roofFeats(game, b) {
  const bi = game.map.buildings.indexOf(b), pool = ROOF_POOL[b.kind === 'villa' ? 'villa' : b.kind === 'apt' ? 'apt' : 'tower'];
  const n = 2 + (hash2(bi, 5, 7171) < 0.5 ? 1 : 0), out = [];
  for (let i = 0; out.length < n && i < 20; i++) { const id = pool[Math.floor(hash2(bi, i, 7272) * pool.length) % pool.length]; if (!out.includes(id)) out.push(id); }
  b.interior = b.interior && !b.interior.f ? b.interior : { rooms: {} };
  const done = b.interior.roof || (b.interior.roof = {});
  return out.map((id, i) => ({ id, i, ...ROOF_FEATS[id], used: ROOF_FEATS[id].daily ? done[id] === game.day : !!done[id] }));
}

function roofUse(game, i) {
  const RV = game.roofView; if (!RV) return;
  const F = roofFeats(game, RV.b)[i]; if (!F) return;
  if (F.used) { game.toast(F.daily ? '오늘은 이미 했다.' : `${F.name}: 이미 다 챙겼다.`); return; }
  const R = makeRng((game.map.seed * 131 + game.map.buildings.indexOf(RV.b) * 17 + i) >>> 0), got = [];
  for (const [id, a, c] of F.give || []) { const n = R.int(a, c); if (n <= 0) continue; if (!game.bag.add(id, n)) game.dropItem(id, n); got.push(`${ITEMS[id].name} ${n}`); }
  if (F.mind) game.mind.add(F.mind);
  if (F.minutes) game.gameMinutes += F.minutes;
  RV.b.interior.roof[F.id] = F.daily ? game.day : true;
  game.say(F.line);
  if (got.length) game.toast(`얻었다: ${got.join(', ')}`);
  SND.play(F.give ? 'pickup' : 'click');
}

// 옥상 위 그림 (먼 거리에서 보이는 작은 모양)
function roofFeatDrawables(game) {
  const RV = game.roofView; if (!RV) return [];
  const b = RV.b, feats = roofFeats(game, b), spots = [[-0.32, -0.9], [0.3, -0.5], [-0.05, 0.9]];
  return feats.map((F, k) => {
    const x = RV.x + spots[k][0] * b.w, y = RV.y + spots[k][1];
    return { y: b.y + b.d + 0.005, h: 0.01, draw: (ctx, sx, sy, P) => drawRoofFeat(ctx, F, sx(x), sy(y), P, game.realTime) };
  });
}
function drawRoofFeat(ctx, F, X, Y, P, t) {
  const u = Math.max(1, P / 10), R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(X + x * u), Math.round(Y + y * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u))); };
  ctx.globalAlpha = F.used && !F.daily ? 0.55 : 1;
  switch (F.id) {
    case 'tank': R(-7, -14, 14, 14, '#3a7ab0'); R(-7, -14, 14, 3, '#5a9ad0'); R(-7, -2, 14, 2, '#2a5a80'); R(-9, 0, 18, 2, 'rgba(0,0,0,0.3)'); break;
    case 'laundry': R(-12, -10, 1, 10, '#6a6a66'); R(11, -10, 1, 10, '#6a6a66'); R(-12, -10, 24, 1, '#8a8a86');
      [['#d8d0c0', -9], ['#c05050', -4], ['#5070a0', 1], ['#e8e0a0', 6]].forEach(([c, x], i) => R(x, -9 + Math.sin(t * 2 + i) * 0.6, 4, 6, c)); break;
    case 'garden': for (let i = 0; i < 3; i++) { R(-10 + i * 7, -4, 6, 4, '#e8e8e0'); R(-10 + i * 7, -8, 6, 4, i === 1 ? '#c04030' : '#5a8a3a'); } break;
    case 'jars': [[-8, 5], [-2, 6], [5, 4]].forEach(([x, s]) => { R(x, -s * 1.4, s, s * 1.4, '#5a3424'); R(x + 1, -s * 1.4, s - 2, 1, '#7a4a34'); }); break;
    case 'pyeong': R(-10, -6, 20, 5, '#a07a4a'); R(-10, -6, 20, 1, '#c09a6a'); R(-9, -1, 2, 2, '#6a4a2a'); R(7, -1, 2, 2, '#6a4a2a'); break;
    case 'antenna': R(0, -22, 1, 22, '#8a8a86'); for (let i = 0; i < 4; i++) R(-5 + i, -20 + i * 4, 10 - i * 2, 1, '#9a9a96'); R(-3, -1, 7, 2, 'rgba(0,0,0,0.3)'); break;
    case 'solar': for (let i = 0; i < 2; i++) { R(-12 + i * 12, -8, 11, 7, '#22324a'); R(-12 + i * 12, -8, 11, 1, '#4a6a9a'); R(-7 + i * 12, -8, 1, 7, '#4a6a9a'); } break;
    case 'smoke': R(-6, -6, 12, 2, '#7a7a76'); R(-5, -4, 1, 4, '#5a5a56'); R(4, -4, 1, 4, '#5a5a56'); R(-1, -9, 3, 3, '#4a4a46'); break;
    case 'shed': R(-9, -14, 18, 14, '#7a8a8a'); R(-10, -15, 20, 2, '#5a6a6a'); R(-2, -9, 5, 9, '#4a5a5a'); break;
  }
  ctx.globalAlpha = 1;
}

// UI (1920x1080): 옥상에서 할 수 있는 것
function roofDrawUI(game, g) {
  const RV = game.roofView; if (!RV || RV.t < 0.3) return;
  const feats = roofFeats(game, RV.b), w = 560, x = 960 - w / 2, y = 96, h = 64 + feats.length * 52 + 44;
  g.fillStyle = 'rgba(16,15,13,0.82)'; roundRect(g, x, y, w, h, 10); g.fill(); g.strokeStyle = UI.line; g.lineWidth = 1; g.stroke();
  g.fillStyle = UI.text; g.font = `400 24px ${UI_FONT_TITLE}`; g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText(`옥상 · ${RV.b.floors || 3}층 건물`, x + 22, y + 18);
  feats.forEach((F, i) => button(game, g, x + 20, y + 62 + i * 52, w - 40, 44, `${i + 1}  ${F.name} — ${F.used ? (F.daily ? '오늘은 했다' : '다 챙겼다') : F.act}`, () => roofUse(game, i), !F.used));
  g.fillStyle = UI.dim; g.font = `400 17px ${UI_FONT_BODY}`;
  g.fillText('E 또는 이동 키: 내려가기', x + 22, y + h - 32);
}
