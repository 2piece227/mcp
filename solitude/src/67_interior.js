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
  mart: { w: 30, h: 14, floor: 'PLAZA', name: '대형마트 안', furn: [
    ['shelf', '진열대', 2, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 5.5, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 9, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 12.5, 3, 1.2, 6, 1.8, 'sfac'],
    ['shelf', '진열대', 16, 3, 1.2, 6, 1.8, 'sfac'], ['shelf', '진열대', 19.5, 3, 1.2, 6, 1.8, 'sfac'],
    ['fridge', '냉장 코너', 0.3, 0.2, 6, 0.9, 2, 's'], ['drinkfridge', '음료 냉장고', 7, 0.2, 5, 0.9, 2, 's'], ['backroom', '창고', 24, 0.2, 5.6, 2.4, 2.4, 'sfac'],
    ['counter', '계산대', 3, 11.6, 2.4, 1.1, 1, 's'], ['counter', '계산대', 8, 11.6, 2.4, 1.1, 1, 's'], ['cart', '카트 더미', 23, 10, 3, 1.4, 1, ''], ['pallet', '나무 팔레트', 24, 5, 1.6, 1.2, 0.4, 'b3'] ] },
  school: { w: 16, h: 10, floor: 'ALLEY', name: '학교 안', furn: [
    ['locker', '사물함', 0.3, 0.2, 3, 0.7, 2, 's'], ['locker', '사물함', 3.6, 0.2, 3, 0.7, 2, 's'], ['podium', '교탁', 11, 1.6, 1.6, 0.9, 1.1, 's'],
    ['medcab', '보건실 약장', 13.2, 0.2, 2.4, 0.7, 2, 's'], ['fridge', '급식실 냉장고', 13.6, 6.4, 2, 0.9, 2, 's'],
    ['desk', '책상', 2, 3.4, 1.2, 0.7, 0.8, 'b1'], ['desk', '책상', 4.4, 3.4, 1.2, 0.7, 0.8, 'b1'], ['desk', '책상', 6.8, 3.4, 1.2, 0.7, 0.8, 'b1'],
    ['desk', '책상', 2, 5.6, 1.2, 0.7, 0.8, 'b1'], ['desk', '책상', 4.4, 5.6, 1.2, 0.7, 0.8, 'b1'], ['desk', '책상', 6.8, 5.6, 1.2, 0.7, 0.8, 'b1'] ] },
  church: { w: 14, h: 10, floor: 'ALLEY', name: '예배당 안', furn: [
    ['pew', '장의자', 1.5, 4, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 8.5, 4, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 1.5, 6.2, 4, 0.7, 0.8, 'b2'], ['pew', '장의자', 8.5, 6.2, 4, 0.7, 0.8, 'b2'],
    ['altar', '강대상', 6, 0.8, 2, 1, 1.1, ''], ['backroom', '창고 선반', 0.3, 0.2, 2.2, 0.9, 2, 's'], ['clothbox', '나눔 옷 상자', 11.4, 0.4, 2, 1.2, 1, 's'], ['desk', '목사실 책상', 11.6, 8.2, 1.8, 0.9, 0.9, 's'] ] },
  office: { w: 14, h: 9, floor: 'PLAZA', name: '사무실 안', furn: [
    ['desk', '책상', 1, 2, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 4, 2, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 1, 5, 1.6, 0.9, 0.9, 's'], ['desk', '책상', 4, 5, 1.6, 0.9, 0.9, 's'],
    ['cabinet', '캐비닛', 9, 0.2, 2.4, 0.7, 2, 's'], ['fridge', '탕비실 냉장고', 12.2, 0.2, 1.4, 0.8, 2, 's'], ['sofa', '응접 소파', 9, 6.8, 3, 1, 0.8, 'b1'] ] },
  factory: { w: 20, h: 12, floor: 'ASPHALT', name: '공장 안', furn: [
    ['toolbox', '공구함', 0.3, 0.2, 1.6, 0.8, 1.1, 's'], ['toolbox', '공구함', 2.2, 0.2, 1.6, 0.8, 1.1, 's'], ['locker', '작업복 사물함', 16, 0.2, 3.6, 0.7, 2, 's'],
    ['crate', '자재 더미', 3, 4, 2.4, 1.6, 1.4, 's'], ['crate', '자재 더미', 8, 4, 2.4, 1.6, 1.4, 's'], ['crate', '자재 더미', 13, 4, 2.4, 1.6, 1.4, 's'],
    ['machine', '멈춘 기계', 5, 8, 4, 2, 1.8, ''], ['pallet', '나무 팔레트', 12, 8.5, 1.6, 1.2, 0.4, 'b3'], ['pallet', '나무 팔레트', 15, 8.5, 1.6, 1.2, 0.4, 'b3'] ] },
  firestation: { w: 16, h: 10, floor: 'ASPHALT', name: '소방서 안', furn: [
    ['truck', '멈춘 소방차', 1, 1.5, 7, 3.2, 2.2, ''], ['axerack', '도끼 걸이', 10.2, 0.2, 1.6, 0.5, 1.8, 's'], ['locker', '방화복 사물함', 12.2, 0.2, 3.4, 0.7, 2, 's'],
    ['medcab', '구급함', 13.6, 4, 2, 0.8, 1.6, 's'], ['fridge', '대기실 냉장고', 0.3, 7.6, 1.4, 0.9, 2, 's'], ['desk', '상황실 책상', 10, 6.5, 2.2, 1, 0.9, 's'], ['hose', '호스 릴', 3, 7.8, 1.6, 1, 1, ''] ] },
  campoffice: { col: 2, w: 10, h: 7, floor: 'ALLEY', name: '캠핑장 관리동 안', furn: [
    ['shelf', '매점 진열대', 1.2, 1.6, 1.2, 3.4, 1.6, 'sfac'], ['counter', '관리 데스크', 6.8, 4.4, 2.4, 1.1, 1, 's'], ['rental', '낚시 대여함', 8.2, 0.2, 1.5, 0.8, 1.4, 's'],
    ['lostbox', '분실물 상자', 4.2, 0.2, 1.6, 1, 1, 's'], ['woodrack', '장작 선반', 0.3, 5.4, 2.4, 1, 1.2, 's'], ['chair', '의자', 4.4, 3.6, 0.6, 0.6, 0.8, 'b1'] ] },
  camper: { col: 2, w: 8, h: 4, floor: 'ALLEY', name: '캠핑카 안', furn: [
    ['bunk', '침상', 0.3, 0.2, 2.6, 1.4, 0.7, ''], ['cupboard', '수납장', 3.2, 0.2, 1.8, 0.6, 1.4, 's'], ['fridge', '작은 냉장고', 5.3, 0.2, 0.9, 0.7, 1.4, 's'], ['glovebox', '운전석 서랍', 6.6, 0.2, 1.1, 0.8, 1, 's'] ] },
  restroom: { col: 2, w: 8, h: 6, floor: 'PLAZA', name: '공중화장실 안', furn: [
    ['washcab', '세면대 수납장', 0.3, 0.2, 2.4, 0.7, 1, 's'], ['janitor', '청소도구함', 6.4, 0.2, 1.3, 0.8, 1.8, 's'], ['stallw', '칸막이', 3.2, 0.2, 0.2, 2.6, 2, ''], ['stallw', '칸막이', 5.0, 0.2, 0.2, 2.6, 2, ''] ] },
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
  greenhouse: { w: 10, h: 6, floor: 'FIELD', name: '비닐하우스 안', furn: [
    ['seedbox', '씨앗 상자', 0.3, 0.2, 1.4, 0.9, 0.8, 's'], ['crate', '농기구 상자', 8.2, 0.2, 1.5, 1, 1, 's'], ['bed', '모종 틀', 2.6, 2, 5, 1, 0.5, 'b2'] ] },
};
// 가구 안 물건 (fac = 그 가게의 물건 표를 1~3번 뽑는다)
const FURN_LOOT = {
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
};
// 건물 → 방 종류
function roomTypeOf(b) {
  if (b.roomType === 'house2') return 'house1f';
  if (b.roomType === 'villa') return 'villahall';
  if (b.roomType && ROOM_TYPES[b.roomType]) return b.roomType;
  const k = lootKind(b);
  return { conv: 'store', gas: 'store', shop: 'shop', pharmacy: 'pharmacy', hardware: 'hardware', mart: 'mart', school: 'school', church: 'church',
    office: 'office', tower: 'office', firestation: 'firestation', industrial: 'factory', factory: 'factory', greenhouse: 'greenhouse',
    campoffice: 'campoffice', camper: 'camper', restroom: 'restroom', bus: 'bus', kiosk: 'shop' }[k] || 'home';
}

// ---- 맵을 만들 때: 숲 속에 방 틀을 짓는다 ----
function addInteriorRooms(ctx) {
  const { rect, add, G } = ctx, rooms = {};
  const yc = { 1: ROOM_Y0, 2: ROOM_Y0, 3: ROOM_Y0 };
  for (const [type, T] of Object.entries(ROOM_TYPES)) {
    const col = T.col || 1, y = yc[col];
    const x0 = col === 2 ? ROOM_X2 : col === 3 ? ROOM_X3 : ROOM_X, y0 = y, x1 = x0 + T.w, y1 = y0 + T.h, dx = x0 + T.w / 2;
    rect(x0, y0, T.w, T.h, G[T.floor]);
    if (!T.noDoor) rect(dx - 1, y1, 2, 2, G[T.floor]); // 문간
    const wall = (x, yy, w, h, hgt) => add({ kind: 'labwall', x, y: yy, w, h, hgt: hgt || 3, solid: true, room: type, wallTone: T.floor });
    wall(x0 - 1, y0 - 1.2, T.w + 2, 1.2, 3); wall(x0 - 1, y0, 1, T.h + 1); wall(x1, y0, 1, T.h + 1);
    if (T.noDoor) wall(x0, y1, T.w, 0.6, 1.6); else { wall(x0, y1, T.w / 2 - 1, 0.6, 1.6); wall(dx + 1, y1, T.w / 2 - 1, 0.6, 1.6); }
    for (const [wx, wy, ww, wh] of T.walls || []) wall(x0 + wx, y0 + wy, ww, wh, 2.2); // 방을 나누는 벽
    const room = { type, x0, y0, x1, y1, door: T.noDoor ? { x: x0 + T.arrive[0], y: y0 + T.arrive[1] } : { x: dx, y: y1 - 0.6 }, furn: [], links: [], name: T.name, noDoor: !!T.noDoor };
    for (const L of T.links || []) { // 계단·호수 문: E로 다른 칸으로
      const flat = L.kind === 'steps';
      room.links.push(add({ kind: L.kind, x: x0 + L.x, y: y0 + L.y, w: L.w, h: L.h, hgt: flat ? 0.05 : 2.2, solid: !flat, room: type, act: 'roomlink', link: L, actLabel: L.label || '들어가기', iy: flat ? y0 + L.y + L.h * 0.5 : y0 + L.y + L.h + 0.7, landings: [] }));
    }
    T.furn.forEach(([key, label, fx, fy, w, h, hgt, flags], i) => {
      const p = add({ kind: 'furn', furn: key, x: x0 + fx, y: y0 + fy, w, h, hgt, solid: true, label, color: FURN_COLOR[key] || '#6a5e50', room: type, fi: i,
        searchable: flags.includes('s'), fac: flags.includes('fac'), size: (FURN_LOOT[key] || { size: 'small' }).size });
      const bm = /b(\d)/.exec(flags); if (bm) { p.breakable = +bm[1]; p.hp = 2; }
      room.furn.push(p);
    });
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
  oneroom: ['원룸이다. 문 앞에 택배 상자가 그대로 쌓여 있었다.', '혼자 살던 방. 침대 위에 충전기만 덩그러니.'],
  banjiha: ['반지하. 곰팡이 냄새가 코를 찌른다.', '창밖으로 사람 발 대신 잡초가 보인다.'],
  rooftop: ['옥탑방. 문틈으로 바람이 샌다.', '여기서 보면 동네가 다 보였겠지.'],
  oldhouse: ['연탄 냄새가 아직 배어 있다. 오래 산 집이다.', '벽에 손주 사진이 가득하다.'],
  home: ['실례합니다… 아무도 없겠지만.', '식탁에 수저가 두 벌 놓여 있다.'],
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
  if (L.slot != null) { const u = villaUnits(game, b)[L.slot]; return { type: u.type, key: u.key, locked: u.locked, name: u.key }; }
  return { type: L.to, key: L.to, name: ROOM_TYPES[L.to].name };
}
function linkLabel(game, L) {
  const S = game.inside; if (!S) return L.label || '들어가기';
  const t = linkTarget(game, S.b, L);
  if (t.back) return L.label;
  if (t.locked) return `${t.name} (잠겨 있다)`;
  return L.slot === 5 ? '옥상 옥탑방으로' : L.slot != null ? `${t.name} 들어가기` : L.label;
}
function roomKeysOf(game, b) {
  if (b.roomType === 'house2') return ['house1f', 'house2f'];
  if (b.roomType === 'villa') return ['hall'].concat(villaUnits(game, b).filter(u => !u.locked).map(u => u.key));
  return [roomTypeOf(b)];
}

// 칸마다 가구 안 물건·부순 가구를 따로 기억한다
function interiorOf(game, b, key, type) {
  if (!b.interior || b.interior.f) b.interior = { rooms: {} }; // 옛 형식은 버린다
  key = key || roomTypeOf(b); type = type || roomTypeOf(b);
  const R = b.interior.rooms;
  if (R[key]) return R[key];
  const room = game.map.rooms[type], bi = game.map.buildings.indexOf(b), salt = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const f = room.furn.map((p, i) => {
    if (!p.searchable) return null;
    const seed = (game.map.seed * 31 + bi * 977 + i * 131 + salt) >>> 0;
    const spec = p.fac ? { rolls: [1, 3], table: LOOT[lootKind(b)].table } : FURN_LOOT[p.furn];
    if (spec.fixed) return { loot: spec.fixed.map(([id, n]) => ({ id, n })), searched: false }; // 늘 그 자리에 있는 물건
    return { loot: rollLoot(spec, b.state, seed), searched: false };
  });
  return (R[key] = { f, broken: [] });
}

// 방 틀에 이 칸의 상태를 싣고 들어선다
function loadRoom(game, b, type, key, at) {
  const room = game.map.rooms[type], I = interiorOf(game, b, key, type), p = game.player;
  room.furn.forEach((q, i) => {
    q.loot = I.f[i] ? I.f[i].loot : null; q.searched = I.f[i] ? I.f[i].searched : false;
    const broken = !!I.broken[i];
    if (q.breakable) { q.gone = broken; q.hp = 2; setCollision(game.map, q.x, q.y, q.w, q.h, broken ? 0 : 1); }
  });
  const S = game.inside; S.room = room; S.key = key; S.type = type;
  const pos = at || room.door;
  p.x = pos.x; p.y = pos.y; p.dir = at ? 'south' : 'north';
  game.cam.x = (room.x0 + room.x1) / 2; game.cam.y = (room.y0 + room.y1) / 2 - 0.6; game.fade = 0.9;
  game.ui.open = null; game.search = null; game.build = null;
  b.visitedRooms = b.visitedRooms || {};
  if (!b.visitedRooms[key]) {
    b.visitedRooms[key] = true;
    const first = ROOM_ENTER[type], bi = game.map.buildings.indexOf(b);
    const line = b.state === 'looted' && !S.stack.length ? '…누가 먼저 다녀갔다. 아니, 무언가가.' : b.state === 'flooded' && !S.stack.length ? '물 비린내가 난다. 바닥이 질척하다.' : b.state === 'opened' ? '셔터 안은 시간이 멈춘 것 같다.' : first ? first[(bi + key.length) % first.length] : null;
    if (line) game.say(line);
  }
}

function enterBuilding(game, b) {
  const type = roomTypeOf(b); if (!game.map.rooms[type]) return;
  game.inside = { b, room: null, key: null, type: null, stack: [], out: { x: b.x + b.w / 2, y: b.y + b.d + 0.6 } }; game.stairLook = 0;
  loadRoom(game, b, type, b.roomType === 'villa' ? 'hall' : type);
  SND.play('open');
  game.showHint('inside');
}

// 계단·호수 문
function useRoomLink(game, prop) {
  const S = game.inside; if (!S) return;
  const t = linkTarget(game, S.b, prop.link);
  if (t.back) return leaveRoom(game);
  if (t.locked) { SND.play('boop'); game.say(['잠겨 있다. 문 너머로 아무 소리도 없다.', '잠겨 있다. 문 앞에 신문이 쌓여 있다.'][prop.link.slot % 2]); return; }
  syncInterior(game);
  S.stack.push({ type: S.type, key: S.key, x: game.player.x, y: prop.iy + 0.3 });
  loadRoom(game, S.b, t.type, t.key);
  SND.play(prop.kind === 'steps' ? 'step' : 'open', { surface: 'stair' });
}
// 아래 문으로 나가거나 계단을 내려가면 한 칸 뒤로, 맨 처음 칸이면 밖으로
function leaveRoom(game) {
  const S = game.inside; if (!S) return;
  if (!S.stack.length) return exitBuilding(game);
  syncInterior(game);
  const back = S.stack.pop();
  loadRoom(game, S.b, back.type, back.key, { x: back.x, y: back.y });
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
  game.cam.x = p.x; game.cam.y = p.y - 0.9; game.fade = 0.9;
  game.inside = null; game.ui.open = null; game.search = null;
  SND.play('open');
  // 문 앞에 들개가 기다리고 있었다면
  const near = game.animals.list.find(a => a.kind === 'pack' && !a.gone && Math.hypot(a.x - p.x, a.y - p.y) < 10);
  if (near) game.say('…밖에 뭔가 있다.');
}

// 매 프레임: 문간으로 걸어 나가면 밖으로
function interiorUpdate(game, dt) {
  // 페이드는 안팎 모두에서 걷혀야 한다 (나간 뒤에도 0.9로 남아 화면이 어두워지던 버그)
  if (game.fade > 0 && !game.sleeping) game.fade = Math.max(0, game.fade - dt * 2.5);
  const S = game.inside; if (!S) return;
  if (!S.room.noDoor && game.player.y > S.room.y1 + 0.5) leaveRoom(game);
}

// 손에 든 도끼·망치로 부술 수 있는 가구 (나무가 나온다)
function swingAtFurniture(game, tool) {
  const S = game.inside; if (!S) return false;
  const p = game.player, f = DIR_VEC[p.dir] || [0, 1];
  let best = null, bd = 1.8;
  for (const q of S.room.furn) {
    if (!q.breakable || q.gone) continue;
    const cx = clamp(p.x, q.x, q.x + q.w), cy = clamp(p.y - 0.2, q.y, q.y + q.h), dx = cx - p.x, dy = cy - (p.y - 0.2), d = Math.hypot(dx, dy);
    if (d > bd || (d > 0.5 && (dx * f[0] + dy * f[1]) / d < 0.1)) continue;
    bd = d; best = q;
  }
  if (!best) return false;
  if (!tool || (!isAxe(tool) && tool.id !== 'hammer' && tool.id !== 'saw')) { SND.play('boop'); game.say(tool ? '이걸로는 부수기 어렵다.' : '맨손으로는 무리다. 도끼나 망치가 있으면…'); return true; }
  best.hp -= toolPower(tool); SND.play('chop'); game.noise(S.out.x, S.out.y, 25); // 부수는 소리는 밖까지 들린다 game.shake = Math.max(game.shake || 0, 0.08);
  wearTool(game, tool);
  if (best.hp <= 0) {
    best.gone = true; setCollision(game.map, best.x, best.y, best.w, best.h, 0);
    interiorOf(game, S.b, S.key, S.type).broken[best.fi] = true;
    const wn = best.breakable + (tool.id === 'saw' ? 1 : 0); SND.play('timber'); giveOrDrop(game, 'wood', wn);
    game.toast(`${best.label}을(를) ${tool.id === 'saw' ? '썰었다' : '부쉈다'}. (나무 +${wn})`);
  }
  return true;
}

// 건물 안: 방 밖은 검게, 낮에도 조금 어둡게
function interiorDrawWorld(game, g, view) {
  const S = game.inside; if (!S) return;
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
