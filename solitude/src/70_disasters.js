// 자정의 재해 선택 (기획서 15장, 재해 설계안 9종)
// 재해는 능력치 배율이 아니라 그날 켜지는 '세상 상태'다. 각 시스템이 world 상태를 읽고 반응한다.
// tier: 3 = 3단계에 들어가는 얇은 버전, 4 = 4단계에서 추가
// seasons: 0 늦여름, 1 가을, 2 초겨울
const DISASTERS = {
  rain:  { name: '폭우',     tier: 3, seasons: [0, 1],    omen: '먹구름이 몰려온다',                  line: '하루 종일 비가 온다. 강변이 잠기고, 오래 맞으면 몸이 식는다.', say: '내일은 비가 오겠지.', icon: '#6a8fa0' },
  wind:  { name: '강풍',     tier: 3, seasons: [0, 1, 2], omen: '나뭇잎이 요란하게 흔들린다',          line: '센 바람에 나뭇가지와 간판이 떨어진다. 밖에 둔 물건이 흩어진다.', say: '바람이 많이 불겠다.', icon: '#9aa57a' },
  rats:  { name: '쥐 떼',    tier: 3, seasons: [0, 1, 2], omen: '벽 안에서 부스럭거리는 소리',        line: '쥐들이 먹을 것을 찾아 몰려다닌다. 쌓아둔 식량이 노려진다.', say: '식량을 잘 챙겨둬야겠다.', icon: '#8a7a6a' },
  calm:  { name: '고요한 날', tier: 3, seasons: [0, 1, 2], omen: '아무 소리도 들리지 않는다',           line: '바람도 새소리도 없다. 위협은 없지만, 혼자라는 사실이 크게 다가온다.', say: '…조용하겠지.', icon: '#b0a890' },
  fog:   { name: '짙은 안개', tier: 3, seasons: [1, 2],    omen: '밤공기가 축축하다',                  line: '시야가 크게 줄고 지도가 흐려진다. 무언가 움직이는 느낌이 든다.', say: '앞이 안 보이겠네.', icon: '#9a9a9a' },
  boar:  { name: '멧돼지',   tier: 4, seasons: [1, 2],    omen: '산자락에서 나뭇가지 부러지는 소리',  line: '멧돼지가 먹이를 찾아 산과 맞닿은 동네로 내려온다.', say: '산 쪽은 피하자.', icon: '#7a5a4a' }, // 별빛동이 있으면 그쪽에서, 없으면 산과 맞닿은 동에서 내려온다
  heat:  { name: '폭염',     tier: 4, seasons: [0],       omen: '아침부터 공기가 후끈하다',            line: '한낮의 바깥이 버겁다. 목이 빨리 마른다.', say: '내일은 덥겠다.', icon: '#c98a4a' },
  cold:  { name: '한파',     tier: 4, seasons: [2],       omen: '숨이 하얗게 보인다',                  line: '기온이 크게 떨어진다. 바깥에 오래 있으면 몸이 언다.', say: '불을 준비해둬야겠다.', icon: '#8aa0b0' },
  dogs:  { name: '들개 무리', tier: 4, seasons: [0, 1, 2], omen: '멀리서 개 짖는 소리가 가까워진다',   line: '굶주린 무리가 한 동네를 돌아다닌다.', say: '그 동네는 피하자.', icon: '#a06a5a' },
};
const ACTIVE_TIER = 4; // 지금 개발 단계에서 켜진 재해

function seasonOf(day) { return day <= 7 ? 0 : day <= 14 ? 1 : 2; }
const SEASON_NAME = ['늦여름', '가을', '초겨울'];

// 내일(day+1) 나올 수 있는 재해 중 서로 다른 3장
function drawCards(game) {
  const season = seasonOf(game.day + 1), dongs = game.map.regions.map(r => r.dong);
  let pool = Object.keys(DISASTERS).filter(k => {
    const d = DISASTERS[k];
    return d.tier <= ACTIVE_TIER && d.seasons.includes(season) && (!d.needDong || dongs.includes(d.needDong));
  });
  const R = makeRng((game.map.seed ^ (game.day * 7919)) >>> 0);
  R.shuffle(pool);
  return pool.slice(0, 3);
}

// 오늘의 재해 강도: 같은 재해를 이어 고르면 쌓이고, 날이 갈수록 무거워진다
function disasterLevel(game) {
  const h = game.history, today = game.today;
  if (!today) return 0;
  let streak = 0;
  for (let i = h.length - 1; i >= 0 && h[i].id === today; i--) streak++;
  return streak + Math.floor((game.day - 1) / 7);
}
