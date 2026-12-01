// 스프라이트 시트 로더. 시트가 없거나 아직 안 읽혔으면 임시 도형으로 그린다 (에셋이 없어도 게임은 돌아간다).
const SPRITES = {};
let SPRITE_VERSION = 0; // 이미지가 새로 읽힐 때마다 올라간다 (바닥 청크 캐시를 다시 그리게)
function loadSprites() {
  if (typeof ASSET_DATA === 'undefined') return;
  for (const [name, a] of Object.entries(ASSET_DATA)) {
    const img = new Image();
    const s = { img, meta: a.meta, ready: false };
    img.onload = () => { s.ready = true; SPRITE_VERSION++; if (RECOLOR[name]) for (const [suffix, hue] of RECOLOR[name]) makeRecolor(name, name + '_' + suffix, hue); };
    img.src = a.src;
    SPRITES[name] = s;
  }
}
// 편의점 브랜드 B·C: 같은 건물 그림의 청록 간판만 다른 색으로 (기획서 17장)
const RECOLOR = { bld_conv: [['B', 275], ['C', 28]] };
function makeRecolor(src, dst, hue) {
  const s = SPRITES[src], c = document.createElement('canvas'); c.width = s.img.width; c.height = s.img.height;
  const g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dl = mx - mn;
    if (dl < 0.08 || px[i + 3] < 10) continue;
    let h = mx === r ? ((gg - b) / dl) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; h *= 60; if (h < 0) h += 360;
    if (h < 150 || h > 200) continue; // 청록 계열만
    const sat = dl / (1 - Math.abs(2 * l - 1)), C = (1 - Math.abs(2 * l - 1)) * sat, X = C * (1 - Math.abs((hue / 60) % 2 - 1)), m = l - C / 2;
    const seg = Math.floor(hue / 60) % 6, rgb = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][seg];
    px[i] = (rgb[0] + m) * 255; px[i + 1] = (rgb[1] + m) * 255; px[i + 2] = (rgb[2] + m) * 255;
  }
  g.putImageData(d, 0, 0);
  SPRITES[dst] = { img: c, meta: s.meta, ready: true }; SPRITE_VERSION++;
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
    case 2: case 9: return 'sidewalk';
    case 3: return 'cement';
    case 0: case 8: case 6: case 10: return 'dirt';
    case 5: return 'water';
    case 4: return 'forest';
    default: return null;
  }
}
