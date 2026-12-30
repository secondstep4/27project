import { items, carrot, study, fever, news, eventNews, resources, saleInterval, guides } from './data.mjs'

export function start() {
  return {
    version: 1, time: 0, stock: 0, gold: 0, energy: 0, research: 0,
    revenue: 0, made: 0, sold: 0, until: 0, seen: [],
    cycle: 0, capacity: 0, introduced: [], newsLog: [],
    owned: Object.fromEntries(items.map(item => [item.id, 0]))
  }
}

export function grow(state) {
  state.stock += carrot.click
  state.made += carrot.click
}

export function cost(state, item) {
  const result = { ...item.cost }
  if (item.growth) result.gold = Math.ceil(result.gold * item.growth ** state.owned[item.id])
  return result
}

export function available(state, item) {
  return state.revenue >= item.goal && (!item.target || state.owned[item.target] > 0)
}

export function pendingGuide(state) {
  return items.find(item => guides[item.group] && !state.introduced.includes(item.group) &&
    available(state, item))?.group
}

export function canBuy(state, item) {
  return available(state, item) && (item.growth || !state.owned[item.id]) &&
    Object.entries(cost(state, item)).every(([key, amount]) => Number.isFinite(amount) && state[key] >= amount)
}

export function syncNews(state) {
  state.newsLog ??= []
  const rate = rates(state)
  for (const entry of eventNews) {
    if (!state.newsLog.includes(entry.id) && entry.when(state, rate)) state.newsLog.push(entry.id)
  }
}

export function buy(state, item) {
  if (!canBuy(state, item)) return false
  for (const [key, amount] of Object.entries(cost(state, item))) state[key] -= amount
  state.owned[item.id]++
  syncNews(state)
  return true
}

export function rates(state, settling = false) {
  let productionFactor = 1
  let salesFactor = 1
  let energyFactor = 1
  let researchBonus = 0
  const result = {
    production: 0, sales: carrot.sales, energy: 0,
    research: state.revenue >= study.goal ? study.rate : 0,
    // 발동 직전 정산은 이미 끝났다. 종료와 동시에 마감되는 마지막 회차까지 포함한다.
    price: carrot.price * (state.until > state.time || (settling && state.until === state.time && state.until > 0) ? fever.income : 1)
  }
  for (const item of items) {
    if (!state.owned[item.id]) continue
    if (item.priceFactor) result.price *= item.priceFactor
    if (item.productionFactor) productionFactor *= item.productionFactor
    if (item.salesFactor) salesFactor *= item.salesFactor
    if (item.energyFactor) energyFactor *= item.energyFactor
    if (item.researchBonus) researchBonus += item.researchBonus
    if (!item.growth) continue
    // 대상 시설에 적용되는 모든 강화를 곱연산으로 합산한다 (v0.2 다중 강화 호환).
    const multiplier = items.reduce((acc, other) =>
      other.target === item.id && state.owned[other.id] ? acc * other.factor : acc, 1)
    const count = state.owned[item.id] * multiplier
    for (const key of ['production', 'sales', 'energy']) result[key] += (item[key] ?? 0) * count
  }
  result.production *= productionFactor
  result.sales *= salesFactor
  result.energy *= energyFactor
  if (state.revenue >= study.goal) result.research += researchBonus
  return result
}

export function visitor(state) {
  return state.time >= fever.start && (state.time - fever.start) % fever.interval < fever.window &&
    state.until <= state.time
}

export function discover(state) {
  if (!visitor(state)) return false
  state.until = state.time + fever.duration
  return true
}

// 짧은 프레임을 더하며 생긴 미세한 오차로 정수 구매가 한 프레임 늦어지지 않게 한다.
function snap(value) {
  const nearest = Math.round(value)
  return Math.abs(value - nearest) < 1e-10 ? nearest : value
}

export function nextSale(state, rate = rates(state)) {
  const left = saleInterval - state.cycle
  return Math.min(state.stock + rate.production * left, state.capacity + rate.sales * left)
}

export function advance(state, seconds, onSale) {
  if (!Number.isFinite(seconds) || seconds <= 0) return
  let payout
  // 백그라운드에서 여러 정산을 지나도 각 경계의 재고와 단가를 사용한다.
  while (seconds > 0) {
    const dt = Math.min(seconds, saleInterval - state.cycle)
    const rate = rates(state)
    const made = rate.production * dt
    state.made += made
    state.stock = snap(state.stock + made)
    state.energy = snap(state.energy + rate.energy * dt)
    state.research = snap(state.research + rate.research * dt)
    state.capacity = snap(state.capacity + rate.sales * dt)
    state.cycle = snap(state.cycle + dt)
    state.time = snap(state.time + dt)
    seconds -= dt
    if (state.cycle < saleInterval) break

    const sold = Math.min(state.stock, state.capacity)
    const income = sold * rates(state, true).price
    // 긴 업데이트의 정산을 한 번의 표시로 합친다. 저장에는 경제 상태만 남긴다.
    payout ??= { sold: 0, income: 0 }
    payout.sold += sold
    payout.income += income
    state.stock = snap(state.stock - sold)
    state.sold += sold
    state.gold = snap(state.gold + income)
    state.revenue = snap(state.revenue + income)
    state.cycle = 0
    state.capacity = 0
    // 저장된 누적 플레이 초를 해당 진행 안에서 정산 경계의 고유 키로 쓴다.
    onSale?.({ round: state.time, sold, income })
  }
  return payout
}

export function headlines(state) {
  return news.filter(entry => entry.goal <= state.revenue)
}

export function allNews(state) {
  const triggered = (state.newsLog ?? [])
    .map(id => eventNews.find(entry => entry.id === id))
    .filter(Boolean)
  return [...headlines(state), ...triggered]
}

export const saveKey = '27project-v01'

export function restore(raw) {
  if (raw === null) return start()
  const state = JSON.parse(raw)
  // v0.1은 저장 시점까지 연속 판매를 마쳤으므로 새 주기에서 시작한다.
  if (!('cycle' in state) && !('capacity' in state)) {
    state.cycle = 0
    state.capacity = 0
    state.introduced = [...new Set(items.filter(item => available(state, item)).map(item => item.group))]
  }
  // v0.1.1 이전 저장에 newsLog가 없거나 신규 연구 ID가 누락돼 있으면 기본값으로 호환 복원한다.
  if (!('newsLog' in state)) state.newsLog = []
  if (!state.owned || typeof state.owned !== 'object' || Array.isArray(state.owned)) throw Error('저장 형식 오류')
  for (const item of items) {
    if (!(item.id in state.owned)) state.owned[item.id] = 0
  }
  const valid = n => Number.isFinite(n) && n >= 0
  const known = id => items.some(item => item.id === id)
  const knownNews = id => eventNews.some(entry => entry.id === id)
  if (state.version !== 1 || state.cycle >= saleInterval || !Object.keys(start()).every(key =>
    ['seen', 'owned', 'introduced', 'newsLog'].includes(key) || valid(state[key])) ||
    !Array.isArray(state.introduced) || !state.introduced.every(group => items.some(item => item.group === group)) ||
    !Array.isArray(state.seen) || !state.seen.every(known) ||
    !Array.isArray(state.newsLog) || !state.newsLog.every(knownNews) ||
    !Object.keys(state.owned).every(known) ||
    !items.every(item => Number.isSafeInteger(state.owned[item.id]) && valid(state.owned[item.id]) &&
      (item.growth || state.owned[item.id] <= 1)) ||
    !Object.keys(resources).every(key => valid(state[key]))) throw Error('저장 형식 오류')
  return state
}
