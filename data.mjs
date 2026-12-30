export const resources = {
  gold: { name: '골드', unit: 'G' },
  energy: { name: '에너지', unit: 'E' },
  research: { name: '연구', unit: 'R' }
}

export const carrot = { price: 1, click: 1, sales: 1, exponent: 1e6 }
export const saleInterval = 5
export const fever = { start: 65, interval: 95, window: 18, duration: 20, income: 2 }
export const groups = { farm: '생산', sales: '판매', power: '발전', boost: '강화', lab: '연구' }

export const guides = {
  sales: '등굣길 첫 손님 도착! 판매 탭에서 교내 가판대를 사면 한 번에 더 많이 팔아요.',
  boost: '도구도 훈련을 시작했어요! 강화 탭에서 가진 시설의 도구를 개선하면 그 시설의 능력이 두 배가 돼요.',
  power: '햇살도 출근했어요. 발전 탭에서 태양광 발전소를 사면 온실을 지을 에너지가 쌓여요.',
  lab: '연구부의 첫 논문 주제는 당근! 연구 탭에서 생산량과 판매 단가 중 먼저 늘릴 쪽을 골라 보세요.'
}

// goal은 누적 매출이다. 구매에 사용해도 해금 상태를 유지한다.
export const items = [
  { id: 'field', group: 'farm', name: '당근밭', goal: 1, cost: { gold: 40 }, growth: 1.48,
    production: 1.5, art: 0, hint: '밭을 돌볼 일손이 필요해요.', description: '일꾼이 당근을 자동으로 재배합니다.' },
  { id: 'stand', group: 'sales', name: '교내 가판대', goal: 40, cost: { gold: 55 }, growth: 1.62,
    sales: 3, art: 1, hint: '등굣길에 손님이 몰려요.', description: '쌓아 둔 당근도 등교 시간에 함께 팝니다.' },
  { id: 'hoe', group: 'boost', name: '튼튼한 호미', goal: 105, cost: { gold: 95 },
    target: 'field', factor: 2, hint: '흙이 생각보다 단단하네요.', description: '모든 당근밭의 생산량이 2배가 됩니다.' },
  { id: 'bike', group: 'sales', name: '자전거 배달', goal: 210, cost: { gold: 180 }, growth: 1.65,
    sales: 9, art: 2, hint: '교문 밖에서도 주문이 와요.', description: '이웃 마을까지 배달 구역을 넓힙니다.' },
  { id: 'sun', group: 'power', name: '태양광 발전소', goal: 340, cost: { gold: 220 }, growth: 2,
    energy: 1, art: 3, hint: '빈터에 햇살이 가득해요.', description: '설비 투자에 쓸 에너지를 모읍니다. 유지비는 없어요.' },
  { id: 'shelf', group: 'boost', name: '진열대 확장', goal: 440, cost: { gold: 280 },
    target: 'stand', factor: 2, hint: '가판대가 비좁아 보여요.', description: '교내 가판대의 판매 능력이 2배가 됩니다.' },
  { id: 'house', group: 'farm', name: '유리 온실', goal: 670, cost: { gold: 420, energy: 35 }, growth: 1.6,
    production: 14, art: 4, hint: '계절에 상관없이 키울 수 있을까요?', description: '에너지는 건설할 때 한 번만 씁니다.' },
  { id: 'seed', group: 'lab', name: '품종 개량', goal: 900, cost: { research: 50 },
    productionFactor: 1.5, hint: '연구 노트가 도착했어요.', description: '모든 자동 생산량이 50% 늘어납니다. 다른 연구도 이어서 할 수 있어요.' },
  { id: 'brand', group: 'lab', name: '학원 인증제', goal: 900, cost: { research: 50 },
    priceFactor: 1.5, description: '모든 당근의 판매 단가가 50% 오릅니다. 다른 연구도 이어서 할 수 있어요.' },
  { id: 'lamp', group: 'boost', name: '온실 조명', goal: 1600, cost: { gold: 850, energy: 80 },
    target: 'house', factor: 2, hint: '해가 진 후에도 당근이 자란다면?', description: '유리 온실의 생산량이 2배가 됩니다.' },
  { id: 'bag', group: 'boost', name: '대형 짐받이', goal: 3200, cost: { gold: 1750 },
    target: 'bike', factor: 2, hint: '배달 가방이 터질 것 같아요.', description: '자전거 배달의 판매 능력이 2배가 됩니다.' },
  { id: 'mirror', group: 'boost', name: '집광 반사판', goal: 7500, cost: { gold: 3500, energy: 150 },
    target: 'sun', factor: 2, hint: '햇빛 한 줄기도 귀해요.', description: '태양광 발전소의 에너지 생산량이 2배가 됩니다.' },
  // 2단계 연구 4종 (남는 연구 R 해소 · 원하는 순서로 선택 가능)
  { id: 'rest', group: 'lab', name: '효율적 휴식 표준화', goal: 18000, cost: { research: 120 },
    productionFactor: 1.4, hint: '쉬는 시간도 연구 대상일까요?', description: '히시 미라클의 제안으로 휴식 시간을 늘렸더니 모든 자동 생산량이 40% 올랐습니다.' },
  { id: 'straight', group: 'lab', name: '직선 물류 동선학', goal: 35000, cost: { research: 180 },
    salesFactor: 1.5, hint: '커브를 없애면 더 빨리 팔릴까요?', description: '칼스톤 라이트 오의 직선 철학으로 모든 판매 능력이 50% 늘어납니다.' },
  { id: 'parfait', group: 'lab', name: '당근 스위츠 레시피', goal: 80000, cost: { research: 260 },
    priceFactor: 1.6, hint: '당근이 디저트로 변신한다는 소문이…', description: '메지로 맥퀸의 품평을 거친 디저트 당근으로 모든 당근의 판매 단가가 60% 오릅니다.' },
  { id: 'overclock', group: 'lab', name: '타키온 에너지 증폭식', goal: 180000, cost: { research: 350 },
    energyFactor: 2, researchBonus: 1, hint: '남는 에너지를 연구 노트에 쏟아볼까요?', description: '모든 에너지 생산량이 2배가 되고, 연구 진행 속도가 초당 +1R 늘어납니다.' }
]
export const study = { goal: 900, rate: 0.5 }

export const news = [
  [0, '학원 재정난에 운동장 일부를 당근밭으로 개방… 첫 수확을 기다리는 중'],
  [1, '첫 매출 발생! 회계부, 장부의 첫 줄에 금빛 테두리를 그려'],
  [40, '등굣길 당근 판매 허가… 교문 앞 노점 신청 접수 시작'],
  [105, '원예부 “호미 하나만 바꿔도 허리가 달라져요”'],
  [210, '이웃 마을에서 배달 문의 쇄도… 자전거부 긴급 소집'],
  [340, '과학부가 발견한 학원의 숨은 자산, 바로 남향 공터'],
  [670, '겨울에도 당근을! 유리 온실 설계도 공개'],
  [900, '연구부 활동 시작… 첫 주제는 당근의 맛인가, 이름값인가'],
  [3200, '배달 수요 급증에 교내 자전거 도로 확장 논의'],
  [7500, '학원장 “부채 장부보다 당근 장부가 더 두꺼워졌다”']
].map(([goal, title]) => ({ goal, title }))

// 실제 구매·보유 수·상태를 확인한 뒤 발행하는 기명 사건 기사 (미등장 캐릭터 기명 금지)
export const eventNews = [
  { id: 'N07-02', title: '스페셜 위크, 아침 당번보다 먼저 당근밭 출근 “첫 줄부터 수확할게요!”',
    when: s => s.owned.field >= 1 },
  { id: 'N07-03', title: '하루 우라라 “당근 상자가 내 키보다 높아졌어!” — 판매 창구 증설 시급',
    when: (s, r) => s.owned.field >= 2 && r.production > r.sales },
  { id: 'N07-04', title: '교문 앞 당근 노점 개업! 골드 쉽 “메뉴판 뒷면에도 당근만 적혀 있다!”',
    when: s => s.owned.stand >= 1 },
  { id: 'N07-04b', title: '가판대 2호점 옆에 선 에어 그루브 “장부 정산 한 푼도 틀리지 마라!”',
    when: s => s.owned.stand >= 2 },
  { id: 'N07-07', title: '자전거부 첫 배송 성공! 사쿠라 바쿠신 오 “돌아오는 길도 직선입니다!”',
    when: s => s.owned.bike >= 1 },
  { id: 'N07-10', title: '사일런스 스즈카의 고속 배송, 대형 짐받이 덕분에 주문서보다 먼저 도착',
    when: s => s.owned.bike >= 2 && s.owned.bag >= 1 },
  { id: 'N07-08', title: '남향 공터에 태양광 발전소 가동 — 아그네스 타키온 “광전 효율이 흥미롭군”',
    when: s => s.owned.sun >= 1 },
  { id: 'N07-08b', title: '발전소 2호기 옆의 맨하탄 카페 “조용한 공터에서 마시는 커피가 제일 좋네요…”',
    when: s => s.owned.sun >= 2 },
  { id: 'N07-06', title: '유리 온실 가동 시작! 라이스 샤워 “유리창에 당근 키 눈금을 적어 뒀어요”',
    when: s => s.owned.house >= 1 },
  { id: 'N07-06b', title: '온실 2동에 합류한 미호노 부르봉 “온도 22.4도, 당근 성장 최적 조건 확인”',
    when: s => s.owned.house >= 2 },
  { id: 'N07-09', title: '연구부 첫 당근 논문 발표! 학원 이사회 “이게 진짜 부채를 갚고 있네?”',
    when: s => s.owned.seed >= 1 || s.owned.brand >= 1 },
  { id: 'N07-16', title: '‘효율적 휴식 표준화’ 채택! 히시 미라클 “쉬는 시간 늘렸더니 생산량이 올랐어요”',
    when: s => s.owned.rest >= 1 },
  { id: 'N07-13b', title: '직선 물류 동선학 발표! 칼스톤 라이트 오 “커브? 그런 건 지도에 없다”',
    when: s => s.owned.straight >= 1 },
  { id: 'N07-17', title: '당근 스위츠 레시피 완성! 메지로 맥퀸의 극찬에 명문가 주문 폭주',
    when: s => s.owned.parfait >= 1 },
  { id: 'N07-19', title: '타키온 에너지 증폭식 가동 — 연구부 칠판이 밤에도 은은하게 빛난다는 소문',
    when: s => s.owned.overclock >= 1 }
]
