// OasisW 호스트 스크립트 (빌드 산출물: dist/game.mjs). 게임 로직은 아래 번들에 들어 있다.
import { Script, Entity, Texture, StandardMaterial, Color, PIXELFORMAT_RGBA8, FILTER_NEAREST, FILTER_LINEAR,
  ADDRESS_CLAMP_TO_EDGE, PROJECTION_ORTHOGRAPHIC, BLEND_NORMAL } from 'oasisw';

/*__GAME_BUNDLE__*/

function canvasTexture(device, canvas, nearest) {
  const f = nearest ? FILTER_NEAREST : FILTER_LINEAR;
  const t = new Texture(device, { width: canvas.width, height: canvas.height, format: PIXELFORMAT_RGBA8, mipmaps: false,
    minFilter: f, magFilter: f, addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE });
  t.setSource(canvas);
  return t;
}

function screenMaterial(tex, withAlpha) {
  const m = new StandardMaterial();
  m.useLighting = false; m.useFog = false; m.useSkybox = false; m.useTonemap = false;
  m.diffuse = new Color(0, 0, 0); m.emissive = new Color(1, 1, 1); m.emissiveMap = tex;
  if (withAlpha) { m.opacityMap = tex; m.opacityMapChannel = 'a'; m.blendType = BLEND_NORMAL; m.depthWrite = false; m.depthTest = false; }
  m.update();
  return m;
}

export class SolitudeHost extends Script {
  static scriptName = 'solitude';
  initialize() {
    const dev = this.app.graphicsDevice;
    this.game = new __Sol.SolitudeGame({ seed: /*__TEST_SEED__*/undefined });
    // 마우스 좌표: 엔진 캔버스 안에서 16:9로 보이는 영역
    this.game.input.viewRect = () => {
      const r = dev.canvas.getBoundingClientRect(), a = r.width / Math.max(1, r.height);
      if (a >= 16 / 9) { const w = r.height * 16 / 9; return { x: r.left + (r.width - w) / 2, y: r.top, w, h: r.height }; }
      const h = r.width * 9 / 16; return { x: r.left, y: r.top + (r.height - h) / 2, w: r.width, h };
    };
    this.worldTex = canvasTexture(dev, this.game.worldCanvas, true);
    this.uiTex = canvasTexture(dev, this.game.uiCanvas, false);
    // 화면을 꽉 채우는 직교 카메라와 두 장의 사각형 (월드, UI)
    this.cam = new Entity('SolitudeCamera');
    this.cam.addComponent('camera', { projection: PROJECTION_ORTHOGRAPHIC, orthoHeight: 4.5, clearColor: new Color(0, 0, 0), nearClip: 0.1, farClip: 100, priority: 100 });
    this.cam.setPosition(0, 0, 10);
    this.app.root.addChild(this.cam);
    for (const c of this.app.root.findComponents('camera')) if (c.entity !== this.cam) c.enabled = false;
    const quad = (name, mat, z) => {
      const e = new Entity(name);
      e.addComponent('render', { type: 'plane', material: mat, castShadows: false, receiveShadows: false });
      e.setLocalEulerAngles(90, 0, 0); e.setLocalScale(16, 1, 9); e.setPosition(0, 0, z);
      this.app.root.addChild(e);
      return e;
    };
    quad('SolitudeWorld', screenMaterial(this.worldTex, false), 0);
    quad('SolitudeUI', screenMaterial(this.uiTex, true), 1);
  }
  update(dt) {
    // 창 비율이 16:9가 아니면 화면이 잘리지 않게 맞춘다 (남는 곳은 검은 띠)
    const dev = this.app.graphicsDevice, aspect = dev.width / Math.max(1, dev.height);
    this.cam.camera.orthoHeight = aspect >= 16 / 9 ? 4.5 : 8 / aspect;
    this.game.update(dt);
    this.game.render();
    this.worldTex.upload();
    this.uiTex.upload();
  }
}
