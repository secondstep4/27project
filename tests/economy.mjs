import assert from 'node:assert/strict'
import { test } from 'node:test'
import { feverGuest, feverMultiplier, feverInterval, feverDuration, harvestSize, effectiveCarrots, rollPatron } from '../game.mjs'
import { carrot, items, fever, news, study, saleInterval, products } from '../data.mjs'
import {
  start, advance, forecast, grow, available, canBuy, buy, cost, shopStock, rates, discover, visitor, headlines, restore, pendingGuide
} from '../game.mjs'

test('통합 명세 T01: 생산 12, 판매 8→16, 경계당 한 번씩 정산한다', t => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
  state.owned.field = 8
  state.period = 5 // 기존 5초 예제의 정산량도 보존한다.
  // 통합 명세의 예제 속도는 상점 품목의 기본 조합과 달라 이 시험 안에서만 사용한다.
  const base = carrot.sales
  t.after(() => { carrot.sales = base })
  carrot.sales = 8
  const log = []
  const record = payout => log.push(payout)
  advance(state, 5, record)
  assert.deepEqual([state.stock, state.gold], [20, 40])
  carrot.sales = 16
  state.period = 5
  advance(state, 5, record)
  assert.deepEqual([state.stock, state.gold], [0, 120])
  const resumed = restore(JSON.stringify(state))
  advance(resumed, 0.01, record)
  assert.deepEqual(log, [
    { round:5, sold:40, income:40 }, { round:10, sold:80, income:80 }
  ])
  const middle = start()
  middle.period = 5
  middle.stock = middle.made = 100
  carrot.sales = 8
  advance(middle, 2)
  carrot.sales = 16
  advance(middle, 3)
  assert.equal(middle.sold, 64)
})

const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const { field, stand, house, hoe, seed, brand, sun } = catalog

test('밭 없이 가판대만 산 경우에도 연구 첫 공개 조건을 진열대가 채운다', () => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
  state.revenue = state.gold = catalog.shelf.goal
  state.introduced.push('sales', 'farm', 'power')
  assert.ok(buy(state, stand))
  assert.equal(pendingGuide(state), 'lab')
  assert.equal(available(state, hoe), false)
  assert.ok(available(state, catalog.shelf))
})

test('정산 전과 빈 정산은 수익을 표시하지 않고 밀린 여러 정산은 한 번에 합산한다', () => {
  const state = start()
  assert.equal(advance(state, saleInterval - 1), undefined)
  assert.deepEqual(advance(state, 1), { sold:0, income:0 })
  state.owned.field = 1
  const payout = advance(state, 5 * saleInterval + 2)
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

test('첫 구매 안내는 판매 → 생산 → 발전 → 연구 순으로 선행 시설과 현재 잔액을 확인한다', () => {
  const state = start()
  state.life = 0 // 기존 연구 및 시설 규칙
  assert.equal(pendingGuide(state), undefined)
  state.revenue = state.gold = 900
  assert.equal(pendingGuide(state), 'sales')
  state.introduced.push('sales')
  assert.equal(pendingGuide(state), 'farm')
  state.introduced.push('farm')
  assert.equal(pendingGuide(state), 'power')
  assert.ok(buy(state, field))
  assert.equal(pendingGuide(state), 'lab')
  state.introduced.push('boost')
  const resumed = restore(JSON.stringify(state))
  assert.equal(pendingGuide(resumed), 'power')
  assert.deepEqual(resumed.introduced, ['sales','farm','lab'])
  resumed.introduced.push('power')
  assert.equal(pendingGuide(restore(JSON.stringify(resumed))), undefined)
})

test('기존 진행의 열린 탭과 앞으로 해금될 탭을 구분한다', () => {
  const legacy = start()
  delete legacy.life
  delete legacy.dream
  delete legacy.cycle
  delete legacy.capacity
  delete legacy.introduced
  legacy.revenue = legacy.gold = 500
  const resumed = restore(JSON.stringify(legacy))
  assert.equal(pendingGuide(resumed), undefined)
  assert.ok(buy(resumed, field))
  assert.equal(pendingGuide(resumed), 'lab')
  resumed.introduced.push('lab')
  resumed.revenue = 900
  assert.equal(pendingGuide(resumed), undefined)
  assert.throws(() => restore(JSON.stringify({ ...resumed, introduced: ['unknown'] })))
})

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`)
}

test('재고는 구매에 쓸 수 없고 판매 대금이 첫 가격을 채우면 살 수 있다', () => {
  const state = start()
  for (let i = 0; i < 1000; i++) grow(state)
  assert.equal(state.stock, 1000 * carrot.click)
  assert.equal(state.gold, 0)
  assert.ok(!canBuy(state, field))
  advance(state, saleInterval - 0.001)
  assert.equal(state.stock, 1000 * carrot.click)
  assert.equal(state.gold, 0)
  assert.ok(!canBuy(state, field))
  advance(state, 0.001)
  assert.equal(state.sold, carrot.sales * saleInterval)
  assert.equal(state.stock, state.made - state.sold)
  assert.equal(state.gold, state.sold * carrot.price)
  assert.ok(available(state, field))
  assert.ok(!canBuy(state, field))
  advance(state, Math.ceil(field.cost.gold / saleInterval) * saleInterval - saleInterval)
  assert.ok(buy(state, field))
  assert.ok(!buy(state, field))
  assert.equal(state.gold, state.revenue - field.cost.gold)
  assert.ok(!canBuy(state, stand))
  assert.equal(cost(state, field).gold, Math.ceil(field.cost.gold * field.growth))
})

test('판매 병목으로 누적된 재고를 판매 시설 구매 후 소진한다', () => {
  const state = start()
  Object.assign(state, { revenue: 500, gold: 500 })
  assert.ok(buy(state, field))
  advance(state, 3 * saleInterval)
  assert.equal(state.stock, 1.5 * saleInterval)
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

test('온실은 골드로 건설하고 가동 시간만큼 전기를 쓴다', () => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
  state.revenue = 1000
  state.gold = house.cost.gold - 1
  state.energy = 3
  const before = structuredClone(state)
  assert.ok(!buy(state, house))
  assert.deepEqual(state, before)
  state.gold++
  assert.ok(buy(state, house))
  assert.equal(state.energy, 3)
  advance(state, 2)
  assert.equal(state.energy, 1)
  advance(state, 2)
  assert.equal(state.energy, 0)
  assert.equal(state.made, house.production * 3.5)
  state.gold = sun.cost.gold
  assert.ok(buy(state, sun))
  advance(state, 1)
  assert.equal(state.made, house.production * 4.5)
})

test('물류소 전력 소진 시점부터 판매 한도와 정산 예측을 함께 낮춘다', () => {
  const s = start()
  s.stock = s.made = 5000
  s.owned.express = 1
  s.energy = 1
  const expected = forecast(s)
  const resumed = structuredClone(s)
  advance(s, 3)
  advance(resumed, 1)
  advance(resumed, 2)
  assert.equal(s.sold, carrot.sales * 3 + catalog.express.sales * 2)
  assert.equal(s.sold, expected.sold)
  assert.equal(s.sold, resumed.sold)
  assert.equal(s.stock, expected.remaining)
  assert.equal(s.energy, 0)
})

test('수동 재배만으로 연구 해금 경계에 정확히 도달해도 유한한 값이 저장된다', () => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
  for (let n = 0; n < study.goal; n++) grow(state)
  advance(state, study.goal + 12)
  assert.equal(state.research, 12 * study.rate)
  assert.deepEqual(restore(JSON.stringify(state)), state)
})

test('연구는 두 순서 모두 가능하고, 생산과 판매 단가 효과가 분리된다', () => {
  for (const order of [[seed, brand], [brand, seed]]) {
    const state = start()
    state.life = 0
    state.owned.field = 1
    advance(state, study.goal + (catalog.division.cost.research + order[0].cost.research) / study.rate)
    assert.ok(buy(state, catalog.division))
    assert.ok(buy(state, order[0]))
    assert.ok(!buy(state, order[1]))
    advance(state, order[1].cost.research / study.rate)
    assert.ok(buy(state, order[1]))
    assert.equal(rates(state).production, field.production * seed.productionFactor)
    assert.equal(rates(state).price, carrot.price * brand.priceFactor)
    assert.equal(state.research, 0)
  }
})

test('피버는 수동 재배를 10개 늘리고 판매 한도에만 배율을 적용한다', () => {
  const s = start()
  advance(s, fever.start)
  const base = rates(s)
  assert.ok(visitor(s))
  assert.ok(discover(s))
  assert.ok(!discover(s))
  assert.equal(rates(s).price, base.price)
  assert.equal(rates(s).production, base.production)
  assert.equal(rates(s).sales, base.sales * fever.salesFactor)
  assert.equal(grow(s), carrot.click + 10)
  assert.equal(grow(s), carrot.click + 10)
  assert.equal(s.stock, 2 * (carrot.click + 10))
  const before = forecast(s)
  advance(s, before.left)
  assert.equal(s.sold, 2 * base.sales + fever.salesFactor * base.sales)
  assert.equal(s.gold, s.sold * base.price)
  assert.equal(s.stock + s.sold, s.made)
  advance(s, fever.duration - before.left)
  assert.deepEqual(rates(s), base)
  assert.equal(grow(s), carrot.click)
  advance(s, fever.interval - fever.duration)
  assert.ok(visitor(s))
})

test('피버 중 재고가 부족하면 가진 당근만 정산하고 남은 한도는 이월하지 않는다', () => {
  const s = start()
  advance(s, fever.start)
  assert.ok(discover(s))
  grow(s)
  advance(s, forecast(s).left)
  assert.equal(s.sold, 2 + fever.salesFactor)
  assert.equal(s.capacity, 0)
  const stock = s.stock
  advance(s, saleInterval)
  assert.equal(s.sold, s.made)
  assert.equal(s.stock, 0)
  assert.equal(s.gold, s.sold * carrot.price)
  assert.equal(stock, carrot.click + fever.extraClick - 2 - fever.salesFactor)
})

test('피버 손님은 마짱·라인 크라프트·스틸 인 러브 3인을 무작위 3교대로 연속 중복 없이 순환한다', () => {
  const s = start()
  const seenCycles = new Set()
  let prev = null
  for (let cycle = 0; cycle < 6; cycle++) {
    const trio = []
    for (let step = 0; step < 3; step++) {
      const slot = cycle * 3 + step
      const guest = feverGuest(s, fever.start + slot * fever.interval)
      assert.ok(fever.guests.includes(guest))
      if (prev) assert.notEqual(guest, prev)
      prev = guest
      trio.push(guest)
    }
    assert.deepEqual([...trio].sort(), [...fever.guests].sort())
    seenCycles.add(trio.join(','))
  }
  assert.ok(seenCycles.size >= 2)
  // 다른 시드에서는 다른 3교대 순서가 나온다.
  const alt = start()
  alt.feverSeed = 77777
  const seqA = [0, 1, 2, 3, 4, 5].map(slot => feverGuest(s, fever.start + slot * fever.interval)).join(',')
  const seqB = [0, 1, 2, 3, 4, 5].map(slot => feverGuest(alt, fever.start + slot * fever.interval)).join(',')
  assert.notEqual(seqA, seqB)
})

test('현재 피버 손님만 발견할 수 있고 저장·복원 뒤에도 같은 손님과 5배 판매 한도를 유지한다', () => {
  const s = start()
  s.feverSeed = 12345
  s.stock = s.made = 500
  advance(s, fever.start + 2)
  const current = feverGuest(s)
  const other = fever.guests.find(id => id !== current)
  assert.ok(!discover(s, other))
  assert.ok(discover(s, current))
  const resumed = restore(JSON.stringify(s))
  assert.equal(feverGuest(resumed), current)
  assert.equal(feverMultiplier(resumed), fever.salesFactor)
  assert.ok(!discover(resumed))
  advance(resumed, fever.duration - saleInterval)
  const next = forecast(resumed)
  const before = resumed.gold
  advance(resumed, saleInterval)
  assert.equal(resumed.gold - before, next.income)
  assert.equal(next.income, saleInterval * carrot.sales * carrot.price * fever.salesFactor)
  assert.equal(rates(resumed).price, carrot.price)
})

test('이전 저장(feverSeed 없음 · 구 mcqueenAt 포함)도 손상 없이 복원하고 피버 효과를 유지한다', () => {
  const s = start()
  s.time = fever.start
  s.revenue = 20000
  s.until = s.time + fever.duration
  s.mcqueenAt = fever.start + fever.interval
  delete s.feverSeed
  delete s.kitchenSince
  const migrated = restore(JSON.stringify(s))
  assert.equal(migrated.feverSeed, 0)
  assert.ok(fever.guests.includes(feverGuest(migrated)))
  assert.equal(rates(migrated).price, carrot.price)
  assert.equal(rates(migrated).sales, carrot.sales * fever.salesFactor)
  assert.deepEqual(restore(JSON.stringify(migrated)), migrated)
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
  close(split.stock, split.cycle * rates(split).production)
  assert.deepEqual(restore(JSON.stringify(split)), split)
})

test('중간에 가판대를 사고 강화하면 각 구간의 판매 한도만 더한다', () => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
  Object.assign(state, { revenue: 1000, gold: 1000, made: 100, stock: 100 })
  advance(state, 1)
  assert.ok(buy(state, stand))
  advance(state, 1)
  assert.ok(buy(state, catalog.shelf))
  advance(state, 1)
  assert.equal(state.sold, 1 + (1 + stand.sales) + (1 + stand.sales * catalog.shelf.factor))
  assert.equal(state.gold, 1000 - stand.cost.gold - catalog.shelf.cost.gold + state.sold)
  assert.equal(state.stock + state.sold, state.made)
})

test('빈 주기의 한도는 사라지고 소수 재고가 정확히 한 번만 정산된다', () => {
  const state = start()
  advance(state, 2 * saleInterval)
  for (let i = 0; i < 10; i++) grow(state)
  advance(state, saleInterval)
  assert.equal(state.sold, saleInterval)
  state.owned.field = 1
  state.owned.stand = 1
  advance(state, saleInterval)
  assert.equal(state.sold, 10 + 1.5 * saleInterval)
  assert.equal(state.stock, 0)
  assert.equal(state.gold, state.sold)
})

test('중간 저장은 정산 진척을 유지하고 직후 저장은 이중 정산을 막는다', () => {
  const state = start()
  state.owned.field = 1
  advance(state, 2.75)
  const resumed = restore(JSON.stringify(state))
  close(resumed.cycle, 2.75)
  close(resumed.capacity, 2.75)
  assert.equal(resumed.gold, 0)
  advance(resumed, 0.25)
  assert.equal(resumed.gold, 3)
  assert.equal(resumed.stock, 1.5)
  const after = restore(JSON.stringify(resumed))
  advance(after, 0.01)
  assert.equal(after.gold, 3)
  assert.equal(after.sold, 3)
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
  advance(state, saleInterval - 1)
  assert.equal(state.gold, 43)
  advance(state, 1)
  assert.equal(state.gold, 43 + saleInterval)
  assert.equal(state.stock, 10 - saleInterval)
})

test('피버 만료 전후의 판매량을 분리하고 품질 연구의 단가는 유지한다', () => {
  const s = start()
  s.life = 0
  s.owned.division = s.owned.brand = 1
  s.stock = s.made = 1000
  advance(s, fever.start)
  const price = rates(s).price
  assert.ok(discover(s))
  advance(s, fever.duration - 1)
  const continued = restore(JSON.stringify(s))
  const preview = forecast(continued)
  const gold = continued.gold
  const expected = continued.capacity + carrot.sales * (fever.salesFactor + preview.left - 1)
  assert.equal(preview.sold, expected)
  assert.equal(preview.income, expected * price)
  advance(continued, preview.left)
  assert.equal(continued.gold - gold, preview.income)
  assert.equal(rates(continued).sales, carrot.sales)
  assert.equal(rates(continued).price, price)
  assert.equal(continued.stock + continued.sold, continued.made)
})

test('연구는 주기 중간에 조건을 채울 만큼 재고가 있어도 매출이 정산된 뒤에 시작한다', () => {
  const state = start()
  state.life = 0 // 회차 도입 전 저장 규칙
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

test('RV05 · 가속 구매와 새로고침이 누적 판매 한도와 재고를 보존한다', () => {
  const s = start()
  s.revenue = s.gold = 50000
  s.stock = s.made = 300
  s.owned.field = 1
  s.owned.stand = 1
  s.owned.shelf = 1
  const rate = rates(s).sales
  advance(s, 1.5)
  const saved = structuredClone(s)
  const next = forecast(s)
  assert.deepEqual(s, saved)
  assert.equal(next.sold, rate * 3)
  assert.ok(buy(s, catalog.dispatch))
  assert.equal(s.period, 2)
  assert.equal(s.cycle, 1)
  assert.equal(s.capacity, rate * 1.5)
  const resumed = restore(JSON.stringify(s))
  const predicted = forecast(resumed)
  advance(resumed, predicted.left)
  assert.equal(resumed.sold, predicted.sold)
  assert.equal(resumed.stock, predicted.remaining)
  assert.equal(resumed.revenue, 50000 + predicted.income)
  assert.ok(buy(resumed, catalog.rapid))
  assert.equal(resumed.period, 1)
  assert.equal(advance(resumed, 0), undefined)
  advance(resumed, 3)
  assert.equal(resumed.sold, rate * 5.5)
  assert.equal(resumed.sold + resumed.stock, resumed.made)
})

test('RV05 · 구형 5초 정산을 이어받아 기존 한도를 정산한 뒤 새 주기를 시작한다', () => {
  const prior = start()
  prior.stock = prior.made = 50
  prior.cycle = 4
  prior.capacity = 4
  delete prior.period
  const restored = restore(JSON.stringify(prior))
  assert.equal(restored.period, 5)
  advance(restored, 0.5)
  const again = restore(JSON.stringify(restored))
  advance(again, 0.5)
  assert.equal(again.gold, 5)
  assert.equal(again.stock, 45)
  assert.equal(again.period, saleInterval)
  advance(again, saleInterval)
  assert.equal(again.gold, 5 + saleInterval)
  assert.equal(again.stock + again.sold, again.made)
})

test('RV03 · 남은 전력, 발전량, 소비량으로 실제 동작과 예상 정산을 일치시킨다', () => {
  const s = start()
  s.life = 0 // 회차 도입 전 저장 규칙
  s.owned.kitchen = 3
  s.owned.sun = 1
  s.owned.stand = 2000
  s.energy = 1
  const kp = catalog.kitchen.production
  const r = rates(s)
  assert.equal(r.energyChange, -1)
  assert.equal(r.shortage, false)
  const prediction = forecast(s, r)
  const split = structuredClone(s)
  advance(s, 3)
  for (let i = 0; i < 30; i++) advance(split, 0.1)
  assert.equal(s.energy, 0)
  close(s.sold, prediction.sold)
  close(s.gold, prediction.income)
  close(s.stock, prediction.remaining)
  assert.equal(rates(s).shortage, true)
  assert.equal(rates(s).energyChange, 0)
  close(rates(s).production, 3 * kp * (0.5 + 0.5 * (2 / 3)))
  s.owned.sun++
  assert.equal(rates(s).shortage, false)
  assert.equal(rates(s).production, 3 * kp)
  close(split.sold, prediction.sold)
})

test('정산 간격을 줄여도 판매 상한은 같고 피버 경계의 매출은 한 번만 반영된다', () => {
  for (const period of [3, 2, 1]) {
    const s = start()
    s.life = 0 // 기존 회차의 강화 비용
    s.revenue = s.gold = 50000
    s.owned.stand = s.owned.shelf = 1
    s.stock = s.made = 5000
    for (const id of ['dispatch','rapid'].slice(0, 3 - period)) {
      assert.ok(buy(s, items.find(item => item.id === id)))
    }
    const seen = new Set()
    const sale = entry => {
      assert.ok(!seen.has(entry.round))
      seen.add(entry.round)
    }
    advance(s, 60, sale)
    assert.equal(s.sold, 60 * rates(s).sales)
    assert.equal(seen.size, 60 / period)
    advance(s, 5, sale)
    assert.ok(discover(s))
    const before = s.revenue
    const bonus = forecast(s)
    const continued = restore(JSON.stringify(s))
    advance(continued, bonus.left, sale)
    assert.equal(continued.revenue - before, bonus.income)
    assert.equal(continued.sold + continued.stock, continued.made)
  }
})

test('RV03 · 비축 에너지 소진 전후와 매출 주기 경계에서 전력 감소를 구분한다', () => {
  const s = start()
  s.life = 0 // 기존 연구 및 시설 규칙
  s.energy = 2
  s.owned.kitchen = 2
  s.owned.brand = 1
  s.owned.division = 1
  const kp = catalog.kitchen.production
  const full = rates(s)
  assert.equal(full.demand, 2)
  assert.equal(full.energyChange, -2)
  assert.equal(full.shortage, false)
  advance(s, 0.75)
  assert.equal(s.energy, 0.5)
  assert.equal(rates(s).production, 2 * kp)
  advance(s, 0.25)
  assert.equal(s.energy, 0)
  assert.equal(rates(s).energyChange, 0)
  assert.equal(rates(s).shortage, true)
  assert.equal(rates(s).production, kp)
  s.owned.sun = 1
  const balanced = rates(s)
  assert.equal(balanced.production, 2 * kp)
  assert.equal(balanced.shortage, false)
  assert.equal(balanced.energyChange, 0)
})

test('출하 연구, 판매 한도 변경, 저장이 한 주기 안에서 겹쳐도 한 번만 지급한다', () => {
  let s = start()
  s.life = 0 // 기존 회차의 강화 비용
  s.stock = s.made = 1000
  s.revenue = s.gold = 50000
  s.owned.stand = s.owned.shelf = 1
  const perSec = rates(s).sales
  advance(s, 2)
  assert.equal(s.capacity, perSec * 2)
  assert.ok(buy(s, catalog.dispatch))
  assert.ok(!buy(s, catalog.dispatch))
  assert.ok(buy(s, catalog.rapid))
  assert.equal(s.period, 1)
  assert.equal(s.sold, 0)
  assert.equal(s.capacity, perSec * 2)
  s = restore(JSON.stringify(s))
  assert.ok(buy(s, catalog.stand))
  const next = forecast(s)
  const beforeGold = s.gold
  const beforeStock = s.stock
  advance(s, next.left)
  close(s.gold, beforeGold + next.income)
  close(s.stock, beforeStock - next.sold)
  assert.equal(s.cycle, 0)
  const resumed = restore(JSON.stringify(s))
  advance(resumed, 0.001)
  assert.equal(resumed.sold, s.sold)
  assert.deepEqual(resumed.owned, s.owned)
})

test('연구 전에는 담당자가 합류하고 분열물약 연구 후에만 복제를 해금한다', () => {
  const s = start()
  s.life = 0 // 회차 도입 전 저장 규칙
  s.revenue = s.gold = study.goal
  s.research = 300
  const first = catalog.division
  assert.equal(available(s, first), true)
  assert.equal(available(s, seed), false)
  assert.equal(buy(s, seed), false)
  assert.equal(buy(s, first), true)
  assert.equal(s.research, 300 - first.cost.research)
  assert.ok(available(s, seed) && available(s, brand))
  assert.ok(buy(s, seed))
  assert.ok(!buy(s, first))
  const old = structuredClone(s)
  delete old.life
  delete old.dream
  delete old.owned.division
  const resumed = restore(JSON.stringify(old))
  assert.equal(resumed.owned.division, 1)
  assert.equal(resumed.owned.seed, 1)
})

test('생산 탭의 수확 장갑은 직접 재배에만 적용되고 피버와 합산된다', () => {
  const s = start()
  s.revenue = s.gold = 7000
  const gloves = catalog.gloves
  assert.equal(gloves.group, 'farm')
  const before = rates(s)
  for (const gold of [20, 80, 320, 1280, 5120]) {
    assert.deepEqual(cost(s, gloves), { gold })
    assert.ok(buy(s, gloves))
  }
  assert.equal(s.gold, 180)
  assert.deepEqual(rates(s), before)
  const saved = restore(JSON.stringify(s))
  saved.gold = 100000
  assert.ok(!buy(saved, gloves))
  assert.equal(grow(saved), 6)
  saved.until = 1
  assert.equal(grow(saved), 16)
  advance(saved, 1)
  assert.equal(grow(saved), 6)
  assert.equal(saved.stock, 28)
  assert.equal(saved.made, 28)
  saved.owned.gloves++
  assert.throws(() => restore(JSON.stringify(saved)))
})

test('타키온 투자는 에너지만 기하급수적으로(×10) 일시 차감하고 단계마다 연구 속도를 2.5배씩 올린다', () => {
  const s = start()
  const investment = catalog.tachyon
  s.revenue = study.goal
  const stepCost = i => investment.cost.energy * investment.levelFactor ** i
  const totalEnergy = Array.from({ length: investment.levels }, (_, i) => stepCost(i)).reduce((a, b) => a + b, 0)
  s.energy = totalEnergy + 10
  assert.ok(!available(s, investment))
  s.life = 2
  assert.ok(!available(s, investment))
  s.owned.division = 1
  s.energy = 0
  // 핵심 연구(타키온 투자·다차원 해석)는 에너지/R이 부족해도 연구 탭에 항상 표시된다.
  const labIds = shopStock(s).lab.offers.map(i => i.id)
  assert.ok(labIds.includes('tachyon') && labIds.includes('multiverse'))
  s.energy = investment.cost.energy - 1
  assert.ok(!buy(s, investment))
  assert.equal(s.energy, investment.cost.energy - 1)
  s.energy = totalEnergy + 10
  const base = rates(s).research
  for (let i = 0; i < investment.levels; i++) {
    const energy = stepCost(i)
    assert.deepEqual(cost(s, investment), { energy })
    assert.ok(buy(s, investment))
    assert.equal(rates(s).research, base * investment.researchFactor ** s.owned.tachyon)
    assert.equal(rates(s).demand, 0)
  }
  assert.equal(s.energy, 10)
  assert.equal(s.gold, 0)
  assert.equal(s.research, 0)
  const resumed = restore(JSON.stringify(s))
  advance(resumed, 10)
  assert.equal(resumed.energy, 10)
  close(resumed.research, base * investment.researchFactor ** investment.levels * 10)
  resumed.energy = 1e20
  assert.ok(!buy(resumed, investment))
  assert.equal(resumed.energy, 1e20)
})

test('성녀의 기도 2종(빅토리아 파사·레드 디자이어)과 마짱 인형 연구가 각 효과를 독립 강화한다', () => {
  const s = start()
  s.life = 2
  s.owned.division = 1
  s.owned.field = 2
  s.owned.stand = 2
  s.research = 1000
  const before = rates(s)
  assert.equal(feverInterval(s), fever.interval)
  assert.equal(feverDuration(s), fever.duration)
  assert.ok(buy(s, catalog.saint_prayer))
  const afterPisa = rates(s)
  assert.equal(afterPisa.production, before.production * catalog.saint_prayer.productionFactor)
  assert.equal(afterPisa.sales, before.sales)
  assert.ok(s.newsLog.includes('N07-S1'))
  assert.ok(buy(s, catalog.red_desire))
  const afterDesire = rates(s)
  assert.equal(afterDesire.sales, before.sales * catalog.red_desire.salesFactor)
  assert.ok(s.newsLog.includes('N07-S3'))
  assert.ok(buy(s, catalog.machan_doll))
  assert.equal(feverInterval(s), fever.interval / catalog.machan_doll.feverBoost)
  assert.equal(feverDuration(s), fever.duration + catalog.machan_doll.feverExtraDuration)
  assert.ok(s.newsLog.includes('N07-S2'))
  advance(s, fever.start + 1)
  assert.ok(discover(s))
  assert.equal(s.until - s.time, fever.duration + catalog.machan_doll.feverExtraDuration)
  assert.equal(feverMultiplier(s), catalog.machan_doll.feverSalesFactor)
})

test('v0.7 특수 연구 메커니즘(할인·클릭스케일·시너지·재료절감·인기도1A·숨은후원자)을 검증한다', () => {
  const s = start()
  s.life = 2
  s.owned.division = 1
  s.owned.field = 4
  s.owned.stand = 4
  s.stock = 500
  // 1A: 특산물(menu) 연구 전에는 생당근을 팔아도 인기도가 0 유지된다.
  advance(s, s.period * 2)
  assert.equal(s.popularity, 0)
  // 건설비 30% 할인 (creek_snack)
  const beforePrice = cost(s, catalog.field).gold
  s.research = 5000
  assert.ok(buy(s, catalog.creek_snack))
  assert.equal(cost(s, catalog.field).gold, Math.ceil(beforePrice * (1 - catalog.creek_snack.buildDiscount)))
  // 클릭 스케일링 (magic_farm)
  const baseClick = harvestSize(s)
  assert.ok(buy(s, catalog.magic_farm))
  assert.equal(harvestSize(s), baseClick + Math.floor(rates(s).production * catalog.magic_farm.clickProdRatio))
  // 판매 시설당 생산 시너지 (shopping_street) & 전체 시설당 연구 시너지 (clone_log)
  const rBeforeSyn = rates(s)
  assert.ok(buy(s, catalog.shopping_street))
  close(rates(s).production, rBeforeSyn.production * (1 + 4 * catalog.shopping_street.salesToProdPerUnit))
  const rBeforeClone = rates(s)
  assert.ok(buy(s, catalog.clone_log))
  close(rates(s).research, rBeforeClone.research * catalog.clone_log.researchFactor * (1 + 8 * catalog.clone_log.unitResearchBonus))
  // 특산 비중 확대 (seed) & 재료 50% 절감 (parfait)
  assert.ok(buy(s, catalog.menu))
  assert.ok(buy(s, catalog.seed))
  close(rates(s).menuShare, 0.45)
  assert.ok(buy(s, catalog.parfait))
  assert.equal(effectiveCarrots(products.find(p => p.id === 'cake'), rates(s)), 3) // cake 5개 → 3개
  // 숨은 깜짝 후원자 (rollPatron): 인기도 25 미만엔 미발동, 충족 시 외부 NPC + 화제 특산품 상황 멘트 반환
  assert.equal(rollPatron(s, 1, rates(s), true), null)
  s.popularity = 100
  const goldBefore = s.gold, resBefore = s.research
  const gift = rollPatron(s, 1, rates(s), true)
  assert.ok(gift && gift.patron && gift.product && gift.product.scene)
  assert.ok(s.gold > goldBefore || s.research > resBefore)
  assert.deepEqual(restore(JSON.stringify(s)), s)
})

test('연구 탭으로 옮긴 설비는 이전 보유와 조건을 보존하고 환생 뒤에는 연구량을 사용한다', () => {
  const first = start()
  first.owned.field = 1
  first.revenue = first.gold = 105
  assert.equal(hoe.group, 'lab')
  assert.ok(!items.some(item => item.group === 'boost'))
  assert.ok(buy(first, hoe))
  first.introduced = ['boost','lab']
  delete first.owned.gloves
  delete first.owned.tachyon
  const resumed = restore(JSON.stringify(first))
  assert.deepEqual(resumed.introduced, ['lab'])
  assert.equal(resumed.owned.hoe, 1)
  assert.equal(rates(resumed).production, field.production * hoe.factor)
  assert.equal(grow(resumed), 1)
  const next = start()
  next.life = 2
  next.owned.field = 2
  next.gold = next.revenue = study.goal
  assert.ok(!available(next, hoe))
  next.owned.division = 1
  assert.deepEqual(cost(next, hoe), { research: hoe.studyCost })
  assert.ok(!buy(next, hoe))
  advance(next, hoe.studyCost / study.rate)
  const beforeGold = next.gold
  assert.ok(buy(next, hoe))
  assert.equal(next.gold, beforeGold)
  assert.equal(next.research, 0)
  assert.equal(rates(next).production, 2 * field.production * hoe.factor)
  assert.ok(!buy(next, hoe))
})
