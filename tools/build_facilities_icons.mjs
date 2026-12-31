// 27project [05] 시설·강화 부속과 상점 아이콘 투명 PNG 생성기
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
  poly(pts, hex) {
    let minY = Infinity, maxY = -Infinity
    for (const [, y] of pts) { minY = Math.min(minY, Math.floor(y)); maxY = Math.max(maxY, Math.ceil(y)) }
    for (let y = minY; y <= maxY; y++) {
      const xs = []
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        }
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i < xs.length; i += 2) {
        if (xs[i + 1] === undefined) break
        const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1])
        for (let x = x0; x <= x1; x++) this.px(x, y, hex)
      }
    }
  }
  strokePoly(pts, hex) {
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]
      this.line(x1, y1, x2, y2, hex, 1)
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
  whiteShade: '#e3d5b3',
  pureWhite: '#fcfbff',
  cream: '#ffe9b0',
  creamShade: '#e8c982',
  creamSide: '#cfa65c',
  wood: '#c8773c',
  woodHi: '#f5b869',
  woodSide: '#965028',
  woodDark: '#69361f',
  interior: '#422a24',
  interiorHi: '#5c3b32',
  red: '#e04236',
  redTop: '#ff604a',
  redDark: '#a82722',
  brick: '#b85337',
  brickDark: '#7a3324',
  blue: '#4373ab',
  blueHi: '#74a9e0',
  blueDark: '#2c4c78',
  glass: '#8cdde3',
  glassHi: '#d4fafa',
  glassSide: '#5fb3bd',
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

// 정확한 2:1 아이소메트릭 투영 (가로 2px 이동 시 세로 1px, 접지선은 anchorY=60 안쪽 밀착)
function makeIso(cx = 60, cy = 46) {
  return (u, v, z = 0) => [Math.round(cx + u - v), Math.round(cy + (u + v) / 2 - z)]
}

function isoPrism(s, iso, u0, u1, v0, v1, z0, z1, { top, front, side, outline = P.ink }) {
  const frontPts = [iso(u0, v1, z0), iso(u1, v1, z0), iso(u1, v1, z1), iso(u0, v1, z1)]
  const sidePts = [iso(u1, v1, z0), iso(u1, v0, z0), iso(u1, v0, z1), iso(u1, v1, z1)]
  const topPts = [iso(u0, v0, z1), iso(u1, v0, z1), iso(u1, v1, z1), iso(u0, v1, z1)]
  if (front) { s.poly(frontPts, front); s.strokePoly(frontPts, outline) }
  if (side) { s.poly(sidePts, side); s.strokePoly(sidePts, outline) }
  if (top) { s.poly(topPts, top); s.strokePoly(topPts, outline) }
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
// 1. RV-01 시설 건물 8종 (120×80, anchor 60,60, 2:1 아이소메트릭)
//    ※ 모든 시설의 바닥 접지선을 y≤60 안쪽에 밀착시켜 일꾼 순찰과 겹치지 않는다.
// ============================================================

// 1-A. 교내 가판대 (stand)
function drawStandBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-20, -12), iso(20, -12), iso(20, 12), iso(-20, 12)], P.shadow)
  isoPrism(s, iso, -17, 16, -10, -5, 0, 20, { top: P.woodDark, front: P.interiorHi, side: P.woodSide })
  const [sh0x, sh0y] = iso(-14, -5, 10), [sh1x, sh1y] = iso(13, -5, 10)
  s.line(sh0x, sh0y, sh1x, sh1y, P.wood, 2)
  for (const u of [-10, -3, 4, 10]) {
    const [cx, cy] = iso(u, -5, 11)
    drawMiniCarrot(s, cx, cy)
  }
  isoPrism(s, iso, -17, -14, -9, -6, 0, 25, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, 13, 16, -9, -6, 0, 25, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, -17, 16, 1, 10, 0, 10, { top: P.woodHi, front: P.wood, side: P.woodSide })
  for (const hz of [3, 7]) {
    const [x0, y0] = iso(-16, 10, hz), [x1, y1] = iso(15, 10, hz)
    s.line(x0, y0, x1, y1, P.woodDark)
    const [sx0, sy0] = iso(16, 9, hz), [sx1, sy1] = iso(16, 2, hz)
    s.line(sx0, sy0, sx1, sy1, P.woodDark)
  }
  isoPrism(s, iso, -17, -14, 7, 10, 10, 23, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, 13, 16, 7, 10, 10, 23, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, -13, -5, 3, 9, 10, 15, { top: P.woodDark, front: P.wood, side: P.woodSide })
  const [c1x, c1y] = iso(-9, 6, 15); drawMiniCarrot(s, c1x - 1, c1y + 1); drawMiniCarrot(s, c1x + 2, c1y + 2)
  isoPrism(s, iso, -3, 5, 3, 9, 10, 15, { top: P.woodDark, front: P.wood, side: P.woodSide })
  const [c2x, c2y] = iso(1, 6, 15); drawMiniCarrot(s, c2x - 1, c2y + 1); drawMiniCarrot(s, c2x + 2, c2y + 2)
  const [bx, by] = iso(-18, 9, 12)
  s.box(bx - 9, by - 4, 11, 13, '#2d4f40', P.ink)
  s.rect(bx - 8, by - 3, 9, 1, P.woodHi)
  s.rect(bx - 6, by + 1, 5, 2, P.carrot)
  s.px(bx - 1, by, P.leafHi)
  s.rect(bx - 6, by + 5, 6, 1, P.white)
  s.rect(bx - 6, by + 7, 4, 1, P.gold)
  const stripes = 6, uStart = -20, uEnd = 19, vBack = -11, vFront = 12
  const stepU = (uEnd - uStart) / stripes
  s.poly([iso(uStart, vFront, 24), iso(uEnd, vFront, 24), iso(uEnd, vFront, 21), iso(uStart, vFront, 21)], P.woodDark)
  for (let i = 0; i < stripes; i++) {
    const ua = uStart + i * stepU, ub = ua + stepU, isRed = i % 2 === 0
    s.poly([iso(ua, vBack, 30), iso(ub, vBack, 30), iso(ub, vFront, 24), iso(ua, vFront, 24)], isRed ? P.redTop : P.white)
    const flapPts = [iso(ua, vFront, 24), iso(ub, vFront, 24), iso(ub, vFront, 21), iso(ua, vFront, 21)]
    s.poly(flapPts, isRed ? P.red : P.whiteShade)
    s.strokePoly(flapPts, P.ink)
  }
  const sideRoof = [iso(uEnd, vBack, 30), iso(uEnd, vFront, 24), iso(uEnd, vFront, 21), iso(uEnd, vBack, 27)]
  s.poly(sideRoof, P.redDark)
  s.strokePoly(sideRoof, P.ink)
  s.strokePoly([iso(uStart, vBack, 30), iso(uEnd, vBack, 30), iso(uEnd, vFront, 24), iso(uStart, vFront, 24)], P.ink)
  return s
}

// 1-B. 가판대 1차 강화 (shelf · 우측 2단 진열대 + 특가 깃발)
function drawStandUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(16, -7), iso(27, -7), iso(27, 7), iso(16, 7)], P.shadow)
  isoPrism(s, iso, 17, 26, -6, 6, 0, 8, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, 17, 24, -6, 3, 8, 14, { top: P.woodHi, front: P.wood, side: P.woodSide })
  for (const [u, v, z] of [[20, -1, 14], [22, -3, 14], [20, 4, 8], [23, 2, 8]]) {
    const [cx, cy] = iso(u, v, z)
    drawMiniCarrot(s, cx, cy)
  }
  const [fx, fy] = iso(16, -8, 30)
  s.rect(fx, fy - 12, 2, 13, P.ink)
  s.box(fx + 1, fy - 12, 13, 8, P.gold, P.ink)
  s.rect(fx + 3, fy - 9, 9, 2, P.red)
  s.rect(fx + 3, fy - 6, 5, 1, P.white)
  return s
}

// 1-C. 가판대 2차 강화 (pos · 카운터 위 포스기)
function drawStandSecondary() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  isoPrism(s, iso, 6, 13, 3, 9, 10, 15, { top: P.steelHi, front: P.steel, side: P.steelDark })
  const [sx, sy] = iso(9, 9, 15)
  s.box(sx - 4, sy - 6, 8, 6, P.steelDark, P.ink)
  s.rect(sx - 3, sy - 5, 6, 3, P.greenGlow)
  glint(s, sx + 3, sy - 5, P.glow)
  return s
}

// 2-A. 자전거 배달 거점 (bike · 2:1 입체 부스 + 앞쪽 빨간 배달 자전거)
function drawBikeBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -12), iso(21, -12), iso(21, 13), iso(-21, 13)], P.shadow)
  // 거점 부스 본체 (전면 크림 / 측면 어두운 크림)
  isoPrism(s, iso, -17, 15, -10, 6, 0, 20, { top: P.cream, front: P.cream, side: P.creamSide })
  // 전면 접수 창구
  const winPts = [iso(-13, 6, 7), iso(2, 6, 7), iso(2, 6, 16), iso(-13, 6, 16)]
  s.poly(winPts, P.glass)
  s.strokePoly(winPts, P.ink)
  const [gh0x, gh0y] = iso(-11, 6, 14), [gh1x, gh1y] = iso(-6, 6, 10)
  s.line(gh0x, gh0y, gh1x, gh1y, P.glassHi, 2)
  // 전면 우측 나무 문
  const doorPts = [iso(5, 6, 1), iso(13, 6, 1), iso(13, 6, 16), iso(5, 6, 16)]
  s.poly(doorPts, P.wood)
  s.strokePoly(doorPts, P.ink)
  const [knx, kny] = iso(11, 6, 8)
  s.px(knx, kny, P.gold)
  // 측면 정비 셔터 라인
  for (const hz of [5, 10, 15]) {
    const [a0, b0] = iso(15, 4, hz), [a1, b1] = iso(15, -8, hz)
    s.line(a0, b0, a1, b1, P.woodDark)
  }
  // 코발트 블루 2:1 경사 지붕 + 처마 체커보드
  const u0 = -20, u1 = 18, vB = -12, vF = 9
  s.poly([iso(u0, vB, 28), iso(u1, vB, 28), iso(u1, vF, 21), iso(u0, vF, 21)], P.blue)
  s.poly([iso(u0, vB, 28), iso(u1, vB, 28), iso(u1, vB + 6, 26), iso(u0, vB + 6, 26)], P.blueHi)
  s.strokePoly([iso(u0, vB, 28), iso(u1, vB, 28), iso(u1, vF, 21), iso(u0, vF, 21)], P.ink)
  const sideRoof = [iso(u1, vB, 28), iso(u1, vF, 21), iso(u1, vF, 18), iso(u1, vB, 25)]
  s.poly(sideRoof, P.blueDark)
  s.strokePoly(sideRoof, P.ink)
  // 앞처마 레이싱 체커보드
  const cells = 8, du = (u1 - u0) / cells
  for (let i = 0; i < cells; i++) {
    const ua = u0 + i * du, ub = ua + du
    const p1 = [iso(ua, vF, 21), iso(ub, vF, 21), iso(ub, vF, 19), iso(ua, vF, 19)]
    const p2 = [iso(ua, vF, 19), iso(ub, vF, 19), iso(ub, vF, 17), iso(ua, vF, 17)]
    s.poly(p1, i % 2 === 0 ? P.pureWhite : P.ink)
    s.poly(p2, i % 2 === 0 ? P.ink : P.pureWhite)
  }
  s.strokePoly([iso(u0, vF, 21), iso(u1, vF, 21), iso(u1, vF, 17), iso(u0, vF, 17)], P.ink)
  // 앞마당 2:1 빨간 배달 자전거 (v = 10, 발밑 y ≤ 60!)
  const [w1x, w1y] = iso(-9, 10, 4), [w2x, w2y] = iso(7, 10, 4)
  for (const [wx, wy] of [[w1x, w1y], [w2x, w2y]]) {
    s.circle(wx, wy, 4, P.ink)
    s.circle(wx, wy, 3, P.pureWhite)
    s.px(wx, wy, P.steelDark)
  }
  s.line(w1x, w1y, w1x + 5, w1y - 6, P.red, 2)
  s.line(w1x + 5, w1y - 6, w2x - 2, w2y - 6, P.red, 2)
  s.line(w2x, w2y, w2x - 3, w2y - 10, P.ink, 2)
  s.rect(w2x - 5, w2y - 11, 7, 2, P.ink)
  s.box(w2x - 1, w2y - 9, 7, 5, P.wood, P.ink)
  drawMiniCarrot(s, w2x + 2, w2y - 8)
  s.box(w1x - 5, w1y - 9, 8, 5, P.wood, P.ink)
  drawMiniCarrot(s, w1x - 1, w1y - 8)
  return s
}

// 2-B. 자전거 배달 1차 강화 (bag · 우측 특급 상자 적재 + 직선 특급 표지판)
function drawBikeUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(16, -6), iso(27, -6), iso(27, 6), iso(16, 6)], P.shadow)
  isoPrism(s, iso, 17, 26, -5, 5, 0, 7, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, 18, 25, -4, 4, 7, 13, { top: P.woodHi, front: P.wood, side: P.woodSide })
  const [c1x, c1y] = iso(21, 0, 13)
  drawMiniCarrot(s, c1x - 1, c1y + 1); drawMiniCarrot(s, c1x + 2, c1y + 2)
  // 빨강-흰 '직선 특급 →' 표지판
  const [px, py] = iso(22, -6, 0)
  s.rect(px, py - 29, 2, 29, P.ink)
  s.box(px - 8, py - 35, 22, 10, P.red, P.ink)
  s.rect(px - 6, py - 33, 18, 6, P.pureWhite)
  s.rect(px - 4, py - 31, 9, 2, P.red)
  s.rect(px + 5, py - 33, 2, 6, P.red)
  s.rect(px + 7, py - 32, 2, 4, P.red)
  s.rect(px + 9, py - 31, 2, 2, P.red)
  // 지붕 위 질주 깃발 (상단 잘림 없이 중앙-우측 지붕 마루에 배치)
  const [fx, fy] = iso(4, -5, 25)
  s.rect(fx, fy - 11, 2, 12, P.ink)
  s.box(fx + 1, fy - 11, 12, 7, P.red, P.ink)
  s.rect(fx + 3, fy - 8, 8, 2, P.gold)
  return s
}

// 2-C. 당근밭 2차 강화 (plow · 2:1 아이소메트릭 전동 경운기, 당근밭 (0,0)에 단독 배치)
function drawPlowSecondary() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 56)
  s.poly([iso(-16, -9), iso(16, -9), iso(16, 9), iso(-16, 9)], P.shadow)
  // 엔진 차체 (빨간 2:1 입체 보닛)
  isoPrism(s, iso, -9, 10, -5, 5, 4, 13, { top: P.redTop, front: P.red, side: P.redDark })
  // 앞쪽 경운 날 (황금 스틸)
  isoPrism(s, iso, 10, 14, -6, 6, 1, 6, { top: P.steelHi, front: P.steel, side: P.steelDark })
  // 뒤쪽 핸들 & 굴뚝
  const [ex, ey] = iso(7, -2, 13)
  s.box(ex - 1, ey - 8, 3, 9, P.steelDark, P.ink)
  const [h0x, h0y] = iso(-9, -3, 12), [h1x, h1y] = iso(-16, -3, 17)
  const [h2x, h2y] = iso(-9, 3, 12), [h3x, h3y] = iso(-16, 3, 17)
  s.line(h0x, h0y, h1x, h1y, P.ink, 2)
  s.line(h2x, h2y, h3x, h3y, P.ink, 2)
  s.line(h1x, h1y, h3x, h3y, P.gold, 2)
  // 바퀴 2개 (앞/뒤)
  const [wbx, wby] = iso(-5, 6, 4), [wfx, wfy] = iso(6, 6, 3)
  s.circle(wbx, wby, 5, P.ink); s.circle(wbx, wby, 3, P.steelHi); s.px(wbx, wby, P.gold)
  s.circle(wfx, wfy, 4, P.ink); s.circle(wfx, wfy, 2, P.steelHi); s.px(wfx, wfy, P.gold)
  return s
}

// 3-A. 태양광 발전소 (sun · 2:1 입체 발전 하우스 + 경사 태양광 패널 2열)
function drawSunBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -12), iso(22, -12), iso(22, 12), iso(-21, 12)], P.shadow)
  // 콘크리트 기초 패드
  isoPrism(s, iso, -19, 20, -11, 11, 0, 3, { top: P.steelHi, front: P.steel, side: P.steelDark })
  // 좌측 메인 발전기 하우스
  isoPrism(s, iso, -17, 4, -9, 9, 3, 21, { top: '#eef3f7', front: '#eef3f7', side: P.steel })
  // 전면 계기판 + 노란 번개
  const panPts = [iso(-13, 9, 6), iso(0, 9, 6), iso(0, 9, 17), iso(-13, 9, 17)]
  s.poly(panPts, '#223247')
  s.strokePoly(panPts, P.ink)
  const [lx, ly] = iso(-7, 9, 13)
  s.ascii(lx - 3, ly - 3, [
    '...##.',
    '..#y#.',
    '.#yy##',
    '##yy#.',
    '..#y#.',
    '..##..'
  ], { '#': P.ink, y: P.gold })
  const [ledx, ledy] = iso(-11, 9, 15)
  s.rect(ledx, ledy, 2, 2, P.greenGlow)
  // 지붕 대형 2:1 경사 태양광 패널
  const roofPts = [iso(-19, -11, 29), iso(6, -11, 29), iso(6, 11, 21), iso(-19, 11, 21)]
  s.poly(roofPts, P.blue)
  for (let i = 1; i < 4; i++) {
    const u = -19 + i * 25 / 4
    const [a0, b0] = iso(u, -11, 29), [a1, b1] = iso(u, 11, 21)
    s.line(a0, b0, a1, b1, '#9cdbf0')
  }
  const [m0x, m0y] = iso(-19, 0, 25), [m1x, m1y] = iso(6, 0, 25)
  s.line(m0x, m0y, m1x, m1y, '#9cdbf0')
  s.strokePoly(roofPts, P.ink)
  // 우측 지면 보조 태양광 패널 + 지지대
  isoPrism(s, iso, 9, 17, -6, 6, 3, 7, { top: P.steel, front: P.steelDark, side: P.steelDark })
  const subPts = [iso(7, -8, 17), iso(20, -8, 17), iso(20, 8, 9), iso(7, 8, 9)]
  s.poly(subPts, P.blueHi)
  const [s0x, s0y] = iso(13, -8, 17), [s1x, s1y] = iso(13, 8, 9)
  s.line(s0x, s0y, s1x, s1y, P.pureWhite)
  const [s2x, s2y] = iso(7, 0, 13), [s3x, s3y] = iso(20, 0, 13)
  s.line(s2x, s2y, s3x, s3y, '#9cdbf0')
  s.strokePoly(subPts, P.ink)
  return s
}

// 3-B. 태양광 1차 강화 (mirror · 좌측 날개형 반사판 + 지붕 에너지 비콘)
function drawSunUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  // 좌측 세워진 반사판 날개
  s.poly([iso(-27, -7), iso(-19, -7), iso(-19, 6), iso(-27, 6)], P.shadow)
  isoPrism(s, iso, -25, -20, -5, 4, 0, 4, { top: P.steel, front: P.steelDark, side: P.steelDark })
  const mirPts = [iso(-26, -6, 17), iso(-19, -6, 19), iso(-19, 5, 6), iso(-26, 5, 4)]
  s.poly(mirPts, P.glassHi)
  const [g0x, g0y] = iso(-25, -3, 14), [g1x, g1y] = iso(-20, 2, 8)
  s.line(g0x, g0y, g1x, g1y, P.pureWhite, 2)
  s.strokePoly(mirPts, P.ink)
  // 지붕 우측 뒤 타키온 에너지 비콘
  const [bx, by] = iso(4, -8, 29)
  s.box(bx - 4, by - 9, 9, 10, P.steel, P.ink)
  s.rect(bx - 2, by - 6, 5, 2, P.gold)
  s.circle(bx, by - 12, 4, P.ink)
  s.circle(bx, by - 12, 3, P.greenGlow)
  s.px(bx - 1, by - 13, P.pureWhite)
  glint(s, bx - 14, by - 4, P.glow)
  return s
}

// 3-C. 태양광 2차 강화 (prism · 지붕 중앙 고효율 집광 돔)
function drawSunSecondary() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  const [dx, dy] = iso(-6, -1, 25)
  prism(s, dx, dy + 4, 17)
  return s
}

// 4-A. 유리 온실 (house · 2:1 투명 아치·박공 유리 하우스 + 내부 당근 재배)
function drawHouseBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -13), iso(21, -13), iso(21, 13), iso(-21, 13)], P.shadow)
  // 하단 석재 기초 단
  isoPrism(s, iso, -19, 19, -11, 11, 0, 5, { top: '#ede2cc', front: '#c7b89c', side: '#9e8e74' })
  // 투명 유리 본체 (전면 밝은 시안 / 측면 한 톤 어두운 시안)
  isoPrism(s, iso, -19, 19, -11, 11, 5, 20, { top: P.glassHi, front: P.glass, side: P.glassSide })
  // 내부에 비쳐 보이는 당근 화단!
  for (const u of [-13, -5, 3, 11]) {
    const [cx, cy] = iso(u, 11, 7)
    drawMiniCarrot(s, cx, cy)
  }
  // 전면 유리 창틀 리브 + 대각선 광택
  for (const u of [-11, -3, 5, 13]) {
    const [a0, b0] = iso(u, 11, 5), [a1, b1] = iso(u, 11, 20)
    s.line(a0, b0, a1, b1, P.pureWhite)
  }
  const [gl0x, gl0y] = iso(-15, 11, 18), [gl1x, gl1y] = iso(-8, 11, 12)
  s.line(gl0x, gl0y, gl1x, gl1y, P.glassHi, 2)
  // 우측면(SE) 나무 온실 출입문
  const doorPts = [iso(19, 4, 2), iso(19, -4, 2), iso(19, -4, 17), iso(19, 4, 17)]
  s.poly(doorPts, P.wood)
  s.strokePoly(doorPts, P.ink)
  const dWin = [iso(19, 3, 9), iso(19, -3, 9), iso(19, -3, 15), iso(19, 3, 15)]
  s.poly(dWin, P.glassHi)
  s.strokePoly(dWin, P.ink)
  // 2:1 유리 박공 지붕 + 흰 철제 아치 프레임
  const uL = -20, uR = 20, vB = -11, vM = 0, vF = 11
  const zEave = 20, zRidge = 32
  const backSlope = [iso(uL, vB, zEave), iso(uR, vB, zEave), iso(uR, vM, zRidge), iso(uL, vM, zRidge)]
  s.poly(backSlope, P.glassSide)
  s.strokePoly(backSlope, P.ink)
  const frontSlope = [iso(uL, vM, zRidge), iso(uR, vM, zRidge), iso(uR, vF, zEave), iso(uL, vF, zEave)]
  s.poly(frontSlope, '#b3f0f2')
  for (const u of [-12, -4, 4, 12]) {
    const [a0, b0] = iso(u, vM, zRidge), [a1, b1] = iso(u, vF, zEave)
    s.line(a0, b0, a1, b1, P.pureWhite, 2)
  }
  s.strokePoly(frontSlope, P.ink)
  const gable = [iso(uR, vB, zEave), iso(uR, vF, zEave), iso(uR, vM, zRidge)]
  s.poly(gable, P.glass)
  s.strokePoly(gable, P.ink)
  const [r0x, r0y] = iso(uL, vM, zRidge), [r1x, r1y] = iso(uR, vM, zRidge)
  s.line(r0x, r0y, r1x, r1y, P.pureWhite, 2)
  return s
}

// 4-B. 유리 온실 1차 강화 (lamp · 천장 황금 성장등 + 지붕 환기창 + 입구 당근 화분)
function drawHouseUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  // 유리 안쪽을 비추는 황금 성장등 띠
  const [l0x, l0y] = iso(-16, 11, 18), [l1x, l1y] = iso(16, 11, 18)
  s.line(l0x, l0y, l1x, l1y, P.glow, 3)
  for (const u of [-10, 0, 10]) {
    const [gx, gy] = iso(u, 11, 17)
    s.rect(gx - 2, gy, 5, 5, '#fff48f77')
    s.box(gx - 3, gy - 3, 7, 3, P.gold, P.ink)
  }
  // 지붕 마루 환기창 + 글로우
  isoPrism(s, iso, -7, 7, -3, 3, 31, 36, { top: P.pureWhite, front: P.glow, side: P.gold })
  // 우측 출입문 옆 미니 화분
  isoPrism(s, iso, 20, 26, -6, 0, 0, 5, { top: P.woodHi, front: P.wood, side: P.woodSide })
  const [px, py] = iso(23, -3, 5)
  drawMiniCarrot(s, px, py)
  return s
}

// 5. 당근밭 강화 부속 (hoe · 튼튼한 호미 도구 거치대 + 물뿌리개, 64×48, anchor 32,40)
function drawHoeUpgrade() {
  const s = new Surface(64, 48)
  const cx = 32, cy = 40
  s.diamond(cx, cy, 18, 6, P.shadow)
  s.box(cx - 14, cy - 22, 28, 22, P.wood, P.ink)
  s.rect(cx - 12, cy - 20, 24, 18, '#593322')
  s.rect(cx - 13, cy - 21, 26, 2, P.woodHi)
  for (const dx of [-7, 2]) {
    s.rect(cx + dx, cy - 26, 3, 22, P.ink)
    s.rect(cx + dx + 1, cy - 25, 1, 20, P.woodHi)
    s.box(cx + dx - 3, cy - 28, 10, 5, P.steelHi, P.ink)
    s.rect(cx + dx - 2, cy - 27, 4, 2, P.pureWhite)
  }
  s.box(cx + 9, cy - 9, 10, 9, P.blueHi, P.ink)
  s.rect(cx + 11, cy - 8, 4, 3, P.glassHi)
  s.line(cx + 19, cy - 6, cx + 24, cy - 11, P.blue, 2)
  s.rect(cx + 23, cy - 13, 3, 3, P.gold)
  return s
}

// 중반 시설과 상점에서 같은 소품을 사용한다.
function steam(s, x, y) {
  for (const dx of [-5, 0, 5]) {
    const h = dx === 0 ? 9 : 6
    for (let k = 1; k <= h; k++) {
      s.rect(x + dx + Math.round(Math.sin(k)), y - k, 2, 1, '#fffef2dd')
    }
  }
}

function pot(s, x, y) {
  s.box(x - 14, y + 1, 29, 4, P.steel)
  s.box(x - 11, y, 23, 12, P.steelDark)
  s.box(x - 9, y + 8, 19, 6, P.steelDark)
  s.rect(x - 10, y + 2, 21, 8, P.steelDark)
  s.rect(x - 8, y + 4, 4, 7, P.steel)
  s.rect(x + 5, y + 4, 2, 7, P.blueDark)
  s.box(x - 12, y - 2, 25, 5, P.steelHi)
  s.rect(x - 10, y - 1, 21, 2, P.carrotDark)
  s.rect(x - 8, y - 1, 13, 1, P.carrotHi)
  s.line(x + 6, y, x + 11, y - 8, P.ink, 2)
  s.line(x + 6, y, x + 11, y - 8, P.woodHi)
  steam(s, x - 1, y - 2)
}

// 5-A. 당근 특식 조리실 (kitchen · 2:1 입체 박공지붕 + 셰프 간판 + 굴뚝)
function drawKitchen() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -13), iso(21, -13), iso(21, 13), iso(-21, 13)], P.shadow)
  isoPrism(s, iso, -19, 19, -11, 11, 0, 3, { top: P.steelHi, front: P.steel, side: P.steelDark })
  isoPrism(s, iso, -18, 18, -10, 10, 3, 22, { top: P.cream, front: P.cream, side: P.creamSide })
  const [w0x, w0y] = iso(-17, 10, 7), [w1x, w1y] = iso(17, 10, 7)
  s.line(w0x, w0y, w1x, w1y, P.wood, 2)
  const [s0x, s0y] = iso(18, 9, 7), [s1x, s1y] = iso(18, -9, 7)
  s.line(s0x, s0y, s1x, s1y, P.woodDark, 2)
  const winPts = [iso(-14, 10, 8), iso(9, 10, 8), iso(9, 10, 18), iso(-14, 10, 18)]
  s.poly(winPts, P.interior)
  s.strokePoly(winPts, P.ink)
  const [in0x, in0y] = iso(-12, 10, 13), [in1x, in1y] = iso(7, 10, 13)
  s.line(in0x, in0y, in1x, in1y, P.woodDark)
  for (const u of [-9, -2, 4]) {
    const [cx, cy] = iso(u, 10, 9)
    drawMiniCarrot(s, cx, cy)
  }
  isoPrism(s, iso, -15, 10, 10, 12, 6, 9, { top: P.woodHi, front: P.wood, side: P.woodSide })
  const doorPts = [iso(18, 4, 3), iso(18, -4, 3), iso(18, -4, 17), iso(18, 4, 17)]
  s.poly(doorPts, P.woodDark)
  s.strokePoly(doorPts, P.ink)
  const doorInner = [iso(18, 3, 4), iso(18, -3, 4), iso(18, -3, 16), iso(18, 3, 16)]
  s.poly(doorInner, P.woodSide)
  const [knx, kny] = iso(18, 2, 10)
  s.px(knx, kny, P.gold)
  const [swx, swy] = iso(18, 0, 14)
  s.rect(swx - 2, swy - 1, 4, 2, P.glass)
  isoPrism(s, iso, 6, 13, -10, -4, 26, 37, { top: P.brickDark, front: P.brick, side: P.brickDark })
  const [smx, smy] = iso(9, -7, 39)
  s.circle(smx, smy, 3, P.pureWhite)
  s.circle(smx + 3, smy - 3, 2, P.white)
  const uL = -21, uR = 21, vB = -13, vM = 0, vF = 13
  const zEave = 21, zRidge = 34
  const backSlope = [iso(uL, vB, zEave), iso(uR, vB, zEave), iso(uR, vM, zRidge), iso(uL, vM, zRidge)]
  s.poly(backSlope, P.redDark)
  s.strokePoly(backSlope, P.ink)
  const frontSlope = [iso(uL, vM, zRidge), iso(uR, vM, zRidge), iso(uR, vF, zEave), iso(uL, vF, zEave)]
  s.poly(frontSlope, P.redTop)
  for (let i = 1; i < 6; i++) {
    const ua = uL + (uR - uL) * i / 6
    const [p0x, p0y] = iso(ua, vM, zRidge), [p1x, p1y] = iso(ua, vF, zEave)
    s.line(p0x, p0y, p1x, p1y, i % 2 ? P.red : P.white)
  }
  s.strokePoly(frontSlope, P.ink)
  const gable = [iso(uR, vB, zEave), iso(uR, vF, zEave), iso(uR, vM, zRidge)]
  s.poly(gable, P.creamSide)
  s.strokePoly(gable, P.ink)
  const [r0x, r0y] = iso(uL, vM, zRidge), [r1x, r1y] = iso(uR, vM, zRidge)
  s.line(r0x, r0y, r1x, r1y, P.ink, 2)
  const eaveStrip = [iso(uL, vF, zEave), iso(uR, vF, zEave), iso(uR, vF, zEave - 2), iso(uL, vF, zEave - 2)]
  s.poly(eaveStrip, P.red)
  s.strokePoly(eaveStrip, P.ink)
  const [chx, chy] = iso(-2, 5, 29)
  s.circle(chx - 4, chy - 2, 3, P.ink); s.circle(chx, chy - 4, 4, P.ink); s.circle(chx + 4, chy - 2, 3, P.ink)
  s.circle(chx - 4, chy - 2, 2, P.pureWhite); s.circle(chx, chy - 4, 3, P.pureWhite); s.circle(chx + 4, chy - 2, 2, P.pureWhite)
  s.box(chx - 6, chy - 1, 13, 5, P.white, P.ink)
  s.rect(chx - 4, chy + 1, 9, 2, P.gold)
  return s
}

// 5-B. 조리실 1차 강화 (jumbo · 우측 측벽 앞 화덕 + 특대 가마솥)
function drawKitchenUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(18, -3), iso(29, -3), iso(29, 8), iso(18, 8)], P.shadow)
  isoPrism(s, iso, 19, 28, -2, 7, 0, 6, { top: P.brickDark, front: P.brick, side: P.brickDark })
  const [fx, fy] = iso(23, 7, 2)
  s.box(fx - 3, fy - 2, 6, 4, P.red, P.ink)
  s.rect(fx - 2, fy - 1, 4, 2, P.gold)
  const [px, py] = iso(23, 2, 11)
  s.circle(px, py, 7, P.ink)
  s.circle(px, py - 1, 6, P.steelDark)
  s.rect(px - 7, py - 5, 15, 3, P.ink)
  s.rect(px - 6, py - 4, 13, 1, P.steelHi)
  s.rect(px - 4, py - 3, 9, 2, P.carrotHi)
  s.line(px + 2, py - 4, px + 8, py - 12, P.ink, 3)
  s.line(px + 3, py - 4, px + 8, py - 11, P.woodHi, 1)
  s.circle(px - 2, py - 10, 2, P.pureWhite)
  s.circle(px + 1, py - 13, 1, P.white)
  return s
}

function arrow(s, x, y, color) {
  s.rect(x, y - 1, 10, 3, color)
  for (let n = 0; n <= 5; n++) s.rect(x + 9 + n, y - 5 + n, 1, 11 - n * 2, color)
}

// 6-A. 직선 특급 물류소 (express · 2:1 입체 물류 창고 + 시계탑)
function drawExpress() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -12), iso(21, -12), iso(21, 12), iso(-21, 12)], P.shadow)
  // 컨베이어 하단 플랫폼
  isoPrism(s, iso, -20, 20, -11, 11, 0, 3, { top: P.steelHi, front: P.steel, side: P.steelDark })
  // 좌측 메인 물류 창고 (강철 전면 / 짙은 블루 측면)
  isoPrism(s, iso, -19, 8, -10, 9, 3, 21, { top: P.blueHi, front: P.steelHi, side: P.steel })
  // 전면 대형 상하차 셔터 베이
  const bayPts = [iso(-16, 9, 3), iso(4, 9, 3), iso(4, 9, 15), iso(-16, 9, 15)]
  s.poly(bayPts, P.blueDark)
  s.strokePoly(bayPts, P.ink)
  for (const hz of [11, 13]) {
    const [a0, b0] = iso(-15, 9, hz), [a1, b1] = iso(3, 9, hz)
    s.line(a0, b0, a1, b1, P.blueHi)
  }
  // 상하차 베이 안의 당근 상자 2개
  isoPrism(s, iso, -14, -7, 4, 9, 3, 8, { top: P.woodHi, front: P.wood, side: P.woodSide })
  isoPrism(s, iso, -5, 2, 4, 9, 3, 8, { top: P.woodHi, front: P.wood, side: P.woodSide })
  const [b1x, b1y] = iso(-10, 7, 8), [b2x, b2y] = iso(-1, 7, 8)
  drawMiniCarrot(s, b1x, b1y); drawMiniCarrot(s, b2x, b2y)
  // 유선형 파란 지붕 + 직선 황금 화살표 간판
  const roofPts = [iso(-20, -11, 25), iso(9, -11, 25), iso(9, 11, 20), iso(-20, 11, 20)]
  s.poly(roofPts, P.blue)
  const roofHi = [iso(-20, -11, 25), iso(9, -11, 25), iso(9, -4, 23), iso(-20, -4, 23)]
  s.poly(roofHi, P.blueHi)
  s.strokePoly(roofPts, P.ink)
  const signPts = [iso(-17, 11, 16), iso(6, 11, 16), iso(6, 11, 22), iso(-17, 11, 22)]
  s.poly(signPts, P.blueDark)
  s.strokePoly(signPts, P.ink)
  const [a0x, a0y] = iso(-14, 11, 19), [a1x, a1y] = iso(2, 11, 19)
  s.line(a0x, a0y, a1x, a1y, P.gold, 2)
  // 우측 흰색 관제 시계탑
  isoPrism(s, iso, 8, 19, -9, 6, 3, 28, { top: P.pureWhite, front: P.white, side: P.creamSide })
  const twPts = [iso(10, 6, 12), iso(17, 6, 12), iso(17, 6, 19), iso(10, 6, 19)]
  s.poly(twPts, P.glass)
  s.strokePoly(twPts, P.ink)
  // 탑 위 붉은 원형 시계
  const [cx, cy] = iso(13, -1, 31)
  s.circle(cx, cy, 8, P.ink)
  s.circle(cx, cy, 7, P.red)
  s.circle(cx, cy, 5, P.pureWhite)
  s.line(cx, cy, cx, cy - 3, P.ink, 1)
  s.line(cx, cy, cx + 3, cy, P.red, 1)
  return s
}

// 6-B. 물류소 1차 강화 (rail · 2:1 직선 강철 레일 + 신호등)
function drawExpressUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  // 전면 앞쪽을 가로지르는 2:1 직선 레일 (접지선 y ≤ 62!)
  for (let u = -24; u <= 22; u += 5) {
    const [a0, b0] = iso(u, 11, 0), [a1, b1] = iso(u, 15, 0)
    s.line(a0, b0, a1, b1, P.woodDark, 2)
  }
  const [r0x, r0y] = iso(-26, 12, 1), [r1x, r1y] = iso(24, 12, 1)
  const [r2x, r2y] = iso(-26, 15, 1), [r3x, r3y] = iso(24, 15, 1)
  s.line(r0x, r0y, r1x, r1y, P.ink, 2)
  s.line(r0x, r0y - 1, r1x, r1y - 1, P.steelHi, 1)
  s.line(r2x, r2y, r3x, r3y, P.ink, 2)
  s.line(r2x, r2y - 1, r3x, r3y - 1, P.steelHi, 1)
  // 우측 직선 신호등
  const [tx, ty] = iso(23, 6, 0)
  s.rect(tx - 1, ty - 24, 3, 24, P.ink)
  s.rect(tx, ty - 23, 1, 22, P.steelHi)
  s.box(tx - 4, ty - 34, 9, 14, P.steelDark, P.ink)
  s.circle(tx, ty - 30, 2, P.red)
  s.circle(tx, ty - 24, 2, P.greenGlow)
  return s
}

function drawRail(s, x, y, width) {
  for (let dx = 0; dx < width; dx += 6) s.box(x + dx, y - 1, 4, 12, P.woodDark)
  for (const dy of [0, 7]) s.box(x, y + dy, width, 3, P.steelHi)
  for (let dx = 3; dx <= width - 15; dx += 19) arrow(s, x + dx, y + 4, P.gold)
}

function wheel(s, x, y, r, color, hub) {
  s.circle(x, y, r, P.ink)
  s.circle(x, y, r - 2, color)
  s.circle(x, y, r - 4, P.ink)
  s.circle(x, y, r - 5, hub)
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    s.line(x, y, x + (r - 3) * dx, y + (r - 3) * dy, color, 2)
  }
  s.circle(x, y, 3, P.ink)
  s.circle(x, y, 2, P.steelHi)
}

function handle(s, x, y) {
  s.line(x - 7, y + 6, x + 3, y - 4, P.ink, 5)
  s.line(x - 6, y + 7, x + 4, y - 3, P.steel, 3)
  s.box(x + 1, y - 5, 13, 7, P.redDark)
  s.rect(x + 3, y - 4, 9, 2, P.carrotHi)
  s.circle(x - 5, y + 8, 4, P.ink)
  s.circle(x - 5, y + 8, 2, P.gold)
}

// 7-A. 완력 동력 발전소 (crank · 2:1 입체 발전기대 + 쌍코일 + 대형 황금 플라이휠)
function drawCrank() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-21, -12), iso(21, -12), iso(21, 12), iso(-21, 12)], P.shadow)
  // 강철 기초 플랫폼
  isoPrism(s, iso, -19, 19, -10, 10, 0, 5, { top: P.steelHi, front: P.steel, side: P.steelDark })
  // 뒤쪽 쌍동력 코일 2기
  for (const u of [-14, -4]) {
    isoPrism(s, iso, u - 3, u + 3, -9, -3, 5, 29, { top: P.glow, front: P.steelDark, side: P.ink })
    for (const hz of [10, 16, 22]) {
      const [a0, b0] = iso(u - 3, -3, hz), [a1, b1] = iso(u + 3, -3, hz)
      s.line(a0, b0, a1, b1, P.carrot, 2)
    }
  }
  // 중앙 청록 터빈 몸체
  isoPrism(s, iso, -16, 8, -4, 7, 5, 19, { top: '#379a97', front: '#22797e', side: '#195459' })
  // 우측 출력 계기판 타워
  isoPrism(s, iso, 9, 18, -6, 5, 5, 21, { top: P.steelHi, front: P.steel, side: P.steelDark })
  const [gx, gy] = iso(14, 0, 23)
  s.circle(gx, gy, 6, P.ink)
  s.circle(gx, gy, 4, P.pureWhite)
  s.line(gx, gy, gx + 3, gy - 2, P.red, 1)
  const [lx, ly] = iso(13, 5, 12)
  s.rect(lx - 2, ly, 5, 2, P.greenGlow)
  // 전면 대형 황금 플라이휠 + 빨강 손잡이
  const [wx, wy] = iso(-1, 8, 16)
  wheel(s, wx, wy, 14, P.gold, '#379a97')
  handle(s, wx + 3, wy - 4)
  return s
}

// 7-B. 완력 발전소 1차 강화 (gear · 초강화 은빛 강철 플라이휠 + 황금 과출력 계기판)
function drawCrankUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  const [wx, wy] = iso(-1, 8, 16)
  wheel(s, wx, wy, 15, P.steelHi, P.blueDark)
  handle(s, wx + 4, wy - 5)
  const [gx, gy] = iso(14, 0, 23)
  s.circle(gx, gy, 7, P.ink)
  s.circle(gx, gy, 6, P.gold)
  s.circle(gx, gy, 4, P.pureWhite)
  s.line(gx, gy, gx + 3, gy - 2, P.red, 1)
  glint(s, wx - 11, wy - 10, P.pureWhite)
  return s
}

function glint(s, x, y, color) {
  s.diamond(x, y, 2, 4, color)
  s.rect(x - 3, y, 7, 1, color)
  s.px(x, y, P.pureWhite)
}

function goldenCarrot(s, x, y) {
  s.ascii(x - 8, y, [
    '.......###.......',
    '..###..#y#..###..',
    '..#wy###y###yg#..',
    '..#ywy#yy#yygg#..',
    '...#yywygyygg#...',
    '....#yyyyggg#....',
    '...###########...',
    '.##gwwwwyyyyyg##.',
    '#gwwyyyyyyyyyggg#',
    '#wywwyyyyyyygogg#',
    '#wywygggyyyygggg#',
    '#wywyyyyyyyyyggg#',
    '.#wwyyyyyyyyygo#.',
    '.#ywyyyyyggggoo#.',
    '.#ywyyyyyyyygoo#.',
    '..#wygyyyyygoo#..',
    '..#wyyyyyyygoo#..',
    '...#yyyyyygoo#...',
    '...#yyyyygggo#...',
    '....#yygggoo#....',
    '.....#yyygo#.....',
    '......#ygo#......',
    '.......#g#.......',
    '........#........'
  ], { '#': P.ink, y: P.gold, g: P.goldDark, w: P.white, o: P.carrotDark })
}

// 8. 황금 당근 기념비 (monument · 2:1 입체 3단 석재 기단 + 거대 황금 당근상 + 쌍깃발)
//    ※ (60,43) 불투명 커버 유지 & 잎사귀 왕관까지 y≥2 안쪽에 깔끔히 수납!
function drawMonument() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 50)
  s.poly([iso(-21, -13), iso(21, -13), iso(21, 13), iso(-21, 13)], P.shadow)
  // 2:1 3단 석재 기단 (어두운 블루 측면 / 밝은 상판)
  isoPrism(s, iso, -18, 18, -11, 11, 0, 4, { top: P.steelHi, front: P.blue, side: P.blueDark })
  isoPrism(s, iso, -14, 14, -8, 8, 4, 8, { top: P.steelHi, front: P.blue, side: P.blueDark })
  isoPrism(s, iso, -10, 10, -6, 6, 8, 13, { top: P.gold, front: P.blue, side: P.blueDark })
  // 전면 황금 명판
  const plaque = [iso(-6, 6, 9), iso(6, 6, 9), iso(6, 6, 12), iso(-6, 6, 12)]
  s.poly(plaque, P.gold)
  s.strokePoly(plaque, P.ink)
  // 거대 황금 당근 조각상 (잎사귀 왕관까지 잘림 없이 1.5× 비율로 정밀 리샘플)
  const src = new Surface(17, 24)
  goldenCarrot(src, 8, 0)
  const [stx, sty] = iso(0, 0, 13) // (60, 37)
  const sw = 25, sh = 35
  const ox = stx - Math.floor(sw / 2), oy = sty - sh + 2 // oy = 4! 상단 여유 4px 확보!
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(23, Math.floor(y * 24 / sh))
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(16, Math.floor(x * 17 / sw))
      const si = (sy * 17 + sx) * 4
      if (src.data[si + 3] === 0) continue
      s.px(ox + x, oy + y, [src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]])
    }
  }
  // 양옆 붉은-황금 의장 깃발 2기
  for (const [u, v] of [[-15, 7], [15, -7]]) {
    const [fx, fy] = iso(u, v, 4)
    s.box(fx - 1, fy - 24, 3, 25, P.goldDark, P.ink)
    s.circle(fx, fy - 25, 3, P.ink)
    s.circle(fx, fy - 25, 2, P.gold)
    s.box(fx - 4, fy - 21, 9, 13, P.redDark, P.ink)
    s.rect(fx - 3, fy - 19, 7, 9, P.red)
    s.diamond(fx, fy - 14, 2, 3, P.gold)
  }
  glint(s, stx - 14, oy + 12, P.white)
  glint(s, stx + 15, oy + 7, P.gold)
  return s
}

// 9. 당근 라멘 공방 (ramen_shop · 생산 · 목조 일본풍 라멘집 + 붉은 노렌 + 김 모락 굴뚝 + 등불)
function drawRamenShop() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-19, -11), iso(19, -11), iso(19, 11), iso(-19, 11)], P.shadow)
  isoPrism(s, iso, -18, 18, -10, 10, 0, 3, { top: P.creamShade, front: P.woodSide, side: P.woodDark })
  isoPrism(s, iso, -16, 16, -9, 9, 3, 20, { top: P.cream, front: P.cream, side: P.creamSide })
  // 전면 목재 카운터 + 붉은 노렌 커튼 3폭
  isoPrism(s, iso, -14, 14, 6, 10, 3, 9, { top: P.woodHi, front: P.wood, side: P.woodSide })
  for (const [u0, u1] of [[-13, -5], [-4, 4], [5, 13]]) {
    const noren = [iso(u0, 9, 11), iso(u1, 9, 11), iso(u1, 9, 18), iso(u0, 9, 18)]
    s.poly(noren, P.red)
    s.strokePoly(noren, P.ink)
  }
  // 짙은 기와 지붕
  const roofL = [iso(-19, -11, 20), iso(19, -11, 20), iso(19, 0, 29), iso(-19, 0, 29)]
  const roofR = [iso(-19, 0, 29), iso(19, 0, 29), iso(19, 11, 20), iso(-19, 11, 20)]
  s.poly(roofL, P.blueDark); s.strokePoly(roofL, P.ink)
  s.poly(roofR, '#3e4a59'); s.strokePoly(roofR, P.ink)
  // 지붕 위 대형 라멘 그릇 간판 + 김
  const [rx, ry] = iso(0, 0, 31)
  s.box(rx - 7, ry - 4, 14, 6, P.red, P.ink)
  s.rect(rx - 5, ry - 3, 10, 2, P.gold)
  s.px(rx - 2, ry - 7, P.pureWhite); s.px(rx + 2, ry - 8, P.pureWhite)
  // 우측 붉은 초롱 등불
  const [lx, ly] = iso(16, 10, 14)
  s.circle(lx, ly, 3, P.ink); s.circle(lx, ly, 2, P.carrotHi)
  return s
}

// 10. 트레센 푸드트럭 (food_truck · 판매 · 줄무늬 어닝 + 서빙 창 + 큰 바퀴 + 지붕 당근 간판)
function drawFoodTruck() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 47)
  s.poly([iso(-21, -11), iso(21, -11), iso(21, 11), iso(-21, 11)], P.shadow)
  // 차체 본체 (아이보리/노랑) + 운전석 캐빈 (우측)
  isoPrism(s, iso, -18, 8, -9, 9, 4, 21, { top: P.pureWhite, front: P.gold, side: P.creamSide })
  isoPrism(s, iso, 8, 18, -8, 8, 4, 17, { top: P.redTop, front: P.red, side: P.redDark })
  // 운전석 앞유리
  const wind = [iso(18, -6, 10), iso(18, 6, 10), iso(18, 6, 16), iso(18, -6, 16)]
  s.poly(wind, P.glassHi); s.strokePoly(wind, P.ink)
  // 서빙 창문 (어두운 내부 + 진열 카운터)
  const win = [iso(-14, 9, 10), iso(5, 9, 10), iso(5, 9, 18), iso(-14, 9, 18)]
  s.poly(win, P.interior); s.strokePoly(win, P.ink)
  isoPrism(s, iso, -15, 6, 9, 12, 9, 11, { top: P.woodHi, front: P.wood, side: P.woodSide })
  // 붉은-흰 줄무늬 차양
  for (let u = -15; u < 6; u += 4) {
    const aw = [iso(u, 9, 20), iso(u + 4, 9, 20), iso(u + 4, 13, 17), iso(u, 13, 17)]
    s.poly(aw, ((u + 15) / 4) % 2 === 0 ? P.red : P.pureWhite)
    s.strokePoly(aw, P.ink)
  }
  // 타이어 2개
  for (const u of [-10, 11]) {
    const [wx, wy] = iso(u, 9, 3)
    s.circle(wx, wy, 4, P.ink); s.circle(wx, wy, 2, P.steelHi)
  }
  // 지붕 당근 간판
  const [cx, cy] = iso(-5, 0, 25)
  s.box(cx - 8, cy - 5, 16, 7, P.cream, P.ink)
  drawMiniCarrot(s, cx, cy)
  return s
}

// 11. 당근 굿즈 공방 (goods_studio · 생산 · 파스텔 핑크/크림 쇼윈도 공방 + 굿즈 엠블럼)
function drawGoodsStudio() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-19, -11), iso(19, -11), iso(19, 11), iso(-19, 11)], P.shadow)
  isoPrism(s, iso, -18, 18, -10, 10, 0, 3, { top: '#f7d8e6', front: '#d998b7', side: '#a66886' })
  isoPrism(s, iso, -17, 17, -9, 9, 3, 21, { top: '#ff8fb8', front: '#fff4f8', side: '#f0cde0' })
  // 대형 유리 쇼윈도 + 내부 굿즈 선반
  const show = [iso(-14, 9, 6), iso(12, 9, 6), iso(12, 9, 17), iso(-14, 9, 17)]
  s.poly(show, '#dff6ff'); s.strokePoly(show, P.ink)
  const [g1x, g1y] = iso(-8, 9, 11), [g2x, g2y] = iso(0, 9, 11), [g3x, g3y] = iso(7, 9, 11)
  drawMiniCarrot(s, g1x, g1y); drawMiniCarrot(s, g2x, g2y); drawMiniCarrot(s, g3x, g3y)
  // 지붕 핑크 리본 간판 + 반짝임
  isoPrism(s, iso, -10, 10, -4, 4, 21, 28, { top: '#ff5c96', front: '#ff77aa', side: '#cc3f74' })
  const [sx, sy] = iso(0, 0, 29)
  glint(s, sx - 9, sy - 2, P.glow)
  glint(s, sx + 10, sy - 1, P.pureWhite)
  return s
}

// 12. SNS 홍보 대행 (sns_agency · 판매 · 세련된 유리 스튜디오 + 대형 스마트폰/하트 옥상 전광판)
function drawSnsAgency() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(-19, -11), iso(19, -11), iso(19, 11), iso(-19, 11)], P.shadow)
  isoPrism(s, iso, -17, 17, -10, 10, 0, 3, { top: P.steelHi, front: P.steel, side: P.steelDark })
  isoPrism(s, iso, -16, 16, -9, 9, 3, 22, { top: '#3c435c', front: '#edf3ff', side: '#b8c7e0' })
  // 전면 스튜디오 유리창 + 링라이트
  const win = [iso(-13, 9, 6), iso(13, 9, 6), iso(13, 9, 18), iso(-13, 9, 18)]
  s.poly(win, '#343c54'); s.strokePoly(win, P.ink)
  const [lx, ly] = iso(0, 9, 12)
  s.circle(lx, ly, 4, '#ff77aa'); s.circle(lx, ly, 2, P.pureWhite)
  // 옥상 대형 하트 전광판
  const [bx, by] = iso(0, -1, 31)
  s.box(bx - 11, by - 7, 22, 13, '#ff4d84', P.ink)
  s.rect(bx - 9, by - 5, 18, 9, '#fff0f6')
  // 하트 픽셀
  s.rect(bx - 4, by - 3, 3, 2, '#ff4d84'); s.rect(bx + 1, by - 3, 3, 2, '#ff4d84')
  s.rect(bx - 4, by - 1, 8, 2, '#ff4d84'); s.rect(bx - 2, by + 1, 4, 2, '#ff4d84')
  glint(s, bx + 13, by - 5, P.glow)
  return s
}

// 13. 우주 태양광 수신소 (orbital_power · 발전 · 미래형 백색-보라 기지 + 대형 파라볼라 안테나 + 에너지 빔)
function drawOrbitalPower() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 47)
  s.poly([iso(-20, -12), iso(20, -12), iso(20, 12), iso(-20, 12)], P.shadow)
  isoPrism(s, iso, -19, 19, -11, 11, 0, 5, { top: '#e4e8ff', front: '#7c86b8', side: '#4b5280' })
  // 좌우 축전 타워 2기
  isoPrism(s, iso, -16, -9, -8, 4, 5, 22, { top: '#6df0ff', front: '#3d4870', side: '#252c4a' })
  isoPrism(s, iso, 10, 17, -8, 4, 5, 22, { top: '#6df0ff', front: '#3d4870', side: '#252c4a' })
  // 중앙 파라볼라 접시 + 수신 광선
  const [dx, dy] = iso(0, -1, 18)
  s.circle(dx, dy, 10, P.ink)
  s.circle(dx, dy, 9, '#d6ebff')
  s.circle(dx, dy - 1, 6, '#7ce6ff')
  s.circle(dx, dy - 2, 3, P.pureWhite)
  // 상공 우주 수신 빔
  s.rect(dx - 1, 4, 3, dy - 5, '#8ef7ff')
  s.rect(dx, 4, 1, dy - 5, P.pureWhite)
  glint(s, dx, 6, P.glow)
  glint(s, dx - 14, dy - 8, '#a6f6ff')
  glint(s, dx + 14, dy - 8, '#d8b4ff')
  return s
}

// 14. 당근 산업단지 (carrot_complex · 생산 최종 · 쌍 유리 돔 + 바이오 사일로 + 황금 당근 엠블럼)
function drawCarrotComplex() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 47)
  s.poly([iso(-22, -13), iso(22, -13), iso(22, 13), iso(-22, 13)], P.shadow)
  isoPrism(s, iso, -21, 21, -12, 12, 0, 4, { top: P.steelHi, front: P.steel, side: P.steelDark })
  // 메인 생산동 + 유리 바이오 돔 2기
  isoPrism(s, iso, -19, 6, -10, 10, 4, 18, { top: '#b8f2d4', front: P.pureWhite, side: P.steelHi })
  const [d1x, d1y] = iso(-11, 0, 19), [d2x, d2y] = iso(-1, 0, 19)
  for (const [dx, dy] of [[d1x, d1y], [d2x, d2y]]) {
    s.circle(dx, dy, 7, P.ink); s.circle(dx, dy, 6, P.glassHi)
    s.rect(dx - 3, dy - 2, 2, 4, P.carrot); s.rect(dx + 1, dy - 2, 2, 4, P.carrot)
    s.rect(dx - 3, dy - 4, 6, 2, P.leafHi)
  }
  // 우측 쌍 바이오 저장 타워
  isoPrism(s, iso, 7, 19, -9, 9, 4, 28, { top: P.gold, front: '#3d9960', side: '#256b40' })
  const [ex, ey] = iso(13, 9, 17)
  drawMiniCarrot(s, ex, ey)
  glint(s, ex + 8, ey - 14, P.glow)
  return s
}

// 15. 세계 물류센터 (world_hub · 판매 최종 · 진주빛 유리 아트리움 + 옥상 황금 지구본 비컨)
function drawWorldHub() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 47)
  s.poly([iso(-22, -13), iso(22, -13), iso(22, 13), iso(-22, 13)], P.shadow)
  isoPrism(s, iso, -21, 21, -12, 12, 0, 4, { top: '#dceeff', front: P.blue, side: P.blueDark })
  // 대형 글로벌 센터 본관
  isoPrism(s, iso, -19, 19, -10, 10, 4, 21, { top: '#80c8ff', front: '#edf6ff', side: '#a3c8eb' })
  // 전면 쌍 출하 도크
  for (const [u0, u1] of [[-15, -3], [3, 15]]) {
    const bay = [iso(u0, 10, 4), iso(u1, 10, 4), iso(u1, 10, 14), iso(u0, 10, 14)]
    s.poly(bay, P.blueDark); s.strokePoly(bay, P.ink)
  }
  // 옥상 대형 진주빛 지구본 + 황금 궤도
  const [gx, gy] = iso(0, -1, 29)
  s.circle(gx, gy, 9, P.ink)
  s.circle(gx, gy, 8, '#3388dd')
  s.rect(gx - 5, gy - 4, 4, 4, '#59c973')
  s.rect(gx + 1, gy - 1, 4, 4, '#59c973')
  s.line(gx - 11, gy + 4, gx + 11, gy - 4, P.gold, 2)
  glint(s, gx + 10, gy - 8, P.glow)
  glint(s, gx - 11, gy - 6, P.pureWhite)
  return s
}

function tractor(s, x, y) {
  s.box(x + 6, y - 10, 15, 7, P.red)
  s.box(x + 19, y - 16, 3, 9, P.steelDark)
  s.rect(x + 8, y - 9, 10, 1, P.carrotHi)
  s.line(x + 3, y - 5, x - 1, y - 14, P.ink, 2)
  s.rect(x - 3, y - 15, 6, 2, P.ink)
  for (const [dx, r] of [[6, 6], [20, 4]]) {
    s.circle(x + dx, y, r, P.ink)
    s.circle(x + dx, y, r - 2, P.steelHi)
    s.circle(x + dx, y, r - 3, P.red)
    s.px(x + dx, y, P.gold)
  }
}

function register(s, x, y) {
  s.box(x + 3, y, 14, 10, P.steelDark)
  s.rect(x + 5, y + 2, 10, 5, P.greenGlow)
  s.rect(x + 7, y + 3, 2, 3, P.glow)
  s.box(x, y + 9, 20, 11, P.steel)
  for (let dx = 3; dx < 15; dx += 4) s.rect(x + dx, y + 11, 3, 2, P.white)
  s.rect(x + 2, y + 15, 16, 3, P.steelDark)
  s.rect(x + 8, y + 16, 4, 1, P.gold)
}

function prism(s, x, y, r) {
  for (let dy = 0; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy))
    s.rect(x - w, y - dy, w * 2 + 1, 1, '#80f3ff66')
    for (const side of [-1, 1]) {
      s.rect(x + side * w, y - dy, 2, 1, P.blueDark)
      s.px(x + side * Math.round(w / 2), y - dy, P.glassHi)
      if (dy > r / 2) s.px(x + side * (w - 2), y - dy, P.pureWhite)
    }
  }
  s.box(x - r - 1, y, 2 * r + 4, 4, P.glass)
  glint(s, x - 3, y - r + 3, P.pureWhite)
}

function accessory(paint) {
  const s = new Surface(120, 80)
  paint(s)
  return s
}

// 2. 상점 전용 32×32 픽셀 아이콘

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
  }),
  // 16~25: 중반 시설과 부속 설비
  iconFrame(s => {
    s.box(6, 13, 21, 15, P.cream)
    s.box(10, 16, 13, 12, P.woodDark)
    s.box(3, 8, 26, 7, P.red)
    for (const x of [7, 14, 21]) s.rect(x, 9, 4, 5, P.white)
    s.box(20, 4, 5, 6, P.wood)
    drawMiniCarrot(s, 16, 23)
    s.box(9, 22, 15, 5, P.white)
  }),
  iconFrame(s => tractor(s, 5, 21)),
  iconFrame(s => {
    drawCrate(s, 17, 26)
    s.box(3, 5, 26, 12, P.blueDark)
    arrow(s, 11, 11, P.gold)
    for (const y of [8, 11, 14]) s.rect(5, y, 4, 1, P.glassHi)
  }),
  iconFrame(s => pot(s, 16, 14)),
  iconFrame(s => {
    wheel(s, 14, 17, 12, P.gold, '#379a97')
    handle(s, 15, 9)
  }),
  iconFrame(s => {
    register(s, 6, 6)
    glint(s, 25, 8, P.glow)
  }),
  iconFrame(s => {
    drawRail(s, 2, 17, 28)
    s.box(4, 3, 8, 14, P.steelDark)
    s.circle(8, 7, 2, P.redDark)
    s.circle(8, 13, 2, P.greenGlow)
  }),
  iconFrame(s => {
    s.box(4, 24, 24, 5, P.blueDark)
    goldenCarrot(s, 16, 2)
    glint(s, 5, 11, P.glow)
  }),
  iconFrame(s => {
    wheel(s, 13, 18, 11, P.steelHi, P.blueDark)
    handle(s, 15, 11)
  }),
  iconFrame(s => {
    s.box(6, 18, 20, 9, P.blue)
    prism(s, 15, 20, 12)
    glint(s, 26, 6, P.gold)
  }),
  // 26: dispatch (정시 출하 · 2초 정산: 출하 상자 + 시계)
  iconFrame(s => {
    drawCrate(s, 12, 26)
    s.circle(21, 12, 8, P.ink)
    s.circle(21, 12, 6, P.pureWhite)
    s.circle(21, 12, 5, P.cream)
    s.line(21, 12, 21, 8, P.ink, 2)
    s.line(21, 12, 25, 12, P.red, 2)
    s.px(21, 12, P.ink)
  }),
  // 27: rapid (즉시 출하 · 1초 정산: 황금 번개 + 속도선 특급 상자)
  iconFrame(s => {
    for (const y of [13, 18, 23]) s.rect(2, y, 6, 2, P.gold)
    drawCrate(s, 19, 25)
    s.ascii(13, 4, [
      '....##..',
      '...#yy#.',
      '..#wy#..',
      '.#wyy###',
      '#yyyyyy#',
      '###yy#..',
      '...#y#..',
      '..#y#...',
      '..##....'
    ], { '#': P.ink, y: P.gold, w: P.pureWhite })
  }),
  // 28: division (타키온의 분열물약 · 보라-연두 이중 분열 플라스크)
  iconFrame(s => {
    // 뒤쪽 분열 잔상 플라스크 (보라빛)
    s.box(16, 6, 6, 4, '#e6d4ff', P.ink)
    s.box(13, 10, 13, 14, '#c7a4ff', P.ink)
    s.rect(14, 16, 11, 7, '#8d52d9')
    // 앞쪽 메인 플라스크 (연두빛)
    s.box(8, 8, 6, 4, P.pureWhite, P.ink)
    s.box(5, 12, 13, 14, P.glassHi, P.ink)
    s.rect(6, 18, 11, 7, P.greenGlow)
    s.rect(7, 19, 4, 2, P.glow)
    // 분열 반짝임
    glint(s, 25, 7, P.glow)
    glint(s, 6, 7, '#d8b4ff')
  }),
  // 29: gloves (두 손 가득 수확 장갑 · 원예 작업 장갑 한 쌍 + 당근)
  iconFrame(s => {
    // 왼쪽 장갑
    s.box(4, 11, 10, 13, '#67b868', P.ink)
    s.rect(5, 8, 3, 5, P.ink); s.rect(6, 9, 1, 4, '#92de45')
    s.rect(8, 7, 3, 6, P.ink); s.rect(9, 8, 1, 5, '#92de45')
    s.rect(11, 8, 3, 5, P.ink); s.rect(12, 9, 1, 4, '#92de45')
    s.box(4, 21, 10, 5, P.white, P.ink)
    // 오른쪽 장갑
    s.box(18, 11, 10, 13, '#67b868', P.ink)
    s.rect(18, 8, 3, 5, P.ink); s.rect(19, 9, 1, 4, '#92de45')
    s.rect(21, 7, 3, 6, P.ink); s.rect(22, 8, 1, 5, '#92de45')
    s.rect(24, 8, 3, 5, P.ink); s.rect(25, 9, 1, 4, '#92de45')
    s.box(18, 21, 10, 5, P.white, P.ink)
    // 가운데 빛나는 당근
    drawMiniCarrot(s, 16, 17)
    glint(s, 16, 6, P.glow)
  }),
  // 30: tachyon (타키온에게 투자하기 · 멀티탭 콘센트 + 반짝이는 연구 노트/전구)
  iconFrame(s => {
    // 연구 노트 배경
    s.box(4, 6, 17, 20, P.pureWhite, P.ink)
    s.rect(6, 6, 2, 20, P.red)
    s.rect(10, 10, 8, 2, P.steel)
    s.rect(10, 14, 7, 2, P.steel)
    // 멀티탭 플러그 & 번개 전구
    s.box(14, 18, 14, 9, P.steelHi, P.ink)
    s.rect(16, 20, 4, 5, P.ink); s.px(17, 21, P.gold); s.px(19, 21, P.gold)
    s.rect(22, 20, 4, 5, P.ink); s.px(23, 21, P.greenGlow); s.px(25, 21, P.greenGlow)
    s.circle(23, 10, 6, P.ink)
    s.circle(23, 10, 5, P.gold)
    s.circle(22, 9, 2, P.pureWhite)
    glint(s, 27, 5, P.glow)
  }),
  // 31: menu (새로운 걸 팔아볼까? · 특산 메뉴판 + 반짝이는 물음표)
  iconFrame(s => {
    s.box(5, 5, 22, 23, P.wood, P.ink)
    s.box(7, 7, 18, 19, '#2d4f40', P.ink)
    s.rect(10, 10, 12, 2, P.cream)
    s.rect(10, 14, 9, 2, P.carrot)
    s.rect(10, 18, 11, 2, P.gold)
    s.circle(23, 10, 6, P.ink)
    s.circle(23, 10, 5, P.gold)
    s.rect(22, 7, 3, 2, P.ink); s.px(24, 9, P.ink); s.px(23, 10, P.ink); s.px(23, 12, P.ink)
    glint(s, 7, 6, P.glow)
  }),
  // 32: cutlet (커피숍 돈까스 · 바삭한 황금 돈까스 + 양배추/당근)
  iconFrame(s => {
    s.circle(16, 17, 12, P.ink)
    s.circle(16, 17, 10, P.pureWhite)
    s.rect(7, 12, 7, 5, P.leafHi)
    drawMiniCarrot(s, 10, 14)
    s.box(11, 13, 14, 10, P.goldDark, P.ink)
    s.rect(12, 14, 12, 7, '#d98a32')
    for (const dx of [15, 19]) s.rect(dx, 14, 1, 7, P.woodDark)
    s.rect(13, 15, 10, 2, P.carrotHi)
  }),
  // 33: ramen (당근 라멘 · 김 나는 붉은 라멘 그릇 + 면/당근 토핑)
  iconFrame(s => {
    steam(s, 16, 11)
    s.box(5, 13, 22, 10, P.red, P.ink)
    s.box(9, 22, 14, 5, P.redDark, P.ink)
    s.rect(6, 14, 20, 4, P.gold)
    s.rect(8, 15, 16, 2, P.cream)
    drawMiniCarrot(s, 12, 16)
    s.circle(20, 15, 3, P.pureWhite); s.px(20, 15, P.carrot)
    s.line(18, 9, 27, 6, P.woodHi, 2)
  }),
  // 34: cake (당근 케이크 · 하얀 생크림 삼각 케이크 + 미니 당근)
  iconFrame(s => {
    s.poly([[6, 14], [26, 14], [26, 25], [6, 25]], P.cream)
    s.strokePoly([[6, 14], [26, 14], [26, 25], [6, 25]], P.ink)
    s.rect(7, 18, 18, 3, P.carrot)
    s.poly([[6, 14], [18, 7], [26, 14]], P.pureWhite)
    s.strokePoly([[6, 14], [18, 7], [26, 14]], P.ink)
    drawMiniCarrot(s, 17, 12)
  }),
  // 35: repair (울타리 보수 키트 · 목재 울타리 판자 + 쇠망치)
  iconFrame(s => {
    s.box(5, 11, 5, 16, P.wood, P.ink)
    s.box(12, 11, 5, 16, P.woodHi, P.ink)
    s.box(4, 15, 15, 3, P.wood, P.ink)
    s.box(4, 21, 15, 3, P.wood, P.ink)
    // 망치
    s.line(18, 25, 25, 12, P.ink, 4)
    s.line(19, 24, 25, 13, P.woodHi, 2)
    s.box(19, 6, 10, 6, P.steelHi, P.ink)
    s.rect(20, 7, 8, 2, P.pureWhite)
  }),
  // 36: takoyaki (당근 타코야키 · 종이 배 위 타코야키 3알 + 이쑤시개)
  iconFrame(s => {
    s.poly([[4, 17], [28, 17], [24, 26], [8, 26]], P.woodHi)
    s.strokePoly([[4, 17], [28, 17], [24, 26], [8, 26]], P.ink)
    for (const [tx, ty] of [[10, 15], [16, 14], [22, 15]]) {
      s.circle(tx, ty, 4, P.ink)
      s.circle(tx, ty, 3, '#d98a32')
      s.rect(tx - 2, ty - 2, 4, 2, P.woodDark)
      s.px(tx, ty - 2, P.leafHi)
    }
    s.line(19, 13, 26, 6, P.cream, 2)
  }),
  // 37: lunch (대형 당근 도시락 · 꽉 찬 대형 빨간 도시락통)
  iconFrame(s => {
    s.box(3, 8, 26, 18, P.redDark, P.ink)
    s.box(5, 10, 22, 14, P.cream, P.ink)
    s.rect(14, 10, 2, 14, P.ink)
    // 좌측 밥 + 매실/당근
    s.rect(6, 11, 8, 12, P.pureWhite)
    s.circle(10, 17, 2, P.red)
    // 우측 당근 반찬 가득
    drawMiniCarrot(s, 19, 16)
    drawMiniCarrot(s, 23, 16)
    s.rect(17, 19, 9, 4, P.goldDark)
    s.rect(18, 20, 7, 2, P.carrotHi)
  }),
  // 38: scale (정글포켓의 스케일 · 1/7 스케일 피규어 전용 쇼케이스!)
  iconFrame(s => {
    // 투명 아크릴 진열 케이스 테두리 + 유리 광택
    s.box(5, 3, 22, 23, '#eef6ff', P.ink)
    s.rect(6, 4, 20, 21, '#dfeeff')
    s.line(7, 5, 11, 9, P.pureWhite, 1)
    s.line(7, 9, 9, 11, P.pureWhite, 1)
    // 블랙/퍼플 원형 피규어 받침대 + 황금 1/7 명판
    s.box(7, 23, 18, 6, '#392857', P.ink)
    s.rect(8, 24, 16, 2, '#62488f')
    s.rect(12, 26, 8, 2, P.gold)
    // 정글포켓 미니 1/7 피규어 실루엣 (승리 포즈 + 에메랄드/블랙 승부복 + 갈색 삐쭉머리 + 팔 번쩍)
    s.rect(14, 18, 2, 5, '#30253a')
    s.rect(17, 17, 2, 6, '#30253a')
    // 승부복 상의 (짙은 보라 + 에메랄드 포인트 + 망토)
    s.box(12, 12, 8, 7, '#2d9f78', P.ink)
    s.rect(14, 13, 4, 5, '#2b2438')
    s.rect(15, 14, 2, 3, P.gold)
    // 높이 치켜든 오른팔
    s.line(20, 13, 23, 7, '#ffdec0', 2)
    s.px(23, 6, P.gold)
    // 머리 + 야성적인 갈색 헤어 + 말귀
    s.box(13, 6, 6, 6, '#ffdec0', P.ink)
    s.rect(12, 5, 8, 3, '#6b3e26')
    s.rect(13, 4, 2, 2, '#8c5535')
    s.rect(18, 4, 2, 2, '#8c5535')
    s.px(15, 9, P.ink); s.px(17, 9, P.ink)
    // 전설의 실존 반짝임
    glint(s, 3, 5, P.glow)
    glint(s, 28, 7, '#d8b4ff')
    glint(s, 28, 22, P.glow)
  }),
  // 39: saint_prayer (성녀의 기도: 빅토리아 파사 · 황금빛 후광 + 기도하는 두 손)
  iconFrame(s => {
    // 황금 후광 링
    s.circle(16, 12, 9, P.ink)
    s.circle(16, 12, 8, P.gold)
    s.circle(16, 12, 6, '#fff8db')
    // 황금/하늘 십자 성광
    s.rect(15, 5, 2, 14, '#e59a1a')
    s.rect(9, 11, 14, 2, '#e59a1a')
    // 기도하는 두 손
    s.poly([[11, 26], [16, 14], [21, 26]], '#ffdec0')
    s.strokePoly([[11, 26], [16, 14], [21, 26]], P.ink)
    s.line(16, 15, 16, 25, P.ink, 1)
    glint(s, 6, 6, P.glow)
    glint(s, 26, 6, P.pureWhite)
  }),
  // 40: machan_doll (마짱 인형 · 빨강-흰 애스톤 마짱 마스코트 인형!)
  iconFrame(s => {
    // 말귀 2개 + 좌측 귀 빨강-흰 리본
    s.box(8, 5, 5, 7, P.red, P.ink)
    s.box(19, 5, 5, 7, P.red, P.ink)
    s.box(21, 7, 5, 4, P.pureWhite, P.ink)
    s.px(23, 8, P.red)
    // 둥근 마스코트 얼굴
    s.box(7, 10, 18, 12, P.pureWhite, P.ink)
    s.rect(11, 14, 2, 3, P.ink)
    s.rect(19, 14, 2, 3, P.ink)
    s.rect(9, 17, 2, 2, '#f79fa6')
    s.rect(21, 17, 2, 2, '#f79fa6')
    s.rect(14, 18, 4, 1, P.ink)
    // 빨강-흰 작은 몸통
    s.box(10, 21, 12, 7, P.red, P.ink)
    s.rect(14, 22, 4, 5, P.pureWhite)
    glint(s, 5, 9, '#f2b8c6')
  }),
  // 41: cookie (당근 쿠키 · 0.01g 정밀 계량 버터 쿠키 + 당근 아이싱)
  iconFrame(s => {
    s.circle(16, 17, 10, P.ink)
    s.circle(16, 17, 9, '#e0a254')
    s.circle(15, 16, 7, '#f2bd6f')
    // 쿠키 초코/당근 칩 & 미니 당근 아이싱
    s.rect(10, 13, 2, 2, P.woodDark)
    s.rect(20, 19, 2, 2, P.woodDark)
    s.rect(11, 21, 2, 2, P.carrot)
    drawMiniCarrot(s, 17, 18)
    glint(s, 25, 7, P.glow)
  }),
  // 42: cushion (폭신 포장재 · 푹신한 파스텔 완충 쿠션 + 뽁뽁이 결)
  iconFrame(s => {
    s.box(5, 7, 22, 18, '#d9f2ff', P.ink)
    s.rect(7, 9, 18, 14, '#f3fbff')
    // 뽁뽁이 엠보싱
    for (const [bx, by] of [[10, 12], [16, 12], [22, 12], [10, 18], [16, 18], [22, 18]]) {
      s.circle(bx, by, 2, '#b6e2fa')
      s.px(bx - 1, by - 1, P.pureWhite)
    }
    drawMiniCarrot(s, 16, 17)
    glint(s, 6, 5, P.pureWhite)
    glint(s, 27, 23, P.glow)
  }),
  // 43: souvenir (당근 기념품 · 황금 키링 + 미니 당근 아크릴 참)
  iconFrame(s => {
    // 열쇠고리 링
    s.circle(16, 7, 4, P.ink)
    s.circle(16, 7, 3, P.gold)
    s.circle(16, 7, 1, P.cream)
    // 아크릴 당근 참
    s.box(9, 11, 14, 16, '#fff3d6', P.ink)
    s.rect(10, 12, 12, 14, '#ffe8b5')
    drawMiniCarrot(s, 16, 21)
    s.rect(11, 12, 10, 2, P.pureWhite)
    // 리본 장식
    s.box(12, 9, 8, 3, P.red, P.ink)
    glint(s, 25, 11, P.glow)
  }),
  // 44: premium (특선 황금 당근 상자 · 고급 오동나무 상자 + 금리본 + 특선 당근)
  iconFrame(s => {
    s.box(4, 9, 24, 17, '#c48a47', P.ink)
    s.rect(6, 11, 20, 13, '#e3b36d')
    // 내부 황금 당근 2개
    drawMiniCarrot(s, 12, 19)
    drawMiniCarrot(s, 20, 19)
    // 붉은/황금 실크 리본 띠
    s.rect(4, 16, 24, 4, P.red)
    s.rect(14, 9, 4, 17, P.gold)
    s.box(11, 6, 10, 4, P.gold, P.ink)
    glint(s, 7, 5, P.glow)
    glint(s, 25, 6, P.glow)
  }),
  // 45: ornament (관상용 당근 장식품 · 유리 돔 속 황금 당근 조각상)
  iconFrame(s => {
    // 붉은 벨벳 받침대
    s.box(6, 22, 20, 6, P.redDark, P.ink)
    s.rect(8, 23, 16, 2, P.gold)
    // 반원형 유리 돔
    s.circle(16, 15, 9, P.ink)
    s.circle(16, 15, 8, '#c5eef7')
    s.rect(7, 15, 18, 7, '#c5eef7')
    s.rect(7, 15, 1, 7, P.ink); s.rect(24, 15, 1, 7, P.ink)
    // 돔 안의 황금 당근 조각
    s.poly([[16, 21], [12, 13], [20, 13]], P.gold)
    s.strokePoly([[16, 21], [12, 13], [20, 13]], P.ink)
    s.rect(14, 9, 4, 4, P.leafHi)
    // 유리 반사광
    s.line(10, 11, 12, 9, P.pureWhite, 1)
    glint(s, 25, 7, P.glow)
  }),
  // 46: red_desire (성녀의 기도: 레드 디자이어 · 진홍 장미빛 후광 + 백은 성광 + 기도손)
  iconFrame(s => {
    s.circle(16, 12, 9, P.ink)
    s.circle(16, 12, 8, '#c92a42')
    s.circle(16, 12, 6, '#ffe6ec')
    // 은빛 십자 성광
    s.rect(15, 5, 2, 14, P.gold)
    s.rect(9, 11, 14, 2, P.gold)
    // 기도하는 두 손
    s.poly([[11, 26], [16, 14], [21, 26]], '#ffdec0')
    s.strokePoly([[11, 26], [16, 14], [21, 26]], P.ink)
    s.line(16, 15, 16, 25, P.ink, 1)
    // 붉은 장미 포인트
    s.circle(6, 7, 2, '#e63956')
    glint(s, 26, 6, P.glow)
  }),
  // 47: shopping_street (상점가와의 인연 · 아케이드 깃발 + 따뜻한 상점가 간판)
  iconFrame(s => {
    // 깃발 줄 & 가랜드
    s.line(4, 7, 28, 7, P.ink, 1)
    s.poly([[6, 8], [10, 8], [8, 12]], P.red)
    s.poly([[14, 8], [18, 8], [16, 12]], P.gold)
    s.poly([[22, 8], [26, 8], [24, 12]], '#4ea8de')
    // 상점가 아케이드 간판 + 차양
    s.box(5, 14, 22, 13, '#ffe7b3', P.ink)
    for (let x = 6; x < 26; x += 4) {
      s.rect(x, 15, 2, 4, P.red)
      s.rect(x + 2, 15, 2, 4, P.pureWhite)
    }
    s.rect(6, 19, 20, 1, P.ink)
    drawMiniCarrot(s, 16, 24)
  }),
  // 48: fortune_stats (후쿠키타루의 행운 통계학 · 대길 제비 + 상승 그래프)
  iconFrame(s => {
    // 신사 제비통/종이
    s.box(5, 6, 13, 21, '#fff6df', P.ink)
    s.rect(6, 7, 11, 3, P.red)
    s.rect(9, 13, 5, 2, P.red)
    s.rect(11, 11, 1, 10, P.red)
    s.rect(8, 18, 7, 2, P.red)
    // 우측 상승 통계 막대 그래프
    s.box(19, 18, 4, 9, '#57c278', P.ink)
    s.box(23, 12, 4, 15, P.gold, P.ink)
    glint(s, 25, 7, P.glow)
  }),
  // 49: magic_farm (스윕 토쇼의 마법적 재배 이론 · 보라 마녀 모자 + 별 지팡이)
  iconFrame(s => {
    // 마녀 모자
    s.poly([[16, 4], [7, 19], [25, 19]], '#6f42c1')
    s.strokePoly([[16, 4], [7, 19], [25, 19]], P.ink)
    s.box(4, 18, 24, 4, '#512b96', P.ink)
    s.rect(10, 15, 12, 3, P.gold)
    // 마법 반짝이 & 미니 당근
    s.line(8, 26, 23, 22, P.woodDark, 2)
    glint(s, 25, 10, P.glow)
    glint(s, 7, 9, '#d8b4ff')
  }),
  // 50: creek_snack (슈퍼 크릭의 간식 휴게실 · 따뜻한 찻잔 + 꿀 스콘 바구니)
  iconFrame(s => {
    // 김 모락모락 + 하트
    s.px(11, 7, '#f28b9c'); s.px(13, 7, '#f28b9c')
    s.rect(11, 8, 3, 2, '#f28b9c'); s.px(12, 10, '#f28b9c')
    // 찻잔
    s.box(6, 13, 12, 10, P.pureWhite, P.ink)
    s.rect(8, 15, 8, 3, '#d98a32')
    s.box(17, 15, 4, 5, P.cream, P.ink)
    // 스콘/간식 접시
    s.box(4, 23, 24, 4, '#8ac6d1', P.ink)
    s.circle(23, 19, 4, P.ink)
    s.circle(23, 19, 3, '#ebb05b')
  }),
  // 51: falco_stage (스마트 팔콘의 개업 기념 공연 · 반짝이는 아이돌 마이크 + 스포트라이트)
  iconFrame(s => {
    // 핑크/골드 스포트라이트 광선
    s.poly([[4, 4], [14, 26], [8, 26]], '#ffd1e3')
    s.poly([[28, 4], [24, 26], [18, 26]], '#fff2b2')
    // 중앙 아이돌 마이크
    s.circle(16, 11, 5, P.ink)
    s.circle(16, 11, 4, '#ff77aa')
    s.rect(13, 10, 6, 2, P.pureWhite)
    s.box(14, 15, 4, 11, '#39344a', P.ink)
    s.rect(15, 16, 2, 9, P.gold)
    glint(s, 7, 10, P.glow)
    glint(s, 25, 10, '#ff77aa')
  }),
  // 52: karen_sns (카렌짱의 #귀여운당근 바이럴 · 스마트폰 + 핑크 하트 폭주)
  iconFrame(s => {
    // 스마트폰 본체
    s.box(7, 4, 16, 24, '#363b4e', P.ink)
    s.rect(9, 7, 12, 17, '#fff4f8')
    drawMiniCarrot(s, 15, 16)
    s.rect(13, 25, 4, 1, P.steelHi)
    // 우측 상단 핑크 하트 알림 배지
    s.circle(23, 9, 5, P.ink)
    s.circle(23, 9, 4, '#ff5c8a')
    s.px(22, 8, P.pureWhite); s.px(24, 8, P.pureWhite)
    s.rect(22, 9, 3, 1, P.pureWhite); s.px(23, 10, P.pureWhite)
    glint(s, 5, 6, P.glow)
  }),
  // 53: clone_log (분열 관찰 기록지 · 복제 출근부 클립보드 + 타키온 형광 체크)
  iconFrame(s => {
    s.box(6, 6, 20, 22, '#f7f3e3', P.ink)
    s.box(11, 4, 10, 4, P.steel, P.ink)
    // 반복되는 똑같은 출근 체크 줄
    for (const y of [11, 16, 21]) {
      s.rect(9, y, 4, 3, '#44d47c')
      s.rect(15, y + 1, 8, 2, '#62488f')
    }
    glint(s, 26, 8, '#7af5b0')
  }),
  // 54: dubai_export (비블로스의 두바이 수출 사무소 · 황금 마천루 + 해외 항공 스탬프)
  iconFrame(s => {
    // 황금 석양 배경 원
    s.circle(16, 15, 10, '#ffe89c')
    // 돛단배형 초고층 타워 실루엣
    s.poly([[12, 26], [14, 6], [22, 26]], P.gold)
    s.strokePoly([[12, 26], [14, 6], [22, 26]], P.ink)
    s.line(14, 11, 19, 11, P.pureWhite, 1)
    s.line(13, 16, 20, 16, P.pureWhite, 1)
    s.line(13, 21, 21, 21, P.pureWhite, 1)
    // 좌하단 붉은 수출 도장
    s.box(4, 18, 9, 8, P.red, P.ink)
    s.rect(6, 21, 5, 2, P.pureWhite)
    glint(s, 25, 7, P.glow)
  }),
  // 55: pearl_world (시킹 더 펄의 세계 물류 선언 · 진주빛 지구본 + 황금 항로 링)
  iconFrame(s => {
    // 지구본
    s.circle(16, 16, 9, P.ink)
    s.circle(16, 16, 8, '#3388dd')
    // 대륙
    s.rect(11, 11, 5, 4, '#59c973')
    s.rect(17, 15, 5, 5, '#59c973')
    s.rect(12, 18, 3, 3, '#59c973')
    // 황금 글로벌 물류 궤도 링
    s.line(4, 21, 28, 11, P.gold, 2)
    s.line(4, 22, 28, 12, P.ink, 1)
    // 진주빛 광택
    s.rect(11, 9, 2, 2, P.pureWhite)
    glint(s, 26, 7, P.glow)
    glint(s, 5, 10, '#d8f3ff')
  }),
  // 56: ramen_shop (당근 라멘 공방 시설 아이콘)
  iconFrame(s => {
    s.box(5, 12, 22, 15, P.cream, P.ink)
    s.box(3, 8, 26, 6, P.blueDark, P.ink)
    s.rect(6, 14, 6, 6, P.red); s.rect(13, 14, 6, 6, P.red); s.rect(20, 14, 6, 6, P.red)
    s.box(10, 21, 12, 5, P.wood, P.ink)
    s.circle(16, 6, 3, P.red); s.px(16, 5, P.gold)
  }),
  // 57: food_truck (트레센 푸드트럭 시설 아이콘)
  iconFrame(s => {
    s.box(4, 10, 17, 13, P.gold, P.ink)
    s.box(20, 13, 8, 10, P.red, P.ink)
    s.rect(22, 15, 4, 4, P.glassHi)
    s.box(6, 12, 12, 6, P.interior, P.ink)
    for (let x = 5; x < 20; x += 4) s.rect(x, 10, 2, 3, P.red)
    s.circle(9, 24, 3, P.ink); s.circle(9, 24, 1, P.steelHi)
    s.circle(23, 24, 3, P.ink); s.circle(23, 24, 1, P.steelHi)
  }),
  // 58: goods_studio (당근 굿즈 공방 시설 아이콘)
  iconFrame(s => {
    s.box(5, 11, 22, 16, '#fff0f6', P.ink)
    s.box(3, 7, 26, 6, '#ff6da3', P.ink)
    s.box(8, 15, 16, 8, '#dff6ff', P.ink)
    drawMiniCarrot(s, 13, 21); drawMiniCarrot(s, 19, 21)
    glint(s, 25, 6, P.glow)
  }),
  // 59: sns_agency (SNS 홍보 대행 시설 아이콘)
  iconFrame(s => {
    s.box(5, 11, 22, 16, '#edf3ff', P.ink)
    s.box(8, 15, 16, 9, '#343c54', P.ink)
    s.circle(16, 19, 3, '#ff77aa'); s.px(16, 19, P.pureWhite)
    s.box(9, 4, 14, 8, '#ff4d84', P.ink)
    s.rect(13, 6, 6, 4, P.pureWhite)
    glint(s, 26, 6, P.glow)
  }),
  // 60: orbital_power (우주 태양광 수신소 시설 아이콘)
  iconFrame(s => {
    s.box(5, 21, 22, 6, '#6e79b0', P.ink)
    s.circle(16, 14, 7, P.ink); s.circle(16, 14, 6, '#90ecff'); s.circle(16, 13, 3, P.pureWhite)
    s.rect(15, 3, 2, 9, '#a6f6ff')
    glint(s, 16, 4, P.glow)
    glint(s, 7, 9, '#d8b4ff')
  }),
  // 61: carrot_complex (당근 산업단지 시설 아이콘)
  iconFrame(s => {
    s.box(4, 14, 15, 13, P.pureWhite, P.ink)
    s.circle(11, 13, 6, P.ink); s.circle(11, 13, 5, P.glassHi)
    s.box(18, 7, 10, 20, '#3d9960', P.ink)
    s.rect(19, 8, 8, 3, P.gold)
    drawMiniCarrot(s, 11, 16); drawMiniCarrot(s, 23, 19)
    glint(s, 26, 5, P.glow)
  }),
  // 62: world_hub (세계 물류센터 시설 아이콘)
  iconFrame(s => {
    s.box(4, 14, 24, 13, '#edf6ff', P.ink)
    s.box(7, 18, 7, 8, P.blueDark, P.ink); s.box(18, 18, 7, 8, P.blueDark, P.ink)
    s.circle(16, 10, 6, P.ink); s.circle(16, 10, 5, '#3388dd')
    s.rect(13, 8, 3, 3, '#59c973'); s.rect(17, 10, 3, 2, '#59c973')
    s.line(8, 13, 24, 7, P.gold, 1)
    glint(s, 26, 6, P.glow)
  }),
  // 63: hachimi (테이오의 하치미 · 황금 꿀음료 컵 + 빨대 + 왕관 라벨)
  iconFrame(s => {
    s.line(18, 4, 21, 10, P.red, 2)
    s.box(9, 9, 14, 3, P.pureWhite, P.ink)
    s.poly([[10, 12], [22, 12], [20, 27], [12, 27]], '#ffbd38')
    s.strokePoly([[10, 12], [22, 12], [20, 27], [12, 27]], P.ink)
    s.rect(12, 13, 8, 4, '#ffe585')
    s.box(12, 18, 8, 5, '#fff5d6', P.ink)
    s.rect(14, 20, 4, 1, P.carrot)
    glint(s, 7, 9, P.glow)
  }),
  // 64: milk_pudding (카렌 부케도르의 우유 푸딩 · 유리병 속 새하얀 우유 푸딩 + 캐러멜 + 장미 리본)
  iconFrame(s => {
    s.box(11, 5, 10, 4, '#d9485f', P.ink)
    s.box(8, 9, 16, 18, '#e8f7ff', P.ink)
    s.rect(9, 11, 14, 12, P.pureWhite)
    s.rect(9, 23, 14, 3, '#c46c29')
    s.rect(11, 13, 2, 7, '#d0edff')
    s.box(10, 9, 12, 3, '#f28b9c', P.ink)
    glint(s, 25, 8, P.glow)
  }),
  // 65: fengshui (코파노 리키의 풍수 아이템 · 황금 팔각 나침반 + 럭키 붉은 술)
  iconFrame(s => {
    s.circle(16, 15, 10, P.ink)
    s.circle(16, 15, 9, P.gold)
    s.circle(16, 15, 6, '#fff8e0')
    s.line(16, 10, 16, 20, P.red, 2)
    s.line(11, 15, 21, 15, P.blue, 1)
    s.circle(16, 15, 2, P.ink)
    s.rect(15, 24, 2, 4, P.red)
    glint(s, 6, 7, P.glow)
    glint(s, 26, 22, P.glow)
  }),
  // 66: doujin (디지땅의 당근 회지 · 두꺼운 만화책 표지 + 당근 엠블럼 + 검은 포장 띠지)
  iconFrame(s => {
    s.box(7, 5, 18, 22, '#ff8fb8', P.ink)
    s.rect(9, 7, 14, 18, '#fff4f8')
    s.rect(7, 5, 3, 22, '#d64882')
    drawMiniCarrot(s, 17, 15)
    // ‘홍보용’ 띠지
    s.box(9, 19, 15, 5, '#30273d', P.ink)
    s.rect(11, 21, 11, 1, P.gold)
    glint(s, 26, 6, P.glow)
  }),
  // 67: multiverse (다차원 해석 · 균열 속 보라-시안 시공간 시계 + 운석 궤적)
  iconFrame(s => {
    s.circle(16, 16, 11, P.ink)
    s.circle(16, 16, 10, '#3a2266')
    s.circle(16, 16, 7, '#6f42c1')
    s.circle(16, 16, 4, '#90ecff')
    // 시계 바늘 + 차원 균열선
    s.line(16, 16, 16, 10, P.pureWhite, 1)
    s.line(16, 16, 20, 17, P.gold, 1)
    s.line(5, 7, 12, 13, '#ff8547', 2)
    s.px(5, 7, P.glow)
    glint(s, 25, 6, '#90ecff')
    glint(s, 7, 25, '#d8b4ff')
  })
]

const ICON_IDS = [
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

function buildAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  // 1) RV-01 2:1 아이소메트릭 15시설(기본 · 1차 강화 · 2차 강화)
  const bases = [
    drawStandBase(), drawBikeBase(), drawSunBase(), drawHouseBase(),
    drawKitchen(), drawExpress(), drawCrank(), drawMonument(),
    drawRamenShop(), drawFoodTruck(), drawGoodsStudio(), drawSnsAgency(),
    drawOrbitalPower(), drawCarrotComplex(), drawWorldHub()
  ]
  const ups = [drawStandUpgrade(), drawBikeUpgrade(), drawSunUpgrade(), drawHouseUpgrade(),
    drawKitchenUpgrade(), drawExpressUpgrade(), drawCrankUpgrade()]
  const secondary = [drawStandSecondary(), drawPlowSecondary(), drawSunSecondary()]
  const facSheet = new Surface(bases.length * 120, 3 * 80)
  bases.forEach((b, i) => facSheet.blit(b, i * 120, 0))
  ups.forEach((u, i) => facSheet.blit(u, i * 120, 80))
  secondary.forEach((u, i) => facSheet.blit(u, i * 120, 160))
  facSheet.save(path.join(OUT_DIR, 'facilities.png'))

  // 2) 당근밭 호미 강화 부속 (64×48)
  const hoeUp = drawHoeUpgrade()
  hoeUp.save(path.join(OUT_DIR, 'field_hoe.png'))

  // 3) 상점 아이콘 1행 시트 (63종 = 2016×32)
  const iconSheet = new Surface(SHOP_ICONS.length * 32, 32)
  SHOP_ICONS.forEach((ic, i) => iconSheet.blit(ic, i * 32, 0))
  iconSheet.save(path.join(OUT_DIR, 'icons.png'))

  // 4) 검수 보드: 기본 8 + 신규 7 + 강화/추가 설비 + 아이콘 63종(3줄)
  const board = new Surface(1148, 466)
  board.fill('#f5efe0')
  board.rect(8, 8, 1132, 330, P.grass)
  board.rect(8, 8, 1132, 2, P.grassDark)
  board.rect(8, 336, 1132, 2, P.grassDark)
  bases.slice(0, 8).forEach((b, i) => {
    const x = 16 + i * 138
    board.blit(b, x, 12)
    if (ups[i]) {
      board.blit(b, x, 92)
      board.blit(ups[i], x, 92)
    }
  })
  bases.slice(8).forEach((b, i) => {
    const x = 16 + i * 138
    board.blit(b, x, 252)
  })
  secondary.forEach((u, i) => {
    const x = 16 + i * 138
    if (i !== 1) {
      board.blit(bases[i], x, 172)
      board.blit(ups[i], x, 172)
    }
    board.blit(u, x, 172)
  })
  board.blit(hoeUp, 450, 196)
  SHOP_ICONS.forEach((ic, i) => {
    const col = i % 31, row = Math.floor(i / 31)
    board.blit(ic, 14 + col * 36, 346 + row * 38)
  })
  board.scale(2).save(path.join(OUT_DIR, 'facilities_preview_2x.png'))

  // 5) 메타데이터 저장
  const meta = {
    schema: '27project-facilities-icons-v3',
    created: '2027-01-01',
    facilities: {
      file: 'assets/sprites/facilities.png',
      cell: { width: 120, height: 80 },
      anchor: [60, 60],
      columns: [
        'stand', 'bike', 'sun', 'house', 'kitchen', 'express', 'crank', 'monument',
        'ramen_shop', 'food_truck', 'goods_studio', 'sns_agency', 'orbital_power', 'carrot_complex', 'world_hub'
      ],
      rows: ['base', 'upgrade', 'secondary'],
      upgrade: ['shelf', 'bag', 'mirror', 'lamp', 'jumbo', 'rail', 'gear'],
      secondary: ['pos', 'plow', 'prism']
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
  console.log('Generated facilities, upgrades &', SHOP_ICONS.length, 'shop icons in:', OUT_DIR)
}

buildAll()
