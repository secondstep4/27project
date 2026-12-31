// 27project [05] 아트 W08 · 24x24 5레이어 2차 창작 픽셀아트 생성기
// 외부 패키지 없이 Node 내장 zlib로 투명 PNG와 앵커 메타데이터 JSON을 생성한다.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'assets', 'samples')

// --- 최소 PNG 인코더 (RGBA 8-bit, 완전 투명 배경 지원) ---
const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
  crcTable[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const t = Buffer.from(type, 'ascii')
  const body = Buffer.concat([t, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}
function encodePNG(width, height, rgba) {
  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function parseHex(hex) {
  if (!hex || hex === 'transparent') return [0, 0, 0, 0]
  const h = hex.startsWith('#') ? hex.slice(1) : hex
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255
  return [r, g, b, a]
}

class Surface {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = Buffer.alloc(width * height * 4)
  }
  px(x, y, hex) {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return
    const [r, g, b, a] = Array.isArray(hex) ? hex : parseHex(hex)
    if (a === 0) return
    const i = (iy * this.width + ix) * 4
    if (a === 255 || this.data[i + 3] === 0) {
      this.data[i] = r
      this.data[i + 1] = g
      this.data[i + 2] = b
      this.data[i + 3] = a
    } else {
      const sa = a / 255
      const da = this.data[i + 3] / 255
      const oa = sa + da * (1 - sa)
      this.data[i] = Math.round((r * sa + this.data[i] * da * (1 - sa)) / oa)
      this.data[i + 1] = Math.round((g * sa + this.data[i + 1] * da * (1 - sa)) / oa)
      this.data[i + 2] = Math.round((b * sa + this.data[i + 2] * da * (1 - sa)) / oa)
      this.data[i + 3] = Math.round(oa * 255)
    }
  }
  rect(x, y, w, h, hex) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) this.px(x + dx, y + dy, hex)
    }
  }
  fill(hex) {
    this.rect(0, 0, this.width, this.height, hex)
  }
  ascii(ox, oy, rows, palette) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y]
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]
        if (ch === '.' || ch === ' ') continue
        const col = palette[ch]
        if (col) this.px(ox + x, oy + y, col)
      }
    }
  }
  blit(src, dx, dy, flipX = false) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const sx = flipX ? src.width - 1 - x : x
        const si = (y * src.width + sx) * 4
        const a = src.data[si + 3]
        if (a === 0) continue
        this.px(dx + x, dy + y, [src.data[si], src.data[si + 1], src.data[si + 2], a])
      }
    }
  }
  flipHorizontal() {
    const out = new Surface(this.width, this.height)
    out.blit(this, 0, 0, true)
    return out
  }
  scale(factor) {
    const out = new Surface(this.width * factor, this.height * factor)
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const si = (y * this.width + x) * 4
        const rgba = [this.data[si], this.data[si + 1], this.data[si + 2], this.data[si + 3]]
        if (rgba[3] === 0) continue
        out.rect(x * factor, y * factor, factor, factor, rgba)
      }
    }
    return out
  }
  save(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, encodePNG(this.width, this.height, this.data))
  }
}

// --- 공통 F안 팔레트 (현행 art.mjs / world.mjs와 통일) ---
const PAL = {
  ink: '#382b30',
  white: '#fff7da',
  cream: '#f2e8cc',
  skin: '#ffdec0',
  skinShade: '#eab58b',
  blush: '#f79fa6',
  earPink: '#f5b0b8',
  shadow: '#24382752',
  grass: '#a6d953',
  grassDark: '#78b74b',
  grassLight: '#c1e759',
  dirt: '#f7d17c',
  dirtEdge: '#d69e54',
  soil: '#b56838',
  soilDark: '#85432a',
  carrot: '#ff7b24',
  carrotHi: '#ffcb4b',
  carrotDark: '#c94c24',
  leaf: '#489747',
  leafHi: '#96df48',
  wood: '#d78544',
  woodHi: '#ffcb73',
  woodDark: '#87482c'
}

// 순서가 런타임 kind 번호와 1:1로 연결된다.
const CHARACTERS = {
  spe: {
    id: 'spe',
    name: '스페셜 위크',
    site: 'field',
    role: '당근밭 일꾼 (수확)',
    earAccSide: 'right',
    defaultOutfit: 'apron',
    prop: 'carrot',
    hair: '#5c3c35',
    hairHi: '#85594d',
    hairDark: '#3f2625',
    eye: '#7c459c',
    hasBlaze: true,
    hairStyle: 'bob',
    tailStyle: 'full',
    accStyle: 'ribbon',
    accMain: '#6e5bb8',
    accSub: '#c9beff'
  },
  urara: {
    id: 'urara',
    name: '하루 우라라',
    site: 'field',
    role: '당근밭 일꾼 (운반)',
    earAccSide: 'left', // 암말 좌측 귀 장식
    defaultOutfit: 'uniform',
    prop: 'carrot',
    hair: '#f48fb4',
    hairHi: '#ffc2d9',
    hairDark: '#c45b85',
    eye: '#c44574',
    hasBlaze: false,
    hairStyle: 'fluffy',
    tailStyle: 'short',
    accStyle: 'ribbon',
    accMain: '#fcfbff',
    accSub: '#ff6d9c'
  },
  golshi: {
    id: 'golshi',
    name: '골드 쉽',
    site: 'stand',
    role: '교내 가판대 (호객)',
    earAccSide: 'right',
    defaultOutfit: 'uniform',
    prop: 'crate',
    hair: '#e5ecf5',
    hairHi: '#ffffff',
    hairDark: '#a5b3c7',
    eye: '#c78834',
    hasBlaze: false,
    hairStyle: 'long',
    tailStyle: 'long',
    accStyle: 'crest',
    accMain: '#d93848',
    accSub: '#f5cc4c'
  },
  bakushin: {
    id: 'bakushin',
    name: '사쿠라 바쿠신 오',
    site: 'bike',
    role: '직선 특급 배송',
    earAccSide: 'right',
    defaultOutfit: 'jersey',
    prop: 'crate',
    hair: '#d96b38',
    hairHi: '#ff9d63',
    hairDark: '#993e1f',
    eye: '#38995a',
    hasBlaze: false,
    hairStyle: 'pony',
    tailStyle: 'full',
    accStyle: 'ribbon',
    accMain: '#e03e4d',
    accSub: '#fcfbff'
  },
  suzuka: {
    id: 'suzuka',
    name: '사일런스 스즈카',
    site: 'bike',
    role: '직선 특급 배송 (질주)',
    earAccSide: 'right',
    defaultOutfit: 'jersey',
    prop: 'crate',
    hair: '#e67d39',
    hairHi: '#ffaf63',
    hairDark: '#ad4f23',
    eye: '#379c59',
    hasBlaze: false,
    hairStyle: 'long',
    tailStyle: 'long',
    accStyle: 'ribbon',
    accMain: '#47b863',
    accSub: '#ffd54a'
  },
  tachyon: {
    id: 'tachyon',
    name: '아그네스 타키온',
    site: 'sun',
    role: '태양광 발전소 (실험)',
    earAccSide: 'right',
    defaultOutfit: 'labcoat',
    prop: 'flask',
    hair: '#9e6847',
    hairHi: '#cc936a',
    hairDark: '#69402a',
    eye: '#cf3848',
    hasBlaze: false,
    hairStyle: 'fluffy',
    tailStyle: 'short',
    accStyle: 'clip',
    accMain: '#4ca87a',
    accSub: '#fcfbff'
  },
  rice: {
    id: 'rice',
    name: '라이스 샤워',
    site: 'house',
    role: '유리 온실 (재배)',
    earAccSide: 'right',
    defaultOutfit: 'uniform',
    prop: 'carrot',
    hair: '#4f3638',
    hairHi: '#755356',
    hairDark: '#332024',
    eye: '#8f549c',
    hasBlaze: false,
    hairStyle: 'wavy',
    tailStyle: 'long',
    accStyle: 'hat', // 남색 미니 모자 + 파란 장미
    accMain: '#2f3b66',
    accSub: '#4f82f0'
  },
  machan: {
    id: 'machan',
    name: '애스톤 마짱',
    site: 'fever',
    role: '피버 희귀 방문자 (마스코트)',
    earAccSide: 'left', // 암말 좌측 귀 장식
    defaultOutfit: 'uniform',
    prop: 'plush',
    hair: '#ad3845',
    hairHi: '#db5c6a',
    hairDark: '#6e1f2b',
    eye: '#e09b34',
    hasBlaze: false,
    hairStyle: 'fluffy',
    tailStyle: 'short',
    accStyle: 'ribbon',
    accMain: '#e03c4b',
    accSub: '#fcfbff',
    fever: true
  },
  airgroove: {
    id: 'airgroove',
    name: '에어 그루브',
    site: 'stand',
    role: '교내 가판대 2호 (회계 단속)',
    earAccSide: 'left', // 암말 좌측 귀 장식
    defaultOutfit: 'uniform',
    prop: 'ledger',
    hair: '#69463c',
    hairHi: '#966b5d',
    hairDark: '#422825',
    eye: '#b57f33',
    hasBlaze: false,
    hairStyle: 'pony',
    tailStyle: 'long',
    accStyle: 'crest',
    accMain: '#e8b648',
    accSub: '#d93848'
  },
  bourbon: {
    id: 'bourbon',
    name: '미호노 부르봉',
    site: 'house',
    role: '유리 온실 2호 (온습도 관리)',
    earAccSide: 'right',
    defaultOutfit: 'jersey',
    prop: 'clipboard',
    hair: '#a84f48',
    hairHi: '#d9766e',
    hairDark: '#6e2e2d',
    eye: '#c7a43a',
    hasBlaze: false,
    hairStyle: 'bob',
    tailStyle: 'full',
    accStyle: 'clip',
    accMain: '#fcfbff',
    accSub: '#4f82f0'
  },
  cafe: {
    id: 'cafe',
    name: '맨하탄 카페',
    site: 'sun',
    role: '태양광 발전소 2호 (계측 보조)',
    earAccSide: 'right',
    defaultOutfit: 'uniform',
    prop: 'coffee',
    hair: '#3a3542',
    hairHi: '#5c5569',
    hairDark: '#241f2b',
    eye: '#e0b338',
    hasBlaze: false,
    hairStyle: 'long',
    tailStyle: 'long',
    accStyle: 'ribbon',
    accMain: '#383040',
    accSub: '#e0b338'
  },
  fine: {
    id: 'fine', name: '파인 모션', site: 'kitchen', role: '특식 조리실 1호 (국물 시식)',
    earAccSide: 'left', defaultOutfit: 'apron', prop: 'bowl',
    hair: '#ac6343', hairHi: '#e09058', hairDark: '#74402b', eye: '#328050',
    hairStyle: 'wavy', tailStyle: 'long', accStyle: 'crown', accMain: '#ffd857', accSub: '#26be76'
  },
  bono: {
    id: 'bono', name: '히시 아케보노', site: 'kitchen', role: '특식 조리실 2호 (대형 솥 담당)',
    earAccSide: 'right', defaultOutfit: 'apron', prop: 'ladle',
    hair: '#613d35', hairHi: '#95604b', hairDark: '#472636', eye: '#bc375f',
    hairStyle: 'fluffy', tailStyle: 'full', accStyle: 'ribbon', accMain: '#ff5477', accSub: '#fff3a2'
  },
  light: {
    id: 'light', name: '칼스톤 라이트 오', site: 'express', role: '직선 특급 물류소 1호 (직송)',
    earAccSide: 'right', defaultOutfit: 'jersey', prop: 'parcel',
    hair: '#292a42', hairHi: '#53648c', hairDark: '#1c1834', eye: '#49c4e8',
    hairStyle: 'long', tailStyle: 'long', hasBlaze: true, accStyle: 'clip', accMain: '#38bbee', accSub: '#fff1a9'
  },
  curren: {
    id: 'curren', name: '카렌짱', site: 'express', role: '직선 특급 물류소 2호 (홍보)',
    earAccSide: 'left', defaultOutfit: 'uniform', prop: 'phone',
    hair: '#d9d3db', hairHi: '#fffbf7', hairDark: '#928697', eye: '#b5345c',
    hairStyle: 'bob', tailStyle: 'short', accStyle: 'ribbon', accMain: '#ee2846', accSub: '#faf6fb'
  },
  gentildonna: {
    id: 'gentildonna', name: '젠틸돈나', site: 'crank', role: '완력 동력 발전소 1호 (핸들 조작)',
    earAccSide: 'left', defaultOutfit: 'jersey', prop: 'wheel',
    hair: '#803331', hairHi: '#bc5242', hairDark: '#4a1c31', eye: '#a32242',
    hairStyle: 'wavy', tailStyle: 'full', accStyle: 'hat', accMain: '#411d38', accSub: '#ff453e'
  },
  ryan: {
    id: 'ryan', name: '메지로 라이언', site: 'crank', role: '완력 동력 발전소 2호 (근력 훈련)',
    earAccSide: 'right', defaultOutfit: 'jersey', prop: 'barbell',
    hair: '#794b46', hairHi: '#be896b', hairDark: '#482f37', eye: '#4076a4',
    hairStyle: 'bob', tailStyle: 'short', hasBlaze: true, accStyle: 'diamond', accMain: '#49bfbc', accSub: '#fff7d6'
  },
  akikawa: {
    id: 'akikawa', name: '아키카와 이사장', site: 'monument', role: '황금 당근 기념비 제막식',
    earAccSide: null, defaultOutfit: 'uniform', prop: 'fan',
    hair: '#e7892d', hairHi: '#ffbf57', hairDark: '#a9441e', eye: '#409dcc',
    hairStyle: 'long', tailStyle: 'none', accStyle: 'catHat', accMain: '#fff7da', accSub: '#4d96c5'
  },
  mcqueen: {
    id: 'mcqueen', name: '메지로 맥퀸', site: 'fever', role: '당근 파르페 품평 (스위츠 방문)',
    earAccSide: 'right', defaultOutfit: 'uniform', prop: 'parfait',
    hair: '#cdc0de', hairHi: '#f3edfc', hairDark: '#8b7da6', eye: '#6d57a8',
    hairStyle: 'long', tailStyle: 'long', accStyle: 'ribbon', accMain: '#47a89a', accSub: '#ffd54a',
    fever: true
  },
  kraft: {
    id: 'kraft', name: '라인 크라프트', site: 'fever', role: '피버 방문자 2호 (유성 티아라)',
    earAccSide: 'left', defaultOutfit: 'uniform', prop: 'starribbon',
    hair: '#784634', hairHi: '#ad6f55', hairDark: '#4a281e', eye: '#359e5a',
    hasBlaze: true, hairStyle: 'kraft', tailStyle: 'short',
    accStyle: 'star', accMain: '#ffd54a', accSub: '#6bd1f5',
    fever: true
  },
  still: {
    id: 'still', name: '스틸 인 러브', site: 'fever', role: '피버 방문자 3호 (붉은 장미 베일)',
    earAccSide: 'left', defaultOutfit: 'uniform', prop: 'rose',
    hair: '#94624c', hairHi: '#c7947b', hairDark: '#5e382a', eye: '#c93648',
    hasBlaze: true, hairStyle: 'long', tailStyle: 'long',
    accStyle: 'veil', accMain: '#fcfbff', accSub: '#c93648',
    fever: true
  }
}

// --- 의상 4종 팔레트 (트레센 교복 · 체육복 · 농장 앞치마 · 실험 가운) ---
const OUTFITS = {
  uniform: {
    id: 'uniform',
    name: '트레센 하복 교복',
    sleeve: '#bdb0ea',
    top: '#fcfbff',
    topShade: '#e3def2',
    vest: '#6a56b5',
    vestDark: '#4f3e8f',
    ribbon: '#3d345e',
    gold: '#f5cc4c',
    bottom: '#fcfbff',
    bottomShade: '#dcd7ed',
    sock: '#fcfbff',
    shoe: '#6e4942'
  },
  jersey: {
    id: 'jersey',
    name: '트레센 체육복',
    sleeve: '#c91f35',
    top: '#c91f35',
    topShade: '#9e1528',
    center: '#fcfbff',
    centerShade: '#e3dfe3',
    bottom: '#c91f35',
    bottomShade: '#9e1528',
    sock: '#fcfbff',
    shoe: '#c91f35'
  },
  apron: {
    id: 'apron',
    name: '농장 앞치마',
    sleeve: '#fcfbff',
    top: '#fcfbff',
    topShade: '#e3def2',
    collar: '#549c6e',
    accent: '#ffd54a',
    bottom: '#549c6e',
    bottomShade: '#3b7350',
    sock: '#fcfbff',
    shoe: '#8a5130'
  },
  labcoat: {
    id: 'labcoat',
    name: '과학부 실험 가운',
    sleeve: '#fcfbff',
    top: '#fcfbff',
    topShade: '#dce3eb',
    vest: '#6e343c',
    ribbon: '#4ca87a',
    bottom: '#fcfbff',
    bottomShade: '#d5dde6',
    sock: '#3c3642',
    shoe: '#5c3b35'
  }
}

// --- 4모션 × 7프레임 ---
const FRAMES = [
  { id: 'idle_0', motion: 'idle', step: 0, bobY: 0 },
  { id: 'walk_0', motion: 'walk', step: 0, bobY: -1 },
  { id: 'walk_1', motion: 'walk', step: 1, bobY: 0 },
  { id: 'work_0', motion: 'work', step: 0, bobY: 0 },
  { id: 'work_1', motion: 'work', step: 1, bobY: 1 },
  { id: 'handle_0', motion: 'handle', step: 0, bobY: -1 },
  { id: 'handle_1', motion: 'handle', step: 1, bobY: 0 }
]

const DIRS = ['SE', 'SW', 'NE', 'NW']

function getHandAnchor(dir, frame) {
  const isLeft = dir === 'SW' || dir === 'NW'
  const isBack = dir === 'NE' || dir === 'NW'
  let hx = 17
  let hy = 16 + frame.bobY
  if (frame.motion === 'work') {
    hx = 17
    hy = 17 + frame.step
  } else if (frame.motion === 'handle') {
    hx = 18
    hy = 15 + frame.bobY
  }
  if (isBack) {
    hx = 16
    hy = 15 + frame.bobY
  }
  if (isLeft) hx = 23 - hx
  return [hx, hy]
}

function drawTailLayer(char, baseDir, frame) {
  const s = new Surface(24, 24)
  if (char.tailStyle === 'none') return s
  const isBack = baseDir === 'NE'
  const wag = (frame.motion === 'walk' || frame.motion === 'work') ? (frame.step ? 1 : -1) : 0
  const by = frame.bobY
  const p = { '#': PAL.ink, H: char.hair, h: char.hairHi, d: char.hairDark }

  if (!isBack) {
    if (char.tailStyle === 'short') {
      s.ascii(3, 15 + by + Math.max(0, wag), [
        '..##..',
        '.#hH#.',
        '#HHd#.',
        '.###..'
      ], p)
    } else if (char.tailStyle === 'long') {
      s.ascii(2, 14 + by, [
        '...##.',
        '..#hH#',
        '.#HHd#',
        '#HHd#.',
        '#Hdd#.',
        '.###..'
      ], p)
    } else {
      s.ascii(2, 15 + by, [
        '..###.',
        '.#hHH#',
        '#HHHd#',
        '.#dd#.',
        '..##..'
      ], p)
    }
  } else {
    const tx = 8 + wag
    if (char.tailStyle === 'short') {
      s.ascii(tx, 15 + by, [
        '..###.',
        '.#hHH#',
        '.#HHd#',
        '..###.'
      ], p)
    } else if (char.tailStyle === 'long') {
      s.ascii(tx - 1, 15 + by, [
        '..###.',
        '.#hHH#',
        '.#HHd#',
        '#HHdd#',
        '#Hdd#.',
        '.###..'
      ], p)
    } else {
      s.ascii(tx, 15 + by, [
        '..###.',
        '.#hHH#',
        '#HHHd#',
        '.#Hdd#',
        '..###.'
      ], p)
    }
  }
  return s
}

function drawBodyLayer(baseDir, frame, eyeColor = '#4a3a6b') {
  const s = new Surface(24, 24)
  const isBack = baseDir === 'NE'
  const by = frame.bobY
  const p = {
    '#': PAL.ink,
    s: PAL.skin,
    S: PAL.skinShade,
    b: PAL.blush,
    e: eyeColor,
    w: PAL.white
  }

  if (!isBack) {
    s.ascii(5, 5 + by, [
      '..##########..',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssss#sss#s#.',
      '.#ssssessses#.',
      '.#sssbssssbs#.',
      '..#sSssssSs#..',
      '...########...'
    ], p)
  } else {
    s.ascii(5, 5 + by, [
      '..##########..',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '.#ssssssssss#.',
      '..#SSSSSSSS#..',
      '...########...'
    ], p)
  }

  s.rect(10, 13 + by, 4, 2, PAL.skinShade)
  s.rect(9, 14 + by, 6, 5, PAL.skin)

  if (frame.motion === 'idle') {
    s.ascii(6, 14 + by, [
      '.##......##.',
      '#s#......#s#',
      '#s#......#s#',
      '.##......##.'
    ], p)
  } else if (frame.motion === 'walk') {
    if (frame.step === 0) {
      s.ascii(6, 14 + by, [
        '.##......##.',
        '#s#......#s#',
        '.##.......#s#',
        '..........##'
      ], p)
    } else {
      s.ascii(6, 14 + by, [
        '.##......##.',
        '#s#......#s#',
        '#s#......##.',
        '.##.........'
      ], p)
    }
  } else if (frame.motion === 'work') {
    const armY = 14 + by + frame.step
    s.ascii(6, armY, [
      '.##......###.',
      '#s#......#ss#',
      '.##.......###'
    ], p)
  } else if (frame.motion === 'handle') {
    s.ascii(6, 13 + by, [
      '.........###.',
      '.##......#ss#',
      '#s#......###.',
      '.##..........'
    ], p)
  }

  if (frame.motion === 'walk') {
    if (frame.step === 0) {
      s.ascii(8, 19, [
        '#s#.##.',
        '###.#s#',
        '....###'
      ], p)
    } else {
      s.ascii(8, 19, [
        '.##.#s#',
        '#s#.###',
        '###....'
      ], p)
    }
  } else {
    s.ascii(8, 19, [
      '.##.##.',
      '#s#.#s#',
      '###.###'
    ], p)
  }

  return s
}

function drawOutfitLayer(outfit, baseDir, frame) {
  const s = new Surface(24, 24)
  const isBack = baseDir === 'NE'
  const by = frame.bobY
  const p = {
    '#': PAL.ink,
    l: outfit.sleeve || outfit.top,
    t: outfit.top,
    T: outfit.topShade,
    v: outfit.vest || outfit.collar,
    V: outfit.vestDark || outfit.topShade,
    r: outfit.ribbon || outfit.accent,
    g: outfit.gold || outfit.accent,
    c: outfit.center || outfit.collar,
    C: outfit.centerShade || outfit.topShade,
    b: outfit.bottom,
    B: outfit.bottomShade,
    k: outfit.sock,
    o: outfit.shoe,
    a: outfit.accent || outfit.gold
  }

  if (outfit.id === 'uniform') {
    if (!isBack) {
      s.ascii(6, 13 + by, [
        '...######...',
        '.##ttrrtt##.',
        '#l#vrggrv#l#',
        '#l#vttttv#l#',
        '.#bBbbbbBb#.',
        '.#vvvvvvvv#.',
        '..########..'
      ], p)
    } else {
      s.ascii(6, 13 + by, [
        '...######...',
        '.##tttttt##.',
        '#l#tvvvvt#l#',
        '#l#vvrrvv#l#',
        '.#bBbbbbBb#.',
        '.#vvvvvvvv#.',
        '..########..'
      ], p)
    }
  } else if (outfit.id === 'jersey') {
    if (!isBack) {
      s.ascii(6, 13 + by, [
        '...##cc##...',
        '.##tcccct##.',
        '#c#tcccct#c#',
        '#l#tCccCt#l#',
        '.##bbbbbb##.',
        '..#Bb##bB#..',
        '...##..##...'
      ], p)
    } else {
      s.ascii(6, 13 + by, [
        '...##cc##...',
        '.##tttttt##.',
        '#c#tTttTt#c#',
        '#l#tTttTt#l#',
        '.##bbbbbb##.',
        '..#Bb##bB#..',
        '...##..##...'
      ], p)
    }
  } else if (outfit.id === 'labcoat') {
    // 하얀 실험 가운 (긴 소매 + 안쪽 짙은 조끼/넥타이 포인트)
    if (!isBack) {
      s.ascii(6, 13 + by, [
        '...######...',
        '.##ttvvtt##.',
        '#l#tvrrvt#l#',
        '#l#ttvvtt#l#',
        '#T#tbvbbt#T#',
        '.##tBbbBt##.',
        '..########..'
      ], p)
    } else {
      s.ascii(6, 13 + by, [
        '...######...',
        '.##tttttt##.',
        '#l#tTttTt#l#',
        '#l#tttttt#l#',
        '#T#tTttTt#T#',
        '.##tBbbBt##.',
        '..########..'
      ], p)
    }
  } else {
    if (!isBack) {
      s.ascii(7, 13 + by, [
        '..######..',
        '.#tcbbct#.',
        '.#tbbbbt#.',
        '.#bbabbb#.',
        '#BbbbbbbB#',
        '#BbbbbbbB#',
        '.########.'
      ], p)
    } else {
      s.ascii(7, 13 + by, [
        '..######..',
        '.#tcttct#.',
        '.#tttttt#.',
        '.#bbabbb#.',
        '#BbbbbbbB#',
        '#BbbbbbbB#',
        '.########.'
      ], p)
    }
    s.px(7, 15 + by, outfit.sleeve)
    s.px(16, 15 + by, outfit.sleeve)
  }

  if (frame.motion === 'walk' && frame.step === 0) {
    s.ascii(8, 19, [
      '#k#....',
      '#o#.#k#',
      '###.#o#',
      '....###'
    ], p)
  } else if (frame.motion === 'walk' && frame.step === 1) {
    s.ascii(8, 19, [
      '....#k#',
      '#k#.#o#',
      '#o#.###',
      '###....'
    ], p)
  } else {
    s.ascii(8, 20, [
      '#k#.#k#',
      '#o#.#o#',
      '###.###'
    ], p)
  }

  return s
}

function drawHairAndEarsLayer(char, baseDir, frame) {
  const s = new Surface(24, 24)
  const isBack = baseDir === 'NE'
  const by = frame.bobY
  const p = {
    '#': PAL.ink,
    H: char.hair,
    h: char.hairHi,
    d: char.hairDark,
    P: PAL.earPink,
    w: PAL.white
  }

  // 이사장의 고양이 모자는 액세서리 레이어에서 합성한다.
  if (!char.earAccSide) {
    s.rect(8, 3 + by, 8, 1, PAL.ink)
  } else if (!isBack) {
    s.ascii(6, 1 + by, [
      '.##......##.',
      '#H#......#H#',
      '#HP#....#PH#',
      '#HHP####PHH#'
    ], p)
  } else {
    s.ascii(6, 1 + by, [
      '.##......##.',
      '#H#......#H#',
      '#Hd#....#dH#',
      '#HHd####dHH#'
    ], p)
  }

  if (!isBack) {
    if (char.hairStyle === 'long') {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHH..HHHH..HHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '#HH#........#HH#',
        '#Hd#........#dH#',
        '.##..........##.'
      ], p)
    } else if (char.hairStyle === 'wavy') {
      // 라이스 샤워풍 한쪽 앞머리 길게 + 풍성한 웨이브 끝단
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHH..HH..HHH#',
        '#HHHd.......dHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '#Hd#........#dH#',
        '.##..........##.'
      ], p)
    } else if (char.hairStyle === 'pony') {
      // 사쿠라 바쿠신 오풍 활기찬 앞머리 + 뒤쪽 하이 포니테일 살짝 보임
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHH.HH..HH.HHH#',
        '#HHd........dHH#',
        '.#Hd........dH#.',
        '..##........##..'
      ], p)
      // 뒤쪽 삐죽 포니테일
      s.ascii(2, 6 + by, [
        '.##.',
        '#hH#',
        '#Hd#',
        '.##.'
      ], p)
    } else if (char.hairStyle === 'fluffy') {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHH.HH..HH.HHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '#HH#........#HH#',
        '.##..........##.'
      ], p)
    } else if (char.hairStyle === 'kraft') {
      // 라인 크라프트풍 밤색 단발 + 번개 바보털 + 사이드 미니 경단
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHH..HHHH..HHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '.#H#........#H#.',
        '..#..........#..'
      ], p)
      // 상단 번개 삐침머리(바보털)
      s.px(11, 2 + by, PAL.ink); s.px(12, 2 + by, char.hairHi)
      s.px(11, 3 + by, char.hair); s.px(13, 3 + by, PAL.ink)
    } else {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHH..HHHH..HHH#',
        '#HHd........dHH#',
        '#HHd........dHH#',
        '.#H#........#H#.',
        '..#..........#..'
      ], p)
    }
    if (char.hasBlaze) {
      s.px(12, 6 + by, PAL.white)
      s.px(12, 7 + by, PAL.white)
      s.px(12, 8 + by, PAL.white)
    }
  } else {
    if (char.hairStyle === 'long' || char.hairStyle === 'wavy') {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHdHHHHHHHHdHH#',
        '#HHdHHHHHHHHdHH#',
        '#HHdHHddddHHdHH#',
        '#HddddddddddddH#',
        '.##############.'
      ], p)
    } else if (char.hairStyle === 'pony') {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHhHHHHhHHHH#',
        '#HHHdHHHHHHdHHH#',
        '.#HddddddddddH#.',
        '..###dHHHHd###..',
        '.....#HddH#.....',
        '......####......'
      ], p)
    } else if (char.hairStyle === 'fluffy') {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHdHHHHHHHHdHH#',
        '#HddddddddddddH#',
        '.###.######.###.'
      ], p)
    } else {
      s.ascii(4, 4 + by, [
        '..############..',
        '.#HHHHHHHHHHHH#.',
        '#HHhhHHHHHHhhHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHHHHHHHHHHHHH#',
        '#HHdHHHHHHHHdHH#',
        '#HddddddddddddH#',
        '.##############.'
      ], p)
    }
  }

  return s
}

function drawEarAccessoryLayer(char, dir, frame) {
  const s = new Surface(24, 24)
  const by = frame.bobY
  const p = { '#': PAL.ink, m: char.accMain, s: char.accSub }

  const isBack = dir === 'NE' || dir === 'NW'
  const isRightCharEar = char.earAccSide === 'right'
  const onScreenLeft = isBack ? !isRightCharEar : isRightCharEar

  const x = onScreenLeft ? 4 : 15
  const y = 3 + by

  if (char.accStyle === 'catHat') {
    s.ascii(3, 1 + by, [
      '...##........##...',
      '..#mm########mm#..',
      '..#mmmmmmmmmmmm#..',
      '.#ssssssssssssss#.',
      '#mmmmmmmmmmmmmmmm#',
      '.################.'
    ], p)
    if (!isBack) {
      s.ascii(6, 8 + by, [
        '############',
        '.#shh##shh#.',
        '.####..####.'
      ], { '#': PAL.ink, s: '#78e1e1', h: '#3e4759' })
    }
  } else if (char.accStyle === 'crown') {
    s.ascii(x, y - 1, ['#.#.#', '#mmm#', '#msm#', '.###.'], p)
  } else if (char.accStyle === 'diamond') {
    s.ascii(x, y, [
      '.#m#.',
      '#msm#',
      '.#m#.'
    ], p)
  } else if (char.accStyle === 'hat') {
    // 라이스 샤워풍 남색 미니 모자 + 파란 장미
    s.ascii(x, y - 1, [
      '.###.',
      '#mmm#',
      '#mss#',
      '.###.'
    ], p)
  } else if (char.accStyle === 'crest') {
    // 골드 쉽풍 빨강/금 포인트 귀 장식
    s.ascii(x, y - 1, [
      '.#s#.',
      '#mmm#',
      '#msm#',
      '.###.'
    ], p)
  } else if (char.accStyle === 'star') {
    // 라인 크라프트풍 유성(별똥별) 귀 장식 + 사이드 링 포인트
    s.ascii(x, y - 1, [
      '..#..',
      '#msm#',
      '.#m#.',
      '#s.s#'
    ], p)
  } else if (char.accStyle === 'veil') {
    // 스틸 인 러브풍 하얀 레이스 베일 + 좌측 귀 진홍빛 리본
    s.ascii(6, 2 + by, [
      '.##########.',
      '#mmmmmmmmmm#',
      '#mm######mm#'
    ], { '#': '#d9d0e0', m: char.accMain })
    if (isBack) {
      s.ascii(6, 5 + by, [
        '#m........m#',
        '#m........m#',
        '.#m......m#.'
      ], { '#': '#d9d0e0', m: char.accMain })
    }
    s.ascii(x, y, [
      '#s#s#',
      '#sms#',
      '.###.'
    ], p)
  } else if (char.accStyle === 'clip') {
    // 아그네스 타키온풍 심플 핀
    s.ascii(x, y, [
      '.###.',
      '#msm#',
      '.###.'
    ], p)
  } else {
    s.ascii(x, y, [
      '#m#m#',
      '#msm#',
      '.###.'
    ], p)
  }
  return s
}

function drawProp(type, step = 0) {
  const s = new Surface(10, 10)
  const p = { '#': PAL.ink, w: PAL.white, y: PAL.carrotHi, r: '#e64549', b: '#69cdef', g: '#68819c', d: '#3f465b' }
  if (type === 'bowl') {
    s.ascii(0, 1, ['..w..w....', '...w..w...', '.########.', '#yrryyyry#', '#wwwwwwww#', '.#bbbbbb#.', '..#wwww#..', '...####...'], p)
  } else if (type === 'ladle') {
    s.ascii(1, 0, ['......##', '.....#w#', '....#g#.', '...#g#..', '..#g#...', '.#####..', '#wgggg#.', '.#ggg#..', '..###...'], p)
  } else if (type === 'parcel') {
    s.ascii(0, 1, ['.########.', '#bbbyybbb#', '#wwwwrwww#', '#wrrrrrww#', '#wwwwrwww#', '#bbbbybbb#', '#bbbbbbbb#', '.########.'], p)
  } else if (type === 'phone') {
    s.ascii(2, 0, ['.####.', '#rrrr#', '#rwwr#', '#wbww#', '#wwbw#', '#rwwr#', '#ryyr#', '.####.'], p)
  } else if (type === 'wheel') {
    s.ascii(1, 1, ['..####..', '.#yyyy#.', '#y#..#y#', '#y.gg.y#', '#y.gg.y#', '#y#..#y#', '.#yyyy#.', '..####..'], p)
  } else if (type === 'barbell') {
    s.ascii(0, 2, ['.##....##.', '#gg#..#gg#', '#gd####gd#', '#gdwwwwgd#', '#gd####gd#', '#gg#..#gg#', '.##....##.'], p)
  } else if (type === 'fan') {
    s.ascii(0, 1, step
      ? ['..######..', '.#rrrrrr#.', '#yywwwwyy#', '#ywwrrwwy#', '.#ywwwwy#.', '..#yyyy#..', '...#gg#...', '....##....']
      : ['..##......', '..#r#.....', '..#ry#....', '...#wy#...', '...#wy#...', '....#y#...', '....#g#...', '.....##...'], p)
  } else if (type === 'carrot') {
    s.ascii(1, 1, [
      '....##..',
      '...#ll#.',
      '..#gll#.',
      '.##oo##.',
      '#hooo#..',
      '#ooc#...',
      '.###....'
    ], { '#': PAL.ink, o: PAL.carrot, h: PAL.carrotHi, c: PAL.carrotDark, g: PAL.leaf, l: PAL.leafHi })
  } else if (type === 'crate') {
    s.ascii(0, 1, [
      '..##..##..',
      '.#gg##gg#.',
      '##########',
      '#hhhhhhh#.',
      '#wwwwwww#.',
      '#wdddddw#.',
      '##########'
    ], { '#': PAL.ink, g: PAL.leafHi, h: PAL.woodHi, w: PAL.wood, d: PAL.woodDark })
  } else if (type === 'flask') {
    // 타키온용 빛나는 에너지 플라스크
    s.ascii(1, 1, [
      '..####..',
      '..#ww#..',
      '...##...',
      '..#gg#..',
      '.#glgg#.',
      '.#gggg#.',
      '..####..'
    ], { '#': PAL.ink, w: '#fcfbff', g: '#5be36b', l: '#e8ff85' })
  } else if (type === 'ledger') {
    // 에어 그루브용 회계 장부
    s.ascii(1, 1, [
      '.######.',
      '#rrrrrr#',
      '#rwwyyr#',
      '#rrrrrr#',
      '#rwwwwr#',
      '#rrrrrr#',
      '.######.'
    ], { '#': PAL.ink, r: '#8c2d3b', w: '#fcfbff', y: '#ffd54a' })
  } else if (type === 'clipboard') {
    // 미호노 부르봉용 온습도 메모판
    s.ascii(1, 1, [
      '..####..',
      '.#yyyy#.',
      '#bwwwwb#',
      '#bwbggb#',
      '#bwwwwb#',
      '#bbbbbb#',
      '.######.'
    ], { '#': PAL.ink, y: '#ffd54a', b: '#4e6c94', w: '#fcfbff', g: '#5be36b' })
  } else if (type === 'coffee') {
    // 맨하탄 카페용 따뜻한 커피컵
    s.ascii(1, 1, [
      '..w..w..',
      '.######.',
      '#cccccc#',
      '#wwwwww#',
      '#wwddww#',
      '.#wwww#.',
      '..####..'
    ], { '#': PAL.ink, w: '#fcfbff', c: '#4a2e22', d: '#d9d0c1' })
  } else if (type === 'plush') {
    // 애스톤 마짱용 마짱 마스코트 인형
    s.ascii(1, 1, [
      '.#r##r#.',
      '#rwwwwr#',
      '#w#ww#w#',
      '#rwwwwr#',
      '.#rrrr#.',
      '.#rwwr#.',
      '..####..'
    ], { '#': PAL.ink, r: '#e03c4b', w: '#fcfbff' })
  } else if (type === 'parfait') {
    // 메지로 맥퀸용 당근 파르페
    s.ascii(1, 0, [
      '...##...',
      '..#gg#..',
      '.#woow#.',
      '.#wwww#.',
      '.#oooo#.',
      '..#cc#..',
      '...##...',
      '..####..'
    ], { '#': PAL.ink, g: PAL.leafHi, w: '#fcfbff', o: PAL.carrot, c: '#8cdde3' })
  } else if (type === 'starribbon') {
    // 라인 크라프트용 황금 유성 리본 지휘봉
    s.ascii(1, 0, [
      '...##...',
      '.##yy##.',
      '.#ywyy#.',
      '..#bb#..',
      '..#bb#..',
      '...##...',
      '...#w#..',
      '...##...'
    ], { '#': PAL.ink, y: '#ffd54a', w: '#fcfbff', b: '#6bd1f5' })
  } else if (type === 'rose') {
    // 스틸 인 러브용 진홍빛 장미
    s.ascii(1, 0, [
      '..####..',
      '.#rrrr#.',
      '.#rddr#.',
      '..####..',
      '..#gg#..',
      '...#g#..',
      '..#lg#..',
      '...##...'
    ], { '#': PAL.ink, r: '#e0364a', d: '#8c1a2b', g: PAL.leaf, l: PAL.leafHi })
  }
  return s
}

function composeCharacter(char, outfit, dir, frame, propType = null) {
  const isMirrored = dir === 'SW' || dir === 'NW'
  const baseDir = (dir === 'NE' || dir === 'NW') ? 'NE' : 'SE'
  const isBack = baseDir === 'NE'

  const tail = drawTailLayer(char, baseDir, frame)
  const body = drawBodyLayer(baseDir, frame, char.eye)
  const cloth = drawOutfitLayer(outfit, baseDir, frame)
  const hair = drawHairAndEarsLayer(char, baseDir, frame)
  const acc = drawEarAccessoryLayer(char, dir, frame)

  const baseComp = new Surface(24, 24)
  if (!isBack) baseComp.blit(tail, 0, 0)
  baseComp.blit(body, 0, 0)
  baseComp.blit(cloth, 0, 0)
  baseComp.blit(hair, 0, 0)
  if (isBack) baseComp.blit(tail, 0, 0)

  const final = isMirrored ? baseComp.flipHorizontal() : baseComp
  final.blit(acc, 0, 0)

  if (propType) {
    const [hx, hy] = getHandAnchor(dir, frame)
    final.blit(drawProp(propType, frame.step), hx - 4, hy - 5)
  }

  return final
}

function drawLegacyWorker14x16() {
  const s = new Surface(16, 18)
  const rows = [
    '....######....',
    '...#yyyyyy#...',
    '..#ywwyyyyy#..',
    '..#rrrrrrrr#..',
    '.#yyyyyyyyyy#.',
    '.#bbbbbfffff#.',
    '.#bbbf#fff#f#.',
    '.#bbbf#fff#f#.',
    '..#bfffffff#..',
    '...########...',
    '...#waaaaw#...',
    '..#fwawwawf#..',
    '..#fwaaaawf#..',
    '..##aaaaaa##..',
    '...#bb##bb#...',
    '...########...'
  ]
  s.ascii(1, 1, rows, {
    '#': PAL.ink, w: PAL.white, f: '#ffdaaa',
    a: '#547eaf', b: '#b5642e', y: '#ffd955', r: '#e0673d'
  })
  return s
}

function drawIsoTile(kind) {
  const s = new Surface(32, 16)
  const main = kind === 'grass' ? PAL.grass : kind === 'dirt' ? PAL.dirt : PAL.soil
  const edge = kind === 'grass' ? PAL.grassDark : kind === 'dirt' ? PAL.dirtEdge : PAL.soilDark
  const hi = kind === 'grass' ? PAL.grassLight : kind === 'dirt' ? '#ffe6a3' : '#cf814a'
  for (let y = 0; y < 16; y++) {
    const half = y < 8 ? (y + 1) * 2 : (16 - y) * 2
    const x0 = 16 - half
    const w = half * 2
    for (let x = x0; x < x0 + w; x++) {
      const isBorder = x <= x0 + 1 || x >= x0 + w - 2 || y === 0 || y === 15
      s.px(x, y, isBorder ? edge : main)
    }
  }
  if (kind === 'grass') {
    s.rect(12, 6, 2, 1, hi)
    s.rect(19, 9, 3, 1, hi)
    s.rect(15, 11, 2, 1, edge)
  } else if (kind === 'dirt') {
    s.rect(11, 7, 3, 1, hi)
    s.rect(18, 9, 2, 1, edge)
  } else if (kind === 'carrot_bed') {
    s.rect(10, 6, 12, 1, PAL.soilDark)
    s.rect(10, 9, 12, 1, PAL.soilDark)
    for (const [cx, cy] of [[12, 7], [19, 9]]) {
      s.rect(cx - 1, cy - 1, 3, 2, PAL.carrot)
      s.px(cx, cy - 1, PAL.carrotHi)
      s.px(cx, cy - 2, PAL.leaf)
      s.px(cx - 1, cy - 3, PAL.leafHi)
      s.px(cx + 1, cy - 3, PAL.leaf)
    }
  }
  return s
}

function drawTreeSample() {
  const s = new Surface(48, 57)
  const x = 24, y = 55
  s.rect(x - 5, y - 22, 10, 22, PAL.ink)
  s.rect(x - 3, y - 20, 6, 19, '#875032')
  s.rect(x - 3, y - 18, 2, 16, '#dda54c')
  s.rect(x - 6, y - 2, 12, 3, PAL.ink)
  s.rect(x - 4, y - 2, 8, 2, '#875032')
  for (const [dx, dy, w] of [[0, -38, 16], [-10, -28, 12], [9, -29, 13], [0, -24, 13]]) {
    for (const [shade, pad] of [['#25443a', 0], ['#328448', 2], ['#55b638', 4]]) {
      const half = w - pad
      s.rect(x + dx - half, y + dy - half + 5 - Math.floor(pad / 2), 2 * half, 2 * half - 10, shade)
      s.rect(x + dx - half + 5, y + dy - half - Math.floor(pad / 2), 2 * half - 10, 2 * half, shade)
      s.rect(x + dx - half + 2, y + dy - half + 2 - Math.floor(pad / 2), 2 * half - 4, 2 * half - 4, shade)
    }
    s.rect(x + dx - w + 5, y + dy - w + 4, 7, 4, '#98db37')
    s.rect(x + dx - w + 2, y + dy - w + 8, 4, 4, '#98db37')
  }
  return s
}

function buildAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const charList = Object.values(CHARACTERS)
  const outfitList = Object.values(OUTFITS)

  // 1) 전체 캐릭터 × 4방향 × 7프레임 통합 스프라이트 시트
  const sheetW = FRAMES.length * 24
  const sheetH = charList.length * DIRS.length * 24
  const charSheet = new Surface(sheetW, sheetH)
  const frameIndex = {}

  charList.forEach((char, ci) => {
    const outfit = OUTFITS[char.defaultOutfit]
    frameIndex[char.id] = {
      index: ci,
      name: char.name,
      site: char.site,
      role: char.role,
      earAccSide: char.earAccSide,
      defaultOutfit: char.defaultOutfit,
      prop: char.prop,
      directions: {}
    }
    DIRS.forEach((dir, di) => {
      const row = ci * DIRS.length + di
      frameIndex[char.id].directions[dir] = []
      FRAMES.forEach((frame, fi) => {
        const prop = frame.motion === 'handle' ? char.prop : null
        const cell = composeCharacter(char, outfit, dir, frame, prop)
        charSheet.blit(cell, fi * 24, row * 24)
        frameIndex[char.id].directions[dir].push({
          frame: frame.id,
          motion: frame.motion,
          x: fi * 24,
          y: row * 24,
          w: 24,
          h: 24,
          footAnchor: [12, 22],
          handAnchor: getHandAnchor(dir, frame)
        })
      })
    })
  })
  charSheet.save(path.join(OUT_DIR, 'sheet_characters_24x24.png'))
  // 피버 후보 단독 스프라이트(assets/sprites/mcqueen.png · kraft.png · still.png) 갱신
  if (CHARACTERS.mcqueen) {
    composeCharacter(CHARACTERS.mcqueen, OUTFITS.uniform, 'SE', FRAMES[5], 'parfait')
      .save(path.join(ROOT, 'assets', 'sprites', 'mcqueen.png'))
  }
  if (CHARACTERS.kraft) {
    composeCharacter(CHARACTERS.kraft, OUTFITS.uniform, 'SE', FRAMES[5], 'starribbon')
      .save(path.join(ROOT, 'assets', 'sprites', 'kraft.png'))
  }
  if (CHARACTERS.still) {
    composeCharacter(CHARACTERS.still, OUTFITS.uniform, 'SE', FRAMES[5], 'rose')
      .save(path.join(ROOT, 'assets', 'sprites', 'still.png'))
  }

  // 2) 5레이어 분해 + 의상 4종(교복·체육복·앞치마·가운) 시트
  const layerSheet = new Surface(6 * 24, 5 * 24)
  const spe = CHARACTERS.spe
  const idle = FRAMES[0]
  layerSheet.blit(drawTailLayer(spe, 'SE', idle), 0, 0)
  layerSheet.blit(drawBodyLayer('SE', idle, spe.eye), 24, 0)
  layerSheet.blit(drawOutfitLayer(OUTFITS.uniform, 'SE', idle), 48, 0)
  layerSheet.blit(drawHairAndEarsLayer(spe, 'SE', idle), 72, 0)
  layerSheet.blit(drawEarAccessoryLayer(spe, 'SE', idle), 96, 0)
  layerSheet.blit(composeCharacter(spe, OUTFITS.uniform, 'SE', idle), 120, 0)

  const showcase4 = [CHARACTERS.spe, CHARACTERS.urara, CHARACTERS.golshi, CHARACTERS.tachyon]
  outfitList.forEach((outfit, oi) => {
    showcase4.forEach((char, ci) => {
      layerSheet.blit(composeCharacter(char, outfit, 'SE', idle), ci * 24, (oi + 1) * 24)
    })
    layerSheet.blit(composeCharacter(CHARACTERS.rice, outfit, 'SE', idle), 4 * 24, (oi + 1) * 24)
    layerSheet.blit(composeCharacter(CHARACTERS.rice, outfit, 'NE', idle), 5 * 24, (oi + 1) * 24)
  })
  layerSheet.save(path.join(OUT_DIR, 'sheet_layers_outfits_24x24.png'))

  // 3) 32x16 타일 + 소품 3종(당근·상자·플라스크) + 투명 나무 시트
  const propSheet = new Surface(160, 64)
  propSheet.blit(drawIsoTile('grass'), 4, 8)
  propSheet.blit(drawIsoTile('dirt'), 40, 8)
  propSheet.blit(drawIsoTile('carrot_bed'), 76, 8)
  propSheet.blit(drawProp('carrot'), 12, 34)
  propSheet.blit(drawProp('crate'), 36, 34)
  propSheet.blit(drawProp('flask'), 60, 34)
  propSheet.blit(drawTreeSample(), 110, 4)
  propSheet.save(path.join(OUT_DIR, 'sheet_tiles_props.png'))

  // 4) 상단에 전원, 하단에 3열로 방향별·소품 포즈를 담는다.
  const rows = Math.ceil(charList.length / 3)
  const board = new Surface(44 + charList.length * 20, 86 + rows * 32)
  board.fill('#f7f2e3')

  // 상단 잔디/밭 실전 배치 + 기존 14x16 비교
  board.rect(6, 6, board.width - 12, 60, PAL.grass)
  board.rect(6, 6, board.width - 12, 2, PAL.grassDark)
  board.rect(6, 64, board.width - 12, 2, PAL.grassDark)
  for (let gx = 0; gx < 12; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const tx = 40 + (gx - gy) * 16 + gx * 8
      const ty = 22 + gy * 10
      board.blit(drawIsoTile(gy === 0 ? 'carrot_bed' : 'grass'), tx, ty)
    }
  }
  board.rect(12, 46, 13, 2, PAL.shadow)
  board.blit(drawLegacyWorker14x16(), 10, 31)
  charList.forEach((ch, idx) => {
    const x = 31 + idx * 20
    const y = idx % 2 === 0 ? 16 : 31
    const out = OUTFITS[ch.defaultOutfit]
    const fr = idx % 2 === 0 ? FRAMES[5] : FRAMES[1]
    const pr = fr.motion === 'handle' ? ch.prop : null
    board.rect(x + 6, y + 21, 12, 2, PAL.shadow)
    board.blit(composeCharacter(ch, out, idx === 7 ? 'SW' : 'SE', fr, pr), x, y)
  })

  for (let py = 72; py < board.height - 6; py += 4) {
    for (let px = 6; px < board.width - 6; px += 4) {
      board.rect(px, py, 4, 4, ((px + py) / 4) % 2 ? '#e9e4d5' : '#f4f0e4')
    }
  }
  charList.forEach((ch, i) => {
    const x = 12 + Math.floor(i / rows) * 128
    const y = 76 + (i % rows) * 32
    const out = OUTFITS[ch.defaultOutfit]
    DIRS.forEach((d, c) => {
      board.blit(composeCharacter(ch, out, d, idle), x + c * 24, y)
    })
    board.blit(composeCharacter(ch, out, 'SE', FRAMES[6], ch.prop), x + 96, y)
  })

  board.save(path.join(OUT_DIR, 'preview_board_1x.png'))
  board.scale(4).save(path.join(OUT_DIR, 'preview_board_4x.png'))

  // 5) W08 메타데이터 JSON 저장
  const metadata = {
    schema: '27project-art-sample-v3',
    created: '2026-12-31',
    rightsPolicy: '우마무스메 2차 창작 독자 제작 픽셀아트 (공식 에셋 미사용)',
    cellSize: { width: 24, height: 24 },
    tileSize: { width: 32, height: 16 },
    legacyCompareSize: { width: 14, height: 16 },
    palette: PAL,
    layers: ['tail_back', 'body', 'outfit', 'hair_ears', 'ear_acc', 'tail_front', 'prop_hand'],
    directions: DIRS,
    frames: FRAMES.map(f => f.id),
    motions: {
      idle: { frames: ['idle_0'], fps: 2 },
      walk: { frames: ['walk_0', 'walk_1'], fps: 5 },
      work: { frames: ['work_0', 'work_1'], fps: 4 },
      handle: { frames: ['handle_0', 'handle_1'], fps: 4 }
    },
    files: {
      charactersSheet: 'assets/samples/sheet_characters_24x24.png',
      layersOutfitsSheet: 'assets/samples/sheet_layers_outfits_24x24.png',
      tilesPropsSheet: 'assets/samples/sheet_tiles_props.png',
      previewBoard1x: 'assets/samples/preview_board_1x.png',
      previewBoard4x: 'assets/samples/preview_board_4x.png'
    },
    outfits: Object.keys(OUTFITS),
    characters: frameIndex
  }
  fs.writeFileSync(path.join(OUT_DIR, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n', 'utf8')
  console.log('Generated', charList.length, 'character pixel-art PNGs & metadata in:', OUT_DIR)
}

buildAll()
