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

// W08/v0.2-1 24×24 2차 창작 11인 스프라이트 시트 & 캐릭터별 3종 대사 풀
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
    '애스톤 마짱 발견! “저를 기억해 주셨군요…!” (판매 단가 ×2)',
    '애스톤 마짱 발견! “마스코트는 절대 잊히지 않아요!” (판매 단가 ×2)',
    '애스톤 마짱 발견! “사진 한 장 남길까요? 찰칵!” (판매 단가 ×2)'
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
const hoeSheet = loadSheet('./assets/sprites/field_hoe.png')
const iconSheet = loadSheet('./assets/sprites/icons.png')

const facilityCols = { stand: 0, bike: 1, sun: 2, house: 3 }
const shopIconOrder = [
  'field', 'stand', 'hoe', 'bike', 'sun', 'shelf', 'house', 'seed', 'brand',
  'lamp', 'bag', 'mirror', 'rest', 'straight', 'parfait', 'overclock'
]

export function facilitySprite(c, x, y, type, upgraded = false) {
  const col = facilityCols[type]
  if (col !== undefined && facilitySheet && facilitySheet.complete && facilitySheet.naturalWidth >= 480) {
    c.drawImage(facilitySheet, col * 120, 0, 120, 80, Math.round(x - 60), Math.round(y - 60), 120, 80)
    if (upgraded) {
      c.drawImage(facilitySheet, col * 120, 80, 120, 80, Math.round(x - 60), Math.round(y - 60), 120, 80)
    }
    return true
  }
  building(c, x, y, type)
  return false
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
  if (idx >= 0 && iconSheet && iconSheet.complete && iconSheet.naturalWidth >= 512) {
    c.drawImage(iconSheet, idx * 32, 0, 32, 32, 4, 4, 56, 56)
    return image
  }
  if (fallback) fallback(c)
  return image
}

export function person(c, x, y, kind, phase, reverse, back, motion = 'walk') {
  const rx = Math.round(x)
  const ry = Math.round(y)
  block(c, '#24382752', rx - 6, ry - 1, 12, 2)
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
