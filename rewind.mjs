import { canRewind, rewind, researchRefund, multiverseStartGold, multiverseBoost, driftPreview } from './game.mjs'
import { format } from './numbers.mjs'

// 운석과 지구는 낮은 해상도에서 한 번 그린 뒤 운석의 위치와 충돌 반경만 바꾼다.
function collision(screen, done) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const width = 320, height = 200
  screen.width = width
  screen.height = height
  const c = screen.getContext('2d')
  const background = document.createElement('canvas')
  background.width = width
  background.height = height
  const sky = background.getContext('2d')
  sky.fillStyle = '#0b1025'
  sky.fillRect(0, 0, width, height)
  for (let i = 0; i < 135; i++) {
    sky.fillStyle = i % 4 ? '#7785bf' : '#fff4d3'
    sky.fillRect((i * 797) % width, (i * i * 19 + i * 41) % height, 1, 1)
  }
  // 지구 가장자리의 대기와 바다, 대륙을 한 픽셀씩 채운다.
  for (let y = 33; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - 140, dy = y - 182
      const radius = Math.hypot(dx, dy)
      if (radius > 148) continue
      const u = dx + 12 * Math.sin(y / 19)
      const v = dy + 6 * Math.cos(x / 17)
      const land = Math.sin(u / 21) + Math.cos(v / 17) + Math.sin((u + v) / 8) * .48 > .48
      const cloud = Math.sin(v / 5 + u / 36) + Math.cos(u / 19) > 1.68
      const lit = dx - dy > 20
      sky.fillStyle = radius > 145 ? '#9feffc' : radius > 141 ? '#418bc8'
        : cloud ? (lit ? '#fff9e9' : '#a1bbcf')
        : land ? (lit ? '#82c35a' : '#327065') : (lit ? '#2977bf' : '#21467e')
      sky.fillRect(x, y, 1, 1)
    }
  }
  function disc(x, y, r, color) {
    c.fillStyle = color
    for (let row = -r; row <= r; row++) {
      const half = Math.round(Math.sqrt(r * r - row * row))
      c.fillRect(x - half, y + row, half * 2 + 1, 1)
    }
  }
  const begin = performance.now()
  let frame
  function animate(now) {
    const seconds = (now - begin) / 1000
    const progress = Math.min(1, (seconds / 2.3) ** 2)
    const x = Math.round(282 - progress * 89)
    const y = Math.round(-24 + progress * 75)
    c.drawImage(background, 0, 0)
    for (let k = 0; k < 56; k++) {
      const size = 1 + Math.floor((55 - k) / 4)
      c.fillStyle = k % 3 ? '#fc6229' : '#ffb537'
      c.fillRect(x + k + Math.round(Math.sin(k + seconds * 21) * 3), y - k, size, size)
    }
    disc(x,y,13,'#ff7030')
    disc(x,y,10,'#ffe26e')
    disc(x+1,y-1,8,'#6d3a40')
    disc(x+3,y-4,4,'#af5951')
    if (seconds >= 2.3) {
      const radius = Math.round((seconds - 2.3) * 320)
      disc(x, y, radius + 18, '#ff883a')
      disc(x, y, radius + 9, '#ffe291')
      disc(x, y, radius, '#ffffff')
    }
    if (seconds < 3.4) frame = requestAnimationFrame(animate)
    else done()
  }
  if (reduced) done()
  else frame = requestAnimationFrame(animate)
  return () => cancelAnimationFrame(frame)
}

export function timeStory({ read, commit, resume }) {
  const dialog = document.querySelector('#end')
  const title = dialog.querySelector('h2')
  const label = dialog.querySelector('small')
  const art = dialog.querySelector('#chapterArt')
  const message = dialog.querySelector('#endText')
  const warning = dialog.querySelector('#clockError')
  const next = dialog.querySelector('#continueStory')
  const back = dialog.querySelector('#backToFarm')
  let stop

  function page(stage, caption, heading, text, action) {
    dialog.dataset.stage = stage
    label.textContent = caption
    title.textContent = heading
    message.textContent = text
    art.replaceChildren()
    warning.hidden = true
    next.textContent = action
    back.hidden = stage !== 'confirm'
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    title.focus({ preventScroll:true })
  }

  function offer() {
    if (!canRewind(read()) || dialog.open) return
    const cur = read()
    const nextLife = Math.max(1, cur.life) + 1
    const refund = researchRefund(cur)
    const nextMv = Math.max(cur.multiverse ?? 0, cur.owned?.multiverse ?? 0)
    const rememberedCount = new Set([
      ...(cur.seenProducts ?? []),
      ...Object.entries(cur.productSales ?? {}).filter(([, row]) => row.unlocked).map(([id]) => id)
    ]).size
    const notes = ['시계를 사용하면 재화·시설·일반 연구·투자 단계가 초기화됩니다.']
    if (nextLife >= 3) notes.push('3회차부터는 타키온의 분열물약이 기본 적용되어 즉시 복제와 연구가 시작됩니다!')
    if (refund > 0) notes.push('보유·사용한 일반 연구 포인트 ' + format(refund) + 'R를 전액 돌려받습니다.')
    if (rememberedCount > 1) {
      notes.push('기억 속 레시피 ' + rememberedCount + '종이 보존되어 다음 지구에서 인기도·연구비 1/5로 빠르게 재해금됩니다.')
    }
    if (nextMv > 0) {
      notes.push('다차원 해석 Lv.' + nextMv + ' 영구 각성! (연구·전 능력 ×' + format(multiverseBoost(nextMv)) + ' · 시작 자금 +' + format(multiverseStartGold(nextMv)) + 'G)')
    }
    const drifts = driftPreview(cur)
    if (drifts.length) {
      notes.push('차원 표류: 다른 차원에서 ' + drifts.map(d => d.item.name + ' ×' + d.count).join(', ') + ' 건물이 새 지구로 날아옵니다!')
    }
    notes.push('가장 최근 농장 한 곳만 백업합니다.')
    page('confirm', '환생  ·  ' + Math.max(1, cur.life) + '회차 → ' + nextLife + '회차', '지구를 멸망시킬까요?',
      notes.join(' '), '지구 멸망')
    back.focus()
  }

  function finish(committed = false) {
    dialog.close()
    resume(committed)
  }
  back.onclick = () => finish()
  dialog.oncancel = event => {
    event.preventDefault()
    finish()
  }
  next.onclick = () => {
    if (!dialog.open) return
    const stage = dialog.dataset.stage
    if (stage === 'meteor') return
    if (stage === 'confirm') {
      dialog.dataset.stage = 'meteor'
      dialog.querySelector('.chapter').hidden = true
      stop = collision(dialog.querySelector('canvas'), () => {
        dialog.querySelector('.chapter').hidden = false
        page('clock', '', '나쁜 꿈을 꾼 것 같다.', '', '시계 사용')
      })
      return
    }
    if (stage !== 'clock') return
    const result = rewind(read())
    if (!result) return
    if (!commit(result, true)) {
      warning.textContent = '저장할 수 없어요. 저장 공간과 권한을 확인한 뒤 다시 눌러 주세요.'
      warning.hidden = false
      return
    }
    finish(true)
  }
  dialog.onclose = () => {
    stop?.()
    dialog.querySelector('.chapter').hidden = false
  }
  return { offer, get paused() { return dialog.open } }
}
