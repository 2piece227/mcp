# Solitude (하나원픽 오아시스 컵 본선)

OasisW 프로젝트 `Solitude` (hana.oasisw.ai, project `03857df8-7147-4d08-a0e1-7ccaf6cf269d`)에 올라가는 게임 코드.

## 구조
- `src/*.js` — 엔진과 무관한 게임 로직. 파일 이름 순서대로 하나로 묶인다.
  - `00_config.js` 수치·동·시설 규칙 (기획서 20장 수치는 여기에 모은다)
  - `10_mapgen.js` 시드 맵 생성과 검증 (7장)
  - `30_render.js` 바닥 청크, Y축 정렬, 가림 반투명 (4장)
  - `40_player.js` 입력과 이동, 벽 미끄러짐
  - `50_hud.js` HUD, 미니맵, 동 진입 배너 (16장)
  - `90_game.js` 게임 본체
- `tools/oasisw_host.mjs` — OasisW 스크립트 껍데기. 월드 캔버스(960×540, 픽셀)와 UI 캔버스(1920×1080)를 화면 사각형 두 장에 올린다.
- `web/index.html` — 로컬 브라우저 테스트 페이지 (`?seed=42&debug`).

## 작업 순서
```bash
python3 tools/build.py          # dist/solitude.js, dist/game.mjs
node tools/shot.js 42 out.png KeyD:2 ShiftLeft+KeyS:1   # 로컬 스크린샷
python3 tools/deploy.py         # OasisW game.mjs 스크립트 갱신
```

## 개발용 키
F3 디버그 표시 · (디버그 중) F1 시간 ×10, N 새 시드 · [ ] 또는 휠 확대·축소
