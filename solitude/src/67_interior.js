// 건물 안 (2026-12-08): 문 앞에서 E → 들어가서 가구를 하나씩 직접 뒤진다.
// 방은 맵 동쪽 숲 속에 미리 지어 둔 '방 틀'이고, 건물마다 가구 안의 물건·뒤진 흔적·부순 가구를 따로 기억한다.
// 같은 종류 건물은 같은 방 틀을 쓴다 (배치는 같아도 물건은 건물마다 다르다).

const ROOM_X = 324, ROOM_X2 = 344, ROOM_X3 = 304, ROOM_Y0 = 42; // 둘째 줄(작은 방)은 x=344부터 // 방 틀을 쌓는 자리 (숲 속, 마을에서는 보이지 않는다)
// 가구: [열쇠, 이름, x, y, w, h, 높이, 성질]  성질: s = 뒤질 수 있음, fac = 가게 물건 표, b = 부술 수 있음(나무 n)
const ROOM_TYPES = {
  home: { w: 12, h: 8, floor: 'ALLEY', name: '집 안', furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.2, 0.8, 2, 's'], ['cupboard', '찬장', 1.8, 0.2, 2.4, 0.7, 1.4, 's'], ['sink', '싱크대', 4.4, 0.2, 2, 0.7, 1, 's'],
    ['table', '식탁', 2.4, 2.8, 2.4, 1.3, 0.8, 'b2'], ['wardrobe', '옷장', 8.8, 0.2, 2.4, 0.8, 2.2, 's'], ['bedf', '침대', 9.2, 2.4, 2.2, 3, 0.6, ''],
    ['drawer', '서랍장', 7.2, 0.2, 1.4, 0.7, 1.2, 's'], ['bath', '욕실 수납장', 10.3, 6.9, 1.4, 0.7, 1.4, 's'], ['sofa', '소파', 1.9, 6.4, 2.8, 1, 0.8, 'b1'], ['chair', '의자', 2.0, 4.4, 0.6, 0.6, 0.8, 'b1'] ] },
  store: { w: 12, h: 8, floor: 'PLAZA', name: '가게 안', furn: [
    ['shelf', '진열대', 1.4, 2, 1.2, 4, 1.6, 'sfac'], ['shelf', '진열대', 4.2, 2, 1.2, 4, 1.6, 'sfac'], ['shelf', '진열대', 7.0, 2, 1.2, 4, 1.6, 'sfac'],
    ['drinkfridge', '음료 냉장고', 0.3, 0.2, 3, 0.8, 2, 's'], ['counter', '계산대', 9.4, 5.4, 2.2, 1.2, 1, 's'], ['backroom', '창고 선반', 9.6, 0.2, 2, 1, 2, 'sfac'] ] },
  shop: { w: 10, h: 7, floor: 'PLAZA', name: '가게 안', furn: [
    ['shelf', '진열대', 1.2, 1.6, 1.2, 3.4, 1.6, 'sfac'], ['shelf', '진열대', 4.4, 1.6, 1.2, 3.4, 1.6, 'sfac'], ['counter', '계산대', 7.4, 4.4, 2.2, 1.1, 1, 's'],
    ['box', '박스 더미', 7.6, 0.2, 2, 1, 1.2, 'b2'] ] },
  pharmacy: { w: 12, h: 8, floor: 'PLAZA', name: '약국 안', furn: [
    ['shelf', '약 진열대', 1.4, 2, 1.2, 4, 1.6, 'sfac'], ['shelf', '약 진열대', 4.4, 2, 1.2, 4, 1.6, 'sfac'], ['medcab', '조제실 약장', 8.4, 0.2, 3.2, 0.8, 2, 's'],
    ['counter', '계산대', 8.4, 4.4, 2.6, 1.1, 1, 's'], ['chair', '대기 의자', 1.0, 6.6, 2.4, 0.6, 0.8, 'b1'] ] },
  hardware: { w: 12, h: 8, floor: 'ASPHALT', name: '철물점 안', furn: [
    ['shelf', '공구 선반', 1.4, 2, 1.2, 4, 1.8, 'sfac'], ['shelf', '공구 선반', 4.4, 2, 1.2, 4, 1.8, 'sfac'], ['toolbox', '공구함', 8.4, 0.2, 1.4, 0.8, 1, 's'],
    ['crate', '자재 상자', 10, 0.2, 1.6, 1.2, 1.2, 's'], ['counter', '계산대', 8.4, 5, 2.6, 1.1, 1, 's'], ['pallet', '나무 팔레트', 7.6, 2.6, 1.6, 1.2, 0.4, 'b3'] ] },
  mart: { w: 19, h: 14, floor: 'PLAZA', name: '대형마트 안', furn: [ // 폭 19: 옆 칸(원룸 줄)을 넘지 않게
    ['shelf', '진열대', 1.5, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 4.6, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 7.7, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 10.8, 3, 1.2, 6, 1.8, 'sfac'],
    ['fridge', '냉장 코너', 0.3, 0.2, 5, 0.9, 2, 's'], ['drinkfridge', '음료 냉장고', 6, 0.2, 5, 0.9, 2, 's'], ['backroom', '창고', 13.2, 0.2, 5.5, 2.4, 2.4, 'sfac'],
    ['counter', '계산대', 2, 11.6, 2.4, 1.1, 1, 's'], ['counter', '계산대', 6, 11.6, 2.4, 1.1, 1, 's'], ['cart', '카트 더미', 14.5, 10, 3, 1.4, 1, ''], ['pallet', '나무 팔레트', 14.5, 5, 1.6, 1.2, 0.4, 'b3'] ] },
  cafe: { w: 12, h: 7, floor: 'PLAZA', name: '카페 안', furn: [
    ['counter', '바 카운터', 0.4, 0.2, 4.4, 1, 1.1, 's'], ['drinkfridge', '쇼케이스 냉장고', 5.2, 0.2, 2.2, 0.8, 1.6, 's'], ['backroom', '원두 창고', 9.6, 0.2, 2, 1, 2, 'sfac'],
    ['table', '테이블', 1.4, 3.6, 1.6, 1, 0.8, 'b1'], ['table', '테이블', 5.4, 3.6, 1.6, 1, 0.8, 'b1'], ['sofa', '소파', 8.6, 4.8, 3, 1, 0.8, 'b1'], ['chair', '의자', 1.9, 5, 0.6, 0.6, 0.8, 'b1'] ] },
  restaurant: { w: 12, h: 7, floor: 'ALLEY', name: '식당 안', furn: [
    ['fridge', '업소용 냉장고', 0.3, 0.2, 1.6, 0.8, 2, 's'], ['sink', '주방 개수대', 2.2, 0.2, 2, 0.7, 1, 's'], ['cupboard', '식재료 선반', 4.5, 0.2, 2.2, 0.7, 1.6, 'sfac'],
    ['counter', '계산대', 9.4, 4.8, 2.2, 1.1, 1, 's'], ['table', '식탁', 1.2, 3.4, 2, 1.2, 0.8, 'b2'], ['table', '식탁', 4.6, 3.4, 2, 1.2, 0.8, 'b2'], ['chair', '의자', 1.8, 5, 0.6, 0.6, 0.8, 'b1'] ] },
  church: { w: 14, h: 10, floor: 'ALLEY', name: '예배당 안', furn: [
    ['pew', '장의자', 1.5, 4, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 8.5, 4, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 1.5, 6.2, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 8.5, 6.2, 4, 0.7, 0.8, 'b2'],
    ['altar', '강대상', 6, 0.8, 2, 1, 1.1, ''], ['backroom', '창고 선반', 0.3, 0.2, 2.2, 0.9, 2, 's'], ['clothbox', '나눔 옷 상자', 11.4, 0.4, 2, 1.2, 1, 's'], ['desk', '목사실 책상', 11.6, 8.2, 1.8, 0.9, 0.9, 's'] ] },
  office: { w: 14, h: 9, floor: 'PLAZA', name: '사무실 안', furn: [
    ['desk', '책상', 1, 2, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 4, 2, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 1, 5, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 4, 5, 1.6, 0.9, 0.9, 's'],
    ['cabinet', '캐비닛', 9, 0.2, 2.4, 0.7, 2, 's'], ['fridge', '탕비실 냉장고', 12.2, 0.2, 1.4, 0.8, 2, 's'], ['sofa', '응접 소파', 9, 6.8, 3, 1, 0.8, 'b1'] ] },
  firestation: { w: 16, h: 10, floor: 'ASPHALT', name: '소방서 안', furn: [
    ['truck', '멈춘 소방차', 1, 1.5, 7, 3.2, 2.2, ''], ['axerack', '도끼 걸이', 10.2, 0.2, 1.6, 0.5, 1.8, 's'], ['locker', '방화복 사물함', 12.2, 0.2, 3.4, 0.7, 2, 's'],
    ['medcab', '구급함', 13.6, 4, 2, 0.8, 1.6, 's'], ['fridge', '대기실 냉장고', 0.3, 7.6, 1.4, 0.9, 2, 's'], ['desk', '상황실 책상', 10, 6.5, 2.2, 1, 0.9, 's'], ['hose', '호스 릴', 3, 7.8, 1.6, 1, 1, ''] ] },
  bus: { col: 2, w: 12, h: 4, floor: 'ASPHALT', name: '시내버스 안', furn: [
    ['glovebox', '운전석', 0.3, 0.2, 1.2, 1, 1, 's'], ['busrack', '짐칸 선반', 2.4, 0.2, 9, 0.5, 1.8, 's'],
    ['seat', '좌석', 2.4, 1.0, 1.4, 0.6, 0.8, 'b1'], ['seat', '좌석', 4.6, 1.0, 1.4, 0.6, 0.8, 'b1'], ['seat', '좌석', 6.8, 1.0, 1.4, 0.6, 0.8, 'b1'], ['seat', '좌석', 9.0, 1.0, 1.4, 0.6, 0.8, 'b1'] ] },
  // 여러 칸짜리 건물 (2026-12-10): 겉모습과 속이 맞게. 2층집 = 1층(거실·부엌·욕실)+2층(방 둘), 빌라 = 계단실 + 호수별 집
  house1f: { col: 3, w: 12, h: 8, floor: 'ALLEY', name: '2층집 1층', walls: [[9.0, 0, 0.3, 2.8], [9.0, 2.8, 1.0, 0.3], [11.0, 2.8, 1.0, 0.3]], furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.2, 0.8, 2, 's'], ['cupboard', '찬장', 1.7, 0.2, 2.2, 0.7, 1.4, 's'], ['sink', '싱크대', 4.1, 0.2, 1.8, 0.7, 1, 's'],
    ['table', '식탁', 1.6, 2.4, 2.4, 1.3, 0.8, 'b2'], ['chair', '의자', 2.4, 3.9, 0.6, 0.6, 0.8, 'b1'], ['sofa', '소파', 0.4, 6.4, 2.8, 1, 0.8, 'b1'],
    ['cabinet', 'TV 장식장', 3.4, 6.9, 1.4, 0.6, 1, 's'], ['drawer', '신발장', 7.6, 7.0, 1.4, 0.6, 1.1, 's'],
    ['bath', '욕실 수납장', 10.4, 0.2, 1.2, 0.6, 1.4, 's'], ['toilet', '변기', 9.6, 1.4, 0.7, 0.8, 0.6, ''] ],
    links: [{ kind: 'steps', x: 10.2, y: 4.4, w: 1.6, h: 2.8, to: 'house2f', label: '2층으로 올라가기' }] },
  house2f: { col: 3, w: 12, h: 7, floor: 'ALLEY', name: '2층집 2층', noDoor: true, arrive: [9.4, 5.6], walls: [[5.8, 0, 0.3, 4.0]], furn: [
    ['bedf', '안방 침대', 0.4, 0.4, 2.4, 2.8, 0.6, ''], ['wardrobe', '장롱', 3.0, 0.2, 2.6, 0.7, 2, 's'], ['drawer', '화장대', 3.4, 2.6, 1.4, 0.6, 1.1, 's'],
    ['bedf', '아이 침대', 10, 0.4, 1.8, 2.6, 0.6, ''], ['desk', '공부 책상', 6.4, 0.2, 1.6, 0.8, 0.9, 's'], ['toybox', '장난감 상자', 8.2, 0.3, 1.2, 0.8, 0.7, 's'],
    ['cabinet', '책장', 6.4, 3.0, 1.6, 0.5, 1.8, 's'] ],
    links: [{ kind: 'steps', x: 10.2, y: 4.3, w: 1.6, h: 2.5, to: '@back', label: '1층으로 내려가기' }] },
  villahall: { col: 3, w: 12, h: 6, floor: 'PLAZA', name: '빌라 계단실', furn: [
    ['mailbox', '우편함 (고지서가 넘쳐난다)', 0.3, 4.0, 0.8, 1.4, 1.4, ''] ],
    links: [0.6, 2.6, 4.6, 6.6, 8.6].map((x, i) => ({ kind: 'unitdoor', x, y: 0.1, w: 1.3, h: 0.5, slot: i })).concat([{ kind: 'steps', x: 10.2, y: 0.2, w: 1.6, h: 3.2, slot: 5 }]) },
  // 집 구조 (2026-12-10): 동네마다 사는 모양이 다르다
  oneroom: { col: 2, w: 8, h: 6, floor: 'PLAZA', name: '원룸 안', furn: [
    ['fridge', '작은 냉장고', 0.3, 0.2, 0.9, 0.7, 1.4, 's'], ['sink', '싱크대', 1.4, 0.2, 1.8, 0.6, 1, 's'], ['ramenbox', '라면 박스', 3.5, 0.3, 1, 0.7, 0.6, 's'],
    ['wardrobe', '행거', 5.2, 0.2, 2.5, 0.6, 1.8, 's'], ['bedf', '침대', 5.6, 2, 2.1, 2.8, 0.6, ''], ['desk', '책상', 0.4, 3.4, 1.6, 0.8, 0.9, 's'],
    ['bath', '욕실 수납장', 0.3, 5.2, 1.2, 0.6, 1.4, 's'], ['chair', '의자', 2.4, 3.6, 0.6, 0.6, 0.8, 'b1'] ] },
  banjiha: { col: 2, w: 10, h: 6, floor: 'ALLEY', name: '반지하 방 안', furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.1, 0.8, 1.8, 's'], ['cupboard', '찬장', 1.6, 0.2, 2, 0.6, 1.4, 's'], ['sink', '개수대', 3.8, 0.2, 1.6, 0.6, 1, 's'],
    ['futon', '이불장', 7.6, 0.2, 2.1, 0.7, 1.8, 's'], ['bedf', '깔아 둔 요', 7.4, 2.2, 2.3, 2.4, 0.3, ''], ['rack', '빨래 건조대', 4.4, 2.4, 2, 0.5, 1.2, 'b1'],
    ['table', '밥상', 1.2, 3, 1.6, 1, 0.5, 'b1'], ['bath', '욕실 선반', 0.3, 5.2, 1.4, 0.6, 1.4, 's'] ] },
  rooftop: { col: 2, w: 8, h: 6, floor: 'PLAZA', name: '옥탑방 안', furn: [
    ['fridge', '작은 냉장고', 0.3, 0.2, 0.9, 0.7, 1.4, 's'], ['cupboard', '선반', 1.4, 0.2, 1.8, 0.5, 1.4, 's'], ['bedf', '침대', 5.6, 0.4, 2.1, 2.8, 0.6, ''],
    ['desk', '책상', 0.4, 3, 1.6, 0.8, 0.9, 's'], ['toolbox', '공구함', 3.6, 0.2, 1.2, 0.7, 0.8, 's'], ['drawer', '서랍장', 6.2, 4.2, 1.4, 0.6, 1.1, 's'],
    ['chair', '의자', 2.2, 3.2, 0.6, 0.6, 0.8, 'b1'] ] },
  oldhouse: { col: 2, w: 10, h: 7, floor: 'ALLEY', name: '단칸집 안', furn: [
    ['stove', '연탄 아궁이', 0.3, 0.2, 1.2, 0.8, 0.8, ''], ['cupboard', '부뚜막 찬장', 1.7, 0.2, 2, 0.6, 1.4, 's'], ['jarin', '쌀독', 3.9, 0.3, 0.8, 0.7, 0.8, 's'],
    ['wardrobe', '자개장', 6.2, 0.2, 3.4, 0.7, 2, 's'], ['futon', '이불장', 8, 1.4, 1.6, 0.8, 1.6, 's'], ['bedf', '아랫목 이불', 6.6, 3, 2.8, 2.2, 0.3, ''],
    ['table', '앉은뱅이 밥상', 2, 3.4, 1.6, 1, 0.5, 'b1'], ['drawer', '반닫이', 0.3, 5.4, 1.6, 0.8, 1, 's'] ] },
};
// 방 구조 늘리기 (2026-12-11): 집마다 사는 모양이 다르게, 새 시설마다 제 속을, 높은 건물은 층마다 계단실
Object.assign(ROOM_TYPES, {
  homeB: { col: 2, w: 12, h: 8, floor: 'PLAZA', name: '아파트 집 안', furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.2, 0.8, 2, 's'], ['sink', '싱크대', 1.7, 0.2, 2, 0.7, 1, 's'], ['cupboard', '찬장', 3.9, 0.2, 2, 0.7, 1.4, 's'],
    ['table', '식탁', 1.0, 2.2, 2.4, 1.3, 0.8, 'b2'], ['chair', '의자', 1.6, 3.8, 0.6, 0.6, 0.8, 'b1'], ['cabinet', 'TV 장식장', 7.8, 0.2, 2.6, 0.6, 1, 's'],
    ['cabinet', '책장', 10.6, 0.2, 1.2, 0.6, 1.8, 's'], ['bedf', '침대', 9.4, 2.0, 2.2, 3, 0.6, ''], ['sofa', '소파', 6.6, 5.8, 3, 1, 0.8, 'b1'],
    ['bath', '욕실 수납장', 0.3, 6.9, 1.4, 0.7, 1.4, 's'], ['drawer', '신발장', 3.2, 7.0, 1.4, 0.6, 1.1, 's'] ] },
  homeC: { col: 2, w: 12, h: 8, floor: 'ALLEY', name: '노부부의 집 안', furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.2, 0.8, 2, 's'], ['cupboard', '찬장', 1.7, 0.2, 2.2, 0.7, 1.4, 's'], ['jarin', '쌀독', 4.2, 0.3, 0.8, 0.7, 0.8, 's'],
    ['wardrobe', '자개장', 7.4, 0.2, 3.4, 0.7, 2, 's'], ['futon', '이불장', 10.2, 1.2, 1.6, 0.8, 1.6, 's'], ['bedf', '깔아 둔 요', 7.4, 3.0, 2.4, 2.4, 0.3, ''],
    ['table', '앉은뱅이 밥상', 2.2, 3.2, 1.6, 1, 0.5, 'b1'], ['cabinet', 'TV 장식장', 0.3, 5.4, 1.6, 0.6, 1, 's'], ['bath', '욕실 수납장', 2.4, 7.0, 1.4, 0.6, 1.4, 's'],
    ['drawer', '반닫이', 9.8, 6.8, 1.6, 0.8, 1, 's'] ] },
  homeD: { col: 2, w: 12, h: 8, floor: 'PLAZA', name: '아이가 있던 집 안', walls: [[6.2, 0, 0.3, 3.6]], furn: [
    ['fridge', '냉장고', 0.3, 0.2, 1.2, 0.8, 2, 's'], ['sink', '싱크대', 1.7, 0.2, 1.8, 0.7, 1, 's'], ['cupboard', '찬장', 3.7, 0.2, 2, 0.7, 1.4, 's'],
    ['table', '식탁', 1.4, 2.4, 2.4, 1.3, 0.8, 'b2'], ['chair', '의자', 2.2, 4.0, 0.6, 0.6, 0.8, 'b1'], ['toybox', '장난감 상자', 6.8, 0.3, 1.2, 0.8, 0.7, 's'],
    ['desk', '공부 책상', 8.2, 0.2, 1.6, 0.8, 0.9, 's'], ['bedf', '아이 침대', 10, 0.4, 1.8, 2.6, 0.6, ''], ['cabinet', '책장', 10.2, 4.0, 1.4, 0.6, 1.8, 's'],
    ['sofa', '소파', 8.2, 6.4, 2.8, 1, 0.8, 'b1'], ['bath', '욕실 수납장', 0.3, 6.9, 1.4, 0.7, 1.4, 's'], ['drawer', '신발장', 3.2, 7.0, 1.4, 0.6, 1.1, 's'] ] },
  stairhall: { col: 3, w: 12, h: 6, floor: 'PLAZA', name: '계단실', furn: [
    ['box', '택배 상자 더미', 0.3, 4.4, 1.2, 0.9, 0.8, 's'] ],
    links: [0.6, 3.6, 6.6].map((x, i) => ({ kind: 'unitdoor', x, y: 0.1, w: 1.3, h: 0.5, slot: i, hall: true })).concat([{ kind: 'steps', x: 10.2, y: 0.2, w: 1.6, h: 3.2, up: true, hall: true, label: '위층으로' }]) },
  // (2026-12-12) 하나아파트 12층 판상형 계단실형: 라인마다 1층 현관 → 층마다 계단참(두 집 · 엘리베이터 · 계단).
  // 엘리베이터는 전기가 없어 멈췄다. 집 문은 대부분 잠겼고, 쇠파이프·망치로 비틀어 열 수 있다.
  aptlobby: { col: 1, w: 14, h: 8, floor: 'PLAZA', name: '아파트 1층 현관', furn: [
    ['mailbox', '우편함', 0.3, 3.0, 0.9, 2.6, 1.6, 's'], ['hose', '소화전함', 12.9, 3.0, 0.8, 1.2, 1.4, 's'], ['box', '택배 상자 더미', 10.2, 5.6, 1.4, 1, 0.9, 's'] ],
    props: [{ kind: 'liftdoor', x: 4.2, y: 0, w: 2.2, h: 0.35, hgt: 2.4, solid: true, label: '멈춘 엘리베이터', act: 'aptelev', actLabel: '엘리베이터 버튼 누르기', iy: 1.0 },
      { kind: 'notice', x: 2.4, y: 0.05, w: 1.4, h: 0.3, hgt: 1.6, solid: true, act: 'read', actLabel: '게시판 읽기', iy: 1.0,
        text: '[관리사무소] 승강기 정기 점검 — 12월 2일 10시~12시. 같은 날 저녁 8시, 단지 방송으로 중요한 안내가 있겠습니다. 꼭 들어 주십시오.' }],
    links: [{ kind: 'unitdoor', x: 0.6, y: 0.1, w: 1.3, h: 0.5, slot: 0, hall: true }, { kind: 'steps', x: 7.6, y: 0.2, w: 1.8, h: 3.4, up: true, hall: true, label: '위층으로' },
      { kind: 'unitdoor', x: 11.8, y: 0.1, w: 1.3, h: 0.5, slot: 1, hall: true }] },
  apthall: { col: 1, w: 14, h: 6, floor: 'PLAZA', name: '아파트 계단실', furn: [
    ['box', '현관 앞 택배', 2.2, 0.3, 1, 0.7, 0.6, 's'], ['hose', '소화전함', 12.9, 2.4, 0.8, 1.2, 1.4, 's'] ],
    props: [{ kind: 'liftdoor', x: 4.2, y: 0, w: 2.2, h: 0.35, hgt: 2.4, solid: true, label: '멈춘 엘리베이터', act: 'aptelev', actLabel: '엘리베이터 버튼 누르기', iy: 1.0 }],
    links: [{ kind: 'unitdoor', x: 0.6, y: 0.1, w: 1.3, h: 0.5, slot: 0, hall: true }, { kind: 'steps', x: 7.6, y: 0.2, w: 1.8, h: 3.0, up: true, hall: true, label: '위층으로' },
      { kind: 'unitdoor', x: 11.8, y: 0.1, w: 1.3, h: 0.5, slot: 1, hall: true }] },
  // 24평 계단실형 한 집: 위가 남쪽 베란다, 거실 · 안방(오른쪽 위) · 작은방(왼쪽 아래) · 주방 · 현관 · 욕실
  aptunit: { col: 1, w: 15, h: 10, floor: 'ALLEY', name: '아파트 집 안', wallH: 1.1, /* 방 칸막이는 낮게: 방이 한눈에 보이게 */
    walls: [[0, 1.8, 4.6, 0.3], [6.6, 1.8, 4.4, 0.3], [13.0, 1.8, 2.0, 0.3], [10, 2.1, 0.3, 0.9], [10, 4.3, 0.3, 2.0], [10.3, 6.0, 4.7, 0.3],
      [0, 6.0, 1.0, 0.3], [2.4, 6.0, 1.3, 0.3], [3.4, 6.3, 0.3, 3.7], [12.4, 6.3, 0.3, 2.0]],
    furn: [
    ['rack', '빨래 건조대', 0.4, 0.3, 2.2, 0.8, 1.2, 's'], ['fridge', '김치냉장고', 7.2, 0.3, 1.2, 0.8, 1.2, 's'], ['box', '베란다 수납 상자', 13.2, 0.3, 1.4, 0.9, 0.8, 's'],
    ['sofa', '소파', 0.4, 4.4, 2.8, 1, 0.8, 'b1'], ['tvstand', 'TV장', 7.0, 2.3, 2.6, 0.6, 0.9, 's'],
    ['wardrobe', '장롱', 10.5, 5.2, 1.6, 0.7, 2.2, 's'], ['bedf', '안방 침대', 12.6, 2.3, 2.2, 2.6, 0.6, ''], ['drawer', '화장대', 13.2, 5.3, 1.4, 0.6, 1.1, 's'],
    ['desk', '공부 책상', 0.2, 8.2, 1.5, 0.8, 0.9, 's'], ['cabinet', '책장', 2.3, 8.6, 1.0, 1.2, 1.6, 's'],
    ['fridge', '냉장고', 3.9, 6.4, 1.2, 0.8, 2, 's'], ['sink', '싱크대', 5.3, 6.4, 2, 0.7, 1, 's'], ['cupboard', '찬장', 7.5, 6.4, 2, 0.7, 1.4, 's'],
    ['table', '식탁', 4.6, 8.0, 2.0, 1.0, 0.8, 'b2'], ['chair', '의자', 5.2, 9.1, 0.6, 0.6, 0.8, 'b1'],
    ['drawer', '신발장', 10.5, 9.2, 1.4, 0.6, 1.1, 's'], ['bath', '욕실 수납장', 13.4, 6.5, 1.4, 0.7, 1.4, 's'], ['toilet', '변기', 13.6, 8.6, 0.8, 0.8, 0.8, ''] ] },
  officeB: { col: 3, w: 14, h: 9, floor: 'PLAZA', name: '사무실 안', furn: [
    ['desk', '책상', 1, 1.6, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 3.2, 1.6, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 1, 4, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 3.2, 4, 1.6, 0.9, 0.9, 's'],
    ['cabinet', '복합기', 6.6, 0.2, 1.4, 0.8, 1.2, 's'], ['cabinet', '캐비닛', 9, 0.2, 2.4, 0.7, 2, 's'], ['fridge', '탕비실 냉장고', 12.2, 0.2, 1.4, 0.8, 2, 's'],
    ['table', '회의 테이블', 8.6, 3.4, 3.2, 1.6, 0.8, 'b2'], ['chair', '의자', 9.6, 5.4, 0.6, 0.6, 0.8, 'b1'], ['locker', '개인 사물함', 11.6, 7.4, 2, 0.7, 1.8, 's'] ] },
  hospital: { col: 3, w: 16, h: 10, floor: 'PLAZA', name: '병원 안', furn: [
    ['medcab', '약품 보관장', 0.3, 0.2, 3, 0.8, 2, 'sfac'], ['medcab', '응급 약장', 3.6, 0.2, 2, 0.8, 1.6, 's'], ['bedf', '병상', 7, 0.4, 1.8, 2.6, 0.6, ''],
    ['bedf', '병상', 9.4, 0.4, 1.8, 2.6, 0.6, ''], ['bedf', '병상', 11.8, 0.4, 1.8, 2.6, 0.6, ''], ['locker', '의료진 사물함', 14, 3, 1.6, 0.7, 1.8, 's'],
    ['counter', '접수 데스크', 1, 5.6, 3, 1.1, 1, 's'], ['desk', '진료실 책상', 11, 5, 1.8, 0.9, 0.9, 's'], ['chair', '대기 의자', 1, 8.6, 3, 0.6, 0.8, 'b1'], ['chair', '대기 의자', 11.4, 8.6, 3, 0.6, 0.8, 'b1'] ] },
  bank: { col: 3, w: 14, h: 9, floor: 'PLAZA', name: '은행 안', furn: [
    ['desk', '행원 책상', 1, 0.6, 1.6, 0.9, 0.9, 's'], ['desk', '행원 책상', 5, 0.6, 1.6, 0.9, 0.9, 's'], ['counter', '창구', 1, 3, 3, 1.1, 1, 's'], ['counter', '창구', 5, 3, 3, 1.1, 1, 's'],
    ['cabinet', '서류 캐비닛', 9, 0.2, 2.4, 0.7, 2, 's'], ['locker', '대여 금고', 11.8, 0.2, 2, 1, 2, 'sfac'], ['chair', '대기 의자', 1, 7.4, 3, 0.6, 0.8, 'b1'], ['sofa', '대기 소파', 9.6, 7, 3, 1, 0.8, 'b1'] ] },
  school: { col: 3, w: 14, h: 9, floor: 'ALLEY', name: '교실 안', furn: [
    ['locker', '사물함', 0.3, 0.2, 3, 0.7, 1.4, 'sfac'], ['podium', '교탁', 6, 0.6, 1.8, 0.9, 1, 's'], ['medcab', '보건 상자', 11.8, 0.2, 1.8, 0.8, 1.2, 's'],
    ['desk', '학생 책상', 1.6, 3, 1.2, 0.8, 0.8, 's'], ['desk', '학생 책상', 4.2, 3, 1.2, 0.8, 0.8, ''], ['desk', '학생 책상', 8.4, 3, 1.2, 0.8, 0.8, 's'], ['desk', '학생 책상', 11, 3, 1.2, 0.8, 0.8, ''],
    ['desk', '학생 책상', 1.6, 5.4, 1.2, 0.8, 0.8, ''], ['desk', '학생 책상', 4.2, 5.4, 1.2, 0.8, 0.8, 's'], ['desk', '학생 책상', 8.4, 5.4, 1.2, 0.8, 0.8, ''], ['desk', '학생 책상', 11, 5.4, 1.2, 0.8, 0.8, 's'],
    ['cabinet', '학급 문고', 0.3, 7.8, 1.6, 0.6, 1.6, 's'] ] },
  police: { col: 3, w: 12, h: 8, floor: 'PLAZA', name: '파출소 안', furn: [
    ['desk', '근무 책상', 1, 1, 1.6, 0.9, 0.9, 's'], ['desk', '근무 책상', 4, 1, 1.6, 0.9, 0.9, 's'], ['locker', '장비 사물함', 8.6, 0.2, 3, 0.7, 2, 'sfac'],
    ['chair', '의자', 1.6, 3.2, 0.6, 0.6, 0.8, 'b1'], ['cabinet', '서류함', 9.6, 2.4, 1.6, 0.7, 1.6, 's'], ['bedf', '숙직실 간이침대', 9.6, 4.6, 1.9, 2.6, 0.5, ''],
    ['lostbox', '분실물 보관함', 0.3, 5.8, 1.6, 1, 1.2, 's'] ] },
  post: { col: 3, w: 12, h: 8, floor: 'PLAZA', name: '우체국 안', furn: [
    ['desk', '책상', 1, 0.6, 1.6, 0.9, 0.9, 's'], ['counter', '창구', 1, 3.6, 3.4, 1.1, 1, 's'], ['box', '택배 더미', 7.6, 0.2, 2, 1.2, 1.2, 'sfac'],
    ['box', '택배 더미', 9.8, 0.2, 1.9, 1.2, 1.2, 's'], ['crate', '우편 행낭', 7.8, 3, 1.6, 1.2, 1, 's'], ['chair', '대기 의자', 8.4, 6.8, 3, 0.6, 0.8, 'b1'] ] },
  bakery: { col: 3, w: 12, h: 7, floor: 'ALLEY', name: '빵집 안', furn: [
    ['stove', '제빵 오븐', 0.3, 0.2, 1.6, 0.8, 1.4, ''], ['cupboard', '재료 선반', 2.2, 0.2, 2.2, 0.7, 1.6, 'sfac'], ['fridge', '재료 냉장고', 4.6, 0.2, 1.2, 0.8, 2, 's'],
    ['showcase', '빵 진열장', 0.4, 2.8, 3, 0.9, 1.2, 's'], ['counter', '계산대', 4, 4.4, 2.2, 1.1, 1, 's'], ['table', '테이블', 8, 2.6, 1.6, 1, 0.8, 'b1'],
    ['chair', '의자', 8.5, 4, 0.6, 0.6, 0.8, 'b1'], ['cabinet', '세탁기', 10.2, 0.2, 1.6, 0.8, 1.2, ''] ] },
  center: { col: 3, w: 14, h: 9, floor: 'PLAZA', name: '주민센터 안', furn: [
    ['desk', '책상', 1, 0.4, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 3.4, 0.4, 1.6, 0.9, 0.9, 's'], ['counter', '민원 창구', 1, 2.6, 4, 1.1, 1, 's'],
    ['cabinet', '서류함', 9, 0.2, 2.4, 0.7, 2, 's'], ['clothbox', '구호 물품 상자', 11.6, 0.4, 2, 1.2, 1, 'sfac'], ['crate', '비상 물자', 11.6, 3, 1.8, 1.2, 1, 'sfac'],
    ['chair', '대기 의자', 1, 7.4, 3, 0.6, 0.8, 'b1'], ['sofa', '대기 소파', 9.6, 7, 3, 1, 0.8, 'b1'] ] },
});
// 가구 안 물건 (fac = 그 가게의 물건 표를 1~3번 뽑는다)
const FURN_LOOT = {
  // 아파트 (2026-12-12)
  mailbox: { size: 'tiny', rolls: [0, 2], table: [['plastic', 2], ['cloth', 0.5], ['battery', 0.5]] },
  hose: { size: 'tiny', rolls: [0, 1], table: [['rope', 2], ['tape', 1]] },
  rack: { size: 'tiny', rolls: [0, 2], table: [['cloth', 4], ['rope', 0.5]] },
  tvstand: { size: 'small', rolls: [0, 2], table: [['battery', 2], ['candle', 1], ['tape', 0.5], ['snack', 1], ['radio_broken', 0.2]] },
  fridge: { size: 'tiny', rolls: [0, 2], table: [['spoiled', 4], ['water', 2], ['sausage', 1], ['coffee', 1], ['canned', 1], ['rice', 1]] },
  cupboard: { size: 'small', rolls: [1, 3], table: [['tuna', 1], ['spam', 1], ['peach', 1], ['can', 0.5], ['rice', 3], ['ramen', 3], ['cupramen', 2], ['instantrice', 2], ['canned', 2], ['snack', 2], ['coffee', 1], ['bottle', 1]] },
  sink: { size: 'tiny', rolls: [0, 2], table: [['bottle', 3], ['digestive', 1], ['dirty', 1]] },
  wardrobe: { size: 'small', rolls: [1, 3], table: [['backpack', 0.3], ['cloth', 5], ['hotpack', 1], ['umbrella', 1]] },
  drawer: { size: 'tiny', rolls: [0, 2], table: [['candle', 1], ['tape', 1], ['fishkit', 0.5], ['radio_broken', 0.4], ['battery', 2], ['lighter', 1], ['painkiller', 1], ['coldmed', 1], ['cloth', 1], ['bandage', 1]] },
  bath: { size: 'tiny', rolls: [0, 2], table: [['bandage', 2], ['antiseptic', 1], ['digestive', 1], ['painkiller', 1], ['cloth', 1]] },
  counter: { size: 'tiny', rolls: [1, 2], table: [['lighter', 2], ['battery', 2], ['chocolate', 1], ['snack', 1], ['hotpack', 1]] },
  drinkfridge: { size: 'small', rolls: [1, 3], table: [['water', 5], ['coffee', 2], ['energy', 2]] },
  toolbox: { size: 'small', rolls: [1, 2], table: [['wire', 1], ['saw', 0.5], ['nails', 3], ['tape', 1], ['scrap', 4], ['hammer', 1], ['pipe', 1], ['axe', 1], ['battery', 1]] },
  crate: { size: 'small', rolls: [1, 3], table: [['wire', 1], ['nails', 1], ['rope', 1], ['scrap', 3], ['wood', 3], ['plastic', 2]] },
  locker: { size: 'tiny', rolls: [0, 2], table: [['rope', 0.5], ['backpack', 0.3], ['cloth', 2], ['snack', 2], ['water', 1], ['umbrella', 1]] },
  desk: { size: 'tiny', rolls: [0, 2], table: [['notebook', 0.5], ['tape', 0.5], ['battery', 2], ['snack', 1], ['plastic', 1], ['lighter', 1]] },
  podium: { size: 'tiny', rolls: [0, 2], table: [['notebook', 1], ['battery', 1], ['snack', 1], ['plastic', 1]] },
  medcab: { size: 'small', rolls: [1, 3], table: [['bandage', 3], ['antiseptic', 2], ['coldmed', 1], ['digestive', 1], ['firstaid', 1]] },
  cabinet: { size: 'tiny', rolls: [1, 2], table: [['tape', 1], ['radio_broken', 0.5], ['plastic', 2], ['battery', 1], ['scrap', 1]] },
  axerack: { size: 'small', fixed: [['fireaxe', 1]] },
  seedbox: { size: 'small', rolls: [1, 3], table: [['seed', 3], ['potato', 2]] },
  clothbox: { size: 'small', rolls: [1, 3], table: [['cloth', 4], ['hotpack', 1]] },
  rental: { size: 'small', fixed: [['fishkit', 2]] },
  lostbox: { size: 'small', rolls: [1, 3], table: [['cloth', 2], ['umbrella', 1], ['backpack', 1], ['battery', 1], ['radio_broken', 1], ['hotpack', 1]] },
  woodrack: { size: 'small', fixed: [['wood', 4]] },
  glovebox: { size: 'tiny', rolls: [1, 2], table: [['battery', 2], ['lighter', 1], ['tape', 1], ['radio_broken', 1], ['rope', 1], ['coffee', 1]] },
  washcab: { size: 'tiny', rolls: [0, 2], table: [['bandage', 1], ['cloth', 2], ['antiseptic', 1], ['bottle', 1]] },
  janitor: { size: 'small', rolls: [1, 3], table: [['rope', 2], ['tape', 2], ['plastic', 2], ['bottle', 1], ['cloth', 1]] },
  busrack: { size: 'small', rolls: [1, 3], table: [['backpack', 0.6], ['cloth', 2], ['snack', 2], ['water', 2], ['umbrella', 1], ['radio_broken', 0.5]] },
  toybox: { size: 'small', rolls: [1, 2], table: [['battery', 2], ['snack', 1], ['chocolate', 1], ['notebook', 1]] },
  ramenbox: { size: 'small', rolls: [1, 3], table: [['ramen', 3], ['cupramen', 2], ['snack', 1]] },
  futon: { size: 'small', rolls: [1, 2], table: [['cloth', 3], ['hotpack', 1]] },
  jarin: { size: 'small', rolls: [0, 2], table: [['rice', 3], ['potato', 1]] },
  backroom: { size: 'small', rolls: [1, 3], table: [['candle', 1], ['butane', 0.5], ['canned', 1], ['water', 1], ['cloth', 1], ['wood', 1]] },
  box: { size: 'small', rolls: [0, 2], table: [['cloth', 2], ['snack', 1], ['battery', 1], ['tape', 1], ['plastic', 2], ['hotpack', 1]] },
  showcase: { size: 'small', rolls: [0, 2], table: [['snack', 2], ['chocolate', 1], ['spoiled', 3]] },
};
// 건물 → 방 종류
function roomTypeOf(b) {
  if (b.roomType === 'house2') return 'house1f';
  if (b.roomType && ROOM_TYPES[b.roomType]) return b.roomType;
  if (b.roomType === 'aptslab') return 'aptlobby';
  if (stairBuilding(b)) return 'stairhall';
  const k = lootKind(b);
  if (k === 'home') return HOME_VARIANTS[(Math.floor(b.x * 7 + b.y * 13)) % HOME_VARIANTS.length]; // 집마다 다른 구조
  return { conv: 'store', gas: 'store', shop: 'shop', pharmacy: 'pharmacy', hardware: 'hardware', mart: 'mart', school: 'school', church: 'church',
    office: 'office', tower: 'office', hospital: 'hospital', bank: 'bank', police: 'police', post: 'post', bakery: 'bakery', center: 'center', cafe: 'cafe', restaurant: 'restaurant', firestation: 'firestation', industrial: 'factory', factory: 'factory', greenhouse: 'greenhouse',
    campoffice: 'campoffice', camper: 'camper', restroom: 'restroom', bus: 'bus', kiosk: 'shop' }[k] || 'home';
}

const HOME_VARIANTS = ['home', 'homeB', 'homeC', 'homeD'];
// 층마다 계단실을 두는 건물: 빌라·아파트·오피스 빌딩 (3층 이상)
function stairBuilding(b) { return b.roomType === 'villa' || ((b.kind === 'tower' || b.kind === 'apt') && (b.floors || 1) >= 3); }
const isHomeBuilding = b => b.roomType === 'villa' || b.kind === 'apt';
const isSlab = b => b.roomType === 'aptslab';
// 층 계단실 방 틀과 열쇠: 판상형 아파트는 1층 현관 · 위층 계단참, 라인(출입구)마다 따로
function hallType(b, f) { return isSlab(b) ? (f === 1 ? 'aptlobby' : 'apthall') : 'stairhall'; }
function hallKey(game, b, f) { const ln = (game.inside && game.inside.line) || 0; return isSlab(b) ? `${ln + 1}라인 ${f}층` : 'F' + f; }
const isHall = type => type === 'stairhall' || type === 'aptlobby' || type === 'apthall';
// 쇠파이프·망치로 딴 문 (건물마다 기억한다)
function pried(b, key) { return !!(b.interior && b.interior.pried && b.interior.pried.includes(key)); }
// 이 층의 세 집(또는 사무실). 건물·층마다 다르게, 늘 같게
function floorUnits(game, b, f) {
  const bi = game.map.buildings.indexOf(b), H = (s) => hash2(bi * 37 + f, s, 4242);
  if (isSlab(b)) { // 한 층에 두 집 (라인마다 호수가 다르다): 대부분 잠겼다
    const ln = (game.inside && game.inside.line) || 0, Hl = (s) => hash2(bi * 37 + f * 3 + ln, s, 4343);
    return [0, 1].map(s => { const no = ln * 2 + s + 1; return { key: `${b.aptNo || 101}동 ${f}0${no}호`, short: `${f}0${no}호`, type: 'aptunit', locked: Hl(s + 10) < 0.72 }; });
  }
  if (isHomeBuilding(b)) {
    const pool = ['home', 'homeB', 'homeC', 'homeD', 'oneroom', 'homeB'];
    const u = [0, 1, 2].map(s => ({ key: `${f}0${s + 1}호`, type: pool[Math.floor(H(s) * pool.length)], locked: H(s + 10) < 0.3 }));
    if (f === 1 && b.roomType === 'villa') u[2] = { key: 'B01호', type: 'banjiha', locked: H(20) < 0.3 };
    if (u.every(x => x.locked)) u[0].locked = false;
    return u;
  }
  const u = [0, 1].map(s => ({ key: `${f}층 사무실 ${'AB'[s]}`, type: H(s) < 0.5 ? 'office' : 'officeB', locked: H(s + 10) < 0.25 }));
  u.push({ key: `${f}층 기계실`, type: 'office', locked: true });
  if (u.every(x => x.locked)) u[0].locked = false;
  return u;
}
// ---- 맵을 만들 때: 숲 속에 방 틀을 짓는다 ----
function addInteriorRooms(ctx) {
  const { rect, add, G } = ctx, rooms = {};
  const yc = { 1: ROOM_Y0, 2: ROOM_Y0, 3: ROOM_Y0 };
  for (const [type, T] of Object.entries(ROOM_TYPES)) {
    const col = T.col || 1, x0 = col === 2 ? ROOM_X2 : col === 3 ? ROOM_X3 : ROOM_X;
    let y = yc[col]; // 옆 줄의 넓은 방(마트)과 겹치면 아래로 비킨다
    while (Object.values(rooms).some(r => x0 - 1 < r.x1 + 1 && r.x0 - 1 < x0 + T.w + 1 && y - 1.2 < r.y1 + 2.4 && r.y0 - 1.2 < y + T.h + 2.4)) y += 1;
    const y0 = y, x1 = x0 + T.w, y1 = y0 + T.h, dx = x0 + T.w / 2;
    rect(x0 - 2, y0 - 2.6, T.w + 4, T.h + 3.4, G[T.floor], g => g === G.FOREST); // 벽 밑·바깥 둘레까지 바닥으로: 숲 가장자리 풀숲이 방 안으로 번지지 않게
    rect(x0, y0, T.w, T.h, G[T.floor]);
    if (!T.noDoor) rect(dx - 1, y1, 2, 2, G[T.floor]); // 문간
    const wall = (x, yy, w, h, hgt) => add({ kind: 'labwall', x, y: yy, w, h, hgt: hgt || 3, solid: true, room: type, wallTone: T.floor });
    wall(x0 - 1, y0 - 1.2, T.w + 2, 1.2, 3); wall(x0 - 1, y0, 1, T.h + 1); wall(x1, y0, 1, T.h + 1);
    if (T.noDoor) wall(x0, y1, T.w, 0.6, 1.6); else { wall(x0, y1, T.w / 2 - 1, 0.6, 1.6); wall(dx + 1, y1, T.w / 2 - 1, 0.6, 1.6); }
    for (const [wx, wy, ww, wh] of T.walls || []) wall(x0 + wx, y0 + wy, ww, wh, T.wallH || 2.2).inner = true; // 방을 나누는 벽
    const room = { type, x0, y0, x1, y1, door: T.noDoor ? { x: x0 + T.arrive[0], y: y0 + T.arrive[1] } : { x: dx, y: y1 - 0.6 }, furn: [], links: [], name: T.name, noDoor: !!T.noDoor };
    for (const L of T.links || []) { // 계단·호수 문: E로 다른 칸으로
      const flat = L.kind === 'steps';
      room.links.push(add({ kind: L.kind, x: x0 + L.x, y: y0 + L.y, w: L.w, h: L.h, hgt: flat ? 0.05 : 2.2, solid: !flat, room: type, act: 'roomlink', link: L, actLabel: L.label || '들어가기', iy: flat ? y0 + L.y + L.h * 0.5 : y0 + L.y + L.h + 0.7, landings: [] }));
    }
    for (const P of T.props || []) add({ ...P, x: x0 + P.x, y: y0 + P.y, iy: P.iy != null ? y0 + P.iy : undefined, room: type, color: '#6a6a66' });
    T.furn.forEach(([key, label, fx, fy, w, h, hgt, flags], i) => {
      const p = add({ kind: 'furn', furn: key, x: x0 + fx, y: y0 + fy, w, h, hgt, solid: true, label, color: FURN_COLOR[key] || '#6a5e50', room: type, fi: i,
        searchable: flags.includes('s'), fac: flags.includes('fac'), size: (FURN_LOOT[key] || { size: 'small' }).size });
      const bm = /b(\d)/.exec(flags); if (bm) { p.breakable = +bm[1]; p.hp = 2; }
      room.furn.push(p);
    });
    if (HOME_LIKE.has(type)) for (let i = 0; i < DECO_SLOTS; i++) { // 덧놓을 살림 자리 (68_households.js)
      const fi = room.furn.length;
      room.furn.push(add({ kind: 'furn', furn: 'box', x: x0 + 1, y: y0 + 1, w: 1, h: 0.7, hgt: 0.8, solid: true, label: '상자', color: '#9a8060', room: type, fi, deco: i + 1, gone: true, searchable: true, size: 'small' }));
    }
    if (!T.noDoor) add({ kind: 'roomexit', x: dx - 1, y: y1 + 0.4, w: 2, h: 0.6, hgt: 0.1, solid: false, room: type, act: 'roomexit', actLabel: '밖으로 나가기', iy: y1 - 0.3 });
    rooms[type] = room;
    yc[col] = y1 + 2 + 3.2;
  }
  return rooms;
}
const FURN_COLOR = { toybox: '#c07050', toilet: '#d0d4d0', mailbox: '#7a7e80', ramenbox: '#a08050', futon: '#8a7a9a', jarin: '#5a3a2a', stove: '#3a3430', rack: '#9a9a94', fridge: '#8a9498', drinkfridge: '#7a9aa8', cupboard: '#7a6248', sink: '#9aa0a0', wardrobe: '#6a5038', drawer: '#7a5e44', bath: '#a0a8a8', table: '#8a6a48', bedf: '#7a7a8a',
  sofa: '#6a5a6a', chair: '#7a6040', shelf: '#8a8070', counter: '#7a6a5a', backroom: '#6a6050', box: '#9a8060', medcab: '#c0c4c0', toolbox: '#9a4a3a', crate: '#8a7048', pallet: '#9a7a50',
  locker: '#5a6a7a', desk: '#8a7050', podium: '#7a6040', cabinet: '#6a7078', seedbox: '#7a6a40', clothbox: '#7a8a6a', pew: '#6a4a30', altar: '#8a7a60', machine: '#5a5e60', truck: '#a04a3a', axerack: '#b05040', hose: '#8a4a3a', cart: '#8a8a86', bed: '#6a5a40',
  rental: '#4a7a8a', lostbox: '#8a7a5a', woodrack: '#7a5a3a', bunk: '#6a6a7a', glovebox: '#4a4a48', washcab: '#a0a8a8', janitor: '#6a7a6a', stallw: '#9a9a94', busrack: '#5a5a58', seat: '#4a5a7a' };

// 처음 들어갈 때 한마디 (방 구조마다)
const ROOM_ENTER = {
  aptunit: ['현관에 신발이 가지런하다. 어느 집이나 구조가 똑같다.', '베란다 너머로 옆 동이 보인다. 불 켜진 창은 하나도 없다.', '달력에 동그라미. 그날 무슨 약속이 있었을까.'],
  aptlobby: ['우편함마다 고지서가 삐져나와 있다.', '엘리베이터 버튼에 불이 꺼져 있다. 계단으로 가야겠다.'],
  apthall: ['계단실 창으로 단지가 내려다보인다.', '층마다 현관문 앞에 택배가 쌓여 있다.'],
  oneroom: ['원룸. 문 앞에 택배 상자가 탑처럼 쌓여 있다.', '혼자 살던 방이다. 나처럼.'],
  banjiha: ['반지하. 곰팡이 냄새가 코를 찌른다.', '창밖으로 사람 발 대신 잡초가 지나간다.'],
  rooftop: ['옥탑방. 문틈으로 바람이 샌다.', '여기선 남산 타워가 잘 보였겠다.'],
  oldhouse: ['연탄 냄새가 아직 배어 있다. 오래 산 집이다.', '벽에 손주 사진이 빼곡하다.'],
  home: ['실례합니다… 아무도 없겠지만.', '식탁에 수저가 두 벌. 밥 먹다 말았구나.', '현관에 신발이 가지런하다. 나갈 생각이 없었던 것처럼.'],
};

// ---- 들어가기·나오기 ----
// 빌라 호수: 몇 집은 잠겨 있다 (건물마다 다르게, 늘 같게)
function villaUnits(game, b) {
  const i = game.map.buildings.indexOf(b), T = ['oneroom', 'home', 'oneroom', 'home'];
  const u = [{ key: 'B01호', type: 'banjiha' }, { key: '101호', type: T[i % 4] }, { key: '102호', type: T[(i + 1) % 4] }, { key: '201호', type: T[(i + 2) % 4] }, { key: '202호', type: T[(i + 3) % 4] }, { key: '옥탑', type: 'rooftop' }];
  u[i % 2 ? 2 : 4].locked = true; if (i % 3 === 0) u[0].locked = true; // 잠긴 집: 문 너머는 상상에 맡긴다
  return u;
}
// 이 문이 이 건물에서 어디로 가는지
function linkTarget(game, b, L) {
  if (L.to === '@back') return { back: true };
  const S = game.inside;
  if (L.hall) { // 층 계단실의 문·계단 (방이 바뀌는 순간에도 링크 자체로 판단한다)
    const f = (S && S.floor) || 1, top = b.floors || 3;
    if (L.up) return f < top ? { type: hallType(b, f + 1), key: hallKey(game, b, f + 1), floor: f + 1, name: `${f + 1}층` } : { roof: true, name: '옥상' };
    const u = floorUnits(game, b, f)[L.slot]; return u ? { type: u.type, key: u.key, locked: u.locked && !pried(b, u.key), name: u.short || u.key } : { locked: true, name: '문' };
  }
  if (L.slot != null) { const u = villaUnits(game, b)[L.slot]; return { type: u.type, key: u.key, locked: u.locked && !pried(b, u.key), name: u.key }; }
  return ROOM_TYPES[L.to] ? { type: L.to, key: L.to, name: ROOM_TYPES[L.to].name } : { locked: true, name: L.label || '문' };
}
function linkLabel(game, L) {
  const S = game.inside; if (!S) return L.label || '들어가기';
  const t = linkTarget(game, S.b, L);
  if (t.back) return L.label;
  if (t.locked) return game.shutterTool() && !L.up ? `${t.name} 잠김 · 비틀어 열기` : `${t.name} (잠겨 있다)`;
  if (L.hall) return L.up ? (t.roof ? '옥상으로 올라가기' : `${t.name}으로 올라가기`) : `${t.name} 들어가기`;
  return L.slot === 5 ? '옥상 옥탑방으로' : L.slot != null ? `${t.name} 들어가기` : L.label;
}
function roomKeysOf(game, b) {
  if (b.roomType === 'house2') return ['house1f', 'house2f'];
  if (stairBuilding(b)) { const k = [], S0 = game.inside, keep = S0 && S0.line; for (const ln of isSlab(b) ? [0, 1] : [0]) { if (S0) S0.line = ln; for (let f = 1; f <= (b.floors || 3); f++) { k.push(hallKey(game, b, f)); for (const u of floorUnits(game, b, f)) if (!u.locked || pried(b, u.key)) k.push(u.key); } } if (S0) S0.line = keep; return k; }
  return [roomTypeOf(b)];
}

// 칸마다 가구 안 물건·부순 가구를 따로 기억한다
function interiorOf(game, b, key, type) {
  if (!b.interior || b.interior.f) b.interior = { rooms: {} }; // 옛 형식은 버린다
  key = key || roomTypeOf(b); type = type || roomTypeOf(b);
  const R = b.interior.rooms;
  if (R[key]) return R[key];
  const room = game.map.rooms[type], bi = game.map.buildings.indexOf(b), salt = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const H = householdOf(game, b, key, type);
  const f = room.furn.map((p, i) => {
    let fk = p.furn;
    if (p.deco) { const D = H && H.deco[p.deco - 1]; if (!D) return null; fk = D[0]; }
    else if (!p.searchable) return null;
    const seed = (game.map.seed * 31 + bi * 977 + i * 131 + salt) >>> 0;
    let spec = p.fac ? { rolls: [1, 3], table: LOOT[lootKind(b)].table } : FURN_LOOT[fk];
    if (H && H.extra[fk] && spec.table) spec = { ...spec, table: spec.table.concat(H.extra[fk]) }; // 살던 사람 몫
    if (spec.fixed) return { loot: spec.fixed.map(([id, n]) => ({ id, n })), searched: false }; // 늘 그 자리에 있는 물건
    return { loot: rollLoot(spec, b.state, seed), searched: false };
  });
  if (b.first) { const i = f.findIndex(Boolean); if (i >= 0) f[i].loot.unshift({ id: 'wood', n: 6 }, { id: 'scrap', n: 2 }); } // 첫 집: 작업대·모닥불 몫 (튜토리얼)
  return (R[key] = { f, broken: [] });
}

// 방 틀에 이 칸의 상태를 싣고 들어선다
function loadRoom(game, b, type, key, at) {
  const room = game.map.rooms[type], I = interiorOf(game, b, key, type), p = game.player;
  const H = applyHousehold(game, b, key, type, I);
  room.furn.forEach((q, i) => {
    q.loot = I.f[i] ? I.f[i].loot : null; q.searched = I.f[i] ? I.f[i].searched : false;
    const broken = !!I.broken[i];
    if (q.breakable) { q.gone = broken; q.hp = 2; setCollision(game.map, q.x, q.y, q.w, q.h, broken ? 0 : 1, true); }
    if (q.deco && !q.gone && !I.f[i]) { q.gone = true; setCollision(game.map, q.x, q.y, q.w, q.h, 0, true); } // 옛 저장: 이 자리에 물건 기록이 없다
  });
  const S = game.inside; S.room = room; S.key = key; S.type = type;
  roomObjCollision(game); claimRoomDrops(game);
  const pos = at || room.door;
  p.x = pos.x; p.y = pos.y; p.dir = at ? 'south' : 'north';
  game.cam.x = (room.x0 + room.x1) / 2; game.cam.y = (room.y0 + room.y1) / 2 - 0.6; game.fade = 0.9;
  game.ui.open = null; game.search = null; buildClose(game);
  b.visitedRooms = b.visitedRooms || {};
  if (!b.visitedRooms[key]) {
    b.visitedRooms[key] = true;
    const first = ROOM_ENTER[type], bi = game.map.buildings.indexOf(b);
    const line = b.state === 'looted' && !S.stack.length ? '엉망이다. 사람이 뒤진 게 아니다. 이빨 자국.' : b.state === 'flooded' && !S.stack.length ? '물 비린내가 난다. 바닥이 질척하다.' : b.state === 'opened' ? '셔터 안은 시간이 멈춘 것 같다.' : H && !b.first ? H.line : first ? first[(bi + key.length) % first.length] : null;
    if (line) game.say(line);
    if (H && !b.first) game.toast(/호$/.test(key) ? `${key} · ${H.name}` : H.name);
  }
}

function enterBuilding(game, b, door) {
  const type = roomTypeOf(b); if (!game.map.rooms[type]) return;
  const dx = b.doors ? b.x + b.w * b.doors[door || 0] : b.x + b.w / 2;
  game.inside = { b, room: null, key: null, type: null, stack: [], out: { x: dx, y: b.y + b.d + 0.6 }, line: door || 0 }; game.stairLook = 0;
  game.inside.floor = 1;
  loadRoom(game, b, type, isHall(type) ? hallKey(game, b, 1) : type);
  if (type === 'stairhall') game.toast(`1층 계단실 · ${b.floors || 3}층 건물`);
  if (type === 'aptlobby') game.toast(`하나아파트 ${b.aptNo || 101}동 ${(door || 0) * 2 + 1}·${(door || 0) * 2 + 2}호 라인 · ${b.floors}층`);
  SND.play('open');
  game.showHint('inside');
}

// 계단·호수 문
function useRoomLink(game, prop) {
  const S = game.inside; if (!S) return;
  const t = linkTarget(game, S.b, prop.link);
  if (t.back) return leaveRoom(game);
  if (t.roof) return roofStart(game);
  if (t.locked && !prop.link.up && game.shutterTool()) { // 쇠파이프·망치로 문틈을 비틀어 연다: 시간이 걸리고 소리가 난다
    game.search = { target: { type: 'pry', o: prop, x: prop.x + prop.w / 2, y: prop.iy, key: t.key, name: t.name }, t: 0, dur: game.shutterTool() === 'hammer' ? 2.2 : 3.2, label: '문 비트는 중' };
    SND.play('rattle'); return;
  }
  if (t.locked) { if (!game.saidPry) { game.saidPry = true; game.toast('쇠파이프나 망치가 있으면 잠긴 문을 비틀어 열 수 있다. 공사 자재 더미(철길 건널목 옆)나 공구함을 뒤져 보자.'); } SND.play('boop'); game.say(prop.link.up ? '옥상 문이 잠겼다.' : ['잠겼다. 문 너머가 조용하다.', '잠겼다. 문 앞에 신문이 누렇게 쌓여 있다.'][(prop.link.slot || 0) % 2]); return; }
  syncInterior(game);
  S.stack.push({ type: S.type, key: S.key, floor: S.floor, x: game.player.x, y: prop.iy + 0.3 });
  if (t.floor) S.floor = t.floor;
  loadRoom(game, S.b, t.type, t.key, isHall(t.type) ? hallArrive(game.map.rooms[t.type]) : undefined);
  if (isHall(t.type)) game.toast(`${t.floor}층`);
  SND.play(prop.kind === 'steps' ? 'step' : 'open', { surface: 'stair' });
}
// 계단으로 올라오면 계단 바로 아래에 선다
function hallArrive(room) { const L = room.links.find(q => q.link.up); return L ? { x: L.x + L.w / 2, y: L.y + L.h + 0.6 } : { x: room.x0 + 9.4, y: room.y0 + 2.2 }; }
// 쇠파이프로 딴 문: 이 건물에서 늘 열려 있다
function pryDone(game, t) {
  const b = game.inside && game.inside.b; if (!b) return;
  b.interior = b.interior || { rooms: {} }; (b.interior.pried || (b.interior.pried = [])).push(t.key);
  const tool = game.bag.slots.find(s => s && s.id === game.shutterTool()); wearTool(game, tool);
  game.noise(game.player.x, game.player.y, 25); SND.play('slam'); game.shake = Math.max(game.shake || 0, 0.25);
  game.say(['…철컥. 문틀이 휘었다. 미안합니다.', '열렸다. 문고리가 덜렁거린다.', '빠각. 들어가도… 되겠지.'][(t.key.length + (game.day || 0)) % 3]);
}
// 아래 문으로 나가거나 계단을 내려가면 한 칸 뒤로, 맨 처음 칸이면 밖으로
function leaveRoom(game) {
  const S = game.inside; if (!S) return;
  if (!S.stack.length) return exitBuilding(game);
  syncInterior(game);
  const back = S.stack.pop();
  if (back.floor) S.floor = back.floor;
  loadRoom(game, S.b, back.type, back.key, { x: back.x, y: back.y });
  if (isHall(back.type) && isHall(S.type)) game.toast(`${S.floor}층`);
  SND.play('open');
}

function syncInterior(game) {
  const S = game.inside; if (!S || !S.room) return;
  const I = interiorOf(game, S.b, S.key, S.type);
  S.room.furn.forEach((q, i) => { if (I.f[i]) { I.f[i].loot = q.loot; I.f[i].searched = !!q.searched; } });
  const R = S.b.interior.rooms;
  S.b.searched = roomKeysOf(game, S.b).every(k => R[k] && R[k].f.every(x => !x || x.searched));
}

function exitBuilding(game) {
  const S = game.inside; if (!S) return;
  syncInterior(game);
  const p = game.player; p.x = S.out.x; p.y = S.out.y; p.dir = 'south';
  if (p.collides(game.map, p.x, p.y)) { const f = p.nearestFree(game.map, p.x, p.y); if (f) { p.x = f[0]; p.y = f[1]; } } // 문 앞이 막혀 있으면 바로 옆 빈 바닥으로
  game.cam.x = p.x; game.cam.y = p.y - 0.9; game.fade = 0.9;
  game.inside = null; game.ui.open = null; game.search = null;
  SND.play('open');
  // 문 앞에 들개가 기다리고 있었다면
  const near = game.animals.list.find(a => a.kind === 'pack' && !a.gone && Math.hypot(a.x - p.x, a.y - p.y) < 10);
  if (near) game.say('…밖에 뭔가 있다.');
}

// 옥상 (2026-12-11): 맨 위층 계단 → 옥상에서 동네를 내려다본다. 카메라가 건물의 실제 자리로 가서 크게 물러난다
const ROOF_LINES = {
  day: ['바람이 세다. 저 멀리 하늘타워가 보인다. 저기서 깨어났지.', '지붕들이 끝없이 이어진다. 저 많은 집에 사람이 하나도 없다.', '빨래가 아직 널려 있다. 다섯 달째 마르는 중이다.', '높은 데 오니 숨이 트인다. 길이 한눈에 보인다.'],
  night: ['불 켜진 창이 하나도 없다. 도시가 통째로 잠들어 있다.', '별이 이렇게 많았나. 도시에 불이 꺼지니 보인다.', '어둠 속에 하늘타워 윤곽만 남았다.'],
};
function roofStart(game) {
  const S = game.inside; if (!S) return;
  const b = S.b, m = typeof ASSET_DATA !== 'undefined' && ASSET_DATA[b.sprite] ? ASSET_DATA[b.sprite].meta : null;
  const x = b.x + b.w / 2, y = b.y + b.d - (m ? m.h / CONFIG.ppm : 6) + 2.5;
  game.roofView = { b, x, y, t: 0 };
  game.cam.x = x; game.cam.y = y; game.fade = 0.9; game.search = null; SND.play('open');
  if (game.minimap && game.minimap.reveal) game.minimap.reveal(x, y, 110);
  const hr = game.hour(), night = hr >= 19 || hr < 6, L = night ? ROOF_LINES.night : ROOF_LINES.day;
  const packs = game.animals.list.filter(a => a.kind === 'pack' && !a.gone && Math.hypot(a.x - x, a.y - y) < 90);
  const dirName = a => { const dx = a.x - x, dy = a.y - y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '동쪽' : '서쪽') : (dy > 0 ? '남쪽' : '북쪽'); };
  game.say(packs.length && !night ? `들개 무리가 보인다: ${[...new Set(packs.map(dirName))].join(', ')}.` : L[(game.day + game.map.buildings.indexOf(b)) % L.length]);
  if (game.roofDay !== game.day) { game.roofDay = game.day; game.mind.add(3); }
}
function roofEnd(game) { if (!game.roofView) return; game.roofView = null; game.fade = 0.7; SND.play('step', { surface: 'stair' }); }

// 매 프레임: 문간으로 걸어 나가면 밖으로
function interiorUpdate(game, dt) {
  // 페이드는 안팎 모두에서 걷혀야 한다 (나간 뒤에도 0.9로 남아 화면이 어두워지던 버그)
  if (game.fade > 0 && !game.sleeping) game.fade = Math.max(0, game.fade - dt * 2.5);
  const S = game.inside; if (!S) { game.roofView = null; return; }
  if (game.roofView) { game.roofView.t += dt; if (game.roofView.t > 0.5 && game.player.moving) roofEnd(game); return; }
  if (!S.room.noDoor && game.player.y > S.room.y1 + 0.5) leaveRoom(game);
}

// 손에 든 도끼·망치로 부술 수 있는 가구 (나무가 나온다)
function swingAtFurniture(game, tool) {
  const S = game.inside; if (!S) return false;
  const p = game.player, f = DIR_VEC[p.dir] || [0, 1];
  let best = null, bd = 2.1;
  for (const q of S.room.furn) {
    if (!q.breakable || q.gone) continue;
    const cx = clamp(p.x, q.x, q.x + q.w), cy = clamp(p.y - 0.2, q.y, q.y + q.h), dx = cx - p.x, dy = cy - (p.y - 0.2), d = Math.hypot(dx, dy);
    if (d > bd || (d > 0.8 && (dx * f[0] + dy * f[1]) / d < -0.1)) continue;
    bd = d; best = q;
  }
  if (!best) return false;
  if (!tool || (!isAxe(tool) && tool.id !== 'hammer' && tool.id !== 'saw')) { SND.play('boop'); game.say(tool ? '이걸로는 흠집도 안 난다.' : '맨손으로는 무리다.'); if (!tool) game.toast('도끼나 망치를 손에 들면 부술 수 있다.'); return true; }
  best.hp -= toolPower(tool); SND.play('chop'); game.noise(S.out.x, S.out.y, 25); // 부수는 소리는 밖까지 들린다 game.shake = Math.max(game.shake || 0, 0.08);
  wearTool(game, tool);
  if (best.hp <= 0) {
    best.gone = true; setCollision(game.map, best.x, best.y, best.w, best.h, 0, true);
    interiorOf(game, S.b, S.key, S.type).broken[best.fi] = true;
    const wn = best.breakable + (tool.id === 'saw' ? 1 : 0); SND.play('timber'); giveOrDrop(game, 'wood', wn);
    game.toast(`${best.label}을(를) ${tool.id === 'saw' ? '썰었다' : '부쉈다'}. (나무 +${wn})`);
  }
  return true;
}

// 건물 안: 방 밖은 검게, 낮에도 조금 어둡게
function interiorDrawWorld(game, g, view) {
  const S = game.inside; if (!S || game.roofView) return;
  const r = S.room, P = view.P, x0 = (r.x0 - 1 - view.left) * P, y0 = (r.y0 - 1.2 - view.top) * P, x1 = (r.x1 + 1 - view.left) * P, y1 = (r.y1 + 0.6 - view.top) * P;
  g.fillStyle = '#060606';
  g.fillRect(0, 0, CONFIG.viewW, Math.max(0, y0 - P * 3)); g.fillRect(0, y1, CONFIG.viewW, CONFIG.viewH);
  g.fillRect(0, 0, Math.max(0, x0), CONFIG.viewH); g.fillRect(x1, 0, CONFIG.viewW, CONFIG.viewH);
  // 문간에 바깥 빛
  const dx = (r.door.x - view.left) * P, dy = y1;
  const grd = g.createLinearGradient(0, dy, 0, dy - P * 2.2); grd.addColorStop(0, 'rgba(230,220,190,0.18)'); grd.addColorStop(1, 'rgba(230,220,190,0)');
  g.fillStyle = grd; g.fillRect(dx - P, dy - P * 2.2, P * 2, P * 2.2);
}

// 저장: 건물 안에서 저장되면 문 앞으로
function interiorSavePos(game) { return game.inside ? [game.inside.out.x, game.inside.out.y] : null; }
