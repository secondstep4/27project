import assert from 'node:assert/strict'
import { items, news, saleInterval } from '../data.mjs'
import { start, advance, grow, canBuy, buy, cost, available, rates, discover, headlines } from '../game.mjs'

// 같은 시드로 재실행할 수 있도록 구매 순서만 의사 난수로 결정한다.
function randomPicker(seed) {
  return state => {
    const choices = items.filter(item => canBuy(state, item))
    if (!choices.length) return
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return choices[Math.floor(seed / 2 ** 32 * choices.length)]
  }
}

function incomeRate(state) {
  const rate = rates(state)
  return Math.min(rate.production, rate.sales) * rate.price
}

// 에너지를 먼저 확보하고, 한 번 구매했을 때 가격 대비 초당 매출 증가가 가장 큰 항목을 위해 저축한다.
function efficient(state) {
  if (headlines(state).length === news.length) {
    const missing = items.find(item => !state.owned[item.id] && canBuy(state, item))
    if (missing) return missing
  }
  const generator = items.find(item => item.energy)
  if (!state.owned[generator.id] && canBuy(state, generator)) return generator
  const base = incomeRate(state)
  let best, score = 0
  for (const item of items) {
    if (!available(state, item) || (!item.growth && state.owned[item.id])) continue
    const { gold, energy, research } = cost(state, item)
    if (state.energy < energy || state.research < research) continue
    const next = { ...state, owned: { ...state.owned, [item.id]: state.owned[item.id] + 1 } }
    const benefit = (incomeRate(next) - base) / (gold ?? 1)
    if (benefit > score) {
      best = item
      score = benefit
    }
  }
  return best ?? items.find(item => canBuy(state, item))
}

function simulate(pick, participate) {
  const state = start()
  let first, bottleneck, allNews, research, complete, fevers = 0
  const duration = 1200
  for (let second = 1; second <= duration; second++) {
    if (!state.owned.field) grow(state)
    if (participate && discover(state)) fevers++
    advance(state, 1)
    if (first && second % saleInterval === 0 && state.stock >= 1) bottleneck ??= second
    if (headlines(state).length === news.length) allNews ??= second
    const item = pick(state)
    if (item && buy(state, item)) first ??= second
    if (state.owned.seed && state.owned.brand) research ??= second
    if (Object.values(state.owned).every(Boolean)) complete ??= second
    for (const key of ['stock', 'gold', 'energy', 'research']) {
      assert.ok(Number.isFinite(state[key]) && state[key] >= 0, key)
    }
    assert.ok(Math.abs(state.stock + state.sold - state.made) < 1e-6)
  }
  const goldPerSecond = Number((state.revenue / duration).toFixed(3))
  return { first, bottleneck, research, allNews, complete, fevers, revenue: Math.floor(state.revenue), goldPerSecond }
}

for (const participate of [false, true]) {
  console.log(participate ? '피버 참여' : '피버 미참여')
  console.table({
    '효율': simulate(efficient, participate),
    '임의': simulate(randomPicker(27), participate)
  })
}
