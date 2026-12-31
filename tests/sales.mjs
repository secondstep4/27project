import assert from 'node:assert/strict'
import { test } from 'node:test'
import { items, menu, products, rebirth } from '../data.mjs'
import { start, unlockedFarm, rewind, buy, rates, forecast, advance, restore,
  salesByProduct, productPrice, productUnlockCost, nextLockedProduct, canUnlockProduct, unlockProduct } from '../game.mjs'

const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const reload = state => restore(JSON.stringify(state))

function farm() {
  const first = start()
  first.revenue = rebirth.goal
  const s = rewind(first)
  s.gold = rebirth.potionGold
  assert.ok(buy(s, catalog.division))
  s.research = catalog.menu.cost.research
  return s
}

test('새로운 걸 팔아볼까? 연구 직후에는 1번 돈까스 1종만 열리고 나머지는 숨겨진다', () => {
  const s = farm()
  const text = JSON.stringify(catalog.menu)
  assert.equal(new Set(products.map(p => p.id)).size, products.length)
  for (const product of products) assert.ok(!text.includes(product.name))
  assert.equal(salesByProduct(s).length, 1)
  assert.equal(nextLockedProduct(s), null)

  assert.ok(buy(s, catalog.menu))
  assert.ok(!buy(s, catalog.menu))
  assert.equal(s.productSales.cutlet.unlocked, true)
  assert.equal(s.productSales.cutlet.active, true)
  for (const product of products.slice(1)) {
    assert.equal(s.productSales[product.id].unlocked, false)
    assert.equal(s.productSales[product.id].active, false)
  }
  assert.equal(nextLockedProduct(s).id, 'hachimi')
  assert.equal(products.length, 16)
  assert.equal(products.at(-1).id, 'scale')
  assert.equal(products.at(-1).unit, '체')
  // 통계에도 미공개 품목은 스포일러로 노출되지 않는다.
  assert.deepEqual(salesByProduct(s).map(row => row.id), ['carrot', 'cutlet'])
})

test('특산 주문은 보유 당근 재고를 재료로 소비하며 재고 보존과 예상 정산이 정확히 일치한다', () => {
  const s = farm()
  s.stock = 200
  advance(s, 2)
  const firstCapacity = s.capacity
  assert.ok(buy(s, catalog.menu))
  const expected = forecast(s)
  const r = rates(s)
  const cutlet = products[0]
  const meals = Math.floor(r.sales * expected.left * menu.share)
  const rawCarrots = firstCapacity + r.sales * expected.left - meals
  const payout = advance(s, expected.left)

  assert.equal(s.mealsSold, meals)
  assert.equal(s.sold, rawCarrots)
  assert.equal(s.stock, expected.remaining)
  // 당근 총량 보존: 생당근 판매 + 돈까스 재료 소모 + 남은 재고 === 초기 재고 + 생산량
  assert.equal(s.stock + rawCarrots + meals * cutlet.carrots, 200 + s.made)
  assert.equal(payout.sold, expected.sold)
  assert.equal(payout.income, expected.income)
  assert.equal(s.gold, rawCarrots * r.price + meals * productPrice(cutlet, r))
  assert.equal(salesByProduct(s).reduce((sum, row) => sum + row.revenue, 0), s.revenue)
})

test('당근 재고가 없으면 허공에서 특산 상품이 만들어지지 않는다', () => {
  const s = farm()
  assert.ok(buy(s, catalog.menu))
  s.owned.field = 0
  s.stock = 0
  advance(s, s.period * 5)
  assert.equal(s.stock, 0)
  assert.equal(s.sold, 0)
  assert.equal(s.mealsSold, 0)
  assert.equal(s.revenue, 0)
})

test('인기도가 쌓이고 연구비를 채워야 다음 미공개 특산 품목이 하나씩 해금된다', () => {
  const s = farm()
  s.owned.stand = 20
  s.stock = 500000
  s.research = 5000
  // 1A: menu 연구 전에는 생당근을 팔아도 인기도가 쌓이지 않는다.
  advance(s, s.period * 2)
  assert.equal(s.popularity, 0)
  assert.ok(buy(s, catalog.menu))
  assert.equal(canUnlockProduct(s, 'hachimi'), false)
  assert.equal(canUnlockProduct(s, 'cookie'), false)

  // 판매를 진행해 인기도가 500 이상 쌓이면 2번 테이오의 하치미만 해금 가능해진다 (3번 쿠키는 아직 불가)
  advance(s, s.period * 30)
  assert.ok(s.popularity >= products[1].needPop)
  assert.equal(canUnlockProduct(s, 'hachimi'), true)
  assert.equal(canUnlockProduct(s, 'cookie'), false)
  const beforeR = s.research
  assert.ok(unlockProduct(s, 'hachimi'))
  assert.equal(s.research, beforeR - products[1].research)
  assert.equal(s.productSales.hachimi.unlocked, true)
  assert.equal(s.productSales.hachimi.active, true)
  assert.equal(nextLockedProduct(s).id, 'cookie')
  assert.ok(s.newsLog.includes('N07-M13'))

  // 돈까스를 끄고 하치미만 켜면 당근당 단가·인기도가 더 높은 하치미만 집중 판매된다.
  s.productSales.cutlet.active = false
  const prevCutlet = s.productSales.cutlet.sold
  const prevHachimi = s.productSales.hachimi.sold
  const prevPop = s.popularity
  advance(s, s.period * 4)
  assert.equal(s.productSales.cutlet.sold, prevCutlet)
  assert.ok(s.productSales.hachimi.sold > prevHachimi)
  assert.ok(s.popularity > prevPop)
})

test('단가 연구(학원 인증제 등)를 마치면 특산 상품 단가도 함께 올라 당근당 우위를 유지한다', () => {
  const s = farm()
  s.stock = 1000
  s.research = 1000
  assert.ok(buy(s, catalog.menu))
  const beforePrice = productPrice(products[0], rates(s))
  assert.ok(buy(s, catalog.brand))
  const afterRate = rates(s)
  const afterPrice = productPrice(products[0], afterRate)
  assert.equal(afterPrice, beforePrice * catalog.brand.priceFactor)
  assert.ok(afterPrice / products[0].carrots > afterRate.price)
})

test('전체 정지 중에는 주문 한도가 쌓이지 않고 환생 시 품목 해금과 실적이 초기화된다', () => {
  const s = farm()
  s.stock = 500
  assert.ok(buy(s, catalog.menu))
  s.productSales.cutlet.active = false
  const paused = reload(s)
  advance(paused, 30)
  assert.equal(paused.menuQuota, s.menuQuota)
  assert.equal(paused.mealsSold, 0)
  assert.ok(paused.sold > 0)
  const next = rewind(paused)
  assert.deepEqual(next.productSales, start().productSales)
  assert.equal(next.menuQuota, 0)
})

test('구버전 저장(unlocked 없음 · 단일 품목 시절)을 오류 없이 단계 해금 구조로 이관한다', () => {
  // 1) 단일 품목 구버전 (productSales 자체 없음)
  const old1 = farm()
  assert.ok(buy(old1, catalog.menu))
  old1.mealsSold = 9
  old1.mealRevenue = 18
  old1.revenue = 27
  old1.menuQuota = 0.75
  delete old1.productSales
  const restored1 = reload(old1)
  assert.equal(restored1.productSales.cutlet.unlocked, true)
  assert.equal(restored1.productSales.ramen.unlocked, false)
  assert.deepEqual(salesByProduct(restored1).map(r => [r.id, r.sold, r.revenue]), [
    ['carrot', 0, 9],
    ['cutlet', 9, 18]
  ])

  // 2) 일괄 공개 코덱스 구버전 (productSales에 unlocked 필드 없음)
  const old2 = farm()
  assert.ok(buy(old2, catalog.menu))
  old2.mealsSold = 5
  old2.mealRevenue = 15
  old2.revenue = 15
  old2.productSales = Object.fromEntries(products.map(p => [
    p.id,
    { active: true, sold: p.id === 'cutlet' ? 5 : 0, revenue: p.id === 'cutlet' ? 15 : 0 }
  ]))
  const restored2 = reload(old2)
  assert.equal(restored2.productSales.cutlet.unlocked, true)
  assert.equal(restored2.productSales.ramen.unlocked, false)
  assert.equal(restored2.productSales.ramen.active, false)
  assert.deepEqual(reload(restored2), restored2)
  restored2.productSales.cutlet.sold++
  assert.throws(() => reload(restored2))
})

test('전체 해금은 모든 특산 품목이 열린 별도 테스트 회차를 만들고 본편 객체를 건드리지 않는다', () => {
  const original = farm()
  const before = structuredClone(original)
  const testFarm = reload(unlockedFarm())
  assert.ok(testFarm.life >= 2)
  for (const item of items) {
    assert.ok(testFarm.owned[item.id] >= (item.levels ?? 1), item.id)
  }
  assert.ok(products.every(p => testFarm.productSales[p.id].unlocked && testFarm.productSales[p.id].active))
  testFarm.productSales.cutlet.active = false
  assert.ok(unlockedFarm().productSales.cutlet.active)
  assert.equal(original, original)
  assert.deepEqual(original, before)
})

test('기억 속 레시피: 이전 지구에서 해금한 특산품은 환생 후 인기도·연구비 1/5로 재해금된다', () => {
  const s = farm()
  s.research = 500
  s.popularity = 10000
  assert.ok(buy(s, catalog.menu))
  const hachimi = products[1]
  assert.deepEqual(productUnlockCost(s, hachimi), { needPop: hachimi.needPop, research: hachimi.research, remembered: false })
  assert.ok(unlockProduct(s, hachimi.id))
  assert.ok(s.seenProducts.includes(hachimi.id))
  // 환생 후 3회차 진입 (분열물약 기본 계승 · seenProducts 유지)
  const next = reload(rewind(reload(s)))
  assert.ok(next.seenProducts.includes(hachimi.id))
  assert.equal(next.productSales[hachimi.id].unlocked, false)
  assert.ok(buy(next, catalog.menu))
  const discounted = productUnlockCost(next, hachimi)
  assert.equal(discounted.remembered, true)
  assert.equal(discounted.needPop, Math.ceil(hachimi.needPop / 5))
  assert.equal(discounted.research, Math.ceil(hachimi.research / 5))
  next.popularity = discounted.needPop
  next.research = discounted.research
  assert.equal(canUnlockProduct(next, hachimi.id), true)
  assert.ok(unlockProduct(next, hachimi.id))
  assert.equal(next.research, 0)
  // 처음 해금하는 3번 당근 쿠키는 아직 정상 가격 유지
  const cookieCost = productUnlockCost(next, products[2])
  assert.equal(cookieCost.remembered, false)
  assert.equal(cookieCost.needPop, products[2].needPop)
  assert.deepEqual(reload(next), next)
})
