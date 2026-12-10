// 시작 튜토리얼 (2026-12-08): 꺼진 연구소에서 눈을 뜬다 → 빛나는 손전등 → 비상구 → 철문이 쾅 닫힘
// → 산 중턱을 내려가다 도시가 내려다보이는 곳에서 타이틀 「Solitude」.
// phase: lab(시간 멈춤) → outside → title(입력 잠김, 카메라가 도시를 비춘다) → done
const INTRO_HINTS = {
  lab: '빛나는 손전등에 다가가 E',
  lab2: 'F 손전등 켜기·끄기 · 비상구를 찾아 밖으로',
  done: 'WASD 이동 · Shift 달리기 · E 상호작용 · Tab 가방 · B 짓기 · Q 혼잣말',
};
const INTRO_TITLE_SEC = 7.5;   // 타이틀 연출 길이(실제 초)
const INTRO_VIEW = { x: 128, y: 138 }; const INTRO_ZOOM = 0.3; // 타이틀 때 카메라가 내려다보는 곳 (도시 가운데)

function introStart(game) {
  const L = game.map.lab;
  game.intro = { phase: 'lab', t: 0, fadeIn: 2.2 };
  game.player.x = L.start.x; game.player.y = L.start.y; game.player.dir = 'south';
  game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
  game.lantern.have = false; game.lantern.on = false;
  game.gameMinutes = CONFIG.dayStartHour * 60;
  game.hint = null; game.speech = null;
  game.hintsShown.add('start'); // 일반 시작 안내는 타이틀 뒤에
  tutSetup(game); // 텐트는 버려진 채로 캠핑장 근처에
}
function introActive(game) { return !!game.intro && game.intro.phase !== 'done'; }
function inLab(game) { const L = game.map.lab, p = game.player; return !!L && p.x >= L.x0 - 1 && p.x <= L.x1 + 1 && p.y >= L.y0 - 1 && p.y <= L.y1 + 1; }
function introTimeFrozen(game) { return !!game.intro && (game.intro.phase === 'lab' || game.intro.phase === 'title'); }

// 연구소·철문 소품의 상호작용 (E)
function introAct(game, o) {
  switch (o.act) {
    case 'flashlight': {
      o.gone = true;
      game.lantern.have = true; game.lantern.on = true; game.lantern.charge = CONFIG.lanternHours;
      SND.play('pickup'); SND.play('lantern');
      game.say('손전등이다. 아직 불이 들어온다.');
      game.hint = { text: INTRO_HINTS.lab2, t0: game.realTime, sticky: true };
      return;
    }
    case 'elevator': game.say(game.lantern.have ? '버튼을 눌러도 아무 반응이 없다. 전기가 끊겼다.' : '어두워서 잘 보이지 않는다.'); SND.play('click'); return;
    case 'labexit':
      if (!game.lantern.have) { game.say('너무 어둡다. 저기 빛나는 것부터…'); return; }
      game.intro.exitT = 0; SND.play('open'); return; // 페이드 후 밖으로 (introUpdate)
    case 'labdoor':
      SND.play('rattle');
      game.say(game.intro && game.intro.slamSaid ? '꿈쩍도 하지 않는다.' : '열리지 않는다.');
      return;
  }
}

// 매 프레임 (game.update 안에서 이동 처리 뒤에 부른다). true를 돌려주면 이동 입력을 막는다
function introUpdate(game, dt) {
  const I = game.intro; if (!I || I.phase === 'done') return false;
  I.t += dt;
  if (I.fadeIn > 0) I.fadeIn = Math.max(0, I.fadeIn - dt);
  if (I.phase === 'lab') {
    if (!I.saidWake && I.t > 1.2) { I.saidWake = true; game.say('…여기가 어디지.'); }
    if (!I.hinted && I.t > 2.6) { I.hinted = true; game.hint = { text: INTRO_HINTS.lab, t0: game.realTime, sticky: true }; }
    if (I.exitT != null) { // 비상구: 어두워졌다가 밖에서 밝아진다
      I.exitT += dt; game.fade = Math.min(1, I.exitT / 0.7);
      if (I.exitT >= 0.8) {
        const L = game.map.lab; game.player.x = L.exitTo.x; game.player.y = L.exitTo.y; game.player.dir = 'south';
        game.cam.x = game.player.x; game.cam.y = game.player.y - 0.9;
        game.gameMinutes = CONFIG.dayStartHour * 60 + 30; // 새벽 06:30
        I.phase = 'outside'; I.t = 0; I.exitT = null; I.slamT = 0.9; game.hint = null;
      }
      return true;
    }
    return false;
  }
  if (I.phase === 'outside') {
    game.fade = Math.max(0, game.fade - dt * 1.5);
    if (I.slamT != null) {
      I.slamT -= dt;
      if (I.slamT <= 0) { I.slamT = null; SND.play('slam'); game.shake = 0.5; I.slamSaid = true; game.say('…!'); I.sayLater = 1.6; }
    }
    if (I.sayLater != null) { I.sayLater -= dt; if (I.sayLater <= 0) { I.sayLater = null; game.say('문이 닫혔다. …돌아갈 수 없다.'); } }
    // 등산로를 조금 내려와 도시가 내려다보이는 곳: 타이틀
    if (game.player.y > 27 && I.slamT == null) { I.phase = 'title'; I.t = 0; I.from = { x: game.cam.x, y: game.cam.y }; game.player.moving = false; SND.play('title'); }
    return false;
  }
  if (I.phase === 'title') {
    game.player.moving = false;
    const skip = I.t > 2 && (game.input.hit('Enter') || game.input.hit('Escape') || game.input.hit('Space'));
    if (I.t >= INTRO_TITLE_SEC || skip) {
      I.phase = 'done'; game.cam.zoom = CONFIG.zoomDefault;
      game.hint = { text: INTRO_HINTS.done, t0: game.realTime };
      game.say('일단 내려가 보자.');
      game.currentPlace = null; game.hud.lastBannerAt = -999;
    }
    return true;
  }
  return false;
}

// 카메라 (game.update의 카메라 계산 뒤에 덮어쓴다)
function introCamera(game) {
  const I = game.intro; if (!I || I.phase !== 'title') return;
  const t = I.t, k = t < 2.5 ? smooth(t / 2.5) : t < INTRO_TITLE_SEC - 1.6 ? 1 : 1 - smooth((t - (INTRO_TITLE_SEC - 1.6)) / 1.6);
  game.cam.zoom = lerp(1, INTRO_ZOOM, k);
  const p = game.player, tx = lerp(p.x, INTRO_VIEW.x, k), ty = lerp(p.y - 0.9, INTRO_VIEW.y, k);
  const P = CONFIG.ppm * game.cam.zoom, hw = CONFIG.viewW / 2 / P, hh = CONFIG.viewH / 2 / P;
  game.cam.x = clamp(tx, hw, FIXED.townW - hw); game.cam.y = clamp(ty, hh, game.map.H - hh);
}
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

// 연구소 안의 빛: 붉은 비상등과 바닥에서 빛나는 손전등
function introLights(game, lights) {
  if (!inLab(game)) return;
  const fl = game.map.props.find(p => p.act === 'flashlight' && !p.gone);
  if (fl) lights.push({ x: fl.x + 0.4, y: fl.y + 0.2, r: 1.6 + Math.sin(game.realTime * 3) * 0.25 });
  lights.push({ x: 340, y: 14.8, r: Math.sin(game.realTime * 2.2) > 0.2 ? 3.2 : 1.2 });
}
function introDrawWorld(game, g, view) {
  if (!inLab(game)) return;
  const on = Math.sin(game.realTime * 2.2) > 0.2;
  if (on) { // 비상등 붉은 빛
    const x = (340 - view.left) * view.P, y = (14.8 - view.top) * view.P, r = 4 * view.P;
    const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, 'rgba(200,30,20,0.35)'); grd.addColorStop(1, 'rgba(200,30,20,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ff5040'; g.fillRect(Math.round(x - 4), Math.round(y - view.P * 2.6), 8, 4);
  }
  const fl = game.map.props.find(p => p.act === 'flashlight' && !p.gone);
  if (fl) { // 손전등에서 나오는 빛줄기
    const x = (fl.x + 0.8 - view.left) * view.P, y = (fl.y + 0.25 - view.top) * view.P, a = 0.35 + Math.sin(game.realTime * 3) * 0.1;
    g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,235,170,${a})`;
    g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x + view.P * 2.6, y - view.P * 0.7); g.lineTo(x + view.P * 2.6, y + view.P * 0.7); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over';
  }
}

// UI: 처음 깨어날 때 검은 화면에서 밝아짐, 타이틀 글자
function introDrawUI(game, g) {
  const I = game.intro; if (!I) return;
  if (I.fadeIn > 0) { g.fillStyle = `rgba(0,0,0,${clamp(I.fadeIn / 2.2, 0, 1)})`; g.fillRect(0, 0, 1920, 1080); }
  if (I.phase !== 'title') return;
  const t = I.t, T = INTRO_TITLE_SEC;
  const a = t < 2.2 ? 0 : t < 3.8 ? (t - 2.2) / 1.6 : t < T - 1.4 ? 1 : Math.max(0, (T - t) / 1.4);
  // 위아래 영화 띠
  const bar = 110 * smooth(Math.min(t / 1.2, (T - t) / 1.2));
  g.fillStyle = '#000'; g.fillRect(0, 0, 1920, bar); g.fillRect(0, 1080 - bar, 1920, bar);
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 18;
  g.fillStyle = '#efe8d6'; g.font = `300 148px ${UI_FONT_TITLE}`;
  if ('letterSpacing' in g) g.letterSpacing = '18px';
  g.fillText('Solitude', 960, 470);
  if ('letterSpacing' in g) g.letterSpacing = '6px';
  g.font = `400 30px ${UI_FONT_TITLE}`; g.fillStyle = 'rgba(239,232,214,0.85)';
  g.fillText('하나시 · 인구 0명', 960, 590);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.restore();
}

// 캠프 꾸리기 (2026-12-10): 타이틀 뒤 이어지는 튜토리얼.
// 캠핑장 근처에 버려진 텐트 → 카메라가 잠깐 비춘다 → 뒤지고 → 걷어서 챙긴다 → 강변 캠핑장 텐트 자리에 친다
// → 작업대 → 모닥불. 텐트는 말뚝 박힌 텐트 자리(M 지도의 ▲)라면 어디든 옮겨 칠 수 있다.
const TUT_TENT = { x: 90, y: 162.5 };   // 버려진 텐트가 놓인 곳 (왼쪽 위)
const TUT_SEE_DIST = 20, TUT_FOCUS_SEC = 3.2;
const TUT_TEXT = {
  go: '산을 내려가 강변 쪽으로 가 보자',
  search: '버려진 텐트에 다가가 E — 안을 뒤지자',
  pack: '[텐트 챙기기]를 눌러 텐트를 걷어 가자',
  pitch: '가까운 텐트 자리(▲)로 가서 E — 텐트를 치자',
  bench: 'Tab → 제작 → 작업대 (나무 3 · 고철 2). 텐트 곁에 놓자',
  fire: '작업대 앞에서 Tab → 제작 → 모닥불 (나무 3)',
};
// 튜토리얼로 시작할 때: 텐트는 아직 내 것이 아니다. 캠핑장 근처에 버려져 있다.
function tutSetup(game) {
  const b = game.map.base;
  placeTentAt(game, TUT_TENT.x, TUT_TENT.y, false);
  b.owned = false; b.label = '버려진 텐트'; b.searched = false; b.loot = null;
  const loot = containerOf(game, { type: 'bldg', o: b });
  loot.unshift({ id: 'wood', n: 6 }, { id: 'scrap', n: 2 }); // 작업대·모닥불 몫
  game.tut = { step: 'go' };
}
function tutStart(game) { tutSetup(game); tutHint(game); }
function tutHint(game) { const t = game.tut; if (t && TUT_TEXT[t.step]) game.hint = { text: TUT_TEXT[t.step], t0: game.realTime, sticky: true, tut: true }; }
function tutStep(game, step) { game.tut.step = step; SND.play('click'); tutHint(game); }
function tutEnd(game) { game.tut = null; if (game.hint && game.hint.tut) game.hint = null; }
// 클로즈업 동안 이동을 막는다
function tutLock(game, dt) {
  const f = game.tut && game.tut.focus; if (!f) return false;
  f.t += dt; game.player.moving = false;
  if (f.t >= TUT_FOCUS_SEC) { game.tut.focus = null; game.cam.zoom = CONFIG.zoomDefault; tutStep(game, 'search'); }
  return true;
}
function tutCamera(game) {
  const f = game.tut && game.tut.focus; if (!f) return;
  const b = game.map.base, p = game.player, T = TUT_FOCUS_SEC;
  const k = f.t < 0.9 ? smooth(f.t / 0.9) : f.t < T - 0.8 ? 1 : 1 - smooth((f.t - (T - 0.8)) / 0.8);
  game.cam.zoom = lerp(CONFIG.zoomDefault, CONFIG.zoomDefault * 1.35, k);
  game.cam.x = lerp(p.x, b.x + b.w / 2, k); game.cam.y = lerp(p.y - 0.9, b.y + b.d / 2, k);
}
function tutUpdate(game) {
  const t = game.tut; if (!t || introActive(game) || t.focus) return;
  const b = game.map.base;
  // 다른 안내가 잠깐 떴다가 사라지면 할 일을 다시 띄운다
  if (!game.hint || (!game.hint.sticky && game.realTime - game.hint.t0 > 7)) tutHint(game);
  const p = game.player, near = Math.hypot(b.x + b.w / 2 - p.x, b.y + b.d - p.y);
  if (t.step === 'go' && b.owned === false && near < TUT_SEE_DIST) {
    t.focus = { t: 0 }; game.hint = null; game.say('저건… 텐트?');
  } else if (t.step === 'search' && b.searched) {
    tutStep(game, 'pack');
  } else if (t.step === 'pack' && b.owned !== false && b.packed) {
    tutStep(game, 'pitch');
  } else if (t.step === 'pitch' && b.owned !== false && !b.packed) {
    tutStep(game, 'bench');
  } else if ((t.step === 'bench' || t.step === 'fire') && b.packed) {
    tutEnd(game); // 다 꾸리기 전에 다시 걷었다: 안내는 접는다
  } else if (t.step === 'bench' && game.objects.some(o => o.kind === 'workbench' && game.inBaseArea(o.x, o.y))) {
    tutStep(game, 'fire');
  } else if (t.step === 'fire' && game.objects.some(o => o.kind === 'campfire' && game.inBaseArea(o.x, o.y))) {
    tutEnd(game); SND.play('pickup');
    game.say('이제 좀 캠프 같다.');
    game.hint = { text: '첫 캠프 완성. 텐트는 언제든 걷어 다른 텐트 자리(M 지도의 ▲)로 옮길 수 있다. 지은 것들은 그 자리에 남는다.', t0: game.realTime };
  }
}
