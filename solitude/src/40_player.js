// 입력과 주인공 이동 (기획서 4장 조작)
class Input {
  constructor(target) {
    this.down = new Set(); this.pressed = new Set(); this.wheel = 0;
    this.mouse = { x: 0, y: 0, l: false, r: false };
    const block = ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'F3'];
    window.addEventListener('keydown', (e) => {
      if (block.includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    window.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    // 마우스: 화면에 보이는 16:9 영역을 1920×1080 UI 좌표로 바꾼다 (호스트가 viewRect를 정해 준다)
    this.viewRect = null; this.clicks = [];
    const toUI = (e) => {
      const r = this.viewRect && this.viewRect(); if (!r || !r.w) return null;
      return { x: (e.clientX - r.x) / r.w * 1920, y: (e.clientY - r.y) / r.h * 1080 };
    };
    window.addEventListener('mousemove', (e) => { const u = toUI(e); if (u) { this.mouse.x = u.x; this.mouse.y = u.y; this.mouse.ui = true; } });
    window.addEventListener('mousedown', (e) => { const u = toUI(e); if (u) this.clicks.push({ x: u.x, y: u.y, button: e.button }); });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  isDown(c) { return this.down.has(c); }
  hit(c) { return this.pressed.has(c); }
  endFrame() { this.pressed.clear(); this.wheel = 0; this.clicks.length = 0; }
}

class Player {
  constructor(x, y) {
    this.x = x; this.y = y; this.face = 'down'; this.dir = 'south'; this.moving = false; this.running = false; this.anim = 0;
    this.stamina = 100; this.distance = 0;
  }
  update(dt, input, map) {
    let dx = 0, dy = 0;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) dx -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) dx += 1;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) dy -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) dy += 1;
    this.moving = dx !== 0 || dy !== 0;
    this.running = this.moving && (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && this.stamina > 0;
    if (this.swingFx > 0 && this.swingDir) { this.swingLockDir = true; } else this.swingLockDir = false;
    if (!this.moving) { if (this.swingLockDir) return; if (this.faceTo) this.dir = dir8From(this.faceTo.x - this.x, this.faceTo.y - this.y); return; }
    if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; } // 대각선 속도 보정
    if (Math.abs(dx) > Math.abs(dy)) this.face = dx < 0 ? 'left' : 'right'; else this.face = dy < 0 ? 'up' : 'down';
    this.dir = dir8From(dx, dy);
    // 경계 자세: 들개를 마주 본 채 천천히 걷는다 (뛰면 등을 보인다)
    const stance = this.faceTo && !this.running;
    if (stance) this.dir = dir8From(this.faceTo.x - this.x, this.faceTo.y - this.y);
    if (this.swingLockDir) this.dir = this.swingDir; // 휘두르는 중엔 걸어도 몸은 겨눈 쪽을 본다
    const sp = (this.running ? CONFIG.runSpeed : CONFIG.walkSpeed * (stance ? CONFIG.stanceSpeed : 1)) * (this.slow || 1) * dt * (typeof onStairs === 'function' && map.stairs && onStairs(map, this.x, this.y) && dy ? 0.72 : 1);
    this.anim += dt;
    // X, Y 따로 충돌 검사 → 벽을 따라 미끄러짐
    const ox = this.x, oy = this.y;
    if (this.collides(map, ox, oy)) { // 이미 무언가에 끼어 있다(문 앞 소품·가구 등): 가장 가까운 빈 바닥으로 빠져나온다
      const f = this.nearestFree(map, ox, oy); if (f) { this.x = f[0]; this.y = f[1]; return; }
    }
    const nx = this.x + dx * sp; if (!this.collides(map, nx, this.y)) this.x = nx;
    const ny = this.y + dy * sp; if (!this.collides(map, this.x, ny)) this.y = ny;
    // 모서리 비켜 가기: 한 방향으로만 걷다 모서리에 걸리면, 옆으로 조금만 비키면 지나갈 수 있을 때 그쪽으로 살짝 밀어 준다
    if (this.x === ox && this.y === oy && (dx === 0) !== (dy === 0)) {
      for (let off = 0.1; off <= 0.45; off += 0.05) for (const sg of [1, -1]) {
        const px = dy ? sg * off : 0, py = dx ? sg * off : 0;
        if (!this.collides(map, ox + px, oy + py) && !this.collides(map, ox + px + dx * sp, oy + py + dy * sp)) {
          const k = Math.min(1, sp / off); const tx = ox + px * k, ty = oy + py * k;
          if (!this.collides(map, tx, ty)) { this.x = tx; this.y = ty; }
          off = 9; break;
        }
      }
    }
    this.distance += Math.hypot(this.x - ox, this.y - oy);
  }
  nearestFree(map, x, y, maxR = 3) {
    for (let r = 0.15; r <= maxR; r += 0.15) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2 + Math.PI / 2, nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      if (!this.collides(map, nx, ny)) return [nx, ny];
    }
    return null;
  }
  collides(map, x, y) { // 발밑 0.8×0.5m (y = 발 위치, 상자는 발 위쪽 0.5m)
    const hw = CONFIG.footW / 2, hh = CONFIG.footH;
    const e = 0.001;
    return !footFree(map, x, y);
  }
}
