import { items, groups, carrot, menu, products, patrons, study, fever, news, eventNews, resources, saleInterval, lowPowerFloor, guides, rebirth } from './data.mjs'

const itemMap = Object.fromEntries(items.map(item => [item.id, item]))

function newProductSales() {
  return Object.fromEntries(products.map(({ id }) => [id, { unlocked: false, active: false, sold: 0, revenue: 0 }]))
}

export function start() {
  return {
    life: 1, dream: 0, divisionAt: 0, multiverse: 0, drifted: 0,
    version: 1, time: 0, stock: 0, gold: 0, energy: 0, research: 0, spentResearch: 0,
    revenue: 0, made: 0, sold: 0, until: 0, feverSeed: 0, mcqueenAt: 0, kitchenSince: 0, patronAt: 0, seen: [], seenProducts: [],
    period: saleInterval, cycle: 0, capacity: 0, introduced: [], newsLog: [],
    menuQuota: 0, mealsSold: 0, mealRevenue: 0, popularity: 0,
    productSales: newProductSales(),
    owned: Object.fromEntries(items.map(item => [item.id, 0]))
  }
}

// life 0은 회차 도입 전에 저장된 진행이다.
// 2회차만 타키온의 분열물약을 직접 구매하고, 3회차부터는 기본 계승된다.
export function needsPotion(state) {
  return state.life === 2 && !state.owned.division
}

export function multiverseStartGold(level) {
  return level > 0 ? Math.round(500 * 5 ** (level - 1)) : 0
}

export function multiverseBoost(level) {
  const factor = itemMap.multiverse?.multiverseFactor ?? 2
  return level > 0 ? factor ** level : 1
}

// 3회차 이상 환생 시 이전 지구에 지어 둔 상위 시설 중 일부가 다른 차원에서 그대로 날아온다.
// 기본 1종, 다차원 해석 각성 레벨 2당 +1종(최대 5종), 각 시설은 보유 수의 25%(최소 1동, 최대 2+각성Lv동).
export function driftPreview(state) {
  const nextLife = Math.max(1, state.life) + 1
  if (nextLife < 3) return []
  const awakened = Math.max(state.multiverse ?? 0, state.owned?.multiverse ?? 0)
  const slots = Math.min(5, 1 + Math.floor(awakened / 2))
  const candidates = items
    .filter(item => item.growth && item.id !== 'field' && item.id !== 'stand' && (state.owned?.[item.id] ?? 0) > 0)
    .sort((a, b) => (b.cost.gold ?? 0) - (a.cost.gold ?? 0))
  return candidates.slice(0, slots).map(item => ({
    item,
    count: Math.min(2 + awakened, Math.max(1, Math.floor(state.owned[item.id] * 0.25)))
  }))
}

export function staffed(state, item) {
  return Boolean(item.growth && (state.life === 1 || needsPotion(state)) &&
    state.owned[item.id] >= rebirth.staff)
}

// 구형 회차의 초과 보유분은 남겨 두고, 물약을 구입한 시점부터 가동한다.
export function activeUnits(state, id) {
  return state.life === 1 || needsPotion(state)
    ? Math.min(state.owned[id], rebirth.staff) : state.owned[id]
}


/** 임시 플레이 검수용 농장. 소유 값은 현재 카탈로그 기준으로 구성한다. */
export function unlockedFarm() {
  const state = start()
  state.life = 2
  state.gold = 1e14
  state.stock = state.made = 1e7
  state.research = 1e6
  state.energy = 1e14
  state.popularity = 1e10
  for (const item of items) {
    state.owned[item.id] = item.growth ? rebirth.firstCrew : (item.levels ?? 1)
  }
  for (const product of products) {
    state.productSales[product.id].unlocked = true
    state.productSales[product.id].active = true
  }
  state.seenProducts = products.map(p => p.id)
  state.period = standardPeriod(state)
  state.seen = items.map(item => item.id)
  state.introduced = [...new Set(items.map(item => item.group))]
  syncNews(state)
  return state
}

export function canRewind(state) {
  return state.dream === 0 && (state.life >= 2 || state.revenue >= rebirth.goal)
}

export function researchRefund(state) {
  return snap((state.research ?? 0) + (state.spentResearch ?? 0))
}

// 시계를 쓸 때 새 객체 하나로 교체한다.
// - 보유 + 일반 연구에 쓴 R 전액 환급
// - 3회차부터는 타키온의 분열물약 자동 계승 (밭·가판대 4명 + 즉시 R 생산)
// - 다차원 해석(multiverse)은 운석 충돌(환생) 시 영구 각성되어 연구·전 능력 ×2^lv + 시작 자금 지원!
export function rewind(state) {
  if (!canRewind(state)) return
  const next = start()
  next.life = Math.max(1, state.life) + 1
  next.feverSeed = state.feverSeed ?? 0
  next.research = researchRefund(state)
  const awakened = Math.max(state.multiverse ?? 0, state.owned?.multiverse ?? 0)
  next.multiverse = awakened
  next.owned.multiverse = awakened
  if (next.life >= 3) {
    next.owned.division = 1
    next.owned.field = next.owned.stand = rebirth.firstCrew
    const drifts = driftPreview(state)
    for (const { item, count } of drifts) {
      next.owned[item.id] = count
      next.drifted += count
    }
  } else {
    next.owned.field = next.owned.stand = rebirth.staff
  }
  if (awakened > 0) {
    next.gold = multiverseStartGold(awakened)
  }
  next.introduced = [...state.introduced]
  next.seen = [...state.seen]
  next.seenProducts = [...new Set([
    ...(state.seenProducts ?? []),
    ...products.filter(p => state.productSales?.[p.id]?.unlocked).map(p => p.id)
  ])]
  syncNews(next)
  return next
}

const gloves = items.find(item => item.id === 'gloves')

export function harvestSize(state, rate) {
  const bonus = state.time < state.until ? fever.extraClick : 0
  let total = carrot.click + state.owned.gloves * gloves.clickBonus + bonus
  if (state.owned.magic_farm && itemMap.magic_farm?.clickProdRatio) {
    const r = rate ?? rates(state)
    total += Math.floor(r.production * itemMap.magic_farm.clickProdRatio)
  }
  return total
}

export function grow(state) {
  if (state.dream) return 0
  const amount = harvestSize(state)
  state.stock += amount
  state.made += amount
  return amount
}

export function cost(state, item) {
  if (state.life >= 2 && item.studyCost) return { research: item.studyCost }
  if (state.life >= 2 && item.id === 'division') return { gold: rebirth.potionGold }
  const result = { ...item.cost }
  if (state.life === 1 && rebirth.development[item.id]) result.gold = rebirth.development[item.id]
  if (item.levels) {
    const key = Object.keys(result)[0]
    result[key] = Math.ceil(result[key] * item.levelFactor ** state.owned[item.id])
  }
  if (item.growth) {
    let gold = Math.ceil(result.gold * item.growth ** state.owned[item.id])
    if (state.owned.creek_snack && itemMap.creek_snack?.buildDiscount) {
      gold = Math.max(1, Math.ceil(gold * (1 - itemMap.creek_snack.buildDiscount)))
    }
    result.gold = gold
  }
  return result
}

// 회차와 선행 조건을 통과한 품목은 가격만 충족하면 살 수 있다.
function offeredInRun(state, item) {
  if (state.dream) return false
  if (item.group !== 'lab' || (item.studyCost && state.life < 2)) return true
  return state.life !== 1 && (item.id === 'division' || Boolean(state.owned.division))
}

export function available(state, item) {
  return offeredInRun(state, item) && (!item.target || state.owned[item.target] > 0) &&
    (!item.requires || state.owned[item.requires] > 0)
}

// 구버전 농장은 연구 10R로 물약을 사던 당시의 연구 시작 시점을 유지한다.
export function studying(state) {
  return state.life === 0 ? state.revenue >= study.goal : state.life >= 2 && Boolean(state.owned.division)
}

// 재화를 충족한 품목은 앞 품목 구매를 강제하지 않는다. 핵심 다단계 연구(pinned)는 해금 즉시 항상 표시한다.
export function shopStock(state) {
  const tabs = { special: { offers: [], preview: null } }
  for (const item of items) {
    const tab = tabs[item.group] ??= { offers:[], preview:null }
    if (state.owned[item.id] || canBuy(state, item) || (item.pinned && available(state, item))) {
      tab.offers.push(item)
    } else if (!tab.preview && offeredInRun(state, item)) {
      tab.preview = item
    }
  }
  return tabs
}

export function pendingGuide(state) {
  if (state.life >= 2) return
  return items.find(item => guides[item.group] && !state.introduced.includes(item.group) &&
    !state.owned[item.id] && canBuy(state, item))?.group
}

export function canBuy(state, item) {
  if (!available(state, item) || staffed(state, item)) return false
  if (!item.growth && state.owned[item.id] >= (item.levels ?? 1)) return false
  return Object.entries(cost(state, item)).every(([key, amount]) => Number.isFinite(amount) && state[key] >= amount)
}

const revenueEvents = eventNews.filter(entry => entry.goal !== undefined)
const purchaseEvents = eventNews.filter(entry => entry.when)

function syncRevenueNews(state) {
  for (const entry of revenueEvents) {
    if (entry.goal <= state.revenue && !state.newsLog.includes(entry.id)) state.newsLog.push(entry.id)
  }
}

export function syncNews(state) {
  state.newsLog ??= []
  syncRevenueNews(state)
  const rate = rates(state)
  for (const entry of purchaseEvents) {
    if (!state.newsLog.includes(entry.id) && entry.when(state, rate)) state.newsLog.push(entry.id)
  }
}

export function buy(state, item) {
  if (!canBuy(state, item)) return false
  for (const [key, amount] of Object.entries(cost(state, item))) {
    state[key] = snap(state[key] - amount)
    if (key === 'research' && !item.permanent) state.spentResearch = snap((state.spentResearch ?? 0) + amount)
  }
  state.owned[item.id]++
  if (state.life >= 2 && item.id === 'division') {
    state.divisionAt = state.time
    for (const site of ['field', 'stand']) {
      state.owned[site] = Math.max(state.owned[site], rebirth.firstCrew)
    }
  }
  if (item.id === 'menu') {
    const firstId = products[0].id
    const first = state.productSales[firstId]
    first.unlocked = true
    first.active = true
    state.seenProducts ??= []
    if (!state.seenProducts.includes(firstId)) state.seenProducts.push(firstId)
  }
  if (item.id === 'kitchen' && state.owned.kitchen === 1) state.kitchenSince = state.time
  if (item.period) {
    // 진행률만 옮기고 이미 실제 시간으로 적산한 판매 한도는 유지한다.
    state.cycle = state.cycle / state.period * item.period
    state.period = item.period
  }
  syncNews(state)
  return true
}

export function rates(state) {
  let productionFactor = 1
  let salesFactor = 1
  let energyFactor = 1
  let researchFactor = 1
  let popularityFactor = 1
  let poweredProduction = 0
  let poweredSales = 0
  let totalSalesUnits = 0
  let totalFacilityUnits = 0
  const result = {
    production: 0, sales: carrot.sales, energy: 0, demand: 0,
    research: studying(state) ? study.rate : 0,
    price: carrot.price,
    popularityFactor: 1,
    menuShare: menu.share,
    craftRatio: 1
  }
  for (const item of items) {
    if (!state.owned[item.id]) continue
    if (item.priceFactor) result.price *= item.priceFactor
    if (item.productionFactor) productionFactor *= item.productionFactor
    if (item.salesFactor) salesFactor *= item.salesFactor
    if (item.energyFactor) energyFactor *= item.energyFactor
    if (item.popularityFactor) popularityFactor *= item.popularityFactor
    if (item.menuShareBonus) result.menuShare = Math.min(0.85, result.menuShare + item.menuShareBonus)
    if (item.freeCraftRatio) result.craftRatio *= item.freeCraftRatio
    if (item.researchFactor) {
      researchFactor *= item.levels ? item.researchFactor ** state.owned[item.id] : item.researchFactor
    }
    if (result.research > 0 && item.researchBonus) result.research += item.researchBonus * state.owned[item.id]
    if (!item.growth) continue
    // 대상 시설에 적용되는 모든 강화를 곱연산으로 합산한다 (v0.2 다중 강화 호환).
    const multiplier = items.reduce((acc, other) =>
      other.target === item.id && state.owned[other.id] ? acc * other.factor : acc, 1)
    const units = activeUnits(state, item.id)
    totalFacilityUnits += units
    if (item.group === 'sales') totalSalesUnits += units
    const count = units * multiplier
    if (item.draw) {
      result.demand += units * item.draw
      poweredProduction += (item.production ?? 0) * count
      poweredSales += (item.sales ?? 0) * count
    }
    for (const key of ['production', 'sales', 'energy']) result[key] += (item[key] ?? 0) * count
  }
  // v0.7 연구 시너지 효과 적용
  if (state.owned.shopping_street && itemMap.shopping_street?.salesToProdPerUnit && totalSalesUnits > 0) {
    productionFactor *= 1 + totalSalesUnits * itemMap.shopping_street.salesToProdPerUnit
  }
  if (state.owned.clone_log && itemMap.clone_log?.unitResearchBonus && totalFacilityUnits > 0) {
    researchFactor *= 1 + totalFacilityUnits * itemMap.clone_log.unitResearchBonus
  }
  if (state.owned.dubai_export && itemMap.dubai_export?.goldPriceScale && state.gold > 0) {
    const digits = Math.floor(Math.log10(Math.max(1, state.gold + 1)))
    result.price *= 1 + digits * itemMap.dubai_export.goldPriceScale
  }
  if (state.owned.pearl_world && itemMap.pearl_world?.specialSynergyPerUnlock && state.owned.menu) {
    const unlockedCount = products.filter(p => state.productSales?.[p.id]?.unlocked).length
    if (unlockedCount > 0) {
      const syn = itemMap.pearl_world.specialSynergyPerUnlock ** unlockedCount
      productionFactor *= syn
      salesFactor *= syn
      result.price *= syn
    }
  }
  // 다차원 해석(multiverse): 운석 충돌(환생)을 겪어 영구 각성된 레벨만큼 연구·전 능력 ×2^lv
  const mvBoost = multiverseBoost(state.multiverse ?? 0)
  if (mvBoost > 1) {
    productionFactor *= mvBoost
    salesFactor *= mvBoost
    result.price *= mvBoost
    researchFactor *= mvBoost
  }
  result.energy *= energyFactor
  // 히시 미라클 수력발전: 남는 잉여 전력이 있을수록 전체 생산 추가 부스트
  if (state.owned.rest && itemMap.rest?.surplusProdScale && result.energy > result.demand) {
    const surplusBoost = 1 + Math.log10(1 + (result.energy - result.demand)) * itemMap.rest.surplusProdScale
    productionFactor *= surplusBoost
  }
  result.production *= productionFactor
  salesFactor *= feverMultiplier(state)
  result.sales *= salesFactor
  result.popularityFactor = popularityFactor
  if (result.research > 0) result.research *= researchFactor
  result.netEnergy = result.energy - result.demand
  result.shortage = state.energy <= 0 && result.netEnergy < 0
  result.efficiency = result.shortage
    ? lowPowerFloor + (1 - lowPowerFloor) * result.energy / result.demand : 1
  result.poweredProduction = poweredProduction * productionFactor
  result.poweredSales = poweredSales * salesFactor
  result.production -= result.poweredProduction * (1 - result.efficiency)
  result.sales -= result.poweredSales * (1 - result.efficiency)
  result.energyChange = result.shortage ? 0 : result.netEnergy
  return result
}

export function feverInterval(state) {
  return state.owned?.machan_doll ? fever.interval / 2 : fever.interval
}

export function feverDuration(state) {
  return fever.duration + (state.owned?.machan_doll ? 10 : 0)
}

export function visitor(state) {
  const iv = feverInterval(state)
  return !state.dream && state.time >= fever.start && (state.time - fever.start) % iv < fever.window &&
    state.until <= state.time
}

function feverMix(seed, life, cycle) {
  return Math.imul(((seed | 0) ^ Math.imul((life | 0) + 1, 0x45d9f3b)) + Math.imul(cycle + 1, 1013904223), 0x9e3779b1) >>> 0
}

// 마짱·라인 크라프트·스틸 인 러브 3인을 3회 주기마다 무작위 순서로 한 번씩 교대한다.
// 주기가 넘어가도 같은 손님이 연속 등장하지 않으며, 새로고침 뒤에도 현재 방문자가 유지된다.
export function feverGuest(state, time = state.time) {
  const list = fever.guests
  const iv = feverInterval(state)
  const slot = Math.max(0, Math.floor((time - fever.start) / iv))
  const cycle = Math.floor(slot / list.length)
  const seed = state.feverSeed ?? 0
  const life = state.life ?? 0
  const h = feverMix(seed, life, cycle)
  const last = list[h % list.length]
  const others = list.filter(id => id !== last)
  const prevLast = cycle > 0 ? list[feverMix(seed, life, cycle - 1) % list.length] : null
  let order
  if (others[0] === prevLast) order = [others[1], others[0], last]
  else if (others[1] === prevLast) order = [others[0], others[1], last]
  else order = ((h >>> 2) & 1) ? [others[1], others[0], last] : [others[0], others[1], last]
  return order[slot % list.length]
}

export function feverMultiplier(state) {
  if (state.time >= state.until) return 1
  return state.owned?.machan_doll ? (itemMap.machan_doll?.feverSalesFactor ?? fever.salesFactor) : fever.salesFactor
}

export function effectiveCarrots(product, rate) {
  return Math.max(1, Math.ceil(product.carrots * (rate?.craftRatio ?? 1)))
}

export function discover(state, guest = feverGuest(state)) {
  if (!visitor(state) || guest !== feverGuest(state)) return false
  state.until = state.time + feverDuration(state)
  return true
}

// 짧은 프레임을 더하며 생긴 미세한 오차를 정리하고, 극후반 Infinity 오버플로우로 저장이 깨지지 않게 상한을 둔다.
const MAX_SAFE_STAT = 1e300
function snap(value) {
  if (!Number.isFinite(value) || value > MAX_SAFE_STAT) return MAX_SAFE_STAT
  if (value < -MAX_SAFE_STAT) return -MAX_SAFE_STAT
  const nearest = Math.round(value)
  return Math.abs(value - nearest) < 1e-10 ? nearest : value
}

// 이번 주기에 이미 쌓인 판매 한도와 남은 시간에 추가될 생산·판매량을 구분한다.
// 저장 전력이 도중에 소진되면 남은 시간은 발전량에 비례한 저전력 모드로 계산한다.
function outputFor(state, rate, seconds) {
  // 피버가 회차 도중 끝나면 그때까지 늘어난 한도와 이후 일반 한도를 더한다.
  // 경계에서 비축 전력이 바뀔 수도 있어 후반부의 실제 가동률을 다시 구한다.
  const boosted = snap(state.until - state.time)
  if (boosted > 0 && boosted < seconds) {
    const first = outputFor(state, rate, boosted)
    const resumed = { ...state, time:state.until, energy:first.energy }
    const rest = outputFor(resumed, rates(resumed), seconds - boosted)
    return { made:first.made + rest.made, capacity:first.capacity + rest.capacity, energy:rest.energy }
  }
  const energy = state.energy + rate.netEnergy * seconds
  const unmet = Math.max(0, -energy)
  // 현재 가동률로 계산한 시간에서 이번 구간 중 새로 발생한 전력 부족만 뺀다.
  const lostSeconds = rate.shortage || !rate.demand ? 0 : (1 - lowPowerFloor) * unmet / rate.demand
  return {
    made: rate.production * seconds - rate.poweredProduction * lostSeconds,
    capacity: rate.sales * seconds - rate.poweredSales * lostSeconds,
    energy: snap(Math.max(0, energy))
  }
}

const productMap = Object.fromEntries(products.map(p => [p.id, p]))

export function productPrice(product, rate) {
  return snap(Math.round(product.price * (rate.price / carrot.price) * 100) / 100)
}

export function nextLockedProduct(state) {
  if (!state.owned.menu) return null
  return products.find(product => !state.productSales[product.id].unlocked) ?? null
}

// 이전 지구에서 한 번이라도 해금해 본 특산품('기억 속 레시피')은 필요 인기도·연구비가 1/5로 할인된다.
export function productUnlockCost(state, product) {
  const remembered = Boolean(state.seenProducts?.includes(product.id))
  const div = remembered ? 5 : 1
  return {
    needPop: Math.ceil((product.needPop ?? 0) / div),
    research: Math.ceil((product.research ?? 0) / div),
    remembered
  }
}

export function canUnlockProduct(state, id) {
  if (state.dream || !state.owned.menu) return false
  const product = productMap[id]
  if (!product || state.productSales[id].unlocked) return false
  if (product.requiresProduct && !state.productSales[product.requiresProduct]?.unlocked) return false
  const { needPop, research } = productUnlockCost(state, product)
  if ((state.popularity ?? 0) < needPop) return false
  return state.research >= research
}

export function unlockProduct(state, id) {
  if (!canUnlockProduct(state, id)) return false
  const product = productMap[id]
  const { research: rCost } = productUnlockCost(state, product)
  state.research = snap(state.research - rCost)
  state.spentResearch = snap((state.spentResearch ?? 0) + rCost)
  state.productSales[id].unlocked = true
  state.productSales[id].active = true
  state.seenProducts ??= []
  if (!state.seenProducts.includes(id)) state.seenProducts.push(id)
  syncNews(state)
  return true
}

function activeProducts(state) {
  if (!state.owned.menu) return []
  return products.filter(product => {
    const row = state.productSales[product.id]
    return row.unlocked && row.active
  })
}

function takingOrders(state) {
  return activeProducts(state).length > 0
}

// 당근 재고를 실제 재료(product.carrots)로 소비해 활성 특산 주문을 순환 정산하고,
// 남은 판매 한도와 남은 당근 재고는 생당근으로 판매한다.
function splitSale(state, stock, capacity, quota, rate) {
  const active = activeProducts(state)
  const counts = new Map()
  let meals = 0
  let carrotsForMeals = 0
  let mealIncome = 0
  let mealPop = 0
  const maxOrders = active.length ? Math.min(Math.floor(capacity), Math.floor(quota)) : 0
  let remainingStock = stock
  if (maxOrders > 0) {
    const n = active.length
    const first = state.mealsSold % n
    const needOf = p => effectiveCarrots(p, rate)
    const roundCarrots = active.reduce((sum, p) => sum + needOf(p), 0)
    const fullRounds = roundCarrots > 0
      ? Math.min(Math.floor(maxOrders / n), Math.floor(remainingStock / roundCarrots))
      : 0
    if (fullRounds > 0) {
      for (const p of active) {
        counts.set(p.id, fullRounds)
        meals += fullRounds
        carrotsForMeals += fullRounds * needOf(p)
        mealIncome = snap(mealIncome + fullRounds * productPrice(p, rate))
        mealPop = snap(mealPop + fullRounds * (p.pop ?? 0))
      }
      remainingStock = snap(remainingStock - fullRounds * roundCarrots)
    }
    let leftOrders = maxOrders - fullRounds * n
    for (let i = 0; i < n && leftOrders > 0; i++) {
      const p = active[(first + i) % n]
      const need = needOf(p)
      if (remainingStock < need) continue
      counts.set(p.id, (counts.get(p.id) ?? 0) + 1)
      meals++
      carrotsForMeals += need
      mealIncome = snap(mealIncome + productPrice(p, rate))
      mealPop = snap(mealPop + (p.pop ?? 0))
      remainingStock = snap(remainingStock - need)
      leftOrders--
    }
  }
  const carrots = Math.min(remainingStock, snap(capacity - meals))
  const totalCarrotsUsed = snap(carrotsForMeals + carrots)
  const income = snap(carrots * rate.price + mealIncome)
  // 1A: 인기도는 '새로운 걸 팔아볼까?'(menu) 연구 완료 후부터만 쌓인다.
  const popGain = state.owned.menu
    ? snap((carrots * menu.carrotPop + mealPop) * (rate.popularityFactor ?? 1))
    : 0
  return { carrots, meals, carrotsForMeals, totalCarrotsUsed, mealIncome, income, popGain, counts }
}

export function salesByProduct(state) {
  const rows = [{ id: 'carrot', name: '생당근', unit: '개', sold: state.sold, revenue: snap(state.revenue - state.mealRevenue) }]
  if (state.owned.menu) {
    for (const { id, name, unit } of products) {
      const row = state.productSales[id]
      if (!row.unlocked) continue
      rows.push({ id, name, unit, sold: row.sold, revenue: row.revenue })
    }
  }
  return rows
}

export function forecast(state, rate = rates(state)) {
  const left = state.period - state.cycle
  const output = outputFor(state, rate, left)
  const stock = snap(state.stock + output.made)
  const capacity = snap(state.capacity + output.capacity)
  const quota = takingOrders(state) ? snap(state.menuQuota + output.capacity * (rate.menuShare ?? menu.share)) : 0
  const { carrots, meals, totalCarrotsUsed, income, popGain } = splitSale(state, stock, capacity, quota, rate)
  const stockDeltaPerSec = (output.made - totalCarrotsUsed) / Math.max(left, 1e-6)
  const stockRate = Math.max(-state.stock / state.period, stockDeltaPerSec)
  const popRate = snap(popGain / state.period)
  return { left, sold: snap(carrots + meals), remaining: snap(stock - totalCarrotsUsed), income, popGain, popRate, stockRate: snap(stockRate) }
}

export function nextSale(state, rate = rates(state)) {
  return forecast(state, rate).sold
}

// 정산별 특수 연구(대길·성녀의 기적) 발동 판정을 시드와 시각 기준으로 결정론적으로 계산한다.
function saleRoll(state, round, salt) {
  const h = feverMix((state.feverSeed ?? 0) ^ Math.imul(salt, 0x27d4eb2d), state.life ?? 0, Math.round(round * 100))
  return (h >>> 0) / 4294967296
}

export function advance(state, seconds, onSale) {
  if (state.dream || !Number.isFinite(seconds) || seconds <= 0) return
  let payout
  // 백그라운드에서 여러 정산을 지나도 각 경계의 재고와 단가를 사용한다.
  while (seconds > 0) {
    const dt = Math.min(seconds, state.period - state.cycle)
    const rate = rates(state)
    const { made, energy, capacity } = outputFor(state, rate, dt)
    state.made += made
    state.stock = snap(state.stock + made)
    state.energy = energy
    state.research = snap(state.research + rate.research * dt)
    state.capacity = snap(state.capacity + capacity)
    // 주기 도중 연구를 끝내면 완료 이후 실제로 쌓인 판매 한도만 주문에 쓴다.
    if (takingOrders(state)) state.menuQuota = snap(state.menuQuota + capacity * (rate.menuShare ?? menu.share))
    state.cycle = snap(state.cycle + dt)
    state.time = snap(state.time + dt)
    seconds -= dt
    if (state.cycle < state.period) break

    const quota = takingOrders(state) ? state.menuQuota : 0
    const split = splitSale(state, state.stock, state.capacity, quota, rate)
    let { carrots, meals, totalCarrotsUsed, mealIncome, income, popGain, counts } = split
    const sold = snap(carrots + meals)
    let lucky = false
    let freeMiracle = false
    let researchBlessing = 0
    let priceBoost = 1
    if (sold > 0) {
      if (state.owned.fortune_stats && saleRoll(state, state.time, 1) < itemMap.fortune_stats.luckyChance) {
        lucky = true
        priceBoost *= itemMap.fortune_stats.luckyGoldFactor
        popGain = snap(popGain * itemMap.fortune_stats.luckyPopFactor)
      }
      if (state.owned.saint_prayer && saleRoll(state, state.time, 2) < itemMap.saint_prayer.prayerFreeChance) {
        freeMiracle = true
        priceBoost *= itemMap.saint_prayer.prayerGoldFactor
      }
      if (state.owned.red_desire && rate.research > 0 && saleRoll(state, state.time, 3) < itemMap.red_desire.prayerResearchChance) {
        researchBlessing = snap(rate.research * itemMap.red_desire.prayerResearchSeconds)
        state.research = snap(state.research + researchBlessing)
      }
      if (priceBoost > 1) {
        income = snap(income * priceBoost)
        mealIncome = snap(mealIncome * priceBoost)
      }
    }
    // 긴 업데이트의 정산을 한 번의 표시로 합친다. 저장에는 경제 상태만 남긴다.
    payout ??= { sold: 0, income: 0 }
    payout.sold += sold
    payout.income += income
    if (lucky) payout.lucky = true
    if (freeMiracle) payout.freeMiracle = true
    if (researchBlessing) payout.researchBlessing = snap((payout.researchBlessing ?? 0) + researchBlessing)
    if (!freeMiracle) state.stock = snap(state.stock - totalCarrotsUsed)
    state.sold += carrots
    // 당근 재료가 모자라 못 만든 주문은 다음 정산으로 무한 누적하지 않고 사용 가능한 만큼만 차감한다.
    state.menuQuota = snap(Math.max(0, state.menuQuota - meals))
    if (meals) {
      let addedMealIncome = 0
      for (const [id, quantity] of counts.entries()) {
        const row = state.productSales[id]
        const gain = snap(quantity * productPrice(productMap[id], rate) * priceBoost)
        row.sold += quantity
        row.revenue = snap(row.revenue + gain)
        addedMealIncome = snap(addedMealIncome + gain)
      }
      if (priceBoost > 1) {
        const carrotIncome = snap(carrots * rate.price * priceBoost)
        mealIncome = addedMealIncome
        income = snap(carrotIncome + mealIncome)
      }
    }
    state.mealsSold += meals
    state.mealRevenue = snap(state.mealRevenue + mealIncome)
    state.popularity = snap((state.popularity ?? 0) + popGain)
    state.gold = snap(state.gold + income)
    state.revenue = snap(state.revenue + income)
    syncRevenueNews(state)
    state.cycle = 0
    state.capacity = 0
    if (state.period === 5) state.period = standardPeriod(state)
    // 저장된 누적 플레이 초를 해당 진행 안에서 정산 경계의 고유 키로 쓴다.
    const event = { round: state.time, sold, income }
    if (lucky) event.lucky = true
    if (freeMiracle) event.freeMiracle = true
    if (researchBlessing) event.researchBlessing = researchBlessing
    onSale?.(event)
  }
  return payout
}

// 3B: 특산품 인기에 따라 학원 외부 세계관 NPC & 비밀결사 '키 어게인'이 예고 없이 방문하는 히든 이벤트
export function rollPatron(state, dt = 1, rate = rates(state), force = false) {
  if (state.dream || !state.owned.menu || (state.popularity ?? 0) < 25) return null
  const unlocked = products.filter(p => state.productSales?.[p.id]?.unlocked)
  if (!unlocked.length) return null
  const freqMult = state.owned.karen_sns ? (itemMap.karen_sns?.patronFreqFactor ?? 2) : 1
  const minCooldown = Math.round(90 / freqMult)
  const since = state.time - (state.patronAt ?? 0)
  if (!force) {
    if (since < minCooldown) return null
    const popPower = Math.log10(Math.max(10, state.popularity))
    const chancePerSec = Math.min(0.055, (0.006 + popPower * 0.0025) * freqMult)
    if (Math.random() >= 1 - Math.pow(1 - chancePerSec, Math.max(0.05, dt))) return null
  }
  // 현재 판매 중(없으면 해금됨)인 특산품 중 하나를 화제의 상품으로 선정 (최신 해금 품목 가중)
  const pool = unlocked.filter(p => state.productSales[p.id].active)
  const candidates = pool.length ? pool : unlocked
  const prodWeights = candidates.map((p, i) => ({ p, w: 1 + i * 0.6 }))
  let pPick = Math.random() * prodWeights.reduce((sum, x) => sum + x.w, 0)
  let featured = candidates[0]
  for (const entry of prodWeights) {
    pPick -= entry.w
    if (pPick <= 0) { featured = entry.p; break }
  }
  // 해당 화제 상품에 관심이 큰 학원 외부 NPC / 비밀결사에 3배 가중치 부여
  const researchBoost = state.owned.falco_stage ? 2.5 : 1
  const weighted = patrons.map(p => ({
    patron: p,
    w: (p.weight ?? 1) * (p.likes?.includes(featured.id) ? 3 : 1) * (p.researchGift ? researchBoost : 1)
  }))
  const totalW = weighted.reduce((sum, x) => sum + x.w, 0)
  let pick = Math.random() * totalW
  let chosen = weighted[0].patron
  for (const entry of weighted) {
    pick -= entry.w
    if (pick <= 0) { chosen = entry.patron; break }
  }
  const rewardMult = state.owned.karen_sns ? (itemMap.karen_sns?.patronRewardFactor ?? 3) : 1
  const perSecGold = Math.min(rate.production, rate.sales) * rate.price
  const gold = chosen.goldSeconds > 0
    ? snap(Math.max(500, perSecGold * chosen.goldSeconds) * rewardMult) : 0
  const research = chosen.researchSeconds > 0
    ? snap(Math.max(5, Math.max(study.rate, rate.research) * chosen.researchSeconds) * rewardMult) : 0
  const popularity = chosen.popBonus > 0
    ? snap(Math.max(25, state.popularity * chosen.popBonus)) : 0
  state.patronAt = state.time
  if (gold > 0) {
    state.gold = snap(state.gold + gold)
    state.revenue = snap(state.revenue + gold)
    syncRevenueNews(state)
  }
  if (research > 0) state.research = snap(state.research + research)
  if (popularity > 0) state.popularity = snap(state.popularity + popularity)
  return { patron: chosen, product: featured, gold, research, popularity }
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

function standardPeriod(state) {
  return items.reduce((period, item) =>
    item.period && state.owned[item.id] ? Math.min(period, item.period) : period, saleInterval)
}

function restoreProducts(state) {
  const book = newProductSales()
  const hasMenu = Boolean(state.owned?.menu)
  if (!('productSales' in state)) {
    // 이전 버전에는 커피숍 한 곳만 있었다. 과거 단가로 기록된 실매출을 보존한다.
    book.cutlet.unlocked = hasMenu
    book.cutlet.active = hasMenu
    book.cutlet.sold = state.mealsSold
    book.cutlet.revenue = state.mealRevenue
  } else {
    const saved = state.productSales
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw Error('품목 기록 오류')
    for (const [id, row] of Object.entries(saved)) {
      if (!Object.hasOwn(book, id)) throw Error('알 수 없는 판매 품목')
      if (!row || typeof row !== 'object') throw Error('판매 실적 오류')
      // 이전 일괄 공개 저장(unlocked 없음)을 안전하게 이관한다: 1번 돈까스와 기존 판매 이력 품목만 해금.
      const unlocked = 'unlocked' in row
        ? row.unlocked
        : Boolean(hasMenu && (id === products[0].id || row.sold > 0))
      book[id] = {
        unlocked,
        active: unlocked ? Boolean(row.active) : false,
        sold: row.sold,
        revenue: row.revenue
      }
    }
    if (hasMenu && !book[products[0].id].unlocked) {
      book[products[0].id].unlocked = true
    }
  }
  let sold = 0
  let revenue = 0
  for (const row of Object.values(book)) {
    if (!row || typeof row.unlocked !== 'boolean' || typeof row.active !== 'boolean' ||
        (!row.unlocked && (row.active || row.sold > 0 || row.revenue > 0)) ||
        !Number.isSafeInteger(row.sold) || row.sold < 0 ||
        !Number.isFinite(row.revenue) || row.revenue < 0) throw Error('판매 실적 오류')
    sold += row.sold
    revenue = snap(revenue + row.revenue)
  }
  if (sold !== state.mealsSold || Math.abs(revenue - state.mealRevenue) > 1e-4) throw Error('품목별 합계 오류')
  state.mealRevenue = revenue
  state.productSales = book
}

export function restore(raw) {
  if (raw === null) return start()
  const state = JSON.parse(raw)
  if (!('life' in state)) {
    state.life = 0
    state.dream = 0
  }
  // 자동 지급하던 시기의 2회차를 한 번만 이관한다. 구입한 시설과 재화는 보존한다.
  const autoPotion = !('divisionAt' in state) && state.life === 2
  if (!('divisionAt' in state)) state.divisionAt = 0
  if (!('feverSeed' in state)) state.feverSeed = 0
  if (!('mcqueenAt' in state)) state.mcqueenAt = 0
  if (!('kitchenSince' in state)) state.kitchenSince = 0
  if (!('patronAt' in state)) state.patronAt = 0
  if (!('multiverse' in state)) state.multiverse = 0
  if (!('drifted' in state)) state.drifted = 0
  // v0.1은 저장 시점까지 연속 판매를 마쳤으므로 새 주기에서 시작한다.
  if (!('cycle' in state) && !('capacity' in state)) {
    state.cycle = 0
    state.capacity = 0
    state.introduced = [...new Set(items.filter(item => canBuy(state, item)).map(item => item.group))]
  }
  // 새 품목만 0으로 채워 기존 보유량과 정산 주기를 유지한다.
  if (!('newsLog' in state)) state.newsLog = []
  if (!state.owned || typeof state.owned !== 'object' || Array.isArray(state.owned)) throw Error('저장 형식 오류')
  // 이전 연구 또는 3호 이상을 보유한 농장은 기존 연구와 복제 인원을 유지한다.
  if (state.life === 0 && !('division' in state.owned) && items.some(item =>
    (item.cost.research && state.owned[item.id]) || (item.growth && state.owned[item.id] >= 3))) {
    state.owned.division = 1
  }
  for (const item of items) {
    if (!(item.id in state.owned)) state.owned[item.id] = 0
  }
  // 강화 탭의 안내 기록도 연구 탭으로 합친다. 구매 내역은 기존 품목 ID를 유지한다.
  if (Array.isArray(state.introduced) && state.introduced.includes('boost')) {
    state.introduced = [...new Set(state.introduced.map(group => group === 'boost' ? 'lab' : group))]
  }
  // v0.2-2에서 진행 중이던 5초 회차는 저장된 한도 그대로 한 번만 마감한다.
  if (!('period' in state)) state.period = state.cycle > 0 ? 5 : saleInterval
  // 구버전의 누적 판매와 매출은 전부 당근에서 발생했다.
  for (const key of ['menuQuota', 'mealsSold', 'mealRevenue', 'popularity', 'spentResearch']) {
    if (!(key in state)) state[key] = 0
  }
  restoreProducts(state)
  if (!('seenProducts' in state)) {
    state.seenProducts = products.filter(p => state.productSales[p.id]?.unlocked).map(p => p.id)
  }
  const valid = n => Number.isFinite(n) && n >= 0
  const known = id => items.some(item => item.id === id)
  const knownNews = id => eventNews.some(entry => entry.id === id)
  const knownProduct = id => Object.hasOwn(productMap, id)
  // 5초 주기를 채우는 이관 저장과 현행 주기를 구별한다.
  const legacyPeriod = state.period === 5 && state.cycle > 0 && !state.owned.dispatch && !state.owned.rapid
  if (!Number.isSafeInteger(state.life) || state.life < 0 || ![0, 1, 2].includes(state.dream) ||
    (state.dream && (state.life !== 2 || state.time !== 0 || state.revenue !== 0 ||
      items.some(item => state.owned[item.id] !== 0))) ||
    (state.life === 1 && items.some(item => (item.cost.research || item.cost.energy) ? state.owned[item.id] :
      item.growth && state.owned[item.id] > rebirth.staff)) ||
    (state.dream && !autoPotion) || state.divisionAt > state.time ||
    (state.divisionAt && (state.life < 2 || !state.owned.division)) ||
    state.version !== 1 || state.cycle >= state.period || state.kitchenSince > state.time ||
    !Number.isSafeInteger(state.mealsSold) || state.mealsSold < 0 || state.mealRevenue > state.revenue ||
    (!state.owned.menu && (state.menuQuota || state.mealsSold || state.mealRevenue)) ||
    !Number.isSafeInteger(state.feverSeed) || state.feverSeed < 0 ||
    (!legacyPeriod && state.period !== standardPeriod(state)) ||
    !Object.keys(start()).every(key =>
    ['seen', 'seenProducts', 'owned', 'introduced', 'newsLog', 'productSales'].includes(key) || valid(state[key])) ||
    !Array.isArray(state.introduced) || !state.introduced.every(group => group in groups) ||
    !Array.isArray(state.seen) || !state.seen.every(known) ||
    !Array.isArray(state.seenProducts) || !state.seenProducts.every(knownProduct) ||
    !Array.isArray(state.newsLog) || !state.newsLog.every(knownNews) ||
    !Object.keys(state.owned).every(known) ||
    !items.every(item => Number.isSafeInteger(state.owned[item.id]) && valid(state.owned[item.id]) &&
      (item.growth || state.owned[item.id] <= (item.levels ?? 1))) ||
    !Object.keys(resources).every(key => valid(state[key]))) throw Error('저장 형식 오류')
  if (autoPotion) {
    state.owned.division = 0
    if (state.dream) {
      state.dream = 0
      state.owned.field = state.owned.stand = rebirth.staff
      syncNews(state)
    }
  }
  syncRevenueNews(state)
  return state
}
