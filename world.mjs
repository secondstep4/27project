import { block, tile, field, crate, icons, person, crop, facilitySprite, secondarySprite, hoeSprite, onArtReady } from './art.mjs'
import { items, fever, observations, rebirth } from './data.mjs'
import { campusSprite, treeSprite } from './art.mjs'
import { feverGuest, feverInterval, visitor, activeUnits } from './game.mjs'

const ink = '#363237'
const cream = '#fff7d7'
const grass = '#a6d953'
const wood = '#934a2f'

// 맵 중앙 기준 좌표. 동쪽 신규 7시설까지 확장 배치한다.
const sites = {
  field: [0, 0], stand: [139, -13], bike: [291, 20],
  sun: [443, -8], house: [595, 17],
  kitchen: [755, -10], express: [915, 18], crank: [1075, -8], monument: [1225, 12],
  food_truck: [1380, -10], ramen_shop: [1535, 18], goods_studio: [1690, -10],
  sns_agency: [1845, 18], orbital_power: [2000, -10], carrot_complex: [2160, 16], world_hub: [2320, -10]
}

function cloud(c, x, y) {
  block(c, '#cef4fc', x, y, 59, 5)
  block(c, '#fffef0', x + 3, y - 4, 52, 6)
  block(c, '#fffef0', x + 12, y - 10, 34, 9)
  block(c, '#fffef0', x + 20, y - 15, 17, 6)
}

function skyline(c, left, width, horizon) {
  block(c, '#87d9fb', left, -500, width, 1000)
  for (let i = 0; i < 8; i++) block(c, '#a4e4f9', left, horizon - 46 + i * 5, width, 5)
  for (let x = left - 50; x < left + width; x += 108) {
    cloud(c, x, horizon - 35 + Math.round(13 * Math.cos(x)))
    cloud(c, x + 60, horizon - 82)
  }
  for (let x = left; x < left + width; x += 4) {
    const hill = Math.round(10 * Math.cos(x / 36) + 6 * Math.sin(x / 13))
    block(c, '#73bfa4', x, horizon - 6 + hill, 4, 35)
    block(c, '#559f7c', x, horizon + 6 - Math.floor(hill / 2), 4, 24)
  }
  block(c, grass, left, horizon + 20, width, 600)
  block(c, '#78b74b', left, horizon + 20, width, 11)
}

function tree(c, x, y, autumn = false) {
  const border = '#25443a'
  const dark = autumn ? '#c15a28' : '#328448'
  const mid = autumn ? '#ff992d' : '#55b638'
  const light = autumn ? '#ffcd36' : '#98db37'
  // 밑동 중앙이 (x,y)다. 도로와 잔디의 색은 바닥 레이어에서만 정한다.
  block(c, ink, x - 5, y - 22, 10, 22)
  block(c, '#875032', x - 3, y - 20, 6, 19)
  block(c, '#dda54c', x - 3, y - 18, 2, 16)
  block(c, ink, x - 6, y - 2, 12, 3)
  block(c, '#875032', x - 4, y - 2, 8, 2)
  for (const [dx, dy, w] of [[0,-38,16],[-10,-28,12],[9,-29,13],[0,-24,13]]) {
    for (const [shade, pad] of [[border, 0], [dark, 2], [mid, 4]]) {
      const half = w - pad
      block(c, shade, x + dx - half, y + dy - half + 5 - pad / 2, 2 * half, 2 * half - 10)
      block(c, shade, x + dx - half + 5, y + dy - half - pad / 2, 2 * half - 10, 2 * half)
      block(c, shade, x + dx - half + 2, y + dy - half + 2 - pad / 2, 2 * half - 4, 2 * half - 4)
    }
    block(c, light, x + dx - w + 5, y + dy - w + 4, 7, 4)
    block(c, light, x + dx - w + 2, y + dy - w + 8, 4, 4)
  }
}

function school(c, x, y) {
  block(c, '#46444a', x - 77, y - 41, 154, 44)
  block(c, '#ffe7ac', x - 75, y - 40, 150, 42)
  for (let i = -70; i < 70; i += 14) {
    for (let j = -32; j < -5; j += 16) {
      block(c, '#684748', x + i, y + j, 10, 12)
      block(c, '#70aecb', x + i + 1, y + j + 1, 8, 9)
      block(c, '#d4f6ed', x + i + 1, y + j + 1, 2, 6)
      block(c, cream, x + i, y + j + 5, 10, 1)
    }
  }
  for (let i = 0; i < 14; i++) {
    block(c, '#6e3738', x - 63 - i, y - 55 + i, 127 + i * 2, 3)
    block(c, i % 4 ? '#d95238' : '#ff8154', x - 62 - i, y - 55 + i, 124 + i * 2, 1)
  }
  block(c, '#5e3e36', x - 18, y - 54, 37, 56)
  block(c, '#ffedc1', x - 16, y - 54, 33, 54)
  block(c, '#634035', x - 9, y - 21, 19, 23)
  block(c, '#95563c', x - 7, y - 19, 15, 20)
  block(c, '#533a34', x, y - 19, 1, 21)
  block(c, '#49404a', x - 1, y - 87, 2, 25)
  block(c, '#f35c3e', x + 1, y - 86, 15, 8)
  block(c, '#ffdb52', x + 1, y - 82, 15, 2)
  for (let i = 0; i < 17; i++) {
    block(c, '#623634', x - i - 4, y - 70 + i, 9 + i * 2, 4)
    block(c, '#f15a39', x - i - 2, y - 70 + i, 5 + i * 2, 2)
  }
  for (const [radius, color] of [[11, '#533f39'], [9, cream]]) {
    for (let i = -radius; i <= radius; i++) {
      const half = Math.round(Math.sqrt(radius * radius - i * i))
      block(c, color, x - half, y - 38 + i, 1 + 2 * half, 1)
    }
  }
  block(c, ink, x, y - 45, 2, 8)
  block(c, ink, x - 4, y - 38, 6, 2)
}

function fence(c, x, y, length, dir) {
  for (let i = 0; i < length; i++) {
    const px = x + i * 2, py = y + i * dir
    for (const offset of [-12, -6]) {
      block(c, '#723d2e', px, py + offset, 2, 5)
      block(c, '#ffd17b', px, py + offset, 2, 2)
    }
    if (!(i % 9)) {
      block(c, '#593629', px - 3, py - 16, 7, 17)
      block(c, '#d78544', px - 2, py - 15, 5, 14)
      block(c, '#ffdb86', px - 2, py - 15, 5, 3)
    }
  }
}

// 정적 물체는 투명 배경에 미리 그린다. 클릭 판정도 같은 픽셀의 가림을 따른다.
function spriteLayer(width, height, anchorX, anchorY, paint) {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  const ctx = image.getContext('2d')
  paint(ctx, anchorX, anchorY)
  const pixels = ctx.getImageData(0, 0, width, height).data
  return {
    image, anchorX, anchorY,
    covers(dx, dy) {
      const x = dx + anchorX, y = dy + anchorY
      return x >= 0 && x < width && y >= 0 && y < height && pixels[(y * width + x) * 4 + 3] > 0
    }
  }
}

function landscape(c, width, height, s) {
  const left = -Math.floor(width / 2)
  // 지평선·학교·뒤쪽 숲을 맵 월드 좌표에 고정해 화면 높이가 줄어도 밭·울타리와 겹치지 않게 한다.
  const horizon = -112
  skyline(c, left, width, horizon)
  if (!campusSprite(c, -50, horizon + 30)) school(c, -50, horizon + 30)
  // 새 PNG를 읽은 뒤 다시 만든 투명 레이어를 가림과 클릭에 함께 쓴다.
  const leaves = [false, true].map(autumn =>
    spriteLayer(48, 57, 24, 55, (ctx, x, y) => {
      if (!treeSprite(ctx, x, y, autumn)) tree(ctx, x, y, autumn)
    }))
  let seed = 445
  function random(n) {
    seed = seed * 16807 % 2147483647
    return seed % n
  }
  const objects = []
  function plant(x, y, autumn = false) {
    objects.push({ x, y, sprite: leaves[Number(autumn)] })
  }
  for (let x = left; x < width + left; x += 24) {
    if (x < -105 || x > 14) plant(x, horizon + 32 + random(13), random(7) === 1)
  }
  for (let i = 0; i < height * width / 105; i++) {
    const x = left + random(width)
    const y = horizon + 36 + random(height)
    block(c, i % 3 ? '#91c842' : '#c1e759', x, y, 2 + random(4), 2)
    if (i % 23 === 0) {
      block(c, '#579b34', x, y, 2, 4)
      block(c, i % 2 ? '#fff9da' : '#ffdb33', x - 1, y - 1, 4, 3)
    }
  }
  // 농장 동쪽 시설까지 이어지는 길
  for (let x = left; x < width + left; x++) {
    const y = Math.round(59 + Math.sin(x / 97) * 19)
    block(c, '#d69e54', x, y, 1, 24)
    block(c, '#f7d17c', x, y + 2, 1, 20)
  }
  for (let i = horizon + 28; i < 66; i++) {
    const x = Math.round(-50 - (i - horizon - 28) * 0.88)
    block(c, '#daab5c', x - 14, i, 31, 1)
    block(c, '#f7d17c', x - 12, i, 27, 1)
  }
  for (let i = 0; i < width / 3; i++) {
    const x = left + random(width)
    block(c, '#e5b563', x, 62 + Math.round(Math.sin(x / 97) * 19) + random(18), 3, 1)
  }
  plant(-153, -34)
  plant(95, -46, true)
  plant(168, -35)
  plant(60, horizon + 43)
  fence(c, -108, -1, 55, -1)
  fence(c, 0, -55, 46, 1)
  for (const [x,y] of [[115,36], [123,38], [132,33], [-123,80], [126,98], [128,104]]) {
    block(c, '#54933e', x, y, 2, 5)
    block(c, '#fff7d7', x - 2, y, 6, 2)
    block(c, '#fff7d7', x, y - 2, 2, 6)
    block(c, '#ff9a21', x, y, 2, 2)
  }
  field(c, 0, 0)
  crate(c, 64, 24)
  crate(c, 81, 28)
  crate(c, 71, 32)
  fence(c, -95, 16, 37, 1)
  fence(c, 39, 45, 28, -1)
  block(c, ink, -80, 0, 5, 19)
  block(c, '#693f2b', -94, -21, 33, 24)
  block(c, '#ffd888', -92, -19, 29, 20)
  c.drawImage(icons.stock, -84, -16)
  for (let x = left; x < width + left; x += 47) {
    if (x < -135 || x > 185) plant(x, 104 + random(59), random(6) === 1)
    plant(x, 164 + random(60), random(5) === 1)
  }
  plant(-148, 45)
  plant(-196, 87, true)
  plant(-117, 121)
  plant(155, 122)
  plant(195, 91)
  // 반투명 접지 그림자는 바닥에만 남기고 인접 물체 위에 덧칠하지 않는다.
  for (const { x, y } of objects) tile(c, '#24382752', x, y, 14, 4)
  if (s.owned.hoe) {
    const hoe = spriteLayer(64, 48, 32, 40, (ctx, px, py) => hoeSprite(ctx, px, py))
    objects.push({ x: 58, y: -26, sprite: hoe })
  }
  if (s.owned.plow) {
    const plow = spriteLayer(120, 80, 60, 60, (ctx, px, py) => secondarySprite(ctx, px, py, 1))
    objects.push({ x: 0, y: 0, sprite: plow })
  }
  for (const [id, [x, y]] of Object.entries(sites)) {
    if (!s.owned[id] || id === 'field') continue
    const upgrade = items.find(item => item.target === id && !item.requires)
    const second = items.find(item => item.target === id && item.requires)
    const hasUpgrade = Boolean(upgrade && s.owned[upgrade.id])
    const sprite = spriteLayer(120, 80, 60, 60, (ctx, px, py) => {
      if (!facilitySprite(ctx, px, py, id, hasUpgrade, second && s.owned[second.id]) && hasUpgrade) {
        block(ctx, ink, px + 20, py - 57, 3, 39)
        block(ctx, '#ffac36', px + 22, py - 57, 14, 9)
        if (id === 'stand' || id === 'bike') crate(ctx, px + 29, py)
        if (id === 'house') block(ctx, '#fff6a5', px - 32, py - 29, 60, 3)
      }
    })
    objects.push({ x, y, sprite, site: id })
  }
  return objects
}

// 시설별 담당 캐릭터(roster 인덱스): 생산·판매·발전은 2인, 기념비는 이사장 단독
const siteCast = {
  field: [0, 1],   // 스페셜 위크 · 하루 우라라
  stand: [2, 8],   // 골드 쉽 · 에어 그루브
  bike: [3, 4],    // 사쿠라 바쿠신 오 · 사일런스 스즈카
  sun: [5, 10],    // 아그네스 타키온 · 맨하탄 카페
  house: [6, 9],   // 라이스 샤워 · 미호노 부르봉
  kitchen: [11, 12], express: [13, 14], crank: [15, 16], monument: [17],
  food_truck: [2, 1], ramen_shop: [11, 12], goods_studio: [0, 14],
  sns_agency: [14, 8], orbital_power: [5, 9], carrot_complex: [6, 16], world_hub: [13, 4]
}

const wait = 0.6
function position(actor, time) {
  if (actor.site === 'monument') {
    const open = time < actor.fanUntil
    actor.motion = open ? 'handle' : 'idle'
    actor.animPhase = open ? 0.25 : 0
    return
  }
  const move = actor.move ?? 2
  const pause = actor.pause ?? wait
  const seg = move + pause
  const t = time + actor.offset
  const edge = Math.floor(t / seg) % 4
  const ratio = Math.min(1, t % seg / move)
  const a = actor.path[edge], b = actor.path[(edge + 1) % 4]
  actor.x = Math.round(a[0] + (b[0] - a[0]) * ratio)
  actor.y = Math.round(a[1] + (b[1] - a[1]) * ratio)
  actor.reverse = a[0] > b[0]
  actor.back = a[1] > b[1]
  actor.phase = ratio < 1 ? t : 0
  actor.animPhase = t
  if (actor.fever) {
    actor.motion = ratio < 1 ? (edge % 2 === 1 ? 'handle' : 'walk') : 'idle'
  } else if (actor.site === 'stand') {
    actor.motion = ratio < 1 ? (edge % 2 === 1 ? 'handle' : 'walk') : (edge === 1 ? 'idle' : 'work')
  } else if (actor.site === 'bike' || actor.site === 'express') {
    actor.motion = ratio < 1 ? 'handle' : 'idle'
  } else {
    actor.motion = ratio < 1 ? (edge % 2 === 1 ? 'handle' : 'walk') : 'work'
  }
}

// 관찰은 플레이 시간에만 의존한다. 프레임 수나 새로고침에 따라 추첨을 반복하지 않는다.
export function observation(state) {
  const slot = Math.floor(state.time / observations.interval)
  const elapsed = state.time - slot * observations.interval
  if (!slot || elapsed >= Math.max(observations.deliverySeconds, observations.walkSeconds)) return
  const roll = (Math.imul(slot, 0x9e3779b1) >>> 0) / 2 ** 32
  if (roll < observations.deliveryChance && elapsed < observations.deliverySeconds) {
    const couriers = ['bike', 'express'].filter(key => state.owned[key])
    if (!couriers.length) return
    const site = couriers[slot % couriers.length]
    return { site, progress: elapsed / observations.deliverySeconds,
      line: site === 'bike' ? '사쿠라 바쿠신 오: 직진! 반송도 직진입니다!' : '칼스톤 라이트 오: 이 길에서는 자를 접을 필요가 없다.' }
  }
  if (roll >= observations.deliveryChance && roll < observations.deliveryChance + observations.walkChance && elapsed < observations.walkSeconds &&
      (state.owned.monument || state.revenue >= observations.directorGoal)) {
    return { site:'monument', progress: elapsed / observations.walkSeconds,
      line:'아키카와 이사장: 감탄! 당근 향이 여기까지 나는구나!' }
  }
}

function performObservation(actor, event, time) {
  const walk = event.site === 'monument'
  const progress = event.progress
  actor.x = Math.round(walk ? -84 + 168 * progress : sites[event.site][0] - 270 + 374 * progress)
  actor.y = walk ? 59 : 71
  actor.reverse = actor.back = false
  actor.animPhase = time
  actor.motion = walk ? 'walk' : 'handle'
  if (walk && ((progress >= 0.4 && progress < 0.6) || time < actor.fanUntil)) {
    actor.motion = 'handle'
    actor.animPhase = 0.25
  }
}

export function scene(canvas) {
  const c = canvas.getContext('2d', { alpha: false })
  const map = document.createElement('canvas')
  let camera = 0, drawnCamera = 0, extent = 0, stamp = '', objects = []
  const siteKeys = Object.keys(sites)
  const upgrades = items.filter(item => item.target)
  const workers = new Map(siteKeys.map(key => [key, []]))
  const buildingCounts = new Map()
  let life
  const visible = []
  let originX, originY, scale, limit
  // 피버 손님은 농장 구석 그늘·울타리 너머 등 눈에 잘 띄지 않는 곳에 조용히 나타난다.
  const baseFeverSpots = [
    [[-126, 36], [-108, 30], [-92, 38], [-112, 42]],   // 서쪽 숲 가장자리 그늘
    [[68, -28], [86, -34], [112, -26], [88, -22]],     // 북쪽 울타리·단풍나무 너머
    [[18, 88], [46, 94], [74, 86], [44, 82]]           // 남쪽 꽃길 풀숲 끝자락
  ]
  const siteFeverSpots = {
    stand: [[164, 34], [182, 40], [198, 32], [178, 28]],
    bike: [[318, -22], [338, -28], [356, -20], [334, -16]],
    sun: [[472, 48], [494, 54], [512, 44], [490, 40]],
    house: [[622, -24], [644, -30], [662, -20], [640, -16]],
    kitchen: [[784, 48], [806, 54], [824, 44], [802, 40]],
    express: [[944, -22], [966, -28], [984, -18], [962, -14]],
    crank: [[1104, 46], [1126, 52], [1144, 42], [1122, 38]],
    monument: [[1248, -24], [1268, -30], [1286, -20], [1264, -16]],
    food_truck: [[1408, 46], [1428, 52], [1448, 42], [1424, 38]],
    ramen_shop: [[1562, -22], [1582, -28], [1602, -18], [1578, -14]],
    goods_studio: [[1718, 46], [1738, 52], [1758, 42], [1734, 38]],
    sns_agency: [[1872, -22], [1892, -28], [1912, -18], [1888, -14]],
    orbital_power: [[2028, 46], [2048, 52], [2068, 42], [2044, 38]],
    carrot_complex: [[2188, -22], [2208, -28], [2228, -18], [2204, -14]],
    world_hub: [[2346, 46], [2366, 52], [2386, 42], [2362, 38]]
  }
  const feverKinds = { machan: 7, kraft: 19, still: 20 }
  const feverPalettes = {
    machan: ['#fff7fa', '#f2b8c6'], // 잊혀 가는 사진 빛 · 옅은 장미빛
    kraft: ['#fff4b8', '#cdeeff'],  // 아득한 유성 별빛 · 옅은 하늘빛
    still: ['#f4eef8', '#d9485f']   // 베일 안개빛 · 흩어지는 붉은 꽃잎
  }
  let activeFever = null
  let lastRenderTime = 0
  const vanishes = []

  function pickFeverSpot(s, slot) {
    const pool = [...baseFeverSpots]
    for (const [site, path] of Object.entries(siteFeverSpots)) {
      if (s.owned[site]) pool.push(path)
    }
    const h = Math.imul(((s.feverSeed | 0) ^ Math.imul((s.life | 0) + 1, 0x27d4eb2d)) + Math.imul(slot + 1, 0x9e3779b1), 0x85ebca6b) >>> 0
    return pool[h % pool.length]
  }

  // 초반(0~7초)은 100% 선명+반짝, 중반(7~13초) 서서히 옅어짐, 막판(13~18초) 아득하게 흐려짐
  function feverStage(elapsed) {
    return elapsed < 7 ? 'early' : elapsed < 13 ? 'mid' : 'late'
  }

  function feverAlpha(elapsed) {
    if (elapsed < 7) return 1
    if (elapsed < 13) return 1 - ((elapsed - 7) / 6) * 0.42
    const tail = Math.min(1, (elapsed - 13) / Math.max(1, fever.window - 13))
    const breathe = 0.92 + 0.08 * Math.sin(elapsed * 2.2)
    return Math.max(0.14, (0.58 - tail * 0.42) * breathe)
  }

  function drawFeverSparkles(x, y, time) {
    for (let i = 0; i < 4; i++) {
      const a = time * 2.4 + i * Math.PI / 2
      const sx = x + Math.round(Math.cos(a) * 11)
      const sy = y - 12 + Math.round(Math.sin(a) * 7)
      const bright = Math.sin(time * 6 + i * 1.7) > -0.2
      if (!bright) continue
      block(c, '#fff6a8', sx - 1, sy, 3, 1)
      block(c, '#fff6a8', sx, sy - 1, 1, 3)
      block(c, '#ffffff', sx, sy, 1, 1)
    }
  }

  function drawFeverMotes(x, y, id, time, alpha) {
    const [c1, c2] = feverPalettes[id] ?? feverPalettes.machan
    const falling = id === 'still'
    const slant = id === 'kraft' ? 6 : 0
    for (let i = 0; i < 4; i++) {
      const cycle = (time * 0.32 + i * 0.27) % 1
      const fade = Math.sin(cycle * Math.PI) * alpha * 0.72
      if (fade <= 0.03) continue
      const dx = x + Math.round(Math.sin(time * 0.8 + i * 2.1) * 9 + slant * (cycle - 0.5))
      const dy = y - 4 + (falling ? Math.round((cycle - 0.65) * 18) : -Math.round(cycle * 22))
      c.globalAlpha = fade
      block(c, i % 2 ? c2 : c1, dx, dy, i === 0 ? 2 : 1, i === 0 ? 2 : 1)
    }
  }

  const director = { kind:siteCast.monument[0], site:'monument', fanUntil:0 }
  const screenX = actor => originX + actor.x - camera
  const screenY = actor => originY + actor.y
  function showActor(actor) {
    const x = screenX(actor)
    const y = screenY(actor)
    const margin = 18
    if (x >= -margin && x < canvas.width + margin && y >= -2 && y < canvas.height + 24) visible.push(actor)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    const targetWidth = w <= 500 ? 210 : 360
    scale = Math.max(1, Math.round(Math.min(w / targetWidth, h / 260)))
    while (scale > 1 && h / scale < 200) scale--
    canvas.width = Math.round(w / scale)
    canvas.height = Math.round(h / scale)
    // 서쪽 숲 너머의 빈 땅을 줄이고 낮은 창에서는 앞길을 재배 버튼 위로 올린다.
    originX = Math.min(Math.floor(canvas.width / 2), 160)
    originY = Math.max(0, Math.min(Math.round(canvas.height * 0.52), canvas.height - Math.ceil(104 / scale) - 52))
    stamp = ''
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  onArtReady(() => { stamp = '' })

  function rebuild(s) {
    const active = siteKeys.filter(key => s.owned[key])
    extent = Math.max(0, ...active.map(key => sites[key][0]))
    // 동쪽 끝 시설과 담당자 동선까지만 보여 준다. 이미 전부 보이면 이동할 필요가 없다.
    const eastEdge = Math.max(sites.stand[0], extent) + 88
    limit = Math.max(0, eastEdge - (canvas.width - originX))
    camera = Math.min(camera, limit)
    map.width = 2 * (canvas.width - originX + limit + 2)
    map.height = canvas.height
    const base = map.getContext('2d')
    base.translate(map.width / 2, originY)
    objects = landscape(base, map.width, map.height, s)
  }

  // 같은 시설의 같은 순번은 같은 일꾼이다. 맵을 다시 그려도 경로와 동작은 이어진다.
  function syncWorkers(state) {
    const { owned } = state
    for (const [site, key] of siteKeys.entries()) {
      const count = Math.min(owned.division ? 20 : siteCast[key].length, activeUnits(state, key))
      const crew = workers.get(key)
      if (crew.length === count) continue
      if (count < crew.length) crew.length = count
      const [x, y] = sites[key]
      const d = key === 'field' ? 62 : 35
      for (let j = crew.length; j < count; j++) {
        const offset = j % 3 * 4
        const north = key === 'field' ? y - d / 2 : y - 12
        const cast = siteCast[key]
        // 자전거/직선 배송은 길가를 따라 길쭉한 직선 왕복 경로로 차별화한다.
        if (key === 'monument') {
          crew.push({ id: key + ':0', site: key, kind: cast[0], x: x - 26, y: y + 15, fanUntil: 0 })
          continue
        }
        const delivery = key === 'bike' || key === 'express' || key === 'food_truck' || key === 'world_hub'
        const station = ['sun', 'house', 'kitchen', 'crank', 'ramen_shop', 'goods_studio', 'sns_agency', 'orbital_power', 'carrot_complex'].includes(key)
        const path = delivery
          ? [[x - 52, y + 8 + offset], [x + 52, y + 8 + offset], [x + 52, y - 2 + offset], [x - 52, y - 2 + offset]]
          : [[x - d, y + offset], [x, y + d / 2 + offset], [x + d, y + offset], [x, north + offset]]
        const move = delivery ? 1.6 : station ? 1.8 : 2
        const pause = delivery ? 0.35 : station ? 1.0 : wait
        crew.push({ id: key + ':' + j, site: key, kind: cast[j % cast.length], index: j, offset: j * 2.33 + x / 45,
          move, pause, path })
      }
    }
  }

  function render(s) {
    lastRenderTime = s.time
    if (life !== s.life) {
      life = s.life
      camera = 0
      stamp = ''
      activeFever = null
      vanishes.length = 0
      buildingCounts.clear()
      for (const crew of workers.values()) crew.length = 0
    }
    // 배경은 새 시설이 보이거나 부속 설비가 바뀔 때만 갱신한다.
    const next = siteKeys.map(key => Number(s.owned[key] > 0)).join('') +
      upgrades.map(item => s.owned[item.id]).join('')
    if (stamp !== next) {
      rebuild(s)
      stamp = next
    }
    drawnCamera = camera
    c.drawImage(map, Math.round(map.width / 2 - originX + camera), 0, canvas.width, canvas.height,
      0, 0, canvas.width, canvas.height)
    if (buildingCounts.get('division') !== s.owned.division || siteKeys.some(key => buildingCounts.get(key) !== s.owned[key])) {
      buildingCounts.set('division', s.owned.division)
      syncWorkers(s)
      for (const key of siteKeys) buildingCounts.set(key, s.owned[key])
    }
    visible.length = 0
    for (const object of objects) {
      const left = originX + object.x - camera - object.sprite.anchorX
      if (left < canvas.width && left + object.sprite.image.width > 0) visible.push(object)
    }
    const event = observation(s)
    const participant = event && (workers.get(event.site)[0] ?? director)
    for (const crew of workers.values()) {
      for (const actor of crew) {
        if (actor === participant) continue
        if (s.life >= 2 && s.owned.division && s.time - s.divisionAt < 3 &&
            (actor.site === 'field' || actor.site === 'stand') &&
            actor.index >= rebirth.staff && actor.index < rebirth.firstCrew) {
          // 물약 직후에만 기존 경로에 한 쌍씩 등장한다. 다음 구매는 대기 없이 합류한다.
          const age = s.time - s.divisionAt - (actor.index - rebirth.staff) * 0.48
          if (age < 0) continue
          actor.appearance = Math.max(0, 1 - age / 0.52)
        } else if (actor.appearance) actor.appearance = 0
        actor.encounter = null
        if (actor.site === 'monument') {
          actor.x = sites.monument[0] - 26
          actor.y = sites.monument[1] + 15
        }
        position(actor, s.time)
        showActor(actor)
      }
    }
    if (participant) {
      participant.encounter = event
      performObservation(participant, event, s.time)
      showActor(participant)
    }
    if (visitor(s)) {
      const iv = feverInterval(s)
      const slot = Math.floor((s.time - fever.start) / iv)
      const elapsed = (s.time - fever.start) % iv
      const id = feverGuest(s)
      if (!activeFever || activeFever.slot !== slot || activeFever.id !== id || activeFever.seed !== (s.feverSeed ?? 0)) {
        activeFever = {
          slot, id, seed: s.feverSeed ?? 0,
          actor: {
            kind: feverKinds[id] ?? 7, fever: id, offset: 0, move: 5.5, pause: 2.4,
            path: pickFeverSpot(s, slot)
          }
        }
      }
      const guest = activeFever.actor
      guest.elapsed = elapsed
      guest.stage = feverStage(elapsed)
      guest.alpha = feverAlpha(elapsed)
      position(guest, elapsed)
      showActor(guest)
    } else if (activeFever && !visitor(s)) {
      activeFever = null
    }
    visible.sort((a,b) => a.y - b.y)
    for (const a of visible) {
      const x = screenX(a)
      const y = screenY(a)
      if (a.sprite) c.drawImage(a.sprite.image, x - a.sprite.anchorX, y - a.sprite.anchorY)
      else if (a.fever) {
        const alpha = a.alpha ?? 1
        const stage = a.stage ?? 'early'
        c.save()
        if (stage === 'early') {
          // 초반(0~7초): 선명한 본체 + 밝은 반짝임 오라
          person(c, x, y, a.kind, a.animPhase ?? a.phase, a.reverse, a.back, a.motion, false)
          drawFeverSparkles(x, y, s.time)
        } else {
          // 중반·막판(7~18초): 서서히 옅어지며 안개 그림자 + 잔상 + 아득한 빛가루
          c.globalAlpha = alpha * 0.34
          tile(c, '#ece6f8', x, y, 10, 3)
          const trailX = x + (a.reverse ? 2 : -2)
          c.globalAlpha = alpha * (stage === 'late' ? 0.32 : 0.18)
          person(c, trailX, y - 1, a.kind, a.animPhase ?? a.phase, a.reverse, a.back, a.motion, true)
          c.globalAlpha = alpha
          person(c, x, y, a.kind, a.animPhase ?? a.phase, a.reverse, a.back, a.motion, true)
          drawFeverMotes(x, y, a.fever, s.time, alpha)
        }
        c.restore()
      } else {
        person(c, x, y, a.kind, a.animPhase ?? a.phase, a.reverse, a.back, a.motion)
        if (a.appearance) {
          const spread = Math.round(5 + 11 * (1 - a.appearance))
          for (let side of [-1, 1]) {
            block(c, '#fbf5ff', x + spread * side - 1, y - 17, 3, 1)
            block(c, '#bc83ef', x + spread * side, y - 18, 1, 3)
          }
        }
      }
    }
    // 발견 직후 아득하게 흩어져 사라지는 잔상 연출
    for (let i = vanishes.length - 1; i >= 0; i--) {
      const v = vanishes[i]
      const age = s.time - v.at
      if (age < 0 || age >= 2.2) { vanishes.splice(i, 1); continue }
      const ratio = age / 2.2
      const fade = (1 - ratio) * (1 - ratio)
      const vx = originX + v.x - camera
      const vy = originY + v.y - Math.round(ratio * 7)
      c.save()
      c.globalAlpha = fade * 0.62
      person(c, vx, vy, v.kind, v.at, v.reverse, v.back, 'idle', true)
      const [c1, c2] = feverPalettes[v.fever] ?? feverPalettes.machan
      for (let k = 0; k < 8; k++) {
        const ang = k * Math.PI / 4 + ratio * 0.8
        const px = vx + Math.round(Math.cos(ang) * (4 + ratio * 16))
        const py = vy - 10 + Math.round(Math.sin(ang) * (3 + ratio * 10) - ratio * 12)
        c.globalAlpha = fade * 0.85
        block(c, k % 2 ? c2 : c1, px, py, k % 3 === 0 ? 2 : 1, k % 3 === 0 ? 2 : 1)
      }
      c.restore()
    }
  }
  function pan(value) {
    camera = Math.max(0, Math.min(limit, Math.round(value)))
  }
  return {
    get place() {
      if (camera > 2220) return '세계 물류 허브'
      if (camera > 2060) return '당근 산업단지'
      if (camera > 1900) return '궤도 수신 기지'
      if (camera > 1750) return '미디어 홍보관'
      if (camera > 1600) return '당근 굿즈 공방'
      if (camera > 1440) return '라멘·푸드트럭 거리'
      if (camera > 1130) return '황금 당근 광장'
      if (camera > 980) return '동력 훈련장'
      if (camera > 820) return '직선 물류관'
      if (camera > 660) return '조리 실습동'
      return camera > 360 ? '과학부 실습장' : camera > 125 ? '학원 동문' : '학원 앞마당'
    },
    render, get camera() { return camera }, get limit() { return limit },
    get originX() { return originX }, get originY() { return originY },
    focus(id) { if (id in sites) pan(sites[id][0]) },
    focusX(wx) { pan(wx) },
    feverSpot() {
      return activeFever ? { x: activeFever.actor.x, y: activeFever.actor.y, fever: activeFever.id } : null
    },
    vanish(actor) {
      if (!actor?.fever) return
      vanishes.push({
        kind: actor.kind, fever: actor.fever, x: actor.x, y: actor.y,
        reverse: actor.reverse, back: actor.back, at: lastRenderTime
      })
    },
    drag(from, dx) { pan(from - dx * canvas.width / canvas.clientWidth) },
    hit(x, y) {
      if (x < 0 || y < 0 || x >= canvas.clientWidth || y >= canvas.clientHeight) return
      const px = Math.floor(x * canvas.width / canvas.clientWidth) + drawnCamera - originX
      const py = Math.floor(y * canvas.height / canvas.clientHeight) - originY
      const near = a => Math.abs(a.x - px) <= 11 && py >= a.y - 22 && py <= a.y + 2
      for (let i = visible.length - 1; i >= 0; i--) {
        const a = visible[i]
        if (a.sprite) {
          if (a.sprite.covers(px - a.x, py - a.y)) {
            if (a.site === 'monument') {
              const attendant = workers.get(a.site)[0]
              if (!attendant.encounter) return attendant
            }
            return
          }
        } else if (near(a)) return a
      }
    }
  }
}
