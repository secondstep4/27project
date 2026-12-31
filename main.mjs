import { items, groups, resources, carrot, menu, products, study, guides, rebirth, fever } from './data.mjs'
import { timeStory } from './rewind.mjs'
import { start, unlockedFarm, restore, salesByProduct, productPrice, productUnlockCost, effectiveCarrots, nextLockedProduct, canUnlockProduct, unlockProduct, researchRefund, multiverseBoost, multiverseStartGold, driftPreview, feverDuration, rollPatron, saveKey, advance, grow, buy, canBuy, cost, shopStock, harvestSize, rates,
  allNews, discover, feverMultiplier, forecast, pendingGuide, canRewind, staffed, needsPotion, activeUnits } from './game.mjs'
import { icon, field, building, workers, icons, block, roster, speech, feverSpeech, shopIcon, onArtReady } from './art.mjs'
import { scene } from './world.mjs'
import { format, formatInt, exact } from './numbers.mjs'

const $ = selector => document.querySelector(selector)
const canvas = $('#world')
const farm = scene(canvas)
const dialog = $('dialog')
const compact = matchMedia('(max-width:800px)')
const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const params = new URLSearchParams(location.search)
// 임시 전체 해금은 별도 탭 저장소를 쓴다. 배포 도메인에서는 숨기고 로컬/디버그(?debug=1)에서만 표시한다.
const testRun = params.get('test') === 'all'
const showDebugTools = ['localhost', '127.0.0.1', ''].includes(location.hostname) || params.get('debug') === '1'
let storage
let state = testRun ? unlockedFarm() : start()
let protectSave = false
try {
  storage = testRun ? sessionStorage : localStorage
  const saved = storage.getItem(saveKey)
  if (saved !== null) {
    try {
      state = restore(saved)
    } catch {
      // 이전 테스트/구버전 저장 형식과 충돌할 경우 경고 배너 없이 원본만 별도 백업하고 새 농장으로 시작한다.
      try { storage.setItem(saveKey + '-legacy-backup', saved) } catch {}
      state = testRun ? unlockedFarm() : start()
      state.feverSeed = Math.floor(Math.random() * 0x7fffffff) + 1
      try { storage.setItem(saveKey, JSON.stringify(state)) } catch {}
    }
  } else {
    state.feverSeed = Math.floor(Math.random() * 0x7fffffff) + 1
  }
} catch {
  // 브라우저 저장소 자체가 차단된 환경에서도 경고 배너 없이 플레이 가능하게 유지한다.
  protectSave = true
}

function warn() {
  $('#warning').hidden = true
}

function save() {
  if (protectSave || !storage) return
  try {
    storage.setItem(saveKey, JSON.stringify(state))
  } catch { /* 저장 공간 부족·차단 시 조용히 무시 */ }
}

// 임시 개발 도구. 테스트 모드에서 새로고침해도 설정과 실적을 이어서 본다.
function switchFarm(test) {
  sync()
  save()
  const url = new URL(location.href)
  if (test) {
    try {
      sessionStorage.setItem(saveKey, JSON.stringify(unlockedFarm()))
      sessionStorage.removeItem(saveKey + '-before-clock')
    } catch {
      warn('테스트 농장을 열려면 탭 저장 권한이 필요해요.')
      return
    }
    url.searchParams.set('test', 'all')
  } else {
    url.searchParams.delete('test')
  }
  location.replace(url)
}
$('#unlock').hidden = testRun || !showDebugTools
$('#returnFarm').hidden = !testRun
$('#unlock').onclick = () => switchFarm(true)
$('#returnFarm').onclick = () => switchFarm(false)
if (testRun) {
  document.title = '[전체 해금 테스트] ' + document.title
  $('.shop-title h2').append(' · 테스트')
}

const balances = { gold: '골드', stock: '당근 재고', energy: '에너지', research: '연구', popularity: '인기도' }

for (const slot of document.querySelectorAll('[data-icon]')) {
  const sizes = { grow: 36, toggle: 26, gold: 30, stock: 28, energy: 22, research: 26, popularity: 26 }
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
  $('#body').innerHTML = lines.map(line => line.startsWith('<details') ? line : '<p>' + line + '</p>').join('')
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

$('#firstSale').textContent = '당근은 ' + state.period + '초마다 팔려요(기본 1개/초). 먼저 아래 교내 가판대(' + catalog.stand.cost.gold + 'G)를 사면 수익이 4배로 뛰어요!'

function salesDetails() {
  const rows = salesByProduct(state)
  const total = rows.reduce((sum, row) => sum + row.sold, 0)
  return `<details class="sales-details">
    <summary>누적 판매 <strong>${exact(total)}${state.owned.menu ? '건' : '개'}</strong><span>세부사항</span></summary>
    <div class="sales-rows">${rows.map(row => `
      <div><span>${row.name}</span><span>${exact(row.sold)}${row.unit}</span><strong>${exact(row.revenue)}G</strong></div>
    `).join('')}</div>
  </details>`
}

$('#stats').onclick = () => {
  sync()
  const r = rates(state)
  const next = forecast(state, r)
  details('사업 통계', [
    ...Object.entries(balances).map(([key, name]) =>
      name + ' <b>' + exact(state[key]) + (resources[key]?.unit ?? '개') + '</b>'),
    '직접 재배 <b>' + harvestSize(state) + '개/회</b>',
    '당근 자동 생산 <b>' + format(r.production) + '개/초</b>',
    '공통 판매 한도 <b>' + format(r.sales) + '건/초</b>',
    '정산 주기 <b>' + state.period + '초</b>',
    '다음 정산 예상 판매 <b>' + format(next.sold) + '건</b>',
    '다음 정산 예상 수입 <b>' + format(next.income) + 'G</b>',
    '정산 후 당근 재고 <b>' + format(next.remaining) + '개</b>',
    '당근 단가 <b>' + format(r.price) + 'G</b>',
    '누적 매출 <b>' + exact(state.revenue) + 'G</b>',
    salesDetails(),
    '현재 회차 <b>' + (state.life === 0 ? '1회차 · 기존 농장' : state.life + '회차') + '</b>',
    ...(researchRefund(state) > 0 ? ['환생 시 일반 연구 포인트 환급 예정 <b>' + format(researchRefund(state)) + 'R</b>'] : []),
    ...((state.multiverse || state.owned.multiverse) ? [
      '다차원 해석 영구 각성 <b>Lv.' + (state.multiverse ?? 0) +
        (state.owned.multiverse > (state.multiverse ?? 0) ? ' → 다음 환생 Lv.' + state.owned.multiverse : '') +
        ' (×' + format(multiverseBoost(state.multiverse ?? 0)) + ')</b>'
    ] : []),
    ...((state.seenProducts?.length > 1) ? [
      '기억 속 특산 레시피 (1/5 할인) <b>' + state.seenProducts.length + ' / ' + products.length + '종</b>'
    ] : []),
    ...(state.life === 1 ? ['시설별 인력 한도 <b>' + rebirth.staff + '명</b>',
      '환생 가능 매출 <b>' + rebirth.goal + 'G</b>'] : []),
    ...(state.life >= 2 ? ['타키온의 분열물약 <b>' + (needsPotion(state) ? '구매 전' : state.life >= 3 ? '3회차+ 기본 계승' : '복제 해금') + '</b>'] : []),
    '누적 당근 생산 <b>' + exact(state.made) + '개</b>',
    ...(r.energy || r.demand ? [
      '발전량 / 필요 전력 <b>' + format(r.energy) + ' / ' + format(r.demand) + 'E/초</b>',
      '실제 에너지 증감 <b>' + signed(r.energyChange) + 'E/초</b>',
      '전력 사용 시설 가동률 <b>' + format(r.efficiency * 100) + '%</b>'
    ] : []),
    ...(r.research ? ['연구 진행 <b>' + r.research + 'R/초</b>'] : []),
    testRun ? '전체 해금 테스트 중입니다. 이 탭에만 저장됩니다. 상점에서 본편으로 돌아갈 수 있어요.' :
      '이 브라우저에 자동 저장됩니다. 페이지를 닫으면 생산과 판매가 멈춥니다.',
    '비영리 2차 창작 웹 팬게임입니다. 공식과 무관하며 공식 에셋을 사용하지 않습니다.'
  ])
  if (!protectSave) {
    const actions = document.createElement('div')
    actions.className = 'save-actions'
    if (state.life >= 2) {
      const snapshot = storage.getItem(saveKey + '-before-clock')
      if (snapshot) {
        const link = document.createElement('a')
        link.className = 'save-link'
        link.textContent = '가장 최근 시계 사용 직전 농장 내려받기'
        link.href = URL.createObjectURL(new Blob([snapshot], { type:'application/json' }))
        link.download = 'before-clock.json'
        dialog.addEventListener('close', () => URL.revokeObjectURL(link.href), { once:true })
        actions.append(link)
      }
    }
    const backup = document.createElement('a')
    backup.className = 'save-link'
    backup.textContent = '현재 저장 백업 내려받기'
    backup.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type:'application/json' }))
    backup.download = '27project-save.json'
    dialog.addEventListener('close', () => URL.revokeObjectURL(backup.href), { once:true })
    const reset = document.createElement('button')
    reset.type = 'button'
    reset.className = 'reset-save'
    reset.textContent = testRun ? '테스트 초기화 후 새로 시작' : '처음부터 다시 시작 (저장 초기화)'
    reset.onclick = () => {
      const prompt = testRun
        ? '테스트 농장을 비우고 본편 첫 화면으로 이동할까요?'
        : '저장된 모든 진행(회차·재화·시설·연구·특산품)을 지우고 완전 처음(1회차)부터 다시 시작할까요?'
      if (!confirm(prompt)) return
      protectSave = true
      try {
        storage.removeItem(saveKey)
        storage.removeItem(saveKey + '-before-clock')
      } catch { /* 저장소 접근 차단 시 무시 */ }
      if (testRun) {
        const url = new URL(location.href)
        url.searchParams.delete('test')
        location.replace(url)
      } else {
        location.reload()
      }
    }
    actions.append(backup, reset)
    $('#body').append(actions)
  }
  if (protectSave) {
    const backup = document.createElement('a')
    backup.textContent = '기존 저장 내려받기'
    try {
      backup.href = URL.createObjectURL(new Blob([storage.getItem(saveKey)]))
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
            storage.setItem(saveKey, JSON.stringify(restored))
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
    } else if (catalog[id].period || id === 'division' || catalog[id].levels) {
      const resource = Object.keys(cost(state, catalog[id]))[0]
      const symbol = id === 'gloves' ? icons.stock : icons[resource]
      c.imageSmoothingEnabled = false
      c.drawImage(symbol, 9, 9, 44, 44)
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

const displayName = item => state.owned[item.id] && item.afterName ? item.afterName : item.name

function descriptionFor(item) {
  const owned = state.owned[item.id]
  if (item.notes) return item.notes[owned]
  if (owned && item.after) return item.after
  if (item.id === 'division' && state.life >= 2) return '사용하면 밭과 가판대에 각 두 명이 더 합류해요. 다른 시설에서도 일꾼을 복제할 수 있어요.'
  return item.description
}

function effect(item) {
  if (item.id === 'rest' && !state.owned.rest) return '휴식 효율 극대화 · 완료 시 진실 공개'
  if (item.feverBoost) return '피버 빈도 ×' + format(item.feverBoost) + ' · 지속 +' + item.feverExtraDuration + '초 · 피버 판매 ×' + format(item.feverSalesFactor ?? fever.salesFactor)
  if (item.levels) {
    const level = state.owned[item.id]
    if (item.clickBonus) {
      const current = carrot.click + item.clickBonus * level
      const values = level === item.levels ? current : current + ' → ' + (current + item.clickBonus)
      return '직접 재배 ' + values + '개/회'
    }
    if (item.multiverseFactor) {
      const awake = state.multiverse ?? 0
      if (level === 0 && awake === 0) return '운석 충돌(환생) 시 영구 각성 · 단계당 연구·전 능력 ×2 · 시작 자금 지원'
      if (level > awake) return '각성 Lv.' + awake + ' (×' + format(multiverseBoost(awake)) + ') → 다음 환생 시 Lv.' + level + ' 영구 각성 (×' + format(multiverseBoost(level)) + ')'
      return '영구 각성 Lv.' + awake + ' · 연구·전 능력 ×' + format(multiverseBoost(awake)) + ' · 시작 자금 +' + format(multiverseStartGold(awake)) + 'G'
    }
    const curR = rates(state).research
    const nextR = level === item.levels ? curR : curR * (item.researchFactor ?? 1)
    return '연구 ' + (level === item.levels ? format(curR) : format(curR) + ' → ' + format(nextR)) +
      'R/초 (단계당 ×' + format(item.researchFactor) + ' · 에너지만 사용)'
  }
  if (item.period) return '정산 간격 ' + item.period + '초 · 판매 한도 유지'
  if (item.id === 'menu') return '별도 ‘특산’ 탭 · ‘인기도(★)’ 재화 해금'
  if (item.id === 'division') return state.life >= 2
    ? '시설별 복제 해금 · 밭과 가판대 각 4명 이상'
    : '시설별 복제 해금 · 표시 한도 20명'
  if (item.draw) {
    const output = item.production ? '생산 +' + format(item.production) : '판매 한도 +' + format(item.sales)
    return output + '/초 · 가동 시 −' + item.draw + 'E/초'
  }
  if (item.ornament) return '관람 전용 · 이사장과 대화'
  if (item.target) {
    const target = catalog[item.target].name
    if (item.requires) return target + ' 기본 능력 총 ×' + format(catalog[item.requires].factor * item.factor)
    return target + ' ×' + format(item.factor)
  }
  const parts = []
  if (item.priceFactor) parts.push('단가 ×' + format(item.priceFactor))
  if (item.productionFactor) parts.push('자동 생산 ×' + format(item.productionFactor))
  if (item.salesFactor) parts.push('판매 능력 ×' + format(item.salesFactor))
  if (item.energyFactor) parts.push('에너지 ×' + format(item.energyFactor))
  if (item.popularityFactor) parts.push('인기도 ×' + format(item.popularityFactor))
  if (item.researchFactor) parts.push('연구 속도 ×' + format(item.researchFactor))
  if (item.researchBonus) parts.push('연구 +' + format(item.researchBonus) + 'R/초')
  if (item.salesToProdPerUnit) parts.push('판매 시설 1개당 생산 +' + Math.round(item.salesToProdPerUnit * 100) + '%')
  if (item.menuShareBonus) parts.push('특산 주문 비중 30%→' + Math.round((menu.share + item.menuShareBonus) * 100) + '%')
  if (item.surplusProdScale) parts.push('잉여 전력 비례 생산 증폭')
  if (item.luckyChance) parts.push('정산 ' + Math.round(item.luckyChance * 100) + '% 대길(골드×' + item.luckyGoldFactor + '·인기×' + item.luckyPopFactor + ')')
  if (item.clickProdRatio) parts.push('클릭당 초당 생산 ' + Math.round(item.clickProdRatio * 100) + '% 추가 수확')
  if (item.buildDiscount) parts.push('모든 시설 건설비 −' + Math.round(item.buildDiscount * 100) + '%')
  if (item.prayerFreeChance) parts.push('정산 ' + Math.round(item.prayerFreeChance * 100) + '% 재고 보존·골드 ×' + item.prayerGoldFactor + ' 기적')
  if (item.prayerResearchChance) parts.push('정산 ' + Math.round(item.prayerResearchChance * 100) + '% 보너스 ' + item.prayerResearchSeconds + '초치 R 축복')
  if (item.freeCraftRatio) parts.push('특산 당근 재료 −' + Math.round((1 - item.freeCraftRatio) * 100) + '%')
  if (item.unitResearchBonus) parts.push('전체 시설 1개당 연구 +' + Math.round(item.unitResearchBonus * 100) + '%')
  if (item.goldPriceScale) parts.push('보유 골드 자릿수당 단가 +' + Math.round(item.goldPriceScale * 100) + '%')
  if (item.specialSynergyPerUnlock) parts.push('특산 해금당 전 능력 ×' + item.specialSynergyPerUnlock + ' 복리')
  if (parts.length) return parts.join(' · ')
  if (item.production) return '자동 생산 +' + format(item.production) + '/초'
  if (item.sales) return '판매 능력 +' + format(item.sales) + '/초'
  return '에너지 +' + format(item.energy) + '/초'
}

function panel(open) {
  $('#shop').classList.toggle('open', open)
  $('#toggle').setAttribute('aria-expanded', open)
  renderShop(true)
}

let selected = testRun && state.owned.menu ? 'special' : needsPotion(state) ? 'lab' : (!state.owned.stand && !state.owned.field && state.life === 1 ? 'sales' : 'farm')
const guide = $('#guide')
let guiding
function showGuide() {
  if (dialog.open || $('#end').open || document.hidden) return
  if (!guiding) {
    guiding = pendingGuide(state)
    if (!guiding) return
    $('#guide b').textContent = groups[guiding] + ' 탭에 살 수 있는 상품이 있어요!'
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

let lastProductsKey = ''
let productWidgets = []
let mysteryWidget = null
function renderProducts(force = false, shopRate = rates(state)) {
  const section = $('#products')
  section.hidden = selected !== 'special' || !state.owned.menu
  if (section.hidden) return
  const unlocked = products.filter(p => state.productSales[p.id].unlocked)
  const next = nextLockedProduct(state)
  const key = [state.life, unlocked.map(p => p.id).join(','), next?.id ?? 'done'].join('|')
  if (force || key !== lastProductsKey) {
    lastProductsKey = key
    const list = $('#productList')
    list.replaceChildren()
    productWidgets = []
    mysteryWidget = null
    for (const product of unlocked) {
      const row = document.createElement('div')
      row.className = 'product-row'
      const artBox = document.createElement('div')
      artBox.className = 'product-art'
      artBox.append(shopIcon(product.id))
      const info = document.createElement('div')
      info.className = 'product-info'
      info.innerHTML = `<small>${product.source}</small><strong>${product.name}</strong>
        <div class="product-meta"></div><p>${product.note}</p>`
      const meta = info.querySelector('.product-meta')
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', product.name + ' 판매')
      button.onclick = () => {
        sync()
        const record = state.productSales[product.id]
        record.active = !record.active
        renderProducts(false, rates(state))
        save()
        refresh()
      }
      row.append(artBox, info, button)
      list.append(row)
      productWidgets.push({ product, meta, button })
    }
    if (next) {
      const reqInfo = productUnlockCost(state, next)
      const row = document.createElement('div')
      row.className = 'product-row mystery' + (reqInfo.remembered ? ' remembered' : '')
      row.innerHTML = `<div class="product-art mystery-art" aria-hidden="true">${reqInfo.remembered ? '★' : '?'}</div>
        <div class="product-info">
          <small>${reqInfo.remembered ? '기억 속 레시피 · 1/5 할인' : '다음 미공개 신메뉴'}</small>
          <strong>${reqInfo.remembered ? next.name : '???'}</strong>
          <p>${next.hint}</p>
          <div class="product-progress"><span></span></div>
          <div class="product-req"></div>
        </div>`
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'unlock-product'
      button.onclick = () => {
        sync()
        if (!unlockProduct(state, next.id)) return
        const r = rates(state)
        notify('신메뉴 공개! ' + next.name + ' (당근 ' + effectiveCarrots(next, r) + '개 → ' + format(productPrice(next, r)) + 'G)')
        lastProductsKey = ''
        save()
        refresh()
        renderProducts(true, r)
      }
      row.append(button)
      list.append(row)
      mysteryWidget = {
        product: next,
        bar: row.querySelector('.product-progress span'),
        req: row.querySelector('.product-req'),
        button
      }
    }
  }
  const activeCount = unlocked.filter(p => state.productSales[p.id].active).length
  const pop = state.popularity ?? 0
  $('#productCount').textContent = '★ ' + format(pop) + ' · ' + unlocked.length + '/' + products.length + '종'
  const sharePct = Math.round((shopRate.menuShare ?? menu.share) * 100)
  $('#productHelp').textContent = activeCount
    ? '보유 당근을 재료로 써서 판매 한도의 ' + sharePct + '%만큼 특산 주문을 출하해요. 판매할수록 인기도(★)가 쌓여 다음 신메뉴가 열립니다.'
    : '특산 주문을 쉬고 있어요. 지금은 생당근만 판매합니다.'
  for (const { product, meta, button } of productWidgets) {
    const rec = state.productSales[product.id]
    const price = productPrice(product, shopRate)
    const needCarrots = effectiveCarrots(product, shopRate)
    const popPer = product.pop * (shopRate.popularityFactor ?? 1)
    meta.textContent = '당근 ' + format(needCarrots) + '개 → ' + format(price) + 'G · 인기 +' + format(popPer) + ' · ' + format(rec.sold) + product.unit
    button.setAttribute('aria-pressed', String(rec.active))
    button.textContent = rec.active ? '판매 중' : '휴업'
    button.title = product.name + (rec.active ? ' 판매 중지' : ' 판매 시작')
  }
  if (mysteryWidget) {
    const { product, bar, req, button } = mysteryWidget
    const { needPop, research, remembered } = productUnlockCost(state, product)
    const ratio = needPop > 0 ? Math.min(1, pop / needPop) : 1
    bar.style.transform = 'scaleX(' + ratio + ')'
    const readyPop = pop >= needPop
    req.textContent = '필요 인기도 ★ ' + format(Math.min(pop, needPop)) + ' / ' + format(needPop) + (readyPop ? ' ✓' : '') + (remembered ? ' (1/5)' : '')
    button.disabled = !canUnlockProduct(state, product.id)
    button.textContent = (remembered ? '레시피 재현 · ' : '신메뉴 공개 · ') + format(research) + 'R'
  }
}

let lastShop = ''
let cards = []
function renderShop(force = false, shopRate = rates(state)) {
  showGuide()
  const stock = shopStock(state)
  if (selected === 'special' && !state.owned.menu) selected = 'sales'
  const { offers, preview } = stock[selected]
  const open = Object.values(stock).flatMap(tab => tab.offers)
  const viewing = !compact.matches || $('#shop').classList.contains('open')
  const fresh = item => !state.seen.includes(item.id) && !state.owned[item.id]
  const nextSpecial = nextLockedProduct(state)
  const specialReady = Boolean(nextSpecial && canUnlockProduct(state, nextSpecial.id))
  $('#toggle').classList.toggle('new', open.some(fresh) || specialReady)
  $('#toggle').classList.toggle('highlight', Boolean(guiding) || needsPotion(state))
  if (!viewing) return
  const key = [selected, guiding, state.owned.division, state.owned.menu, state.owned.rest, specialReady, preview?.id, ...open.map(item => item.id)].join('|')
  if (force || key !== lastShop) {
    const scroll = $('.scroll')
    const top = scroll.scrollTop
    lastShop = key
    $('#starter').hidden = selected !== 'sales' || state.owned.stand > 0 || state.life >= 2
    $('#potionGuide').hidden = !needsPotion(state) || selected !== 'lab'
    $('#labGuide').hidden = selected !== 'lab' || needsPotion(state)
    $('#labGuide').textContent = state.life === 1
      ? '시설 연구는 골드로 진행합니다. 연구 포인트와 밈 연구는 환생 후 열립니다.'
      : state.life === 0 && !state.owned.division
        ? '기존 농장은 누적 매출 ' + study.goal + 'G부터 연구량을 모아 분열물약을 10R에 구입할 수 있어요.'
        : '연구 포인트(R)는 아주 천천히 모이지만 환생하면 전부 돌려받아요. 모은 R로 초반부터 폭발적으로 빌드업해 보세요.'
    const tabs = $('nav')
    tabs.replaceChildren()
    for (const [group, name] of Object.entries(groups)) {
      if (group === 'special' && !state.owned.menu) continue
      const members = stock[group].offers
      const tab = document.createElement('button')
      tab.textContent = name
      tab.dataset.group = group
      tab.classList.toggle('highlight', group === guiding || (group === 'lab' && needsPotion(state)))
      tab.classList.toggle('selected', group === selected)
      tab.setAttribute('aria-pressed', String(group === selected))
      tab.classList.toggle('new', group !== selected && (group === 'special' ? specialReady : members.some(fresh)))
      tab.onclick = () => {
        selected = group
        $('.scroll').scrollTop = 0
        if (guiding === group) closeGuide()
        else renderShop(true)
      }
      tabs.append(tab)
    }
    tabs.hidden = tabs.childElementCount <= 1
    renderProducts(force, shopRate)
    $('#offers').replaceChildren()
    cards = []
    $('#emptyTab').hidden = selected === 'special' || Boolean(offers.length || preview)
    $('#emptyTab').textContent = '이 분야의 상품을 모두 확인했어요.'
    // 새로 살 수 있는 상품을 완료한 연구보다 위에 둔다.
    if (selected === 'lab') {
      const priority = item => {
        if (state.owned[item.id] >= (item.levels ?? 1)) return 3
        if (item.id === 'division') return 0
        return item.levels ? 1 : 2
      }
      offers.sort((a,b) => priority(a) - priority(b))
    }
    if (preview) {
      const firstComplete = offers.findIndex(item => !item.growth && state.owned[item.id] >= (item.levels ?? 1))
      offers.splice(firstComplete < 0 ? offers.length : firstComplete, 0, preview)
    }
    for (const item of offers) {
      const card = document.createElement('article')
      card.className = 'offer'
      const locked = item === preview
      card.classList.toggle('preview', locked)
      if (locked) card.setAttribute('aria-label', '다음 상품 · ' + displayName(item))
      const isNew = !locked && fresh(item)
      if (isNew) state.seen.push(item.id)
      const shownName = displayName(item)
      card.innerHTML = `<div class="art"></div>
        <div><div class="label">${shownName} <span class="count"></span>${isNew ? '<em>NEW</em>' : ''}
        <button class="info" aria-label="${shownName} 설명">i</button></div>
        <div class="effect">${effect(item)}</div></div>
        <div class="price"><button class="purchase" data-buy="${item.id}"></button></div>`
      const potion = item.id === 'division' && state.life >= 2
      const flavor = document.createElement('p')
      if (state.life === 1 && rebirth.development[item.id]) {
        card.querySelector('.effect').prepend('개발비 급등 · ')
      }
      flavor.className = item.notes ? 'labNote' : 'flavor'
      flavor.textContent = descriptionFor(item)
      if (locked) {
        const condition = document.createElement('p')
        condition.className = 'condition'
        card.append(condition)
      }
      card.append(flavor)
      card.querySelector('.art').append(illustration(item.id))
      card.querySelector('.info').onclick = () => {
        const lines = [descriptionFor(item)]
        if (item.notes || state.owned[item.id]) lines.push(item.description)
        details(displayName(item), [...lines, effect(item)])
      }
      const button = card.querySelector('.purchase')
      const prices = {}
      for (const key in cost(state, item)) {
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
        flavor.textContent = descriptionFor(item)
        farm.render(state)
        const firstSite = state.owned[item.id] === 1 && (item.growth || item.ornament)
        if (firstSite && (!compact.matches || item.ornament)) {
          farm.focus(item.id)
        }
        card.querySelector('em')?.remove()
        if (item.id === 'menu') {
          selected = 'special'
          $('#products').open = true
          scroll.scrollTop = 0
          notify('새 ‘특산’ 탭과 ‘인기도(★)’가 열렸어요! 첫 메뉴 돈까스를 확인해 보세요.')
        } else if (item.id === 'rest') {
          notify('히시 미라클의 수력발전 — 속였겠다아아! (에너지 ×50 · 잉여 전력 비례 생산 폭증!)')
        } else if (item.id === 'saint_prayer') {
          notify('빅토리아 파사의 성녀의 기도 — 이게 된다고?! (생산 ×20 · 12% 공짜 출하 ×5 기적!)')
        } else if (item.id === 'red_desire') {
          notify('레드 디자이어의 성녀의 기도 — 아니, 진짜 이게 또 된다고?! (판매 ×20 · 12% 보너스 R 축복!)')
        } else if (item.id === 'machan_doll') {
          notify('마짱을 잊지 말아주세요 · 피버 빈도 ×2 · 지속 +10초 · 판매 ×15!')
        } else if (potion) {
          farm.focus('field')
          panel(false)
          notify('타키온의 분열물약 · 밭과 가판대에 복제 일꾼이 합류합니다!')
        } else if (item.id === 'multiverse') {
          notify('다차원 해석 Lv.' + state.owned.multiverse + ' 기록 완료 · 다음 환생(운석) 시 영구 각성!')
        } else if (item.levels) {
          notify(displayName(item) + ' Lv.' + state.owned[item.id] + ' · ' + (item.clickBonus
            ? '직접 재배 +' + harvestSize(state) + '개' : '연구 ' + format(rates(state).research) + 'R/초'))
        } else notify(displayName(item) + (item.growth ? ' 구입 완료!' : ' 완료!'))
        save()
        refresh()
      }
      $('#offers').append(card)
      cards.push({ item, button, prices, count: card.querySelector('.count') })
    }
    scroll.scrollTop = top
  }
  for (const { item, button, prices, count } of cards) {
    const owned = state.owned[item.id]
    const full = staffed(state, item)
    const complete = !item.growth && owned >= (item.levels ?? 1)
    const limited = state.life === 1 || needsPotion(state)
    count.textContent = item.growth ? (limited ? activeUnits(state, item.id) + '/' + rebirth.staff + '명' : '× ' + owned) : ''
    const card = button.closest('.offer')
    card.classList.toggle('full', full)
    if (item.levels) {
      count.textContent = 'Lv.' + owned + ' / ' + item.levels
      card.querySelector('.effect').textContent = effect(item)
      if (item.notes) card.querySelector('.labNote').textContent = descriptionFor(item)
    }
    button.disabled = !canBuy(state, item)
    const action = item.group === 'lab' && !item.ornament ? '연구' : '구매'
    if (item.levels) button.textContent = complete ? '최고 단계' : item.cost.energy ? '투자' : '레벨업'
    else if (full) button.textContent = needsPotion(state) ? '물약 필요' : '인력 한계'
    else if (item.id === 'division' && state.life >= 2) button.textContent = owned ? '사용 완료' : '구매·사용'
    else button.textContent = complete ? '완료' : action
    if (item.draw) {
      const note = button.closest('.offer').querySelector('.effect')
      const development = state.life === 1 && rebirth.development[item.id] ? '개발비 급등 · ' : ''
      note.textContent = development + effect(item) + (owned && shopRate.shortage
        ? ' · 전력 부족, 효율 ' + formatInt(shopRate.efficiency * 100) + '%' : '')
    }
    const price = cost(state, item)
    if (item === preview) {
      count.textContent = '다음 상품'
      const target = [item.requires, item.target].find(id => id && !state.owned[id])
      const missing = Object.entries(price).filter(([key, amount]) => state[key] < amount)
      const shortage = missing.map(([key, amount]) =>
        formatInt(Math.ceil(amount - state[key])) + resources[key].unit).join(' · ')
      card.querySelector('.condition').textContent = target
        ? catalog[target].name + ' 보유 필요' + (shortage ? ' · ' + shortage + ' 부족' : '')
        : '첫 구매까지 ' + shortage + ' 부족'
    }
    for (const key in prices) {
      prices[key].textContent = exact(price[key])
      prices[key].parentElement.classList.toggle('long', prices[key].textContent.length > 11)
      prices[key].parentElement.hidden = complete
    }
  }
  renderProducts(false, shopRate)
}

$('#toggle').onclick = () => panel(true)
$('#close').onclick = () => panel(false)
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || dialog.open || $('#end').open) return
  if (guiding) closeGuide()
  else panel(false)
})
compact.onchange = () => panel(false)

$('#grow').onclick = () => {
  sync()
  const harvested = grow(state)
  const pop = document.createElement('div')
  pop.className = 'harvest'
  pop.textContent = '+' + format(harvested)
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
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, camera:farm.camera, moved:false }
}
canvas.onpointermove = event => {
  if (!drag || drag.id !== event.pointerId) return
  const dx = event.clientX - drag.x
  if (Math.hypot(dx, event.clientY - drag.y) > 6) drag.moved = true
  if (drag.moved) farm.drag(drag.camera, dx)
}
canvas.onpointercancel = canvas.onlostpointercapture = event => {
  if (drag?.id === event.pointerId) drag = null
}
canvas.onpointerup = event => {
  if (!drag || drag.id !== event.pointerId) return
  const moved = drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6
  drag = null
  if (moved) return
  const rect = canvas.getBoundingClientRect()
  const character = farm.hit(event.clientX - rect.left, event.clientY - rect.top)
  if (!character) return
  sync()
  if (character.fever) {
    if (discover(state, character.fever)) {
      farm.vanish(character)
      const stage = character.stage ?? 'early'
      const tag = stage === 'early' ? '반짝 피버' : stage === 'mid' ? '피버 발동' : '간발의 차! 아득한 여운'
      notify(feverSpeech(character.fever, stage) + ' · ' + tag + ' ' + feverDuration(state) + '초')
      refresh()
      save()
    }
  } else {
    if (character.site === 'monument') character.fanUntil = state.time + 2
    notify(character.encounter?.line ?? speech(character.kind))
  }
}
$('#home').onclick = () => farm.focus('field')
$('#west').onclick = () => farm.drag(farm.camera, 150 * canvas.clientWidth / canvas.width)
$('#east').onclick = () => farm.drag(farm.camera, -150 * canvas.clientWidth / canvas.width)

let previous = performance.now()
// 다른 탭에서 시계를 썼다면 이 탭의 자동 저장이 새 진행을 덮지 않도록 중단한다.
window.addEventListener('storage', event => {
  if (event.storageArea !== storage || event.key !== saveKey || !event.newValue || protectSave) return
  try {
    const incoming = JSON.parse(event.newValue)
    if ((incoming.life ?? 0) === state.life && (incoming.dream ?? 0) === state.dream &&
        !(needsPotion(state) && incoming.owned.division && 'divisionAt' in incoming)) return
    protectSave = true
    warn('다른 탭에서 시간이 바뀌었어요. 새로고침하면 저장된 회차로 돌아갑니다.')
  } catch {
    protectSave = true
    warn('다른 탭의 저장이 손상되어 이 탭의 자동 저장을 중지했어요.')
  }
})
const patronModal = $('#patronModal')
$('#patronOk').onclick = () => patronModal.close()
patronModal.addEventListener('click', event => {
  if (event.target !== patronModal) return
  const rect = patronModal.getBoundingClientRect()
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) patronModal.close()
})

function showPatronPopup(gift) {
  $('#patronTag').textContent = gift.product ? '화제의 특산 · ' + gift.product.name : '깜짝 방문'
  $('#patronTitle').textContent = gift.patron.title
  const sceneBox = $('#patronScene')
  sceneBox.textContent = gift.product?.scene ?? ''
  sceneBox.hidden = !gift.product?.scene
  $('#patronWho').textContent = gift.patron.name
  $('#patronLine').textContent = gift.patron.line
  const pills = []
  if (gift.gold > 0) pills.push('<span>골드 <b>+' + format(gift.gold) + 'G</b></span>')
  if (gift.research > 0) pills.push('<span class="r">연구 포인트 <b>+' + format(gift.research) + 'R</b></span>')
  if (gift.popularity > 0) pills.push('<span class="p">인기도 <b>+' + format(gift.popularity) + '★</b></span>')
  $('#patronGift').innerHTML = pills.join('')
  patronModal.showModal()
}

let patronTick = 0
const receipt = $('#receipt')
function sync() {
  const now = performance.now()
  if ($('#end').open || state.dream) {
    previous = now
    return
  }
  const dt = (now - previous) / 1000
  const payout = advance(state, dt)
  previous = now
  // 출하 연구로 주기가 바뀌어도 다음 정산 전에는 메시지가 비는 구간을 둔다.
  const showReceipt = !document.hidden && state.cycle < Math.min(1.6, state.period * 0.7)
  if ((payout || !showReceipt) && receipt.textContent) {
    receipt.textContent = ''
    receipt.classList.remove('lucky')
  }
  if (payout?.sold > 0 && showReceipt) {
    const unit = state.owned.menu ? '건' : '개'
    const soldText = payout.sold < 1 ? '1' + unit + ' 미만' : formatInt(payout.sold) + unit
    const incomeText = payout.income < 1 ? '1G 미만' : '+' + formatInt(payout.income) + 'G'
    const badges = []
    if (payout.lucky) badges.push('★대길!')
    if (payout.freeMiracle) badges.push('✦성녀의 기적!')
    if (payout.researchBlessing) badges.push('✦+' + format(payout.researchBlessing) + 'R')
    const prefix = badges.length ? badges.join(' ') + ' ' : (state.owned.menu ? '' : '당근 ')
    receipt.classList.toggle('lucky', badges.length > 0)
    receipt.textContent = prefix + soldText + ' 판매  ' + incomeText
  }
  // 인기도 기반 숨은 깜짝 후원자 체크 (다른 모달이 열려 있지 않을 때만 팝업)
  patronTick += dt
  if (patronTick >= 1) {
    const step = patronTick
    patronTick = 0
    if (!document.hidden && !dialog.open && !patronModal.open && !$('#end').open) {
      const gift = rollPatron(state, step)
      if (gift) {
        save()
        refresh()
        showPatronPopup(gift)
      }
    }
  }
  if (payout && !document.hidden) refresh()
}

function signed(value) {
  if (Math.abs(value) < 1e-8) return '0'
  return (value < 0 ? '−' : '+') + format(Math.abs(value), 3)
}

const saleBar = $('.sale-track span')
function showWallet(r, next) {
  const seconds = Math.ceil(next.left * 10) / 10
  const countdown = $('#countdown')
  const label = seconds.toFixed(1) + '초'
  if (countdown.textContent !== label) countdown.textContent = label
  saleBar.style.transform = 'scaleX(' + state.cycle / state.period + ')'
  const values = { gold:next.income / state.period, stock:next.stockRate,
    energy:r.energyChange, research:r.research, popularity:next.popRate }
  for (const [id, value] of Object.entries(values)) {
    const box = $('#' + id)
    const delta = box.querySelector('.delta')
    const shortage = id === 'energy' && r.shortage
    const estimate = id === 'gold' ? '예상 수입' : id === 'stock' ? '재고 증감' : balances[id] + ' 증감'
    const shown = shortage
      ? '부족 ' + formatInt(r.efficiency * 100) + '%'
      : signed(value) + '/초'
    box.classList.toggle('shortage', shortage)
    if (id === 'energy' && shortage) {
      box.title = '전력 부족 · 비축량 소진 · 전력 사용 시설 가동률 ' + formatInt(r.efficiency * 100) + '%'
    } else if (id === 'energy') {
      box.title = '초당 발전 ' + format(r.energy) + 'E · 필요 ' + format(r.demand) + 'E'
    }
    if (shown !== delta.textContent) {
      delta.textContent = shown
      delta.setAttribute('aria-label', estimate + ' ' + shown)
      delta.dataset.tone = shortage ? 'shortage' : value < 0 ? 'minus' : 'plus'
    }
  }
}

let clockAnnounced = false
let previousNews = ''
function refresh() {
  const r = rates(state)
  const next = forecast(state, r)
  showWallet(r, next)
  for (const key in balances) {
    const box = $('#' + key)
    box.hidden = (key === 'energy' && !r.energy && !r.demand && !state.energy) ||
      (key === 'research' && !r.research && !state.research) ||
      (key === 'popularity' && !state.owned.menu && !state.popularity)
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
  const active = state.until > state.time
  $('#bonus').hidden = !active
  if (active) $('#bonus').textContent = '재배 +' + fever.extraClick + ' · 판매 속도 ×' + feverMultiplier(state) + ' · ' + Math.ceil(state.until - state.time) + '초'
  $('#grow').classList.toggle('fever', active)
  $('#growAmount').textContent = '+' + format(harvestSize(state, r))
  $('#home').hidden = farm.camera <= 0
  $('#west').hidden = farm.camera <= 0
  $('#east').hidden = farm.camera >= farm.limit
  $('#place').textContent = farm.place
  const lifeLabel = (testRun ? '테스트 ' : '') + Math.max(1, state.life) + '회차'
  if ($('#lifeBadge').textContent !== lifeLabel) $('#lifeBadge').textContent = lifeLabel
  const ready = canRewind(state)
  if (ready && state.life < 2 && !clockAnnounced && !protectSave) {
    clockAnnounced = true
    notify('누적 매출 ' + rebirth.goal + 'G · 화면 아래에 환생 버튼이 나타났습니다.')
  }
  $('#staffing').hidden = state.life !== 1 || !state.owned.bike && !staffed(state, catalog.field) && !staffed(state, catalog.stand)
  $('#potionGuide span').textContent = '보유 ' + formatInt(state.gold) + 'G  /  가격 ' + rebirth.potionGold + 'G'
  $('#signal').disabled = !ready || protectSave
  $('#signal').title = '해금 기준은 지출 전 누적 매출입니다. 환생은 직접 선택할 수 있습니다.'
  $('#signal').classList.toggle('ready', ready)
  $('#signal').textContent = ready ? '환생' : '누적 매출 ' + formatInt(state.revenue) + ' / ' + rebirth.goal + 'G'
  $('#rewind').hidden = !ready
  $('#rewind').classList.toggle('ready', ready)
  $('#rewind').disabled = protectSave
  renderShop(false, r)
}

window.addEventListener('resize', () => { previousNews = '' })
let lastFrame = -Infinity, lastUi = -Infinity
function frame(time) {
  if (!$('#end').open && time - lastFrame >= 1000 / 30 - 1) {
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

let lastDrifts = []
const lastDay = timeStory({
  read: () => state,
  commit(next, backup) {
    if (protectSave) return false
    lastDrifts = driftPreview(state)
    try {
      if (backup) storage.setItem(saveKey + '-before-clock', JSON.stringify(state))
      storage.setItem(saveKey, JSON.stringify(next))
    } catch {
      return false
    }
    state = next
    return true
  },
  resume(committed) {
    previous = performance.now()
    if (committed) {
      $('#productList').replaceChildren()
      selected = 'lab'
      guiding = undefined
      guide.hidden = true
      lastShop = ''
      previousNews = ''
      $('#message').textContent = ''
      $('.scroll').scrollTop = 0
      receipt.textContent = ''
      farm.render(state)
      farm.focus('field')
      panel(true)
      if (lastDrifts.length) {
        notify('차원 균열에서 ' + lastDrifts.map(d => d.item.name + ' ×' + d.count).join(', ') + ' 건물이 날아왔어요!')
      }
    }
    refresh()
  }
})
function openRewind() {
  sync()
  lastDay.offer()
}
$('#rewind').onclick = $('#signal').onclick = openRewind
if (testRun || needsPotion(state)) panel(true)
requestAnimationFrame(frame)
