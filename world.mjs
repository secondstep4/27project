import { block, tile, field, crate, icons, person, crop, facilitySprite, hoeSprite, onArtReady } from './art.mjs'
import { items } from './data.mjs'
import { visitor } from './game.mjs'

const ink = '#363237'
const cream = '#fff7d7'
const grass = '#a6d953'
const wood = '#934a2f'

// 맵 중앙 기준 좌표. 동쪽 시설에 맞춰 이동 범위를 늘린다.
const sites = {
  field: [0, 0], stand: [139, -13], bike: [291, 20],
  sun: [443, -8], house: [595, 17]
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

const leaves = [false, true].map(autumn =>
  spriteLayer(48, 57, 24, 55, (c, x, y) => tree(c, x, y, autumn)))

function landscape(c, width, height, s) {
  const left = -Math.floor(width / 2)
  // 지평선·학교·뒤쪽 숲을 맵 월드 좌표에 고정해 화면 높이가 줄어도 밭·울타리와 겹치지 않게 한다.
  const horizon = -112
  skyline(c, left, width, horizon)
  school(c, -50, horizon + 30)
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
  for (const [id, [x, y]] of Object.entries(sites)) {
    if (!s.owned[id] || id === 'field') continue
    const upgrade = items.find(item => item.target === id)
    const hasUpgrade = Boolean(upgrade && s.owned[upgrade.id])
    const sprite = spriteLayer(120, 80, 60, 60, (ctx, px, py) => {
      if (!facilitySprite(ctx, px, py, id, hasUpgrade) && hasUpgrade) {
        block(ctx, ink, px + 20, py - 57, 3, 39)
        block(ctx, '#ffac36', px + 22, py - 57, 14, 9)
        if (id === 'stand' || id === 'bike') crate(ctx, px + 29, py)
        if (id === 'house') block(ctx, '#fff6a5', px - 32, py - 29, 60, 3)
      }
    })
    objects.push({ x, y, sprite })
  }
  return objects
}

// 시설별 담당 캐릭터(roster 인덱스): 5시설 모두 2인 콤비 배치
const siteCast = {
  field: [0, 1],   // 스페셜 위크 · 하루 우라라
  stand: [2, 8],   // 골드 쉽 · 에어 그루브
  bike: [3, 4],    // 사쿠라 바쿠신 오 · 사일런스 스즈카
  sun: [5, 10],    // 아그네스 타키온 · 맨하탄 카페
  house: [6, 9]    // 라이스 샤워 · 미호노 부르봉
}

const wait = 0.6
function position(actor, time) {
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
  if (actor.site === 'stand') {
    actor.motion = ratio < 1 ? (edge % 2 === 1 ? 'handle' : 'walk') : (edge === 1 ? 'idle' : 'work')
  } else if (actor.site === 'bike') {
    actor.motion = ratio < 1 ? 'handle' : 'idle'
  } else {
    actor.motion = ratio < 1 ? (edge % 2 === 1 ? 'handle' : 'walk') : 'work'
  }
}

export function scene(canvas) {
  const c = canvas.getContext('2d', { alpha: false })
  const map = document.createElement('canvas')
  let camera = 0, extent = 0, stamp = '', objects = []
  const siteKeys = Object.keys(sites)
  const upgrades = items.filter(item => item.target)
  const workers = new Map(siteKeys.map(key => [key, []]))
  const buildingCounts = new Map()
  const visible = []
  let originX, originY, scale, limit, rare
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    const targetWidth = w <= 500 ? 210 : 360
    scale = Math.max(1, Math.round(Math.min(w / targetWidth, h / 280)))
    while (scale > 1 && h / scale < 235) scale--
    canvas.width = Math.round(w / scale)
    canvas.height = Math.round(h / scale)
    originX = Math.floor(canvas.width / 2)
    originY = Math.round(canvas.height * 0.52)
    stamp = ''
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  onArtReady(() => { stamp = '' })

  function rebuild(s) {
    const active = siteKeys.filter(key => s.owned[key])
    extent = Math.max(0, ...active.map(key => sites[key][0]))
    limit = Math.max(0, extent + 105 - originX)
    camera = Math.min(camera, limit)
    map.width = (originX + extent + 200) * 2
    map.height = canvas.height
    const base = map.getContext('2d')
    base.translate(map.width / 2, originY)
    objects = landscape(base, map.width, map.height, s)
  }

  // 같은 시설의 같은 순번은 같은 일꾼이다. 맵을 다시 그려도 경로와 동작은 이어진다.
  function syncWorkers(owned) {
    for (const [site, key] of siteKeys.entries()) {
      const count = Math.min(20, owned[key])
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
        const path = key === 'bike'
          ? [[x - 52, y + 8 + offset], [x + 52, y + 8 + offset], [x + 52, y - 2 + offset], [x - 52, y - 2 + offset]]
          : [[x - d, y + offset], [x, y + d / 2 + offset], [x + d, y + offset], [x, north + offset]]
        const move = key === 'bike' ? 1.6 : (key === 'sun' || key === 'house') ? 1.8 : 2
        const pause = key === 'bike' ? 0.35 : (key === 'sun' || key === 'house') ? 1.0 : wait
        crew.push({ id: key + ':' + j, site: key, kind: cast[j % cast.length], offset: j * 2.33 + x / 45,
          move, pause, path })
      }
    }
  }

  function render(s) {
    // 배경은 새 시설이 보이거나 부속 설비가 바뀔 때만 갱신한다.
    const next = siteKeys.map(key => Number(s.owned[key] > 0)).join('') +
      upgrades.map(item => s.owned[item.id]).join('')
    if (stamp !== next) {
      rebuild(s)
      stamp = next
    }
    c.drawImage(map, Math.round(map.width / 2 - originX + camera), 0, canvas.width, canvas.height,
      0, 0, canvas.width, canvas.height)
    // 피버 방문자(오구리 캡)는 카메라가 아니라 맵 월드 좌표(50, 47)에 고정한다.
    rare = visitor(s) ? { x: 50, y: 47, kind: 7, fever: true, reverse: true, back: false, motion: 'handle', animPhase: s.time } : null
    if (siteKeys.some(key => buildingCounts.get(key) !== s.owned[key])) {
      syncWorkers(s.owned)
      for (const key of siteKeys) buildingCounts.set(key, s.owned[key])
    }
    visible.length = 0
    for (const object of objects) {
      const left = originX + object.x - camera - object.sprite.anchorX
      if (left < canvas.width && left + object.sprite.image.width > 0) visible.push(object)
    }
    for (const crew of workers.values()) {
      for (const actor of crew) {
        position(actor, s.time)
        const x = originX + actor.x - camera
        if (x >= -14 && x <= canvas.width + 14) visible.push(actor)
      }
    }
    if (rare) {
      const rx = originX + rare.x - camera
      if (rx >= -18 && rx <= canvas.width + 18) visible.push(rare)
    }
    visible.sort((a,b) => a.y - b.y)
    for (const a of visible) {
      const x = originX + a.x - camera
      const y = originY + a.y
      if (a.sprite) c.drawImage(a.sprite.image, x - a.sprite.anchorX, y - a.sprite.anchorY)
      else {
        person(c, x, y, a.kind, a.animPhase ?? a.phase, a.reverse, a.back, a.motion)
        if (a.fever) {
          for (let i = 0; i < 3; i++) {
            const dx = x + Math.round(Math.cos(s.time * 2 + i * 2) * 14)
            const dy = y - 13 + Math.round(Math.sin(s.time * 2 + i * 2) * 12)
            block(c, '#fffcd8', dx - 2, dy, 5, 1)
            block(c, '#fffcd8', dx, dy - 2, 1, 5)
          }
        }
      }
    }
  }
  function pan(value) {
    camera = Math.max(0, Math.min(limit, Math.round(value)))
  }
  return {
    render, get camera() { return camera }, get limit() { return limit },
    focus(id) { if (id in sites) pan(sites[id][0]) },
    drag(from, dx) { pan(from - dx / scale) },
    hit(x, y) {
      const px = Math.floor(x * canvas.width / canvas.clientWidth) + camera - originX
      const py = Math.floor(y * canvas.height / canvas.clientHeight) - originY
      const near = a => Math.abs(a.x - px) <= 11 && py >= a.y - 22 && py <= a.y + 2
      if (rare && near(rare)) return rare
      for (let i = visible.length - 1; i >= 0; i--) {
        const a = visible[i]
        if (a.sprite) {
          if (a.sprite.covers(px - a.x, py - a.y)) return
        } else if (near(a)) return a
      }
    }
  }
}
