// 27project [05] RV-01 파일럿 · 2:1 아이소메트릭 교내 가판대(stand) & 특식 조리실(kitchen)
// 기존 facilities.png를 덮어쓰지 않고 별도 사본(rv01_pilot_sheet.png)과 비교 보드(rv01_pilot_compare_2x.png)를 생성한다.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'assets', 'sprites')

// --- 최소 PNG 인코더/디코더 (비교 보드에 기존 시트·캐릭터 합성 지원) ---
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
function decodePNG(filePath) {
  const buf = fs.readFileSync(filePath)
  let off = 8, width = 0, height = 0
  const idats = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.toString('ascii', off + 4, off + 8)
    const data = buf.subarray(off + 8, off + 8 + len)
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4) }
    else if (type === 'IDAT') idats.push(data)
    off += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idats))
  const stride = width * 4 + 1
  const rgba = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride]
    const rowOff = y * width * 4
    for (let x = 0; x < width * 4; x++) {
      let val = raw[y * stride + 1 + x]
      const a = x >= 4 ? rgba[rowOff + x - 4] : 0
      const b = y > 0 ? rgba[rowOff - width * 4 + x] : 0
      const c = (x >= 4 && y > 0) ? rgba[rowOff - width * 4 + x - 4] : 0
      if (filter === 1) val = (val + a) & 255
      else if (filter === 2) val = (val + b) & 255
      else if (filter === 3) val = (val + ((a + b) >> 1)) & 255
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        val = (val + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
      rgba[rowOff + x] = val
    }
  }
  const s = new Surface(width, height)
  rgba.copy(s.data)
  return s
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
  fill(hex) { this.rect(0, 0, this.width, this.height, hex) }
  box(x, y, w, h, fill, border = '#382b30') {
    this.rect(x, y, w, h, border)
    if (w > 2 && h > 2) this.rect(x + 1, y + 1, w - 2, h - 2, fill)
  }
  line(x0, y0, x1, y1, hex, thick = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    for (let i = 0; i <= steps; i++) {
      this.rect(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), thick, thick, hex)
    }
  }
  circle(cx, cy, r, hex) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + 0.4) this.px(cx + dx, cy + dy, hex)
      }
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
  blit(src, dx, dy, sx = 0, sy = 0, sw = src.width, sh = src.height) {
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const si = ((sy + y) * src.width + (sx + x)) * 4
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

// 공통 F안 팔레트 (지붕 밝음 · 전면 중간 · 측면 한 단계 어두움)
const P = {
  ink: '#382b30',
  white: '#fff7da',
  whiteShade: '#e3d5b3',
  pureWhite: '#fcfbff',
  cream: '#ffe9b0',
  creamMid: '#f2d288',
  creamSide: '#cfa65c',
  woodTop: '#f5b869',
  woodFront: '#c8773c',
  woodSide: '#965028',
  woodDark: '#69361f',
  interior: '#422a24',
  interiorHi: '#5c3b32',
  redTop: '#ff604a',
  redFront: '#e04236',
  redSide: '#a82722',
  carrot: '#ff7b24',
  carrotHi: '#ffc84a',
  carrotDark: '#c94922',
  leaf: '#3e8c40',
  leafHi: '#92de45',
  gold: '#ffd54a',
  goldDark: '#cf8725',
  steel: '#8fa2b3',
  steelHi: '#d3e1ed',
  steelDark: '#4f5d6b',
  greenGlow: '#6df07c',
  glow: '#fff48f',
  shadow: '#24382752',
  grass: '#a6d953',
  grassDark: '#78b74b',
  brick: '#b85337',
  brickDark: '#7a3324'
}

// 정확한 2:1 아이소메트릭 투영 (가로 2px 이동 시 세로 1px)
// u: 남동(오른쪽 아래), v: 남서(왼쪽 아래), z: 수직 위
function makeIso(cx, cy) {
  return (u, v, z = 0) => [Math.round(cx + u - v), Math.round(cy + (u + v) / 2 - z)]
}

function isoPrism(s, iso, u0, u1, v0, v1, z0, z1, { top, front, side, outline = P.ink }) {
  // SW 앞면(v = v1): (u0,v1) -> (u1,v1)
  const frontPts = [iso(u0, v1, z0), iso(u1, v1, z0), iso(u1, v1, z1), iso(u0, v1, z1)]
  // SE 측면(u = u1): (u1,v1) -> (u1,v0)
  const sidePts = [iso(u1, v1, z0), iso(u1, v0, z0), iso(u1, v0, z1), iso(u1, v1, z1)]
  // 윗면(z = z1)
  const topPts = [iso(u0, v0, z1), iso(u1, v0, z1), iso(u1, v1, z1), iso(u0, v1, z1)]
  if (front) { s.poly(frontPts, front); s.strokePoly(frontPts, outline) }
  if (side) { s.poly(sidePts, side); s.strokePoly(sidePts, outline) }
  if (top) { s.poly(topPts, top); s.strokePoly(topPts, outline) }
}

function drawCarrot(s, x, y) {
  s.rect(x - 2, y - 2, 5, 3, P.carrotDark)
  s.rect(x - 2, y - 3, 4, 3, P.carrot)
  s.px(x - 1, y - 3, P.carrotHi)
  s.rect(x - 1, y - 6, 2, 3, P.leaf)
  s.px(x - 2, y - 5, P.leafHi)
  s.px(x + 1, y - 6, P.leafHi)
}

function drawIsoCrate(s, iso, u, v, z = 0) {
  isoPrism(s, iso, u - 5, u + 5, v - 4, v + 4, z, z + 7, {
    top: P.woodDark, front: P.woodFront, side: P.woodSide
  })
  const [cx, cy] = iso(u, v, z + 7)
  drawCarrot(s, cx - 2, cy + 1)
  drawCarrot(s, cx + 2, cy + 2)
  // 앞면 나무 판자선
  const [a0, b0] = iso(u - 4, v + 4, z + 3)
  const [a1, b1] = iso(u + 4, v + 4, z + 3)
  s.line(a0, b0, a1, b1, P.woodDark)
}

function glint(s, x, y, col = P.glow) {
  s.rect(x - 2, y, 5, 1, col)
  s.rect(x, y - 2, 1, 5, col)
  s.px(x, y, P.pureWhite)
}

// =========================================================================
// 1. RV-01 교내 가판대 (stand) — 2:1 아이소메트릭 (120×80, anchor 60,60)
//    ※ 발밑 접지선이 world.mjs 순찰 마름모(d=35) 안쪽·y≤60에 딱 맞게 설계!
// =========================================================================
function drawStandIsoBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)

  // 2:1 아이소메트릭 접지 그림자 (건물 발밑에만 밀착)
  s.poly([iso(-20, -12), iso(20, -12), iso(20, 12), iso(-20, 12)], P.shadow)

  // 뒤쪽 벽체 & 그늘진 내부 (가판대 뒤 일꾼 가림 확실히 확보: (60,40) 포함)
  isoPrism(s, iso, -17, 16, -10, -5, 0, 20, {
    top: P.woodDark, front: P.interiorHi, side: P.woodSide
  })
  // 뒤쪽 진열 선반 + 당근 묶음
  const [sh0x, sh0y] = iso(-14, -5, 10)
  const [sh1x, sh1y] = iso(13, -5, 10)
  s.line(sh0x, sh0y, sh1x, sh1y, P.woodFront, 2)
  for (const u of [-10, -3, 4, 10]) {
    const [cx, cy] = iso(u, -5, 11)
    drawCarrot(s, cx, cy)
  }

  // 뒤 목재 기둥 2개
  isoPrism(s, iso, -17, -14, -9, -6, 0, 25, { top: P.woodTop, front: P.woodFront, side: P.woodSide })
  isoPrism(s, iso, 13, 16, -9, -6, 0, 25, { top: P.woodTop, front: P.woodFront, side: P.woodSide })

  // L자 입체 판매 카운터 (전면 SW 중간 밝기 / 우측면 SE 어두운 명암 / 윗면 밝은 목재)
  isoPrism(s, iso, -17, 16, 1, 10, 0, 10, {
    top: P.woodTop, front: P.woodFront, side: P.woodSide
  })
  // 앞면·측면 판자선 (2:1 기울기)
  for (const hz of [3, 7]) {
    const [x0, y0] = iso(-16, 10, hz), [x1, y1] = iso(15, 10, hz)
    s.line(x0, y0, x1, y1, P.woodDark)
    const [sx0, sy0] = iso(16, 9, hz), [sx1, sy1] = iso(16, 2, hz)
    s.line(sx0, sy0, sx1, sy1, P.woodDark)
  }

  // 앞쪽 기둥 2개
  isoPrism(s, iso, -17, -14, 7, 10, 10, 23, { top: P.woodTop, front: P.woodFront, side: P.woodSide })
  isoPrism(s, iso, 13, 16, 7, 10, 10, 23, { top: P.woodTop, front: P.woodFront, side: P.woodSide })

  // 카운터 위 2:1 당근 상자 2개 (오른쪽 포스기 자리 여유 확보)
  isoPrism(s, iso, -13, -5, 3, 9, 10, 15, { top: P.woodDark, front: P.woodFront, side: P.woodSide })
  const [c1x, c1y] = iso(-9, 6, 15); drawCarrot(s, c1x - 1, c1y + 1); drawCarrot(s, c1x + 2, c1y + 2)
  isoPrism(s, iso, -3, 5, 3, 9, 10, 15, { top: P.woodDark, front: P.woodFront, side: P.woodSide })
  const [c2x, c2y] = iso(1, 6, 15); drawCarrot(s, c2x - 1, c2y + 1); drawCarrot(s, c2x + 2, c2y + 2)

  // 좌측 매달린 메뉴 칠판
  const [bx, by] = iso(-18, 9, 12)
  s.box(bx - 9, by - 4, 11, 13, '#2d4f40', P.ink)
  s.rect(bx - 8, by - 3, 9, 1, P.woodTop)
  s.rect(bx - 6, by + 1, 5, 2, P.carrot)
  s.px(bx - 1, by, P.leafHi)
  s.rect(bx - 6, by + 5, 6, 1, P.white)
  s.rect(bx - 6, by + 7, 4, 1, P.gold)

  // 2:1 아이소메트릭 경사 줄무늬 천막 지붕 (최상단 y≈2, 앞쪽 처마 아래 당근 상자 선명!)
  const stripes = 6
  const uStart = -20, uEnd = 19, vBack = -11, vFront = 12
  const stepU = (uEnd - uStart) / stripes
  s.poly([iso(uStart, vFront, 24), iso(uEnd, vFront, 24), iso(uEnd, vFront, 21), iso(uStart, vFront, 21)], P.woodDark)
  for (let i = 0; i < stripes; i++) {
    const ua = uStart + i * stepU
    const ub = ua + stepU
    const isRed = i % 2 === 0
    const roofPts = [iso(ua, vBack, 30), iso(ub, vBack, 30), iso(ub, vFront, 24), iso(ua, vFront, 24)]
    s.poly(roofPts, isRed ? P.redTop : P.white)
    const flapPts = [iso(ua, vFront, 24), iso(ub, vFront, 24), iso(ub, vFront, 21), iso(ua, vFront, 21)]
    s.poly(flapPts, isRed ? P.redFront : P.whiteShade)
    s.strokePoly(flapPts, P.ink)
  }
  const sideRoof = [iso(uEnd, vBack, 30), iso(uEnd, vFront, 24), iso(uEnd, vFront, 21), iso(uEnd, vBack, 27)]
  s.poly(sideRoof, P.redSide)
  s.strokePoly(sideRoof, P.ink)
  s.strokePoly([iso(uStart, vBack, 30), iso(uEnd, vBack, 30), iso(uEnd, vFront, 24), iso(uStart, vFront, 24)], P.ink)
  return s
}

// 1-B. 가판대 1차 강화 (shelf · 우측 SE 측면에 착 붙는 2단 진열대 + 깃발, 순찰 경로 안쪽 유지)
function drawStandIsoUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(16, -7), iso(27, -7), iso(27, 7), iso(16, 7)], P.shadow)
  isoPrism(s, iso, 17, 26, -6, 6, 0, 8, { top: P.woodTop, front: P.woodFront, side: P.woodSide })
  isoPrism(s, iso, 17, 24, -6, 3, 8, 14, { top: P.woodTop, front: P.woodFront, side: P.woodSide })
  for (const [u, v, z] of [[20, -1, 14], [22, -3, 14], [20, 4, 8], [23, 2, 8]]) {
    const [cx, cy] = iso(u, v, z)
    drawCarrot(s, cx, cy)
  }
  const [fx, fy] = iso(16, -8, 30)
  s.rect(fx, fy - 12, 2, 13, P.ink)
  s.box(fx + 1, fy - 12, 13, 8, P.gold, P.ink)
  s.rect(fx + 3, fy - 9, 9, 2, P.redFront)
  s.rect(fx + 3, fy - 6, 5, 1, P.white)
  return s
}

// 1-C. 가판대 2차 강화 (pos · 카운터 우측 상판 위 포스기)
function drawStandIsoSecondary() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  isoPrism(s, iso, 6, 13, 3, 9, 10, 15, { top: P.steelHi, front: P.steel, side: P.steelDark })
  const [sx, sy] = iso(9, 9, 15)
  s.box(sx - 4, sy - 6, 8, 6, P.steelDark, P.ink)
  s.rect(sx - 3, sy - 5, 6, 3, P.greenGlow)
  glint(s, sx + 3, sy - 5, P.glow)
  return s
}

// =========================================================================
// 2. RV-01 당근 특식 조리실 (kitchen) — 2:1 아이소메트릭 (120×80, anchor 60,60)
//    ※ 발밑 접지선이 world.mjs 순찰 마름모(d=35) 안쪽·y≤60에 딱 맞게 설계!
// =========================================================================
function drawKitchenIsoBase() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)

  // 2:1 아이소메트릭 접지 그림자
  s.poly([iso(-21, -13), iso(21, -13), iso(21, 13), iso(-21, 13)], P.shadow)

  // 석재 기초 단
  isoPrism(s, iso, -19, 19, -11, 11, 0, 3, { top: P.steelHi, front: P.steel, side: P.steelDark })

  // 주 건물 본체 (전면 SW: 따뜻한 크림 / 측면 SE: 한 단계 어두운 크림!)
  isoPrism(s, iso, -18, 18, -10, 10, 3, 22, {
    top: P.cream, front: P.cream, side: P.creamSide
  })
  // 벽체 하단 목재 띠
  const [w0x, w0y] = iso(-17, 10, 7), [w1x, w1y] = iso(17, 10, 7)
  s.line(w0x, w0y, w1x, w1y, P.woodFront, 2)
  const [s0x, s0y] = iso(18, 9, 7), [s1x, s1y] = iso(18, -9, 7)
  s.line(s0x, s0y, s1x, s1y, P.woodDark, 2)

  // SW 전면: 배식 창구 + 깊은 실내 + 돌출 선반 + 당근
  const winPts = [iso(-14, 10, 8), iso(9, 10, 8), iso(9, 10, 18), iso(-14, 10, 18)]
  s.poly(winPts, P.interior)
  s.strokePoly(winPts, P.ink)
  const [in0x, in0y] = iso(-12, 10, 13), [in1x, in1y] = iso(7, 10, 13)
  s.line(in0x, in0y, in1x, in1y, P.woodDark)
  for (const u of [-9, -2, 4]) {
    const [cx, cy] = iso(u, 10, 9)
    drawCarrot(s, cx, cy)
  }
  isoPrism(s, iso, -15, 10, 10, 12, 6, 9, {
    top: P.woodTop, front: P.woodFront, side: P.woodSide
  })

  // SE 우측면: 목재 출입문 + 채광창
  const doorPts = [iso(18, 4, 3), iso(18, -4, 3), iso(18, -4, 17), iso(18, 4, 17)]
  s.poly(doorPts, P.woodDark)
  s.strokePoly(doorPts, P.ink)
  const doorInner = [iso(18, 3, 4), iso(18, -3, 4), iso(18, -3, 16), iso(18, 3, 16)]
  s.poly(doorInner, P.woodSide)
  const [knx, kny] = iso(18, 2, 10)
  s.px(knx, kny, P.gold)
  const [swx, swy] = iso(18, 0, 14)
  s.rect(swx - 2, swy - 1, 4, 2, '#8cdde3')

  // 뒤쪽 벽돌 굴뚝 + 김 연기
  isoPrism(s, iso, 6, 13, -10, -4, 26, 37, { top: P.brickDark, front: P.brick, side: P.brickDark })
  const [smx, smy] = iso(9, -7, 39)
  s.circle(smx, smy, 3, P.pureWhite)
  s.circle(smx + 3, smy - 3, 2, P.white)

  // 2:1 아이소메트릭 박공 지붕
  const uL = -21, uR = 21, vB = -13, vM = 0, vF = 13
  const zEave = 21, zRidge = 34
  const backSlope = [iso(uL, vB, zEave), iso(uR, vB, zEave), iso(uR, vM, zRidge), iso(uL, vM, zRidge)]
  s.poly(backSlope, P.redSide)
  s.strokePoly(backSlope, P.ink)
  const frontSlope = [iso(uL, vM, zRidge), iso(uR, vM, zRidge), iso(uR, vF, zEave), iso(uL, vF, zEave)]
  s.poly(frontSlope, P.redTop)
  for (let i = 1; i < 6; i++) {
    const t = i / 6
    const ua = uL + (uR - uL) * t
    const [p0x, p0y] = iso(ua, vM, zRidge), [p1x, p1y] = iso(ua, vF, zEave)
    s.line(p0x, p0y, p1x, p1y, i % 2 ? P.redFront : P.white)
  }
  s.strokePoly(frontSlope, P.ink)
  const gable = [iso(uR, vB, zEave), iso(uR, vF, zEave), iso(uR, vM, zRidge)]
  s.poly(gable, P.creamSide)
  s.strokePoly(gable, P.ink)
  const [r0x, r0y] = iso(uL, vM, zRidge), [r1x, r1y] = iso(uR, vM, zRidge)
  s.line(r0x, r0y, r1x, r1y, P.ink, 2)
  const eaveStrip = [iso(uL, vF, zEave), iso(uR, vF, zEave), iso(uR, vF, zEave - 2), iso(uL, vF, zEave - 2)]
  s.poly(eaveStrip, P.redFront)
  s.strokePoly(eaveStrip, P.ink)

  // 앞쪽 지붕 중앙 셰프 모자 간판
  const [chx, chy] = iso(-2, 5, 29)
  s.circle(chx - 4, chy - 2, 3, P.ink); s.circle(chx, chy - 4, 4, P.ink); s.circle(chx + 4, chy - 2, 3, P.ink)
  s.circle(chx - 4, chy - 2, 2, P.pureWhite); s.circle(chx, chy - 4, 3, P.pureWhite); s.circle(chx + 4, chy - 2, 2, P.pureWhite)
  s.box(chx - 6, chy - 1, 13, 5, P.white, P.ink)
  s.rect(chx - 4, chy + 1, 9, 2, P.gold)
  return s
}

// 2-B. 조리실 1차 강화 (jumbo · 우측 측벽 앞에 딱 붙는 화덕 + 가마솥, 순찰 경로 안쪽 유지!)
function drawKitchenIsoUpgrade() {
  const s = new Surface(120, 80)
  const iso = makeIso(60, 46)
  s.poly([iso(18, -3), iso(29, -3), iso(29, 8), iso(18, 8)], P.shadow)
  isoPrism(s, iso, 19, 28, -2, 7, 0, 6, { top: P.brickDark, front: P.brick, side: P.brickDark })
  const [fx, fy] = iso(23, 7, 2)
  s.box(fx - 3, fy - 2, 6, 4, P.redFront, P.ink)
  s.rect(fx - 2, fy - 1, 4, 2, P.gold)
  const [px, py] = iso(23, 2, 11)
  s.circle(px, py, 7, P.ink)
  s.circle(px, py - 1, 6, P.steelDark)
  s.rect(px - 7, py - 5, 15, 3, P.ink)
  s.rect(px - 6, py - 4, 13, 1, P.steelHi)
  s.rect(px - 4, py - 3, 9, 2, P.carrotHi)
  s.line(px + 2, py - 4, px + 8, py - 12, P.ink, 3)
  s.line(px + 3, py - 4, px + 8, py - 11, P.woodTop, 1)
  s.circle(px - 2, py - 10, 2, P.pureWhite)
  s.circle(px + 1, py - 13, 1, P.white)
  return s
}

function buildPilot() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const stand0 = drawStandIsoBase()
  const stand1 = drawStandIsoUpgrade()
  const stand2 = drawStandIsoSecondary()
  const kit0 = drawKitchenIsoBase()
  const kit1 = drawKitchenIsoUpgrade()

  // 1) 파일럿 시트 사본 (2열 × 3행 × 120×80 = 240×240, 기존 facilities.png 비파괴!)
  const pilotSheet = new Surface(240, 240)
  pilotSheet.blit(stand0, 0, 0)
  pilotSheet.blit(stand1, 0, 80)
  pilotSheet.blit(stand2, 0, 160)
  pilotSheet.blit(kit0, 120, 0)
  pilotSheet.blit(kit1, 120, 80)
  pilotSheet.save(path.join(OUT_DIR, 'rv01_pilot_sheet.png'))

  // 2) Before(현행 정면형) vs After(신규 2:1 아이소메트릭) + 실제 world.mjs Y정렬·순찰 경로 시연 보드 (2× 확대)
  const oldFac = decodePNG(path.join(OUT_DIR, 'facilities.png'))
  const chars = decodePNG(path.join(ROOT, 'assets', 'samples', 'sheet_characters_24x24.png'))
  const fieldPng = decodePNG(path.join(OUT_DIR, 'carrot_field.png'))

  const board = new Surface(640, 286)
  board.fill('#f5efe0')
  board.rect(8, 8, 624, 174, P.grass)
  board.rect(8, 8, 624, 2, P.grassDark)
  board.rect(8, 180, 624, 2, P.grassDark)

  const colsX = [12, 134, 256, 386, 508]
  // 윗줄 (Before · 현행 facilities.png)
  board.blit(oldFac, colsX[0], 10, 0, 0, 120, 80)
  board.blit(oldFac, colsX[1], 10, 0, 0, 120, 80); board.blit(oldFac, colsX[1], 10, 0, 80, 120, 80)
  board.blit(oldFac, colsX[2], 10, 0, 0, 120, 80); board.blit(oldFac, colsX[2], 10, 0, 80, 120, 80); board.blit(oldFac, colsX[2], 10, 0, 160, 120, 80)
  board.blit(oldFac, colsX[3], 10, 480, 0, 120, 80)
  board.blit(oldFac, colsX[4], 10, 480, 0, 120, 80); board.blit(oldFac, colsX[4], 10, 480, 80, 120, 80)

  // 아랫줄 (After · 신규 RV-01 2:1 아이소메트릭 — 발밑이 anchorY=60에 딱 밀착!)
  board.blit(stand0, colsX[0], 96)
  board.blit(stand0, colsX[1], 96); board.blit(stand1, colsX[1], 96)
  board.blit(stand0, colsX[2], 96); board.blit(stand1, colsX[2], 96); board.blit(stand2, colsX[2], 96)
  board.blit(kit0, colsX[3], 96)
  board.blit(kit0, colsX[4], 96); board.blit(kit1, colsX[4], 96)

  // 최하단 실전 맵 합성 띠: 실제 world.mjs과 동일한 Y정렬(anchor 60,60 기준) & 순찰 경로(d=35) 배치!
  board.rect(8, 186, 624, 92, P.grass)
  board.rect(8, 186, 624, 2, P.grassDark)
  board.rect(8, 276, 624, 2, P.grassDark)
  board.blit(fieldPng, 18, 180)

  const standAnchor = [278, 248]   // sprite top-left = (218, 188)
  const kitchenAnchor = [455, 248] // sprite top-left = (395, 188)

  // 실제 world.mjs와 완전히 동일하게 y 좌표로 깊이 정렬해서 그린다!
  const drawQueue = [
    {
      y: standAnchor[1],
      draw: () => {
        const [ax, ay] = standAnchor
        board.blit(stand0, ax - 60, ay - 60)
        board.blit(stand1, ax - 60, ay - 60)
        board.blit(stand2, ax - 60, ay - 60)
      }
    },
    {
      y: kitchenAnchor[1],
      draw: () => {
        const [ax, ay] = kitchenAnchor
        board.blit(kit0, ax - 60, ay - 60)
        board.blit(kit1, ax - 60, ay - 60)
      }
    }
  ]

  // 캐릭터들: [rosterIdx, x, y, dirIdx(0:SE,1:SW,2:NE,3:NW), col]
  // 모두 world.mjs의 실제 순찰 마름모(front-left: dx=-18,dy=+9 / front-right: dx=+22,dy=+7 / back: dy=-8) 위에 배치!
  const actors = [
    [0, 118, 232, 0, 0],                                    // 스페셜 위크 (당근밭 안)
    [2, standAnchor[0] - 18, standAnchor[1] + 10, 0, 0],    // 골드 쉽 (가판대 앞쪽 잔디 — 발이 건물 아래 땅에 밀착!)
    [8, standAnchor[0] + 24, standAnchor[1] + 7, 1, 0],     // 에어 그루브 (가판대 우측 진열대 앞 잔디!)
    [11, kitchenAnchor[0] - 16, kitchenAnchor[1] + 11, 0, 0], // 파인 모션 (조리실 배식창 앞 잔디!)
    [12, kitchenAnchor[0] + 26, kitchenAnchor[1] + 6, 1, 0],  // 히시 아케보노 (가마솥 앞 잔디!)
    [6, kitchenAnchor[0] - 28, kitchenAnchor[1] - 8, 2, 1],   // 라이스 샤워 (조리실 뒤쪽 통과 — 자연스럽게 건물 뒤에 가림!)
    [18, 560, 252, 1, 5]                                    // 메지로 맥퀸 (19번 정식 시트 · 파르페 들기!)
  ]
  for (const [idx, cx, cy, dir, col] of actors) {
    drawQueue.push({
      y: cy,
      draw: () => {
        board.rect(cx - 6, cy - 1, 12, 2, P.shadow)
        board.blit(chars, cx - 12, cy - 22, col * 24, (idx * 4 + dir) * 24, 24, 24)
      }
    })
  }
  drawQueue.sort((a, b) => a.y - b.y)
  for (const item of drawQueue) item.draw()

  board.scale(2).save(path.join(OUT_DIR, 'rv01_pilot_compare_2x.png'))
  console.log('Generated RV-01 2:1 isometric pilot sheet & compare board in:', OUT_DIR)
}

buildPilot()
