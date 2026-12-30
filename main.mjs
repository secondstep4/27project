import { items, groups, resources, carrot, fever, study, saleInterval, guides } from './data.mjs'
import { start, restore, saveKey, advance, grow, buy, canBuy, cost, available, rates,
  allNews, discover, nextSale, pendingGuide } from './game.mjs'
import { icon, field, building, workers, icons, block, roster, speech, shopIcon, onArtReady } from './art.mjs'
import { scene } from './world.mjs'
import { format, formatInt, exact } from './numbers.mjs'

const $ = selector => document.querySelector(selector)
const canvas = $('#world')
const farm = scene(canvas)
const dialog = $('dialog')
const compact = matchMedia('(max-width:800px)')
const catalog = Object.fromEntries(items.map(item => [item.id, item]))
let state = start()
let protectSave = false
try {
  state = restore(localStorage.getItem(saveKey))
} catch {
  protectSave = true
  warn('저장을 불러올 수 없어요. 브라우저 저장을 허용한 뒤 새로고침하세요. 통계에서 기존 기록을 내려받거나 복구할 수 있어요.')
}

function warn(message) {
  $('#warning').hidden = false
  $('#warning').textContent = message
}

function save() {
  if (protectSave) return
  try {
    localStorage.setItem(saveKey, JSON.stringify(state))
    $('#warning').hidden = true
  } catch {
    warn('저장 실패 · 브라우저 저장 공간을 확보하거나 저장을 허용해 주세요. 5초마다 다시 시도합니다.')
  }
}

const balances = { gold: '골드', stock: '당근 재고', energy: '에너지', research: '연구' }

for (const slot of document.querySelectorAll('[data-icon]')) {
  const sizes = { grow: 36, toggle: 26, gold: 30, stock: 28, energy: 22, research: 26 }
  slot.append(icon(slot.dataset.icon, sizes[slot.parentElement.id] ?? 28))
}

function notify(text) {
  const message = $('#message')
  message.textContent = text
  clearTimeout(notify.timer)
  notify.timer = setTimeout(() => message.textContent = '', 2400)
}

function details(title, lines) {
  $('#title').textContent = title
  $('#body').innerHTML = lines.map(line => '<p>' + line + '</p>').join('')
  dialog.showModal()
  $('#body').scrollTop = 0
}

// 모달 창 바깥(배경)을 누르면 닫히도록 처리한다.
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return
  const rect = dialog.getBoundingClientRect()
  const outside = event.clientX < rect.left || event.clientX > rect.right ||
    event.clientY < rect.top || event.clientY > rect.bottom
  if (outside) dialog.close()
})

$('#firstSale').textContent = '당근이 ' + saleInterval + '초마다 한꺼번에 팔려요. 한 개에 ' + carrot.price + '골드예요.'

$('#stats').onclick = () => {
  sync()
  const r = rates(state)
  details('사업 통계', [
    ...Object.entries(balances).map(([key, name]) =>
      name + ' <b>' + exact(state[key]) + (resources[key]?.unit ?? '개') + '</b>'),
    '자동 생산 <b>' + format(r.production) + '개/초</b>',
    '판매 능력 <b>' + format(r.sales) + '개/초</b>',
    '정산 주기 <b>' + saleInterval + '초</b>',
    '다음 정산 예상 판매 <b>' + format(nextSale(state, r)) + '개</b>',
    '판매 단가 <b>' + r.price + 'G</b>',
    '누적 매출 <b>' + exact(state.revenue) + 'G</b>',
    '누적 생산 <b>' + exact(state.made) + '개</b>',
    '누적 판매 <b>' + exact(state.sold) + '개</b>',
    ...(r.energy ? ['에너지 생산 <b>' + r.energy + 'E/초</b>'] : []),
    ...(r.research ? ['연구 진행 <b>' + r.research + 'R/초</b>'] : []),
    '이 브라우저에 자동 저장됩니다. 페이지를 닫으면 생산과 판매가 멈춥니다.'
  ])
  if (protectSave) {
    const backup = document.createElement('a')
    backup.textContent = '기존 저장 내려받기'
    try {
      backup.href = URL.createObjectURL(new Blob([localStorage.getItem(saveKey)]))
      backup.download = '27project-save.json'
      const reset = document.createElement('button')
      reset.textContent = '새로 시작'
      reset.onclick = () => {
        if (confirm('기존 저장 기록을 현재 진행으로 교체할까요?')) {
          protectSave = false
          save()
          dialog.close()
        }
      }
      const recover = document.createElement('input')
      recover.type = 'file'
      recover.accept = '.json'
      recover.setAttribute('aria-label', '저장 파일 복구')
      recover.onchange = async () => {
        const file = recover.files[0]
        if (!file) return
        try {
          const restored = restore(await file.text())
          if (confirm('선택한 파일의 진행으로 복구할까요?')) {
            localStorage.setItem(saveKey, JSON.stringify(restored))
            location.reload()
          }
        } catch {
          recover.value = ''
          alert('v0.1 파일 형식과 브라우저 저장 권한을 확인해 주세요.')
        }
      }
      dialog.addEventListener('close', () => URL.revokeObjectURL(backup.href), { once:true })
      $('#body').append(backup, document.createElement('hr'), '저장 파일 복구', recover,
        document.createElement('hr'), reset)
    } catch { /* 브라우저에서 저장소 접근이 차단된 상태 */ }
  }
}
$('#history').onclick = $('#log').onclick = () => details('학원 소식', allNews(state).reverse().map(n => n.title))

function illustration(id) {
  return shopIcon(id, c => {
    if (id === 'field') {
      c.scale(0.37, 0.37)
      field(c, 86, 100)
      c.drawImage(workers[0][0], 68, 27, 40, 46)
    } else if (catalog[id].growth) {
      c.scale(0.55, 0.55)
      building(c, 58, 85, id)
    } else {
      const base = id === 'brand' ? icons.gold : id === 'seed' ? icons.research : icons.stock
      c.drawImage(base, 12, 12, 40, 40)
      if (catalog[id].target) {
        block(c, '#273d30', 42, 38, 14, 22)
        block(c, '#273d30', 38, 42, 22, 14)
        block(c, '#b9ef6f', 45, 41, 8, 16)
        block(c, '#b9ef6f', 41, 45, 16, 8)
      }
    }
  })
}
onArtReady(() => renderShop(true))

function effect(item) {
  if (item.target) return catalog[item.target].name + ' ×' + item.factor
  const parts = []
  if (item.priceFactor) parts.push('단가 ×' + item.priceFactor)
  if (item.productionFactor) parts.push('자동 생산 ×' + item.productionFactor)
  if (item.salesFactor) parts.push('판매 능력 ×' + item.salesFactor)
  if (item.energyFactor) parts.push('에너지 ×' + item.energyFactor)
  if (item.researchBonus) parts.push('연구 +' + item.researchBonus + 'R/초')
  if (parts.length) return parts.join(' · ')
  if (item.production) return '자동 생산 +' + item.production + '/초'
  if (item.sales) return '판매 능력 +' + item.sales + '/초'
  return '에너지 +' + item.energy + '/초'
}

function panel(open) {
  $('#shop').classList.toggle('open', open)
  $('#toggle').setAttribute('aria-expanded', open)
  renderShop(true)
}

let selected = 'farm'
const guide = $('#guide')
let guiding
function showGuide() {
  if (dialog.open || document.hidden) return
  if (!guiding) {
    guiding = pendingGuide(state)
    if (!guiding) return
    $('#guide b').textContent = groups[guiding] + ' 탭 해금!'
    $('#guide p').textContent = guides[guiding]
    $('#jump').textContent = groups[guiding] + ' 탭 보기 ›'
    guide.hidden = false
    state.introduced.push(guiding)
    save()
  }
  // 좁은 화면에서 상점이 열리면 안내도 탭 아래로 옮긴다.
  const inShop = compact.matches && $('#shop').classList.contains('open')
  const host = inShop ? $('#shop') : $('#farm')
  if (guide.parentElement !== host) {
    if (inShop) $('nav').after(guide)
    else host.prepend(guide)
  }
}

function closeGuide() {
  guide.hidden = true
  guiding = undefined
  renderShop(true)
}

$('#dismiss').onclick = closeGuide
$('#jump').onclick = () => {
  selected = guiding
  panel(true)
  $('.scroll').scrollTop = 0
  closeGuide()
  $('nav .selected').focus({ preventScroll:true })
}

let lastShop = ''
let cards = []
function renderShop(force = false) {
  showGuide()
  const open = items.filter(item => available(state, item))
  const upcoming = items.find(item => state.revenue < item.goal)
  const viewing = !compact.matches || $('#shop').classList.contains('open')
  const fresh = item => !state.seen.includes(item.id) && !state.owned[item.id]
  $('#toggle').classList.toggle('new', open.some(fresh) || (canBuy(state, catalog.field) && !state.owned.field))
  $('#toggle').classList.toggle('highlight', Boolean(guiding))
  if (!viewing) return
  const key = open.map(item => item.id).join() + selected + upcoming?.id + guiding
  if (force || key !== lastShop) {
    const scroll = $('.scroll')
    const top = scroll.scrollTop
    lastShop = key
    $('#starter').hidden = open.length > 0
    const tabs = $('nav')
    tabs.replaceChildren()
    for (const [group, name] of Object.entries(groups)) {
      const members = open.filter(item => item.group === group)
      if (!members.length) continue
      const tab = document.createElement('button')
      tab.textContent = name
      tab.dataset.group = group
      tab.classList.toggle('highlight', group === guiding)
      tab.classList.toggle('selected', group === selected)
      tab.classList.toggle('new', group !== selected && members.some(fresh))
      tab.onclick = () => {
        selected = group
        $('.scroll').scrollTop = 0
        if (guiding === group) closeGuide()
        else renderShop(true)
      }
      tabs.append(tab)
    }
    tabs.hidden = tabs.childElementCount <= 1
    $('#offers').replaceChildren()
    cards = []
    for (const item of open.filter(item => item.group === selected)) {
      const card = document.createElement('article')
      card.className = 'offer'
      const isNew = fresh(item)
      if (isNew) state.seen.push(item.id)
      card.innerHTML = `<div class="art"></div>
        <div><div class="label">${item.name} <span class="count"></span>${isNew ? '<em>NEW</em>' : ''}
        <button class="info" aria-label="${item.name} 설명">i</button></div>
        <div class="effect">${effect(item)}</div></div>
        <div class="price"><button class="purchase" data-buy="${item.id}"></button></div>`
      card.querySelector('.art').append(illustration(item.id))
      card.querySelector('.info').onclick = () => details(item.name, [item.description, effect(item)])
      const button = card.querySelector('.purchase')
      const prices = {}
      for (const key in item.cost) {
        const price = document.createElement('span')
        prices[key] = document.createElement('strong')
        const unit = document.createElement('small')
        unit.textContent = resources[key].unit
        price.append(icon(key, 18), prices[key], unit)
        button.before(price)
      }
      button.onclick = () => {
        sync()
        if (!buy(state, item)) {
          refresh()
          return
        }
        farm.render(state)
        if (!compact.matches && item.growth && state.owned[item.id] === 1) farm.focus(item.id)
        card.querySelector('em')?.remove()
        notify(item.name + (item.growth ? ' 구입 완료!' : ' 완료!'))
        save()
        refresh()
      }
      $('#offers').append(card)
      cards.push({ item, button, prices, count: card.querySelector('.count') })
    }
    $('#next').hidden = !upcoming
    if (upcoming) {
      const sameTab = upcoming.group === selected
      const tabName = groups[upcoming.group]
      $('#next').classList.toggle('other', !sameTab)
      $('#nextTitle').textContent = sameTab ? '다음 해금' : '전체 다음 해금'
      $('#nextTab').textContent = sameTab ? tabName + ' 탭' : tabName + ' 탭에서 공개'
      $('.locked').replaceChildren(illustration(upcoming.id))
      $('#hint').textContent = upcoming.hint
      $('#next progress').max = upcoming.goal
    }
    scroll.scrollTop = top
  }
  if (upcoming) {
    $('#next progress').value = state.revenue
    $('#next small').textContent = '누적 매출 ' + format(state.revenue) + ' / ' + format(upcoming.goal) + 'G · ' + groups[upcoming.group] + ' 탭'
  }
  for (const { item, button, prices, count } of cards) {
    const owned = state.owned[item.id]
    count.textContent = item.growth ? '× ' + owned : ''
    button.disabled = !canBuy(state, item)
    button.textContent = item.growth ? '구매' : owned ? '완료' : groups[item.group]
    const price = cost(state, item)
    for (const key in prices) {
      prices[key].textContent = exact(price[key])
      prices[key].parentElement.classList.toggle('long', prices[key].textContent.length > 11)
      prices[key].parentElement.hidden = !item.growth && owned
    }
  }
}

$('#toggle').onclick = () => panel(true)
$('#close').onclick = () => panel(false)
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || dialog.open) return
  if (guiding) closeGuide()
  else panel(false)
})
compact.onchange = () => panel(false)

$('#grow').onclick = () => {
  sync()
  grow(state)
  const pop = document.createElement('div')
  pop.className = 'harvest'
  pop.textContent = '+' + carrot.click
  $('#farm').append(pop)
  const shift = Math.random() * 100 - 50
  pop.animate([
    { transform: 'translate(-50%,30px)' },
    { transform: 'translate(' + shift + 'px,-48px)', opacity:0 }
  ], 680).onfinish = () => pop.remove()
  refresh()
}

let drag
canvas.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return
  canvas.setPointerCapture(event.pointerId)
  drag = { x:event.clientX, y:event.clientY, camera:farm.camera, moved:false }
}
canvas.onpointermove = event => {
  if (!drag || !event.isPrimary) return
  const dx = event.clientX - drag.x
  if (Math.hypot(dx, event.clientY - drag.y) > 6) drag.moved = true
  if (drag.moved) farm.drag(drag.camera, dx)
}
canvas.onpointercancel = () => { drag = null }
canvas.onpointerup = event => {
  if (!drag || !event.isPrimary) return
  const moved = drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6
  drag = null
  if (moved) return
  const rect = canvas.getBoundingClientRect()
  const character = farm.hit(event.clientX - rect.left, event.clientY - rect.top)
  if (!character) return
  sync()
  if (character.fever) {
    if (discover(state)) notify(speech(7))
  } else notify(speech(character.kind))
}
$('#west').onclick = () => farm.drag(farm.camera, 150 * canvas.clientWidth / canvas.width)
$('#east').onclick = () => farm.drag(farm.camera, -150 * canvas.clientWidth / canvas.width)

let previous = performance.now()
let receiptTimer
function sync() {
  const now = performance.now()
  const payout = advance(state, (now - previous) / 1000)
  previous = now
  if (payout && !document.hidden) {
    const receipt = $('#receipt')
    if (payout.sold > 0) {
      const soldText = payout.sold < 1 ? '1개 미만' : formatInt(payout.sold) + '개'
      const incomeText = payout.income < 1 ? '1G 미만' : '+' + formatInt(payout.income) + 'G'
      receipt.textContent = '당근 ' + soldText + ' 판매  ' + incomeText
      clearTimeout(receiptTimer)
      receiptTimer = setTimeout(() => receipt.textContent = '', 1600)
    }
    refresh()
  }
}

let previousNews = ''
function refresh() {
  const r = rates(state)
  $('#production').textContent = format(r.production) + '개/초'
  $('#sales').textContent = format(r.sales) + '개/초'
  $('#change').textContent = Math.ceil(saleInterval - state.cycle) + '초 뒤 · ' + format(nextSale(state, r)) + '개 예상'
  for (const key in balances) {
    const box = $('#' + key)
    box.hidden = (key === 'energy' && !state.owned.sun) || (key === 'research' && state.revenue < study.goal)
    const amount = box.querySelector('strong')
    const shown = formatInt(state[key])
    if (amount.textContent !== shown) amount.textContent = shown
  }
  const headline = allNews(state).at(-1).title
  if (headline !== previousNews) {
    for (const animation of $('#ticker span').getAnimations()) animation.cancel()
    $('#ticker span').textContent = headline
    const overflow = $('#ticker span').offsetWidth - $('#ticker').offsetWidth
    if (overflow > 0) $('#ticker span').animate([{ transform:'translateX(0)',offset:0.2 },
      { transform:'translateX(-' + overflow + 'px)',offset:0.85 }], { duration:10000, iterations:Infinity, direction:'alternate' })
    previousNews = headline
  }
  $('#bonus').hidden = state.until <= state.time
  $('#bonus').textContent = '판매 ×' + fever.income + ' · ' + Math.ceil(state.until - state.time) + '초'
  $('#west').hidden = farm.camera <= 0
  $('#east').hidden = farm.camera >= farm.limit
  $('#place').textContent = farm.camera > 360 ? '과학부 실습장' : farm.camera > 125 ? '학원 동문' : '학원 앞마당'
  renderShop()
}

window.addEventListener('resize', () => { previousNews = '' })
let lastFrame = -Infinity, lastUi = -Infinity
function frame(time) {
  if (time - lastFrame >= 1000 / 30 - 1) {
    sync()
    farm.render(state)
    lastFrame = time
    if (time - lastUi >= 120) {
      refresh()
      lastUi = time
    }
  }
  requestAnimationFrame(frame)
}

setInterval(() => { sync(); save() }, 5000)
document.addEventListener('visibilitychange', () => {
  sync()
  if (document.hidden) save()
  else refresh()
})
window.addEventListener('pagehide', () => { sync(); save() })
window.addEventListener('pageshow', event => {
  if (event.persisted) previous = performance.now()
})
requestAnimationFrame(frame)
