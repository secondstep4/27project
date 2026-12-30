// 27project [05] 아트 W08 · 시설 5종 + 강화 부속 5종 + 상점 아이콘 12종 투명 PNG 생성기
// 외부 패키지 없이 Node 내장 zlib로 F안 레트로 픽셀아트 시트와 메타데이터를 생성한다.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'assets', 'sprites')

// --- 최소 RGBA PNG 인코더 ---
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
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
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
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function parseHex(hex) {
  if (!hex || hex === 'transparent') return [0, 0, 0, 0]
  const h = hex.startsWith('#') ? hex.slice(1) : hex
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
    h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255
  ]
}

class Surface {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = Buffer.alloc(width * height * 4)
  }
  px(x, y, hex) {
    const ix = Math.round(x), iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return
    const [r, g, b, a] = Array.isArray(hex) ? hex : parseHex(hex)
    if (a === 0) return
    const i = (iy * this.width + ix) * 4
    if (a === 255 || this.data[i + 3] === 0) {
      this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = a
    } else {
      const sa = a / 255, da = this.data[i + 3] / 255, oa = sa + da * (1 - sa)
      this.data[i] = Math.round((r * sa + this.data[i] * da * (1 - sa)) / oa)
      this.data[i + 1] = Math.round((g * sa + this.data[i + 1] * da * (1 - sa)) / oa)
      this.data[i + 2] = Math.round((b * sa + this.data[i + 2] * da * (1 - sa)) / oa)
      this.data[i + 3] = Math.round(oa * 255)
    }
  }
  rect(x, y, w, h, hex) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) this.px(x + dx, y + dy, hex)
  }
  fill(hex) {
    this.rect(0, 0, this.width, this.height, hex)
  }
  box(x, y, w, h, fill, border = '#382b30') {
    this.rect(x, y, w, h, border)
    if (w > 2 && h > 2) this.rect(x + 1, y + 1, w - 2, h - 2, fill)
  }
  diamond(cx, cy, rx, ry, hex) {
    for (let i = -ry; i <= ry; i++) {
      const half = Math.round(rx * (1 - Math.abs(i) / ry))
      this.rect(cx - half, cy + i, 2 * half + 1, 1, hex)
    }
  }
  circle(cx, cy, r, hex) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + 0.4) this.px(cx + dx, cy + dy, hex)
      }
    }
  }
  line(x0, y0, x1, y1, hex, thick = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps)
      const y = Math.round(y0 + (y1 - y0) * i / steps)
      this.rect(x, y, thick, thick, hex)
    }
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
  blit(src, dx, dy) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const si = (y * src.width + x) * 4
        if (src.data[si + 3] === 0) continue
        this.px(dx + x, dy + y, [src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]])
      }
    }
  }
  scale(factor) {
    const out = new Surface(this.width * factor, this.height * factor)
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const si = (y * this.width + x) * 4
        if (this.data[si + 3] === 0) continue
        out.rect(x * factor, y * factor, factor, factor, [this.data[si], this.data[si + 1], this.data[si + 2], this.data[si + 3]])
      }
    }
    return out
  }
  save(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, encodePNG(this.width, this.height, this.data))
  }
}

const P = {
  ink: '#382b30',
  white: '#fff7da',
  pureWhite: '#fcfbff',
  cream: '#ffe9b0',
  creamShade: '#e8c982',
  wood: '#c8773c',
  woodHi: '#f5b869',
  woodDark: '#7d4429',
  red: '#e84c3d',
  redDark: '#b32d27',
  blue: '#4373ab',
  blueHi: '#74a9e0',
  blueDark: '#2c4c78',
  glass: '#8cdde3',
  glassHi: '#d4fafa',
  glassFrame: '#4e8a87',
  carrot: '#ff7b24',
  carrotHi: '#ffc84a',
  carrotDark: '#c94922',
  leaf: '#3e8c40',
  leafHi: '#92de45',
  gold: '#ffd54a',
  goldDark: '#d48d28',
  steel: '#8fa2b3',
  steelHi: '#d3e1ed',
  steelDark: '#4f5d6b',
  glow: '#fff48f',
  greenGlow: '#6df07c',
  shadow: '#24382752',
  grass: '#a6d953',
  grassDark: '#78b74b',
  soil: '#b56838',
  soilDark: '#85432a',
  soilHi: '#e3964b'
}

// 공통 소품 헬퍼: 미니 당근 / 당근 상자
function drawMiniCarrot(s, x, y) {
  s.rect(x - 2, y - 2, 5, 3, P.carrotDark)
  s.rect(x - 2, y - 3, 4, 3, P.carrot)
  s.px(x - 1, y - 3, P.carrotHi)
  s.rect(x - 1, y - 6, 2, 3, P.leaf)
  s.px(x - 2, y - 5, P.leafHi)
  s.px(x + 1, y - 6, P.leafHi)
}

function drawCrate(s, x, y, full = true) {
  s.box(x - 9, y - 10, 19, 11, P.wood, P.ink)
  if (full) {
    drawMiniCarrot(s, x - 4, y - 8)
    drawMiniCarrot(s, x + 3, y - 8)
  }
  s.rect(x - 8, y - 9, 17, 2, P.woodHi)
  s.rect(x - 8, y - 5, 17, 1, P.woodDark)
  s.rect(x - 8, y - 2, 17, 1, P.woodDark)
  s.rect(x + 4, y - 9, 4, 9, '#a65c30')
  s.rect(x - 9, y - 7, 19, 1, P.ink)
}

// ============================================================
// 1. 시설 건물 4종 (120×80, anchor 60,60) + 강화 부속 오버레이 4종
// ============================================================

// 1-A. 교내 가판대 (stand)
function drawStandBase() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  // 접지 그림자
  s.diamond(cx, cy + 2, 36, 13, P.shadow)
  // 뒷벽/천막 내부 어두운 배경 (가판대 뒤 일꾼 가림 보장: (60,40) 포함)
  s.box(cx - 28, cy - 30, 56, 32, '#4a322d', P.ink)
  s.rect(cx - 26, cy - 28, 52, 12, '#69463c')
  // 뒤쪽 선반과 당근 묶음
  s.rect(cx - 24, cy - 21, 48, 2, P.woodDark)
  for (let dx = -18; dx <= 18; dx += 9) drawMiniCarrot(s, cx + dx, cy - 20)
  // 나무 기둥 2개
  s.box(cx - 28, cy - 31, 6, 33, P.wood, P.ink)
  s.rect(cx - 27, cy - 30, 2, 31, P.woodHi)
  s.box(cx + 22, cy - 31, 6, 33, P.wood, P.ink)
  s.rect(cx + 23, cy - 30, 2, 31, P.woodHi)
  // 앞쪽 목재 판매 카운터
  s.box(cx - 30, cy - 14, 60, 17, P.wood, P.ink)
  s.rect(cx - 29, cy - 13, 58, 3, P.woodHi)
  s.rect(cx - 29, cy - 6, 58, 2, P.woodDark)
  s.rect(cx - 29, cy - 1, 58, 3, '#96512c')
  // 카운터 위 당근 상자 3개
  drawCrate(s, cx - 16, cy - 9)
  drawCrate(s, cx, cy - 9)
  drawCrate(s, cx + 16, cy - 9)
  // 왼쪽 매달린 메뉴 칠판
  s.box(cx - 38, cy - 22, 13, 16, '#2f4f42', P.ink)
  s.rect(cx - 37, cy - 21, 11, 1, P.woodHi)
  s.rect(cx - 35, cy - 17, 5, 2, P.carrot)
  s.px(cx - 30, cy - 18, P.leafHi)
  s.rect(cx - 35, cy - 12, 7, 1, P.white)
  s.rect(cx - 35, cy - 10, 5, 1, P.gold)
  // 빨강-크림 줄무늬 경사 천막 지붕 (아이소메트릭 경사)
  for (let i = 0; i <= 15; i++) {
    const left = cx - 26 - Math.round(i * 0.65)
    const width = 62
    s.rect(left - 1, cy - 46 + i, width + 2, 1, P.ink)
    for (let k = 0; k < width; k += 8) {
      const isRed = ((k / 8) % 2) === 0
      const col = isRed ? (i > 11 ? P.redDark : P.red) : (i > 11 ? P.creamShade : P.white)
      s.rect(left + k, cy - 46 + i, Math.min(8, width - k), 1, col)
    }
  }
  s.rect(cx - 27, cy - 48, 64, 2, P.ink)
  // 물결 처마 장식 (scallop)
  for (let k = 0; k < 62; k += 8) {
    const sx = cx - 36 + k
    const isRed = ((k / 8) % 2) === 0
    s.box(sx, cy - 31, 8, 5, isRed ? P.redDark : P.cream, P.ink)
  }
  return s
}

// 1-B. 가판대 강화 부속 (shelf · 진열대 확장)
function drawStandUpgrade() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  // 오른쪽 2단 목재 진열대 + 넘치는 당근
  s.diamond(cx + 38, cy + 2, 14, 5, P.shadow)
  s.box(cx + 27, cy - 22, 22, 25, P.wood, P.ink)
  s.rect(cx + 28, cy - 21, 20, 2, P.woodHi)
  s.rect(cx + 28, cy - 11, 20, 2, P.woodDark)
  drawMiniCarrot(s, cx + 33, cy - 20)
  drawMiniCarrot(s, cx + 39, cy - 20)
  drawMiniCarrot(s, cx + 44, cy - 20)
  drawMiniCarrot(s, cx + 33, cy - 10)
  drawMiniCarrot(s, cx + 41, cy - 10)
  drawCrate(s, cx + 38, cy + 1)
  // 지붕 위 특가 깃발 & 삼각 가랜드
  s.rect(cx + 24, cy - 58, 3, 14, P.ink)
  s.box(cx + 26, cy - 58, 16, 10, P.gold, P.ink)
  s.rect(cx + 28, cy - 55, 11, 2, P.red)
  s.rect(cx + 28, cy - 52, 7, 2, P.white)
  // 천막 앞 삼각 깃발 장식
  const flags = [P.gold, P.leafHi, P.red, P.blueHi, P.gold]
  flags.forEach((col, i) => {
    const fx = cx - 28 + i * 12
    s.rect(fx, cy - 26, 6, 3, P.ink)
    s.rect(fx + 1, cy - 26, 4, 2, col)
    s.px(fx + 2, cy - 23, P.ink)
  })
  return s
}

// 2-A. 자전거/직선 특급 배송 거점 (bike)
function drawBikeBase() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  s.diamond(cx, cy + 2, 36, 13, P.shadow)
  // 본체 (트레센 트랙풍 배송 거점 부스)
  s.box(cx - 28, cy - 32, 56, 34, P.cream, P.ink)
  s.rect(cx - 27, cy - 31, 54, 4, P.creamShade)
  s.rect(cx - 27, cy - 4, 54, 5, '#d1b57b')
  // 창문 + 카운터 셔터
  s.box(cx - 22, cy - 25, 22, 15, '#3b5263', P.ink)
  s.rect(cx - 20, cy - 23, 18, 11, P.glass)
  s.rect(cx - 19, cy - 22, 4, 8, P.glassHi)
  s.box(cx + 4, cy - 25, 18, 25, '#6e4736', P.ink)
  s.rect(cx + 6, cy - 23, 14, 22, P.wood)
  s.rect(cx + 7, cy - 16, 12, 2, P.woodDark)
  s.px(cx + 17, cy - 12, P.gold)
  // 코발트 블루 경사 지붕 + 레이싱 체커 띠
  for (let i = 0; i <= 15; i++) {
    const left = cx - 25 - Math.round(i * 0.65)
    const width = 60
    s.rect(left - 1, cy - 47 + i, width + 2, 1, P.ink)
    const col = i < 4 ? P.blueHi : i > 11 ? P.blueDark : P.blue
    s.rect(left, cy - 47 + i, width, 1, col)
  }
  s.rect(cx - 26, cy - 49, 62, 2, P.ink)
  // 처마 체커보드 스트라이프 (직선 특급 레이싱 포인트!)
  for (let k = 0; k < 60; k += 4) {
    const c1 = ((k / 4) % 2) === 0 ? P.pureWhite : P.ink
    const c2 = ((k / 4) % 2) === 0 ? P.ink : P.pureWhite
    s.rect(cx - 35 + k, cy - 32, 4, 2, c1)
    s.rect(cx - 35 + k, cy - 30, 4, 2, c2)
  }
  // 앞마당 빨간 배달 자전거
  const bx = cx - 6, by = cy + 1
  s.circle(bx - 12, by - 5, 6, P.ink)
  s.circle(bx - 12, by - 5, 4, P.pureWhite)
  s.circle(bx - 12, by - 5, 2, P.steel)
  s.circle(bx + 12, by - 5, 6, P.ink)
  s.circle(bx + 12, by - 5, 4, P.pureWhite)
  s.circle(bx + 12, by - 5, 2, P.steel)
  // 프레임 & 핸들
  s.line(bx - 12, by - 5, bx - 2, by - 12, P.red, 2)
  s.line(bx - 2, by - 12, bx + 9, by - 11, P.red, 2)
  s.line(bx + 12, by - 5, bx + 8, by - 17, P.ink, 2)
  s.rect(bx + 5, by - 18, 9, 2, P.ink) // 핸들바
  s.rect(bx - 6, by - 14, 6, 2, P.ink) // 안장
  // 앞바구니 당근 + 뒷짐받이 상자
  s.box(bx + 11, by - 16, 10, 8, P.wood, P.ink)
  drawMiniCarrot(s, bx + 16, by - 15)
  drawCrate(s, bx - 14, by - 10)
  return s
}

// 2-B. 자전거 강화 부속 (bag · 대형 짐받이 + 직선 특급 표지판)
function drawBikeUpgrade() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  // 오른쪽 2단 특급 배달 상자 더미
  drawCrate(s, cx + 32, cy + 2)
  drawCrate(s, cx + 32, cy - 8)
  // 빨강-흰 '직선 특급 →' 화살표 표지판
  s.rect(cx + 42, cy - 46, 3, 46, P.ink)
  s.rect(cx + 43, cy - 45, 1, 44, P.steelHi)
  s.box(cx + 28, cy - 48, 28, 12, P.red, P.ink)
  s.rect(cx + 30, cy - 46, 24, 8, P.pureWhite)
  // 빨간 화살표 모양
  s.rect(cx + 33, cy - 43, 13, 2, P.red)
  s.rect(cx + 44, cy - 45, 2, 6, P.red)
  s.rect(cx + 46, cy - 44, 2, 4, P.red)
  s.rect(cx + 48, cy - 43, 2, 2, P.red)
  // 지붕 위 질주 깃발
  s.rect(cx - 26, cy - 58, 2, 12, P.ink)
  s.box(cx - 24, cy - 58, 14, 7, P.red, P.ink)
  s.rect(cx - 22, cy - 55, 10, 2, P.gold)
  return s
}

// 3-A. 태양광 발전소 (sun)
function drawSunBase() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  s.diamond(cx + 2, cy + 2, 40, 14, P.shadow)
  // 본관 발전기 하우스 (좌~중앙)
  s.box(cx - 34, cy - 30, 46, 33, '#eef3f7', P.ink)
  s.rect(cx - 33, cy - 29, 44, 4, '#cfdbe6')
  s.rect(cx - 33, cy - 3, 44, 5, P.steel)
  // 에너지 계기판 + 노란 번개 아이콘
  s.box(cx - 24, cy - 24, 26, 20, '#2e3f57', P.ink)
  s.rect(cx - 22, cy - 22, 22, 16, '#1f2d42')
  // 번개 모양
  s.ascii(cx - 16, cy - 21, [
    '.....##.',
    '....#yy#',
    '...#wy#.',
    '..#wyy##',
    '.#yyyyy#',
    '.###yy#.',
    '...#y#..',
    '..#y#...',
    '..##....'
  ], { '#': P.ink, y: P.gold, w: P.pureWhite })
  // 상태 LED 3개
  s.rect(cx - 20, cy - 20, 2, 2, P.greenGlow)
  s.rect(cx - 20, cy - 16, 2, 2, P.gold)
  // 지붕 대형 태양광 패널
  for (let i = 0; i <= 15; i++) {
    const left = cx - 31 - Math.round(i * 0.6)
    const width = 48
    s.rect(left - 1, cy - 45 + i, width + 2, 1, P.ink)
    for (let k = 0; k < width; k++) {
      const grid = (i % 5 === 0) || (k % 12 === 0)
      const shine = (k + i) >= 14 && (k + i) <= 17
      const col = grid ? '#9cdbf0' : shine ? P.blueHi : P.blue
      s.px(left + k, cy - 45 + i, col)
    }
  }
  s.rect(cx - 32, cy - 47, 50, 2, P.ink)
  // 오른쪽 보조 지면 태양광 패널 + 철제 다리
  s.rect(cx + 18, cy - 12, 3, 14, P.ink)
  s.rect(cx + 36, cy - 12, 3, 14, P.ink)
  s.rect(cx + 12, cy - 4, 24, 3, P.ink) // 전력 케이블
  s.rect(cx + 12, cy - 3, 24, 1, P.gold)
  for (let i = 0; i <= 14; i++) {
    const left = cx + 16 - Math.round(i * 0.45)
    const width = 28
    s.rect(left - 1, cy - 26 + i, width + 2, 1, P.ink)
    for (let k = 0; k < width; k++) {
      const grid = (i % 5 === 0) || (k % 9 === 0)
      const col = grid ? '#a6e4f7' : (i < 4 ? P.blueHi : P.blueDark)
      s.px(left + k, cy - 26 + i, col)
    }
  }
  return s
}

// 3-B. 태양광 강화 부속 (mirror · 집광 반사판 + 타키온 에너지 비콘)
function drawSunUpgrade() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  // 왼쪽 반짝이는 대형 집광 반사판
  s.rect(cx - 46, cy - 14, 3, 16, P.ink)
  for (let i = 0; i <= 16; i++) {
    const left = cx - 54 + Math.round(i * 0.35)
    s.rect(left - 1, cy - 30 + i, 18, 1, P.ink)
    s.rect(left, cy - 30 + i, 16, 1, i % 4 === 0 ? P.pureWhite : P.steelHi)
    if (i > 4 && i < 12) s.rect(left + 4, cy - 30 + i, 4, 1, P.glow)
  }
  // 지붕 상단 집광 코일 & 빛나는 에너지 비콘
  s.box(cx + 8, cy - 53, 10, 12, P.steel, P.ink)
  s.rect(cx + 10, cy - 50, 6, 2, P.gold)
  s.rect(cx + 10, cy - 46, 6, 2, P.gold)
  s.circle(cx + 13, cy - 56, 4, P.ink)
  s.circle(cx + 13, cy - 56, 3, P.greenGlow)
  s.px(cx + 12, cy - 57, P.pureWhite)
  // 지붕 빛 반사 반짝임
  s.px(cx - 18, cy - 50, P.glow)
  s.px(cx - 17, cy - 50, P.pureWhite)
  s.px(cx - 18, cy - 51, P.glow)
  return s
}

// 4-A. 유리 온실 (house)
function drawHouseBase() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  s.diamond(cx, cy + 2, 48, 15, P.shadow)
  // 하단 벽돌/석재 기초
  s.box(cx - 44, cy - 30, 88, 33, P.glass, P.ink)
  s.rect(cx - 43, cy - 6, 86, 8, '#c7b89c')
  s.rect(cx - 43, cy - 6, 86, 2, '#ede2cc')
  // 유리창 내부에 보이는 당근 화단들!
  for (let gx = -38; gx <= 26; gx += 16) {
    if (gx > -12 && gx < 10) continue // 중앙 출입문 자리
    s.box(cx + gx, cy - 26, 13, 20, '#6dc8cf', P.glassFrame)
    s.rect(cx + gx + 1, cy - 25, 11, 18, P.glass)
    // 내부 당근
    s.rect(cx + gx + 1, cy - 11, 11, 4, P.soil)
    drawMiniCarrot(s, cx + gx + 4, cy - 9)
    drawMiniCarrot(s, cx + gx + 9, cy - 9)
    // 대각선 유리 광택
    s.line(cx + gx + 2, cy - 23, cx + gx + 6, cy - 19, P.glassHi, 1)
    s.line(cx + gx + 2, cy - 19, cx + gx + 4, cy - 17, P.pureWhite, 1)
  }
  // 중앙 아치형 나무 온실 출입문
  s.box(cx - 8, cy - 24, 17, 26, P.wood, P.ink)
  s.rect(cx - 6, cy - 22, 13, 12, P.glass)
  s.rect(cx - 5, cy - 21, 3, 7, P.glassHi)
  s.rect(cx - 6, cy - 9, 13, 9, P.woodDark)
  s.px(cx + 4, cy - 7, P.gold)
  // 경사 유리 박공 지붕 + 흰 철제 아치 프레임
  for (let i = 0; i <= 17; i++) {
    const left = cx - 40 - Math.round(i * 0.55)
    const width = 88
    s.rect(left - 1, cy - 47 + i, width + 2, 1, P.ink)
    for (let k = 0; k < width; k++) {
      const rib = (k % 16 === 0) || (k % 16 === 1)
      const glint = (k % 16 === 4) || (k % 16 === 5)
      const col = rib ? P.pureWhite : glint ? P.glassHi : (i < 5 ? '#b3f0f2' : P.glass)
      s.px(left + k, cy - 47 + i, col)
    }
  }
  s.rect(cx - 41, cy - 49, 90, 2, P.ink)
  s.rect(cx - 49, cy - 30, 90, 2, P.ink)
  return s
}

// 4-B. 유리 온실 강화 부속 (lamp · 온실 조명 + 입구 화분)
function drawHouseUpgrade() {
  const s = new Surface(120, 80)
  const cx = 60, cy = 60
  // 지붕 안쪽 전체에 빛나는 황금 성장 조명등
  s.rect(cx - 38, cy - 34, 76, 4, P.glow)
  s.rect(cx - 36, cy - 33, 72, 2, P.pureWhite)
  for (let lx = -32; lx <= 32; lx += 16) {
    s.box(cx + lx - 4, cy - 37, 9, 5, P.gold, P.ink)
    s.rect(cx + lx - 2, cy - 32, 5, 6, '#fff48f66') // 은은한 빛줄기
  }
  // 출입문 양옆 미니 당근 화분
  drawCrate(s, cx - 19, cy + 4)
  drawCrate(s, cx + 19, cy + 4)
  // 지붕 상단 환기창 & 빛 반짝임
  s.box(cx - 10, cy - 55, 20, 7, P.pureWhite, P.ink)
  s.rect(cx - 8, cy - 53, 16, 3, P.glow)
  return s
}

// 5. 당근밭 강화 부속 (hoe · 튼튼한 호미 도구 거치대 + 물뿌리개, 64×48, anchor 32,40)
function drawHoeUpgrade() {
  const s = new Surface(64, 48)
  const cx = 32, cy = 40
  s.diamond(cx, cy, 18, 6, P.shadow)
  // 나무 도구 거치대
  s.box(cx - 14, cy - 22, 28, 22, P.wood, P.ink)
  s.rect(cx - 12, cy - 20, 24, 18, '#593322')
  s.rect(cx - 13, cy - 21, 26, 2, P.woodHi)
  // 반짝이는 튼튼한 호미 2자루
  for (const dx of [-7, 2]) {
    s.rect(cx + dx, cy - 26, 3, 22, P.ink)
    s.rect(cx + dx + 1, cy - 25, 1, 20, P.woodHi)
    s.box(cx + dx - 3, cy - 28, 10, 5, P.steelHi, P.ink)
    s.rect(cx + dx - 2, cy - 27, 4, 2, P.pureWhite)
  }
  // 파란 물뿌리개
  s.box(cx + 9, cy - 9, 10, 9, P.blueHi, P.ink)
  s.rect(cx + 11, cy - 8, 4, 3, P.glassHi)
  s.line(cx + 19, cy - 6, cx + 24, cy - 11, P.blue, 2)
  s.rect(cx + 23, cy - 13, 3, 3, P.gold)
  return s
}

// ============================================================
// 2. 상점 전용 32×32 픽셀 아이콘 12종 (아이템 순서대로)
// ============================================================

function iconFrame(paint) {
  const s = new Surface(32, 32)
  paint(s)
  return s
}

const SHOP_ICONS = [
  // 0: field (당근밭)
  iconFrame(s => {
    s.diamond(16, 18, 13, 7, P.ink)
    s.diamond(16, 17, 12, 6, P.soil)
    s.diamond(16, 16, 10, 5, P.soilHi)
    drawMiniCarrot(s, 12, 16)
    drawMiniCarrot(s, 20, 16)
    drawMiniCarrot(s, 16, 20)
  }),
  // 1: stand (교내 가판대)
  iconFrame(s => {
    s.box(5, 13, 22, 15, P.wood, P.ink)
    s.rect(6, 14, 20, 4, '#59372e')
    drawMiniCarrot(s, 11, 20)
    drawMiniCarrot(s, 16, 20)
    drawMiniCarrot(s, 21, 20)
    s.rect(6, 21, 20, 6, P.wood)
    s.rect(6, 21, 20, 2, P.woodHi)
    for (let k = 0; k < 24; k += 4) {
      s.box(4 + k, 6, 4, 8, (k / 4) % 2 === 0 ? P.red : P.white, P.ink)
    }
  }),
  // 2: hoe (튼튼한 호미)
  iconFrame(s => {
    s.line(7, 25, 21, 11, P.ink, 4)
    s.line(8, 24, 20, 12, P.wood, 2)
    s.line(9, 23, 19, 13, P.woodHi, 1)
    s.box(15, 6, 12, 7, P.steel, P.ink)
    s.rect(17, 7, 8, 2, P.pureWhite)
    s.box(22, 11, 5, 6, P.steelDark, P.ink)
    // 반짝임
    s.px(8, 9, P.gold); s.px(7, 9, P.pureWhite); s.px(9, 9, P.pureWhite); s.px(8, 8, P.pureWhite); s.px(8, 10, P.pureWhite)
  }),
  // 3: bike (자전거 배달)
  iconFrame(s => {
    s.circle(9, 22, 5, P.ink); s.circle(9, 22, 3, P.pureWhite); s.px(9, 22, P.ink)
    s.circle(23, 22, 5, P.ink); s.circle(23, 22, 3, P.pureWhite); s.px(23, 22, P.ink)
    s.line(9, 22, 15, 14, P.red, 2)
    s.line(15, 14, 21, 14, P.red, 2)
    s.line(23, 22, 20, 10, P.ink, 2)
    s.rect(18, 9, 6, 2, P.ink)
    s.box(4, 11, 10, 7, P.wood, P.ink)
    drawMiniCarrot(s, 9, 12)
  }),
  // 4: sun (태양광 발전소)
  iconFrame(s => {
    s.rect(14, 21, 4, 7, P.ink)
    s.rect(10, 26, 12, 3, P.ink)
    s.box(4, 7, 24, 15, P.blue, P.ink)
    for (let x = 10; x < 26; x += 6) s.rect(x, 8, 1, 13, '#9cdbf0')
    s.rect(5, 14, 22, 1, '#9cdbf0')
    s.ascii(13, 9, [
      '...##.',
      '..#y#.',
      '.#yy##',
      '##yy#.',
      '..#y#.',
      '..##..'
    ], { '#': P.ink, y: P.gold })
  }),
  // 5: shelf (진열대 확장)
  iconFrame(s => {
    s.box(5, 6, 22, 22, P.wood, P.ink)
    s.rect(7, 8, 18, 8, '#593322')
    s.rect(7, 18, 18, 8, '#593322')
    drawMiniCarrot(s, 11, 15); drawMiniCarrot(s, 16, 15); drawMiniCarrot(s, 21, 15)
    drawMiniCarrot(s, 11, 25); drawMiniCarrot(s, 16, 25); drawMiniCarrot(s, 21, 25)
    s.rect(6, 16, 20, 2, P.woodHi)
    s.rect(6, 26, 20, 2, P.woodHi)
  }),
  // 6: house (유리 온실)
  iconFrame(s => {
    s.box(4, 13, 24, 15, P.glass, P.ink)
    for (let i = 0; i < 7; i++) {
      s.rect(4 + i, 12 - i, 24 - i * 2, 1, i === 6 ? P.ink : P.glassHi)
      s.px(4 + i, 12 - i, P.ink)
      s.px(27 - i, 12 - i, P.ink)
    }
    s.rect(12, 13, 2, 14, P.pureWhite)
    s.rect(18, 13, 2, 14, P.pureWhite)
    drawMiniCarrot(s, 9, 25)
    drawMiniCarrot(s, 23, 25)
    s.box(13, 18, 6, 9, P.wood, P.ink)
  }),
  // 7: seed (품종 개량)
  iconFrame(s => {
    // 연구 플라스크 + 황금 새싹
    s.box(12, 7, 8, 5, P.pureWhite, P.ink)
    s.box(8, 12, 16, 15, P.glassHi, P.ink)
    s.rect(9, 18, 14, 8, P.greenGlow)
    s.rect(10, 19, 4, 3, P.pureWhite)
    // 위쪽 새싹
    s.rect(15, 3, 2, 5, P.leaf)
    s.rect(12, 3, 3, 2, P.leafHi)
    s.rect(17, 3, 3, 2, P.leafHi)
  }),
  // 8: brand (학원 인증제 · 금빛 리본 메달)
  iconFrame(s => {
    // 아래 리본 2갈래
    s.box(9, 19, 6, 10, P.red, P.ink)
    s.box(17, 19, 6, 10, P.red, P.ink)
    // 금빛 원형 메달
    s.circle(16, 13, 9, P.ink)
    s.circle(16, 13, 7, P.gold)
    s.circle(16, 13, 5, P.goldDark)
    s.circle(16, 13, 4, P.gold)
    drawMiniCarrot(s, 16, 16)
  }),
  // 9: lamp (온실 조명)
  iconFrame(s => {
    s.rect(15, 3, 2, 6, P.ink)
    s.box(8, 8, 16, 7, P.steel, P.ink)
    s.rect(10, 9, 12, 2, P.steelHi)
    s.circle(16, 17, 5, P.ink)
    s.circle(16, 17, 4, P.gold)
    s.circle(16, 16, 2, P.pureWhite)
    // 빛줄기
    s.line(10, 22, 7, 27, P.glow, 2)
    s.line(16, 23, 16, 28, P.glow, 2)
    s.line(22, 22, 25, 27, P.glow, 2)
  }),
  // 10: bag (대형 짐받이)
  iconFrame(s => {
    drawCrate(s, 16, 25)
    drawCrate(s, 16, 15)
    // 빨간 특급 띠
    s.rect(6, 12, 20, 3, P.red)
    s.rect(14, 7, 4, 19, P.gold)
    s.box(13, 9, 6, 5, P.gold, P.ink)
  }),
  // 11: mirror (집광 반사판)
  iconFrame(s => {
    s.rect(14, 22, 4, 7, P.ink)
    s.rect(9, 27, 14, 3, P.ink)
    s.box(5, 6, 22, 16, P.steelHi, P.ink)
    s.rect(7, 8, 18, 12, P.glassHi)
    s.line(8, 18, 18, 8, P.pureWhite, 3)
    s.line(15, 19, 23, 11, P.glow, 2)
    s.px(24, 5, P.gold); s.px(25, 5, P.pureWhite); s.px(24, 4, P.pureWhite)
  }),
  // 12: rest (효율적 휴식 표준화 · 푹신한 베개 + Zzz 시계)
  iconFrame(s => {
    s.box(4, 15, 24, 11, '#b8d8f8', P.ink)
    s.rect(6, 17, 20, 4, P.pureWhite)
    s.rect(6, 22, 20, 2, '#7faad9')
    // 위쪽 Zzz
    s.rect(19, 5, 5, 2, P.blue); s.px(21, 7, P.blue); s.px(20, 8, P.blue); s.rect(19, 9, 5, 2, P.blue)
    s.rect(12, 8, 4, 1, P.blueHi); s.px(13, 9, P.blueHi); s.rect(12, 10, 4, 1, P.blueHi)
    // 작은 당근 뱃지
    drawMiniCarrot(s, 9, 14)
  }),
  // 13: straight (직선 물류 동선학 · 파란 설계도 + 빨간 직선 화살표)
  iconFrame(s => {
    s.box(4, 6, 24, 20, P.blue, P.ink)
    s.rect(6, 8, 20, 16, '#2d578c')
    for (let x = 10; x < 26; x += 5) s.rect(x, 8, 1, 16, '#4373ab')
    for (let y = 12; y < 24; y += 5) s.rect(6, y, 20, 1, '#4373ab')
    // 굵은 직선 화살표
    s.rect(7, 14, 14, 4, P.red)
    s.rect(8, 15, 12, 2, P.gold)
    s.rect(19, 11, 2, 10, P.red)
    s.rect(21, 12, 2, 8, P.red)
    s.rect(23, 14, 2, 4, P.red)
  }),
  // 14: parfait (당근 스위츠 레시피 · 당근 파르페!)
  iconFrame(s => {
    // 파르페 유리잔
    s.rect(11, 25, 10, 3, P.ink)
    s.rect(14, 21, 4, 5, P.glass)
    s.box(9, 11, 14, 11, P.glassHi, P.ink)
    s.rect(10, 13, 12, 3, P.carrot) // 당근 무스층
    s.rect(10, 16, 12, 3, P.cream)  // 생크림층
    s.rect(10, 19, 12, 2, P.carrotHi)
    // 위쪽 휘핑크림 + 미니 당근 토핑
    s.circle(16, 9, 5, P.ink)
    s.circle(16, 9, 4, P.pureWhite)
    drawMiniCarrot(s, 17, 9)
  }),
  // 15: overclock (타키온 에너지 증폭식 · 빛나는 에너지 플라스크 + 번개)
  iconFrame(s => {
    s.box(12, 5, 8, 5, P.pureWhite, P.ink)
    s.box(7, 10, 18, 17, '#1f2d42', P.ink)
    s.rect(8, 16, 16, 10, P.greenGlow)
    s.rect(9, 17, 5, 3, P.glow)
    // 노란 번개 심볼
    s.ascii(13, 11, [
      '...##.',
      '..#y#.',
      '.#yy##',
      '##yy#.',
      '..#y#.',
      '..##..'
    ], { '#': P.ink, y: P.gold })
    // 주위 반짝임
    s.px(4, 8, P.glow); s.px(27, 8, P.greenGlow); s.px(27, 22, P.glow)
  })
]

const ICON_IDS = [
  'field', 'stand', 'hoe', 'bike', 'sun', 'shelf', 'house', 'seed', 'brand',
  'lamp', 'bag', 'mirror', 'rest', 'straight', 'parfait', 'overclock'
]

function buildAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  // 1) 시설 4종 기본 + 강화 오버레이 시트 (4열 × 2행 × 120×80 = 480×160)
  const facSheet = new Surface(4 * 120, 2 * 80)
  const bases = [drawStandBase(), drawBikeBase(), drawSunBase(), drawHouseBase()]
  const ups = [drawStandUpgrade(), drawBikeUpgrade(), drawSunUpgrade(), drawHouseUpgrade()]
  bases.forEach((b, i) => facSheet.blit(b, i * 120, 0))
  ups.forEach((u, i) => facSheet.blit(u, i * 120, 80))
  facSheet.save(path.join(OUT_DIR, 'facilities.png'))

  // 2) 당근밭 호미 강화 부속 (64×48)
  const hoeUp = drawHoeUpgrade()
  hoeUp.save(path.join(OUT_DIR, 'field_hoe.png'))

  // 3) 상점 아이콘 12종 시트 (12 × 32 = 384×32)
  const iconSheet = new Surface(SHOP_ICONS.length * 32, 32)
  SHOP_ICONS.forEach((ic, i) => iconSheet.blit(ic, i * 32, 0))
  iconSheet.save(path.join(OUT_DIR, 'icons.png'))

  // 4) 한눈에 보는 시설·강화 전후 + 아이콘 16종 검수 보드 (2× 확대)
  const board = new Surface(512, 278)
  board.fill('#f5efe0')
  // 상단 2행: 4시설 기본(윗줄) vs 강화 적용(아랫줄) 잔디 배경 위 배치
  board.rect(8, 8, 496, 174, P.grass)
  board.rect(8, 8, 496, 2, P.grassDark)
  board.rect(8, 180, 496, 2, P.grassDark)
  bases.forEach((b, i) => {
    const x = 16 + i * 122
    board.blit(b, x, 12)
    board.blit(b, x, 96)
    board.blit(ups[i], x, 96)
  })
  // 하단: 호미 거치대 + 상점 아이콘 16종 (2줄 배치, 체크 배경)
  for (let py = 188; py < 272; py += 4) {
    for (let px = 8; px < 504; px += 4) {
      board.rect(px, py, 4, 4, ((px + py) / 4) % 2 ? '#e9e4d5' : '#f4f0e4')
    }
  }
  board.blit(hoeUp, 12, 206)
  SHOP_ICONS.slice(0, 12).forEach((ic, i) => {
    board.blit(ic, 84 + i * 35, 193)
  })
  SHOP_ICONS.slice(12).forEach((ic, i) => {
    board.blit(ic, 84 + i * 35, 233)
  })
  board.scale(2).save(path.join(OUT_DIR, 'facilities_preview_2x.png'))

  // 5) 메타데이터 저장
  const meta = {
    schema: '27project-facilities-icons-v1',
    created: '2026-12-30',
    facilities: {
      file: 'assets/sprites/facilities.png',
      cell: { width: 120, height: 80 },
      anchor: [60, 60],
      columns: ['stand', 'bike', 'sun', 'house'],
      rows: ['base', 'upgrade']
    },
    fieldUpgrade: {
      file: 'assets/sprites/field_hoe.png',
      size: { width: 64, height: 48 },
      anchor: [32, 40]
    },
    icons: {
      file: 'assets/sprites/icons.png',
      cell: { width: 32, height: 32 },
      order: ICON_IDS
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'metadata.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8')
  console.log('Generated facilities, upgrades & 12 shop icons in:', OUT_DIR)
}

buildAll()
