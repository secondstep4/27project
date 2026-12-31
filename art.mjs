// 저해상도 캔버스용 공통 픽셀 도구
const ink = '#382b30'
const white = '#fff7da'

export function block(c, color, x, y, width, height) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), width, height)
}

export function tile(c, color, x, y, w, h) {
  for (let i = -h; i <= h; i++) {
    const half = Math.round(w * (1 - Math.abs(i) / h))
    block(c, color, x - half, y + i, 2 * half + 1, 1)
  }
}

export function sprite(rows, palette) {
  const image = document.createElement('canvas')
  image.width = Math.max(...rows.map(r => r.length))
  image.height = rows.length
  const c = image.getContext('2d')
  rows.forEach((row, y) => [...row].forEach((key, x) => {
    if (key !== '.') block(c, palette[key], x, y, 1, 1)
  }))
  return image
}

const colors = { '#': ink, g: '#489747', l: '#96df48', o: '#ff8527', r: '#dd4825', w: white, y: '#ffd54a', b: '#c4762d' }
export const icons = {
  stock: sprite([
    '.........##...','.....##.#lg#..','....#lg##gg###','....#gggg#llg#',
    '.....####ggg#.','...##woo###...','..#owoooor#...','..#ooooror#...',
    '.#owooorr#....','.#ooorrr#.....','.#oor###......','#orr#.........',
    '#rr#..........','###...........'
  ], colors),
  gold: sprite([
    '....######....','..##wwyyyy##..','.#wwyyyyyyyb#.','.#wybbbbbyyb#.',
    '#wybyyywybyyb#','#wybyywwybyyb#','#yybyywwybyyb#','#yybyywwybyyb#',
    '#yybyyyyybyyb#','.#yybbbbbyyb#.','.#yyyyyyyybb#.','..##bbbbbb##..','....######....'
  ], colors),
  energy: sprite(['......###','.....#wy#','....#wy#','...#wy#','..#wyy###','.#yyyyyy#','###yyyb#','..#yyb#','..#yb#','.#yb#','.#b#','###'], colors),
  research: sprite(['...######...','...#wwww#...','....#ww#....','....#ww#....','...#w..w#...','..#wllllw#..','.#wlgllglw#.','#wlllllllgw#','#gggggggggg#','.##########.'], colors),
  popularity: sprite([
    '......##......','.....#wy#.....','.....#yy#.....','..####yy####..',
    '.#wyyyyyyyyy#.','..#yywyyyyb#..','...#yyyyyb#...','...#yyyyyb#...',
    '..#yyb##byy#..','..#yb#..#by#..','..###....###..'
  ], colors),
  shop: sprite(['..##########..','.#rwwrrwwrrw#.','.#rwwrrwwrrw#.','#rrwwrrwwrrww#','#rrwwrrwwrrww#','.############.','.#y#......#y#.','.#y#......#y#.','.#y########y#.','.#oooooooooo#.','.#bbbbbbbbbb#.','.############.'], colors)
}

export function icon(name, size = 24) {
  const source = icons[name]
  const image = document.createElement('canvas')
  image.width = source.width
  image.height = source.height
  image.getContext('2d').drawImage(source, 0, 0)
  image.style.width = size + 'px'
  image.setAttribute('aria-hidden', 'true')
  return image
}

// 모자, 머리카락, 앞치마 파츠와 보행 프레임을 미리 합성한다.
const outfits = [
  ['#ffd955', '#b5642e', '#547eaf'],
  ['#f57046', '#613b47', '#5dae87'],
  ['#85d2eb', '#db8846', '#9559a3'],
  ['#fff9a2', '#f68332', '#fe7954']
]
const hats = [
  ['....######....','...#yyyyyy#...','..#ywwyyyyy#..','..#rrrrrrrr#..','.#yyyyyyyyyy#.'],
  ['.....####.....','...##yyyy##...','..#yywwyyyy#..','..#yyyyyyyy#..','..#yyyyyyyy##.'],
  ['..##......##..','.#yy######yy#.','.#yywwyyyyyy#.','..#yyyyyyyy#..','..#wwwwwwww#..'],
  ['......ggg.....','...##gggg##...','..#yyyyyyyy#..','..#ywyyyyyy#..','.#yyyyyyyyyy#.']
]
function worker(kind, frame) {
  const [y, b, a] = outfits[kind]
  const face = frame >= 2 ? ['.#bbbbbbbbbb#.','.#bbbbbbbbbb#.','.#bbbbbbbbbb#.','..#bbbbbbbb#..','...########...'] :
    ['.#bbbbbfffff#.','.#bbbf#fff#f#.','.#bbbf#fff#f#.','..#bfffffff#..','...########...']
  const feet = frame % 2 ? ['..#bb##bb#....','..####.###....'] : ['...#bb##bb#...','...########...']
  return sprite([...hats[kind], ...face, '...#waaaaw#...','..#fwawwawf#..','..#fwaaaawf#..','..##aaaaaa##..', ...feet],
    { '#': ink, w: white, f: '#ffdaaa', a, b, y, r: '#e0673d', g: '#56bf65' })
}
export const workers = outfits.map((_, kind) => Array.from({ length: 4 }, (_, frame) => worker(kind, frame)))

// 24×24 시트의 행 순서는 생성기와 동일하게 유지한다.
export const roster = [
  { id: 'spe', name: '스페셜 위크', lines: [
    '스페셜 위크: 첫 줄은 수확 기록, 둘째 줄은 시식 기록이에요!',
    '스페셜 위크: 흙에서 방금 뽑은 당근이 제일 달콤하대요!',
    '스페셜 위크: 오늘도 풍년! 점심 메뉴도 기대되네요~'
  ] },
  { id: 'urara', name: '하루 우라라', lines: [
    '하루 우라라: 이 줄은 다 옮겼어! 다음 줄도 해 볼래!',
    '하루 우라라: 당근 상자 들기, 생각보다 재밌다!',
    '하루 우라라: 넘어져도 당근은 꼭 지켜 냈어!'
  ] },
  { id: 'golshi', name: '골드 쉽', lines: [
    '골드 쉽: 오늘도 당근 전문점! 메뉴판 뒷면에도 당근!',
    '골드 쉽: 지나가는 학생! 눈 마주쳤으면 당근 구경하고 가!',
    '골드 쉽: 간판은 내가 직접 썼지. 글씨가 좀 삐뚤어도 맛은 최고야!'
  ] },
  { id: 'bakushin', name: '사쿠라 바쿠신 오', lines: [
    '사쿠라 바쿠신 오: 모퉁이 통과! 다음 직선도 전력 배송!',
    '사쿠라 바쿠신 오: 학급위원장의 배달엔 지각이란 없습니다! 바쿠신!!',
    '사쿠라 바쿠신 오: 주문 확인 완료! 최단 거리로 돌진합니다!'
  ] },
  { id: 'suzuka', name: '사일런스 스즈카', lines: [
    '사일런스 스즈카: 바람이 먼저 도착했네. 상자는 바로 뒤에 있어요.',
    '사일런스 스즈카: 앞만 보고 달리면 배달도 산책처럼 기분 좋아요.',
    '사일런스 스즈카: 길 끝까지 한 번에… 아, 현관 앞에 잘 놓아 둘게요.'
  ] },
  { id: 'tachyon', name: '아그네스 타키온', lines: [
    '아그네스 타키온: 오늘 실험의 변수는 구름 한 조각이군.',
    '아그네스 타키온: 크크… 광전 효율이 예상 곡선을 웃돌고 있어.',
    '아그네스 타키온: 빛을 모으는 건 단순해. 이걸 어디에 쓸지가 흥미롭지.'
  ] },
  { id: 'rice', name: '라이스 샤워', lines: [
    '라이스 샤워: 유리창에 키를 적어 뒀어요. 또 한 칸 자랐네요.',
    '라이스 샤워: 온실 안은 따뜻해서 당근도 기분 좋아 보여요…!',
    '라이스 샤워: 물도 햇살도 적당하게… 라이스, 열심히 돌볼게요!'
  ] },
  { id: 'machan', name: '애스톤 마짱', lines: [
    '애스톤 마짱: …찾아 주셨네요. 이대로 잊혀지는 줄만 알았어요.',
    '애스톤 마짱: 잠깐 눈을 감았다 떴을 뿐인데, 밭이 이렇게 넓어졌군요…',
    '애스톤 마짱: 기억해 주신 동안만큼은, 여기 조금 더 머물러도 될까요?'
  ] },
  { id: 'airgroove', name: '에어 그루브', lines: [
    '에어 그루브: 골드 쉽, 또 이상한 메뉴판을 붙였느냐…!',
    '에어 그루브: 학원 재정 재건 사업이다. 장부 한 푼도 틀리지 마라.',
    '에어 그루브: 흠, 오늘 당근 품질은 학생회 기준 합격이군.'
  ] },
  { id: 'bourbon', name: '미호노 부르봉', lines: [
    '미호노 부르봉: 온도 22.4도, 습도 65%. 당근 성장 최적 조건 확인.',
    '미호노 부르봉: 마스터의 지시대로 온실 급수 주기를 유지 중입니다.',
    '미호노 부르봉: 라이스 씨의 당근 발육 상태, 매우 양호합니다.'
  ] },
  { id: 'cafe', name: '맨하탄 카페', lines: [
    '맨하탄 카페: 조용한 공터에서 마시는 커피가 제일 좋네요…',
    '맨하탄 카페: 타키온 씨… 또 이상한 스위치를 누르려는 건 아니죠?',
    '맨하탄 카페: 친구도… 여기 햇살이 따뜻하다고 하네요.'
  ] },
  { id: 'fine', name: '파인 모션', lines: [
    '파인 모션: 면은 아직이에요. 오늘은 당근이 주인공이거든요!',
    '파인 모션: 국물 한 숟갈만 맛봐 줄래요? 아직 여덟 냄비 남았어요.',
    '파인 모션: 오늘 시식표는 별 다섯 개예요. 시식은 한 번 더 해도 되죠?'
  ] },
  { id: 'bono', name: '히시 아케보노', lines: [
    '히시 아케보노: 이건 한 꼬집이야~ 양손 가득 한 꼬집!',
    '히시 아케보노: 솥뚜껑을 열면 구름이 하나 더 생긴다니까~',
    '히시 아케보노: 앞치마 주머니에 비상용 당근을 챙겼어~ 열두 개 정도?'
  ] },
  { id: 'light', name: '칼스톤 라이트 오', lines: [
    '칼스톤 라이트 오: 이 상자는 모서리가 여덟 개. 모두 직선입니다.',
    '칼스톤 라이트 오: 배송지를 이쪽으로 세 걸음만 옮겨 주십시오. 그럼 직선입니다.',
    '칼스톤 라이트 오: 급합니다. 지평선도 살짝 휘어 있습니다.'
  ] },
  { id: 'curren', name: '카렌짱', lines: [
    '카렌짱: 하트 모양 당근은 맨 위에. 상자를 열자마자 보이게♪',
    '카렌짱: 사진 찍는 동안 주문서가 또 한 뼘 늘었네?',
    '카렌짱: 배송 완료 사진에 당근이랑 나랑 같이 나왔어♪'
  ] },
  { id: 'gentildonna', name: '젠틸돈나', lines: [
    '젠틸돈나: 살짝 잡았을 뿐인데… 여분의 손잡이가 있을까요?',
    '젠틸돈나: 발전기가 제 속도를 따라올 때까지 기다려 드리죠.',
    '젠틸돈나: 계기판 바늘이 멈췄군요. 끝까지 간 모양이에요.'
  ] },
  { id: 'ryan', name: '메지로 라이언', lines: [
    '메지로 라이언: 마지막 한 세트! 저기 조리실 불이 들어왔어요!',
    '메지로 라이언: 좌우 균형을 맞추려면 반대 손으로도 한 번 더!',
    '메지로 라이언: 어제보다 두 바퀴 더 돌렸어요. 기록해 두셨죠?'
  ] },
  { id: 'akikawa', name: '아키카와 이사장', lines: [
    '아키카와 이사장: 장관! 황금빛 잎사귀까지 완벽하구나!',
    '아키카와 이사장: 주목! 이 부채로 가려도 당근 끝이 보인다네!',
    '아키카와 이사장: 당부! 기념사진을 찍을 땐 당근도 웃게 해 주게!'
  ] },
  { id: 'mcqueen', name: '메지로 맥퀸', lines: [
    '메지로 맥퀸: 이 당근 파르페라면 연회에 내놓아도 좋겠어요!',
    '메지로 맥퀸: 품평용 한 잔과… 비교용 한 잔도 부탁드려요.',
    '메지로 맥퀸: 당근이 주재료니까 채소 한 접시로 기록해 주세요.'
  ] },
  { id: 'kraft', name: '라인 크라프트', lines: [
    '라인 크라프트: 꿈결처럼 먼 길 너머에서 당근 꽃 향기가 들려왔어요…',
    '라인 크라프트: 눈 깜짝할 새에 지나가는 유성 같지만, 지금 이 순간은 분명히 닿았어요.',
    '라인 크라프트: 조금 졸음이 오네요… 깨어나기 전에, 반짝이는 기억을 남겨 둘게요.'
  ] },
  { id: 'still', name: '스틸 인 러브', lines: [
    '스틸 인 러브: …아, 들켜 버렸네요. 그늘 뒤에 조용히 숨어 있었는데…',
    '스틸 인 러브: 안개 너머에서도 당신의 발소리만은 또렷하게 들렸어요…',
    '스틸 인 러브: 사라지기 전에 한 번만 더… 이 고요한 꿈을 함께 걸어 주세요.'
  ] }
]

const speechIndex = new Map()
export function speech(kind) {
  const entry = roster[kind]
  if (!entry) return '오늘도 풍년!'
  const i = speechIndex.get(kind) ?? 0
  speechIndex.set(kind, (i + 1) % entry.lines.length)
  return entry.lines[i]
}

// 피버 발견 시점(초반 0~7초 · 중반 7~13초 · 막판 13~18초)에 따라 밝은 대사 → 안도 → 아득한 대사로 분기한다.
const feverLines = {
  machan: {
    early: [
      '애스톤 마짱: 앗, 벌써 찾아주셨네요! 마짱, 오늘도 제대로 반짝이고 있죠?♪',
      '애스톤 마짱: 야호! 카메라보다 빨리 발견해 주셨어요! 지금 당근 피버 시작해요!'
    ],
    mid: [
      '애스톤 마짱: 후우… 조금만 늦었으면 지나칠 뻔했어요. 그래도 기억해 주셨네요!',
      '애스톤 마짱: 어라, 슬슬 돌아가려던 참이었는데 붙잡혔다♪ 같이 더 놀아요!'
    ],
    late: [
      '애스톤 마짱: …잊히기 직전에 겨우 닿았네요. 마짱을 잊지 말아 주세요…',
      '애스톤 마짱: 흐려지기 전에 한 번만 더… 불러 주셔서 정말 고마워요.'
    ]
  },
  kraft: {
    early: [
      '라인 크라프트: 와아, 바로 눈이 마주쳤어요! 오늘도 반짝이는 하루네요♪',
      '라인 크라프트: 히히, 금방 찾으셨군요! 유성처럼 힘차게 당근을 모아 볼까요!'
    ],
    mid: [
      '라인 크라프트: 어라, 잠깐 멍하니 하늘을 보던 참이었어요. 잘 찾아오셨네요!',
      '라인 크라프트: 조금만 더 늦었으면 꿈속으로 돌아갈 뻔했어요… 다행이다♪'
    ],
    late: [
      '라인 크라프트: 조금 졸음이 오네요… 깨어나기 전에, 반짝이는 기억을 남겨 둘게요…',
      '라인 크라프트: 먼 길 너머로 사라지기 직전에, 지금 이 순간은 분명히 닿았어요.'
    ]
  },
  still: {
    early: [
      '스틸 인 러브: 후훗, 금방 찾아내셨군요♪ 역시 당신의 눈에는 숨을 수가 없네요.',
      '스틸 인 러브: 어머, 이렇게 빨리 다가와 주시다니… 오늘 농장은 유난히 따뜻하네요.'
    ],
    mid: [
      '스틸 인 러브: …조금 더 계셔도 되는데, 하마터면 혼자 돌아갈 뻔했어요.',
      '스틸 인 러브: 아, 들켜 버렸네요. 슬슬 안개 뒤로 숨으려던 참이었는데… 다행이에요.'
    ],
    late: [
      '스틸 인 러브: 사라지기 전에 한 번만 더… 이 고요한 꿈을 함께 걸어 주세요…',
      '스틸 인 러브: 안개 너머로 흩어지기 직전, 당신의 발소리만은 또렷하게 들렸어요.'
    ]
  }
}

export function feverSpeech(id, stage = 'early') {
  const pool = feverLines[id]?.[stage] ?? feverLines.machan.early
  const key = 'fever:' + id + ':' + stage
  const i = speechIndex.get(key) ?? 0
  speechIndex.set(key, (i + 1) % pool.length)
  return pool[i]
}

const readyListeners = []
export function onArtReady(listener) {
  readyListeners.push(listener)
}
function loadSheet(relativePath) {
  if (typeof Image !== 'function') return null
  const img = new Image()
  img.onload = () => {
    for (const fn of readyListeners) fn()
  }
  img.src = new URL(relativePath, import.meta.url).href
  return img
}

const spriteSheet = loadSheet('./assets/samples/sheet_characters_24x24.png')
const facilitySheet = loadSheet('./assets/sprites/facilities.png')
const campusSheet = loadSheet('./assets/sprites/campus.png')
const fieldSheet = loadSheet('./assets/sprites/carrot_field.png')
const treeSheet = loadSheet('./assets/sprites/trees.png')
const mcqueenSheet = loadSheet('./assets/sprites/mcqueen.png')

export function campusSprite(c, x, y) {
  if (campusSheet?.naturalWidth !== 160 || campusSheet.naturalHeight !== 96) return false
  c.drawImage(campusSheet, x - 80, y - 90)
  return true
}

export function treeSprite(c, x, y, autumn) {
  if (treeSheet?.naturalWidth !== 96 || treeSheet.naturalHeight !== 57) return false
  c.drawImage(treeSheet, autumn ? 48 : 0, 0, 48, 57, x - 24, y - 55, 48, 57)
  return true
}
const hoeSheet = loadSheet('./assets/sprites/field_hoe.png')
const iconSheet = loadSheet('./assets/sprites/icons.png')

const facilityCols = {
  stand: 0, bike: 1, sun: 2, house: 3, kitchen: 4, express: 5, crank: 6, monument: 7,
  ramen_shop: 8, food_truck: 9, goods_studio: 10, sns_agency: 11, orbital_power: 12, carrot_complex: 13, world_hub: 14
}
const shopIconOrder = [
  'field', 'stand', 'hoe', 'bike', 'sun', 'shelf', 'house', 'seed', 'brand',
  'lamp', 'bag', 'mirror', 'rest', 'straight', 'parfait', 'overclock',
  'kitchen', 'plow', 'express', 'jumbo', 'crank', 'pos', 'rail', 'monument', 'gear', 'prism',
  'dispatch', 'rapid', 'division', 'gloves', 'tachyon',
  'menu', 'cutlet', 'ramen', 'cake', 'repair', 'takoyaki', 'lunch', 'scale',
  'saint_prayer', 'machan_doll',
  'cookie', 'cushion', 'souvenir', 'premium', 'ornament',
  'red_desire', 'shopping_street', 'fortune_stats', 'magic_farm', 'creek_snack',
  'falco_stage', 'karen_sns', 'clone_log', 'dubai_export', 'pearl_world',
  'ramen_shop', 'food_truck', 'goods_studio', 'sns_agency', 'orbital_power', 'carrot_complex', 'world_hub',
  'hachimi', 'milk_pudding', 'fengshui', 'doujin', 'multiverse'
]

export function facilitySprite(c, x, y, type, upgraded = false, second = false) {
  const col = facilityCols[type]
  if (col !== undefined && facilitySheet && facilitySheet.complete && facilitySheet.naturalWidth >= 960) {
    c.drawImage(facilitySheet, col * 120, 0, 120, 80, Math.round(x - 60), Math.round(y - 60), 120, 80)
    if (upgraded) {
      c.drawImage(facilitySheet, col * 120, 80, 120, 80, Math.round(x - 60), Math.round(y - 60), 120, 80)
    }
    if (second) secondarySprite(c, x, y, col)
    return true
  }
  building(c, x, y, type)
  return false
}

export function secondarySprite(c, x, y, col) {
  if (facilitySheet?.naturalHeight >= 240) {
    c.drawImage(facilitySheet, col * 120, 160, 120, 80, Math.round(x - 60), Math.round(y - 60), 120, 80)
  }
}

export function hoeSprite(c, x, y) {
  if (hoeSheet && hoeSheet.complete && hoeSheet.naturalWidth >= 64) {
    c.drawImage(hoeSheet, Math.round(x - 32), Math.round(y - 40))
    return true
  }
  block(c, '#934a2f', x - 2, y - 16, 3, 16)
  block(c, ink, x - 7, y - 17, 12, 3)
  return false
}

export function shopIcon(id, fallback) {
  const image = document.createElement('canvas')
  image.width = image.height = 64
  const c = image.getContext('2d')
  c.imageSmoothingEnabled = false
  const idx = shopIconOrder.indexOf(id)
  if (idx >= 0 && iconSheet && iconSheet.complete && iconSheet.naturalWidth >= shopIconOrder.length * 32) {
    c.drawImage(iconSheet, idx * 32, 0, 32, 32, 4, 4, 56, 56)
    return image
  }
  if (fallback) fallback(c)
  return image
}

export function person(c, x, y, kind, phase, reverse, back, motion = 'walk', ethereal = false) {
  const rx = Math.round(x)
  const ry = Math.round(y)
  if (!ethereal) block(c, '#24382752', rx - 6, ry - 1, 12, 2)
  // 신규 방문자의 정식 4방향 행이 들어오기 전에는 같은 발 기준점에 임시 블록을 놓는다.
  if (roster[kind]?.id === 'mcqueen' && !(spriteSheet?.naturalHeight >= (kind + 1) * 4 * 24)) {
    if (mcqueenSheet?.naturalWidth === 24 && mcqueenSheet.naturalHeight === 24) {
      c.drawImage(mcqueenSheet, rx - 12, ry - 22)
    } else block(c, '#aa83d9', rx - 9, ry - 22, 18, 22)
    return
  }
  if (spriteSheet && spriteSheet.complete && spriteSheet.naturalWidth >= 168) {
    const charIndex = ((kind % roster.length) + roster.length) % roster.length
    const dirIndex = (back ? 2 : 0) + (reverse ? 1 : 0)
    let col = 0
    if (motion === 'walk') col = 1 + (Math.floor(phase * 5) % 2)
    else if (motion === 'work') col = 3 + (Math.floor(phase * 4) % 2)
    else if (motion === 'handle') col = 5 + (Math.floor(phase * 4) % 2)
    c.drawImage(spriteSheet, col * 24, (charIndex * 4 + dirIndex) * 24, 24, 24, rx - 12, ry - 22, 24, 24)
    return
  }
  const step = Math.floor(phase * 5) % 2
  const image = workers[kind % workers.length][step + (back ? 2 : 0)]
  if (reverse) {
    c.save()
    c.translate(rx, 0)
    c.scale(-1, 1)
    c.drawImage(image, -7, ry - 16 - step)
    c.restore()
  } else c.drawImage(image, rx - 7, ry - 16 - step)
}

export function crop(c, x, y) {
  block(c, '#813e27', x - 4, y - 3, 9, 4)
  block(c, '#ff7722', x - 3, y - 4, 7, 4)
  block(c, '#ffcb4b', x - 2, y - 4, 3, 1)
  block(c, '#2d6439', x - 1, y - 9, 3, 6)
  block(c, '#285630', x - 5, y - 8, 3, 3)
  block(c, '#367c35', x - 3, y - 6, 7, 2)
  block(c, '#215836', x + 2, y - 9, 4, 4)
  block(c, '#99e034', x - 5, y - 9, 3, 2)
  block(c, '#bee944', x - 1, y - 11, 2, 5)
  block(c, '#68cc35', x + 3, y - 10, 3, 3)
}

export function field(c, x, y) {
  if (fieldSheet?.naturalWidth === 176 && fieldSheet.naturalHeight === 96) {
    c.drawImage(fieldSheet, x - 88, y - 48)
    return
  }
  tile(c, '#768e3a', x + 1, y + 4, 82, 41)
  tile(c, '#643927', x, y + 2, 81, 41)
  tile(c, '#9a512f', x, y, 80, 40)
  tile(c, '#e5984a', x, y - 2, 78, 39)
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 6; i++) {
      const px = x + (i - 2.5) * 13 - (j - 2) * 15
      const py = y + (i - 2.5) * 6 + (j - 2) * 7
      tile(c, '#b56838', Math.floor(px), py - 1, 13, 6)
      tile(c, '#85432a', Math.floor(px), py, 10, 4)
      crop(c, Math.round(px), Math.round(py))
    }
  }
}

export function crate(c, x, y) {
  block(c, ink, x - 10, y - 11, 21, 12)
  block(c, '#db8b46', x - 9, y - 10, 19, 9)
  crop(c, x - 4, y - 9)
  crop(c, x + 4, y - 9)
  block(c, '#613b2a', x - 10, y - 8, 21, 2)
  block(c, '#945333', x + 4, y - 6, 6, 5)
  block(c, '#ffcb73', x - 9, y - 6, 12, 2)
  block(c, '#703a2d', x - 9, y - 3, 12, 1)
}

export function building(c, x, y, type) {
  const glass = type === 'house'
  const roof = glass ? '#bdf4f4' : type === 'stand' ? '#ff6546' : '#4774a5'
  const w = glass ? 42 : 27
  tile(c, '#24382752', x, y, w + 8, 15)
  block(c, ink, x - w, y - 32, w * 2, 35)
  block(c, glass ? '#70cbd2' : '#ffe49a', x - w + 2, y - 30, w * 2 - 4, 31)
  for (let j = -w + 4; j < w - 10; j += 12) {
    block(c, '#314551', x + j, y - 26, 10, 17)
    block(c, '#a8e2ee', x + j + 1, y - 25, 8, 14)
    block(c, white, x + j + 2, y - 24, 2, 7)
    if (glass) crop(c, x + j + 4, y - 6)
  }
  for (let i = 0; i <= 16; i++) {
    block(c, ink, x - w + 4 - i, y - 47 + i, 2 * w + 3, 1)
    for (let k = 0; k < w * 2; k += 8) {
      const stripe = type === 'stand' && k % 16 ? white : roof
      const color = type === 'sun' && (i % 6 === 0 || k % 16 === 0) ? '#98d7e4' : stripe
      block(c, color, x - w + 5 - i + k, y - 47 + i, Math.min(8, w * 2 - k), 1)
    }
  }
  block(c, ink, x - w + 4, y - 49, w * 2 + 3, 2)
  block(c, ink, x - w - 12, y - 30, w * 2 + 3, 2)
  if (glass) {
    for (let k = -w + 6; k < w; k += 14) {
      for (let i = 0; i < 16; i++) block(c, white, x + k - i, y - 47 + i, 2, 1)
    }
  }
  if (type === 'sun') {
    block(c, ink, x - 9, y - 26, 19, 24)
    block(c, '#354563', x - 7, y - 24, 15, 20)
    c.drawImage(icons.energy, x - 4, y - 20)
  }
  if (type === 'stand') {
    for (let i = -18; i < 22; i += 12) crate(c, x + i, y + 2)
  }
  if (type === 'bike') {
    for (const dx of [-11, 11]) {
      block(c, ink, x + dx - 6, y - 7, 12, 12)
      block(c, white, x + dx - 4, y - 5, 8, 8)
    }
    block(c, '#c53222', x - 11, y - 3, 22, 3)
    block(c, ink, x + 8, y - 14, 3, 13)
    block(c, ink, x + 5, y - 14, 10, 2)
    crate(c, x - 13, y - 7)
  }
}
