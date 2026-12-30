import assert from 'node:assert/strict'
import { test } from 'node:test'
import { carrot, items, fever, news, study, saleInterval } from '../data.mjs'
import {
  start, advance, grow, available, canBuy, buy, cost, rates, discover, visitor, headlines, restore, pendingGuide
} from '../game.mjs'

test('통합 명세 T01: 생산 12, 판매 8→16, 경계당 한 번씩 정산한다', t => {
  const state = start()
  state.owned.field = 8
  // 통합 명세의 예제 속도는 상점 품목의 기본 조합과 달라 이 시험 안에서만 사용한다.
  const base = carrot.sales
  t.after(() => { carrot.sales = base })
  carrot.sales = 8
  const log = []
  const record = payout => log.push(payout)
  advance(state, 5, record)
  assert.deepEqual([state.stock, state.gold], [20, 40])
  carrot.sales = 16
  advance(state, 5, record)
  assert.deepEqual([state.stock, state.gold], [0, 120])
  const resumed = restore(JSON.stringify(state))
  advance(resumed, 0.01, record)
  assert.deepEqual(log, [
    { round:5, sold:40, income:40 }, { round:10, sold:80, income:80 }
  ])
  const middle = start()
  middle.stock = middle.made = 100
  carrot.sales = 8
  advance(middle, 2)
  carrot.sales = 16
  advance(middle, 3)
  assert.equal(middle.sold, 64)
})

const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const { field, stand, house, hoe, seed, brand, sun } = catalog

test('밭 없이 가판대만 산 경우에도 강화 첫 공개 조건을 진열대가 채운다', () => {
  const state = start()
  state.revenue = state.gold = catalog.shelf.goal
  state.introduced.push('sales', 'power')
  assert.ok(buy(state, stand))
  assert.equal(pendingGuide(state), 'boost')
  assert.equal(available(state, hoe), false)
  assert.ok(available(state, catalog.shelf))
})

test('정산 전과 빈 정산은 수익을 표시하지 않고 밀린 여러 정산은 한 번에 합산한다', () => {
  const state = start()
  assert.equal(advance(state, 4), undefined)
  assert.deepEqual(advance(state, 1), { sold:0, income:0 })
  state.owned.field = 1
  const payout = advance(state, 17)
  assert.deepEqual(payout, { sold:15, income:15 })
  assert.equal(state.cycle, 2)
  assert.equal(state.stock, 10.5)
  assert.equal(state.gold, payout.income)
  assert.equal(advance(state, 0.25), undefined)
})

test('연속 판매와 정산 판매는 같은 설비에서 20분간 누적 수입이 같다', () => {
  for (const stands of [0, 1]) {
    const state = start()
    state.owned.field = state.owned.brand = 1
    state.owned.stand = stands
    const rate = rates(state)
    const perSecond = Math.min(rate.sales, rate.production) * rate.price
    advance(state, 1200)
    close(state.revenue / 1200, perSecond)
    close(state.stock + state.sold, state.made)
  }
})

test('해금 안내는 선행 시설을 확인하고 표시한 분야만 저장한다', () => {
  const state = start()
  assert.equal(pendingGuide(state), undefined)
  state.revenue = state.gold = 900
  assert.equal(pendingGuide(state), 'sales')
  state.introduced.push('sales')
  assert.equal(pendingGuide(state), 'power')
  assert.ok(buy(state, field))
  assert.equal(pendingGuide(state), 'boost')
  state.introduced.push('boost')
  const resumed = restore(JSON.stringify(state))
  assert.equal(pendingGuide(resumed), 'power')
  resumed.introduced.push('power')
  assert.equal(pendingGuide(resumed), 'lab')
  resumed.introduced.push('lab')
  assert.equal(pendingGuide(restore(JSON.stringify(resumed))), undefined)
})

test('기존 진행의 열린 탭과 앞으로 해금될 탭을 구분한다', () => {
  const legacy = start()
  delete legacy.cycle
  delete legacy.capacity
  delete legacy.introduced
  legacy.revenue = legacy.gold = 500
  const resumed = restore(JSON.stringify(legacy))
  assert.equal(pendingGuide(resumed), undefined)
  assert.ok(buy(resumed, field))
  assert.equal(pendingGuide(resumed), 'boost')
  resumed.introduced.push('boost')
  resumed.revenue = 900
  assert.equal(pendingGuide(resumed), 'lab')
  assert.throws(() => restore(JSON.stringify({ ...resumed, introduced: ['unknown'] })))
})

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`)
}

test('연타 직후에는 재고만 늘고 첫 매출이 가격 공개와 구매를 분리한다', () => {
  const state = start()
  for (let i = 0; i < 1000; i++) grow(state)
  assert.equal(state.stock, 1000 * carrot.click)
  assert.equal(state.gold, 0)
  assert.ok(!available(state, field))
  advance(state, saleInterval - 0.001)
  assert.equal(state.stock, 1000 * carrot.click)
  assert.equal(state.gold, 0)
  assert.ok(!available(state, field))
  advance(state, 0.001)
  assert.equal(state.sold, carrot.sales * saleInterval)
  assert.equal(state.stock, state.made - state.sold)
  assert.equal(state.gold, state.sold * carrot.price)
  assert.ok(available(state, field))
  assert.ok(!canBuy(state, field))
  advance(state, 40 - saleInterval)
  assert.ok(buy(state, field))
  assert.ok(!buy(state, field))
  assert.equal(state.gold, 0)
  assert.ok(available(state, stand))
  assert.equal(cost(state, field).gold, Math.ceil(field.cost.gold * field.growth))
})

test('판매 병목으로 누적된 재고를 판매 시설 구매 후 소진한다', () => {
  const state = start()
  Object.assign(state, { revenue: 500, gold: 500 })
  assert.ok(buy(state, field))
  advance(state, 10)
  assert.equal(state.stock, 5)
  assert.ok(buy(state, stand))
  advance(state, saleInterval)
  assert.equal(state.stock, 0)
  assert.equal(state.made, state.sold)
  assert.ok(buy(state, hoe))
  assert.ok(!buy(state, hoe))
  assert.equal(rates(state).production, field.production * hoe.factor)
  assert.ok(buy(state, field))
  assert.equal(rates(state).production, 2 * field.production * hoe.factor)
})

test('복합 비용은 원자적으로 결제하고 유지비를 부과하지 않는다', () => {
  const state = start()
  Object.assign(state, { revenue: 1000, gold: sun.cost.gold + house.cost.gold })
  assert.ok(buy(state, sun))
  for (const missing of ['energy', 'gold']) {
    Object.assign(state, house.cost)
    state[missing]--
    const before = structuredClone(state)
    assert.ok(!buy(state, house))
    assert.deepEqual(state, before)
  }
  state.gold++
  assert.ok(buy(state, house))
  assert.equal(state.energy, 0)
  assert.equal(state.gold, 0)
  advance(state, 10)
  assert.equal(state.energy, sun.energy * 10)
  assert.equal(state.made, house.production * 10)
})

test('수동 재배만으로 연구 해금 경계에 정확히 도달해도 유한한 값이 저장된다', () => {
  const state = start()
  for (let n = 0; n < study.goal; n++) grow(state)
  advance(state, study.goal + 12)
  assert.equal(state.research, 12 * study.rate)
  assert.deepEqual(restore(JSON.stringify(state)), state)
})

test('연구는 두 순서 모두 가능하고, 생산과 판매 단가 효과가 분리된다', () => {
  for (const order of [[seed, brand], [brand, seed]]) {
    const state = start()
    state.owned.field = 1
    advance(state, study.goal + 100)
    assert.ok(buy(state, order[0]))
    assert.ok(!buy(state, order[1]))
    advance(state, 100)
    assert.ok(buy(state, order[1]))
    assert.equal(rates(state).production, field.production * seed.productionFactor)
    assert.equal(rates(state).price, carrot.price * brand.priceFactor)
    assert.equal(state.research, 0)
  }
})

test('피버 중복과 누락, 종료 경계를 포함하는 긴 업데이트를 검증한다', () => {
  const state = start()
  state.owned.field = 1
  advance(state, fever.start)
  const missed = structuredClone(state)
  assert.ok(visitor(state))
  assert.ok(discover(state))
  assert.ok(!discover(state))
  assert.equal(rates(state).production, rates(missed).production)
  advance(state, fever.interval)
  advance(missed, fever.interval)
  const boosted = Math.floor((fever.start + fever.duration) / saleInterval) -
    Math.floor(fever.start / saleInterval)
  assert.equal(state.gold - missed.gold, boosted * saleInterval * carrot.sales * carrot.price * (fever.income - 1))
  assert.equal(state.stock, missed.stock)
  assert.deepEqual(rates(state), rates(missed))
  assert.ok(visitor(missed))
  assert.ok(visitor(state))
})

test('구매와 새로고침 뒤 누적 매출에 따른 해금과 뉴스가 유지된다', () => {
  let state = start()
  assert.equal(headlines(state).length, 1)
  state.revenue = state.gold = news.at(-1).goal
  assert.ok(buy(state, field))
  assert.ok(buy(state, hoe))
  assert.ok(!available(state, catalog.mirror))
  assert.ok(buy(state, sun))
  state.seen.push(field.id)
  advance(state, fever.start)
  discover(state)
  const saved = JSON.stringify(state)
  assert.deepEqual(restore(saved), state)
  state = restore(saved)
  assert.equal(headlines(state).length, news.length)
  assert.ok(available(state, catalog.mirror))
  advance(state, 600)
  assert.deepEqual(headlines(state), news)
  assert.equal(new Set(headlines(state).map(entry => entry.title)).size, news.length)
  assert.deepEqual(restore(null), start())
  assert.throws(() => restore('{'))
  assert.throws(() => restore(JSON.stringify({ ...state, version: 123 })))
  assert.throws(() => restore(JSON.stringify({ ...state, energy: -1 })))
  assert.throws(() => restore(JSON.stringify({ ...state, stock: Infinity })))
})

test('동일한 300초를 한 번 또는 0.1초씩 계산해도 공급 제한과 피버 종료 결과가 같다', () => {
  const state = start()
  state.owned.field = 1
  state.owned.stand = 1
  state.revenue = study.goal - 80
  advance(state, fever.start)
  discover(state)
  const split = structuredClone(state)
  advance(state, 300)
  for (let i = 0; i < 3000; i++) advance(split, 0.1)
  for (const key of ['time', 'stock', 'made', 'sold', 'gold', 'revenue', 'research', 'cycle', 'capacity']) {
    close(split[key], state[key])
  }
  assert.equal(split.stock, 0)
  assert.deepEqual(restore(JSON.stringify(split)), split)
})

test('중간에 가판대를 사고 강화하면 각 구간의 판매 한도만 더한다', () => {
  const state = start()
  Object.assign(state, { revenue: 1000, gold: 1000, made: 100, stock: 100 })
  advance(state, 2)
  assert.ok(buy(state, stand))
  advance(state, 1)
  assert.ok(buy(state, catalog.shelf))
  advance(state, 2)
  assert.equal(state.sold, 2 * 1 + 1 * 4 + 2 * 7)
  assert.equal(state.gold, 1000 - stand.cost.gold - catalog.shelf.cost.gold + state.sold)
  assert.equal(state.stock + state.sold, state.made)
})

test('빈 주기의 한도는 사라지고 소수 재고가 정확히 한 번만 정산된다', () => {
  const state = start()
  advance(state, 2 * saleInterval)
  for (let i = 0; i < 10; i++) grow(state)
  advance(state, saleInterval)
  assert.equal(state.sold, 5)
  state.owned.field = 1
  state.owned.stand = 1
  advance(state, saleInterval)
  assert.equal(state.sold, 17.5)
  assert.equal(state.stock, 0)
  assert.equal(state.gold, state.sold)
})

test('중간 저장은 정산 진척을 유지하고 직후 저장은 이중 정산을 막는다', () => {
  const state = start()
  state.owned.field = 1
  advance(state, 4.75)
  const resumed = restore(JSON.stringify(state))
  close(resumed.cycle, 4.75)
  close(resumed.capacity, 4.75)
  assert.equal(resumed.gold, 0)
  advance(resumed, 0.25)
  assert.equal(resumed.gold, 5)
  assert.equal(resumed.stock, 2.5)
  const after = restore(JSON.stringify(resumed))
  advance(after, 0.01)
  assert.equal(after.gold, 5)
  assert.equal(after.sold, 5)
  for (const change of [{ cycle: -1 }, { cycle: saleInterval }, { capacity: -1 }]) {
    assert.throws(() => restore(JSON.stringify({ ...state, ...change })))
  }
})

test('구버전 저장은 과거 생산·매출을 유지하고 남은 재고부터 새 주기를 시작한다', () => {
  const legacy = start()
  Object.assign(legacy, { version: 1, time: 43, sold: 43, gold: 43, revenue: 43, made: 53, stock: 10 })
  delete legacy.cycle
  delete legacy.capacity
  const state = restore(JSON.stringify(legacy))
  advance(state, 4)
  assert.equal(state.gold, 43)
  advance(state, 1)
  assert.equal(state.gold, 48)
  assert.equal(state.stock, 5)
})

test('피버는 정산 시점에 적용하고 종료와 겹치는 마지막 회차까지 포함한다', () => {
  const state = start()
  state.owned.field = 1
  advance(state, fever.start + 1)
  assert.ok(discover(state))
  const before = state.gold
  advance(state, 4)
  assert.equal(state.gold - before, 5 * fever.income)
  const last = start()
  last.owned.field = 1
  advance(last, fever.start)
  assert.ok(discover(last))
  advance(last, fever.duration - saleInterval)
  const previous = last.gold
  advance(last, saleInterval)
  assert.equal(last.gold - previous, saleInterval * carrot.price * carrot.sales * fever.income)
  assert.equal(rates(last).price, carrot.price)
  advance(last, saleInterval)
  assert.equal(last.gold - previous, saleInterval * carrot.price * carrot.sales * (fever.income + 1))
})

test('연구는 주기 중간에 조건을 채울 만큼 재고가 있어도 매출이 정산된 뒤에 시작한다', () => {
  const state = start()
  state.revenue = study.goal - 1
  grow(state)
  advance(state, saleInterval - 1)
  assert.equal(rates(state).research, 0)
  advance(state, 1)
  assert.equal(state.research, 0)
  assert.equal(rates(state).research, study.rate)
  advance(state, 2)
  assert.equal(state.research, 2 * study.rate)
})
