// 스프라이트 시트 로더. 시트가 없거나 아직 안 읽혔으면 임시 도형으로 그린다 (에셋이 없어도 게임은 돌아간다).
const SPRITES = {};
let SPRITE_VERSION = 0; // 이미지가 새로 읽힐 때마다 올라간다 (바닥 청크 캐시를 다시 그리게)
function loadSprites() {
  if (typeof ASSET_DATA === 'undefined') return;
  for (const [name, a] of Object.entries(ASSET_DATA)) {
    const img = new Image();
    const s = { img, meta: a.meta, ready: false };
    img.onload = () => { s.ready = true; SPRITE_VERSION++; };
    img.src = a.src;
    SPRITES[name] = s;
  }
}
const DIR8 = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
function dir8From(dx, dy) { // 화면 기준 (y 아래가 +)
  const a = Math.atan2(dx, dy); // south = 0
  let i = Math.round(a / (Math.PI / 4));
  // atan2(dx, dy): south 0, east +90°, north 180°, west -90°
  const order = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, '-4': 4, '-3': 5, '-2': 6, '-1': 7 };
  return DIR8[order[i]];
}
// 발 위치(sx, sy 화면 px)에 그린다. scale = 화면 배율(줌)
function drawSprite(ctx, name, dir, anim, frameT, sx, sy, scale) {
  const s = SPRITES[name];
  if (!s || !s.ready) return false;
  const m = s.meta, row = m.dirs.indexOf(dir);
  const cols = m.anims[anim] || m.anims.idle;
  const col = cols[Math.floor(frameT) % cols.length];
  const [cw, ch] = m.cell, [fx, fy] = m.foot;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.img, col * cw, row * ch, cw, ch, Math.round(sx - fx * scale), Math.round(sy - fy * scale), Math.round(cw * scale), Math.round(ch * scale));
  return true;
}

// 바닥 지형 분류 (Wang 타일셋의 지형 키)
function terrainKey(gt) {
  switch (gt) {
    case 1: case 13: return 'asphalt';
    case 7: case 12: return 'grass';
    default: return null;
  }
}
