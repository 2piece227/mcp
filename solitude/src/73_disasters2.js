// 재해 늘리기 (2026-12-11): 여진 · 황사 · 까마귀 떼 · 고장 난 사이렌 · 폭설
// 카드는 70_disasters.js의 DISASTERS에 더한다. 효과는 매 프레임 disaster2Tick, 그림은 disaster2Draw.
Object.assign(DISASTERS, {
  quake: { name: '여진', tier: 4, seasons: [0, 1, 2], omen: '물컵의 물이 가늘게 떨린다', line: '땅이 몇 번이고 흔들린다. 건물 안에서는 천장이, 밖에서는 간판이 떨어진다.', say: '오늘은 넓은 데 있자.', icon: '#8a7a6a' },
  dust: { name: '황사', tier: 3, seasons: [1, 2], omen: '하늘이 누렇게 바랬다', line: '누런 먼지가 도시를 덮는다. 밖에서는 목이 빨리 마르고 숨이 차다. 천으로 입을 막으면 낫다.', say: '천 조각 하나 챙겨야겠다.', icon: '#b89a5a' },
  crows: { name: '까마귀 떼', tier: 3, seasons: [0, 1, 2], omen: '지붕마다 까마귀가 앉아 있다', line: '까마귀가 먹을 것을 노린다. 밖에서 들고 다니는 음식과 땅에 둔 음식이 채인다.', say: '먹을 건 안에 두자.', icon: '#3a3a44' },
  siren: { name: '고장 난 사이렌', tier: 4, seasons: [0, 1, 2], omen: '어디선가 전기 타는 냄새', line: '한 동네의 민방위 사이렌이 하루 종일 운다. 소리를 따라 들개가 모이고, 가까이 있으면 마음이 깎인다.', say: '그 동네 소리가 신경 쓰인다.', icon: '#a04040' },
  snow: { name: '폭설', tier: 4, seasons: [2], omen: '공기에서 눈 냄새가 난다', line: '눈이 무릎까지 쌓인다. 밖에서는 걸음이 느리고 몸이 금방 언다.', say: '장작을 넉넉히 들여놓자.', icon: '#c8d4e0' },
});

// 사이렌: 그날의 동네 하나, 큰 건물 앞 기둥 (날마다 다른 곳, 늘 같게)
function sirenSpot(game) {
  if (game._siren && game._siren.day === game.day) return game._siren;
  const bs = game.map.buildings.filter(b => b.enterable && b.region && (b.kind === 'tower' || b.kind === 'apt' || b.kind === 'shop'));
  const b = bs[Math.floor(hash2(game.day, game.map.seed & 1023, 777) * bs.length)] || game.map.buildings[0];
  const reg = game.map.regions.find(r => r.id === b.region);
  return (game._siren = { day: game.day, x: b.x + b.w + 1.2, y: b.y + b.d + 1.5, name: reg ? reg.name : '어느 동네', off: false });
}
const isFoodItem = id => ITEMS[id].cat === 'food' && !!ITEMS[id].use;

function disaster2Tick(game, gh, dt) {
  const t = game.today, p = game.player, out = !game.inside && !game.sleeping, inBase = game.inBaseArea(p.x, p.y);
  p.slow = t === 'snow' && out && !inBase ? 0.75 : 1;
  if (t === 'quake') {
    game.quakeT = (game.quakeT == null ? 12 : game.quakeT) - dt;
    if (game.quakeT <= 0 && !game.sleeping) {
      game.quakeT = 35 + Math.random() * 50;
      game.shake = Math.max(game.shake || 0, 1.2); game.mind.add(-1);
      SND.burst({ type: 'lowpass', freq: 90, dur: 1.6, gain: 0.55, buf: 'brown', attack: 0.15 });
      SND.burst({ type: 'bandpass', freq: 400, dur: 0.9, gain: 0.12, delay: 0.3 });
      if (!game.saidQuake) { game.saidQuake = true; game.say('땅이… 흔들린다! 머리 조심!'); }
      if (game.inside) { game.search = null; if (Math.random() < 0.5) game.hurt(6, '천장에서 부스러기가 떨어졌다.'); else game.toast('천장에서 먼지가 쏟아진다. 오래 있을 곳이 못 된다.'); }
      else if (game.map.buildings.some(b => p.x > b.x - 1 && p.x < b.x + b.w + 1 && p.y > b.y + b.d - 0.5 && p.y < b.y + b.d + 2.5) && Math.random() < 0.4) game.hurt(4, '간판 조각이 떨어졌다.');
    }
  }
  if (t === 'dust' && out && !inBase) {
    const mask = game.bag.has('cloth'), k = mask ? 0.4 : 1;
    game.stats.thirst = Math.max(0, game.stats.thirst - gh * 2 * k);
    p.stamina = Math.max(0, p.stamina - dt * 1.2 * k);
    if (!game.saidDust) { game.saidDust = true; game.say(mask ? '천으로 입을 막았다. 그래도 목이 칼칼하다.' : '콜록… 입을 막을 천이라도 있었으면.'); }
  }
  if (t === 'crows' && !game.inside) { // 머리 위에서 들리는 까악 소리
    game.cawT = (game.cawT == null ? 2 : game.cawT) - dt;
    if (game.cawT <= 0) { game.cawT = 3 + Math.random() * 6; SND.play('caw', { d: 10 + Math.random() * 15, pan: Math.random() * 1.4 - 0.7 }); }
  }
  if (t === 'crows' && out && !inBase) {
    game.crowT = (game.crowT || 0) + gh;
    if (game.crowT > 1.2) {
      game.crowT = 0;
      const slots = game.bag.slots.map((s, i) => s && isFoodItem(s.id) ? i : -1).filter(i => i >= 0);
      if (slots.length && Math.random() < 0.45) {
        const i = slots[Math.floor(Math.random() * slots.length)], name = ITEMS[game.bag.slots[i].id].name;
        game.bag.take(i, 1); SND.play('caw', { n: 2 }); SND.play('flap', { n: 2 }); game.crowDive = 1.2;
        game.toast(`까마귀가 내려와 ${name}을(를) 채 갔다!`);
        if (!game.saidCrow) { game.saidCrow = true; game.say('야! …먹을 건 건물 안에서 꺼내자.'); }
      }
    }
    for (const d of game.drops) if (Math.random() < gh * 0.4) { const e = d.items.find(e => isFoodItem(e.id)); if (e) { e.n--; d.items = d.items.filter(e => e.n > 0); } }
  }
  if (game.crowDive > 0) game.crowDive -= dt;
  if (t === 'siren') {
    const s = sirenSpot(game); if (s.off) return;
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    game.sirenT = (game.sirenT || 0) - dt;
    if (game.sirenT <= 0) {
      game.sirenT = 5;
      if (d < 140) { const v = clamp(1 - d / 140, 0.05, 1); SND.tone({ freq: 480, to: 900, dur: 2.4, gain: 0.06 * v, type: 'sawtooth' }); SND.tone({ freq: 900, to: 480, dur: 2.2, gain: 0.05 * v, type: 'sawtooth', delay: 2.4 }); }
      game.noise(s.x, s.y, 45); // 들개가 소리 쪽으로 모인다
    }
    if (d < 70) game.mind.add(-0.8 * gh);
    if (!game.saidSiren && d < 140) { game.saidSiren = true; game.say(`사이렌…? ${s.name} 쪽이다. 고장 난 거겠지.`); }
    if (d < 3 && !game.sirenHint) { game.sirenHint = true; game.toast('도구를 들고 휘두르면 사이렌 기둥을 멈출 수 있을 것 같다.'); }
    if (d < 3 && game.swingFx > 0.18 && game.toolInHand()) { s.off = true; SND.play('chop'); game.mind.add(4); game.say('…조용해졌다. 이렇게 조용한 거였구나.'); }
  }
}

function disaster2Draw(game, g, view, dt) {
  const t = game.today, W = CONFIG.viewW, H = CONFIG.viewH, time = game.realTime;
  if (t === 'dust') {
    g.fillStyle = 'rgba(196,164,96,0.30)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(220,190,130,0.55)';
    for (let i = 0; i < 70; i++) { const x = (i * 97 + time * 60 * (1 + (i % 3) * 0.4)) % (W + 20) - 10, y = (i * 53 + Math.sin(time + i) * 20) % H; g.fillRect(x | 0, y | 0, 2, 1); }
  }
  if (t === 'snow') {
    g.fillStyle = 'rgba(220,228,240,0.12)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(245,248,255,0.85)';
    for (let i = 0; i < 160; i++) { const sp = 18 + (i % 5) * 9, x = (i * 131 + Math.sin(time * 0.8 + i) * 14 + time * 8) % W, y = (i * 71 + time * sp) % H; g.fillRect(x | 0, y | 0, i % 4 ? 2 : 3, i % 4 ? 2 : 3); }
  }
  if (t === 'crows') { // 하늘을 도는 까마귀 (덮칠 때는 주인공 쪽으로)
    g.fillStyle = '#1a1a20';
    const cx = W / 2, cy = H * 0.3, dive = game.crowDive > 0 ? game.crowDive / 1.2 : 0;
    for (let i = 0; i < 14; i++) {
      const a = time * (0.25 + (i % 4) * 0.05) + i * 0.45, r = 140 + (i % 5) * 40;
      let x = cx + Math.cos(a) * r * 1.6, y = cy + Math.sin(a) * r * 0.45 - 40;
      if (dive && i < 3) { x = lerp(x, W / 2, 1 - dive); y = lerp(y, H / 2 - 20, 1 - dive); }
      const goingRight = Math.sin(a) < 0; // 타원을 도는 방향 (위쪽 절반에서 오른쪽으로)
      if (typeof drawStrip === 'function' && drawStrip(g, 'wl_crow', 'fly', time + i * 0.37, 10, x, y + 8, i % 3 ? 0.5 : 0.62, dive && i < 3 ? x > W / 2 : !goingRight)) continue;
      g.fillStyle = '#1a1a20';
      const f = Math.sin(time * 9 + i) > 0 ? 3 : -1;
      g.fillRect(x - 6, y - f, 5, 2); g.fillRect(x + 1, y - f, 5, 2); g.fillRect(x - 1, y, 3, 3);
    }
  }
  if (t === 'siren') {
    const s = sirenSpot(game); if (s.off) return;
    const x = (s.x - view.left) * view.P, y = (s.y - view.top) * view.P;
    if (x > -60 && x < W + 60 && y > -60 && y < H + 160) {
      g.fillStyle = '#4a4a4e'; g.fillRect(x - 2, y - view.P * 5, 4, view.P * 5);
      g.fillStyle = '#6a6a70'; g.fillRect(x - 9, y - view.P * 5 - 8, 18, 10);
      const on = Math.sin(time * 6) > 0;
      g.fillStyle = on ? 'rgba(255,60,50,0.9)' : 'rgba(120,30,30,0.9)'; g.fillRect(x - 3, y - view.P * 5 - 14, 6, 6);
      if (on) { const gr = g.createRadialGradient(x, y - view.P * 5 - 11, 0, x, y - view.P * 5 - 11, 60); gr.addColorStop(0, 'rgba(255,60,50,0.35)'); gr.addColorStop(1, 'rgba(255,60,50,0)'); g.fillStyle = gr; g.fillRect(x - 60, y - view.P * 5 - 71, 120, 120); }
    }
  }
}
