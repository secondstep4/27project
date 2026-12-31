import assert from 'node:assert/strict'
import { test } from 'node:test'
import { items, groups, resources, news, eventNews, guides } from '../data.mjs'
import { start, available, headlines, restore, saveKey, buy, rates, advance, shopStock, canBuy } from '../game.mjs'

test('W01 · 상점 ID, 비용, 선행 조건과 첫 구매 비용 경계를 실행 코드로 검사한다', () => {
  const ids = new Set(items.map(item => item.id))
  assert.equal(items.length, ids.size)
  assert.deepEqual(Object.keys(start().owned), [...ids])
  for (const entry of items) {
    const { id, group, goal, target, cost } = entry
    assert.ok(id && groups[group] && entry.name && entry.description, id)
    assert.ok(Number.isFinite(goal) && goal >= 0, id)
    assert.ok(Object.keys(cost).length > 0, id)
    for (const [resource, amount] of Object.entries(cost)) {
      assert.ok(resources[resource] && Number.isFinite(amount) && amount >= 0, id)
    }
    const s = start()
    s.life = 0 // 기존 품목의 해금 조건은 이전 진행에서도 유지된다.
    if (entry.group === 'lab' && !entry.studyCost && id !== 'division') {
      assert.equal(available(s, entry), false, id + ' 분열물약 필요')
      s.owned.division = 1
    }
    if (!target && entry.requires) {
      assert.equal(available(s, entry), false)
      s.owned[entry.requires] = 1
    }
    if (target) {
      assert.equal(available(s, entry), false, id + ' 선행 보유')
      assert.ok(items.some(i => i.id === target && i.growth && i.goal <= goal), id)
      s.owned[target] = 1
      if (entry.requires) {
        assert.equal(available(s, entry), false, id + ' 1차 강화 필요')
        assert.ok(items.some(i => i.id === entry.requires && i.target === target && i.goal < goal))
        s.owned[entry.requires] = 1
      }
    }
    assert.ok(available(s, entry), id + ' 선행 조건 충족')
    Object.assign(s, cost)
    const [key] = Object.keys(cost)
    s[key] -= 0.01
    assert.ok(!canBuy(s, entry), id + ' 비용 미달')
    s[key] = cost[key]
    assert.ok(canBuy(s, entry), id + ' 매출 없이도 첫 구매 가능')
    assert.ok(entry.notes || entry.after, id + ' 구매 후 설명')
  }
})

test('분열물약 연구와 출하 강화의 해금 조건을 분리한다', () => {
  const s = start()
  s.life = 0
  s.revenue = s.gold = 10000
  s.research = 10
  s.owned.field = 3
  const base = rates(s)
  assert.equal(available(s, catalog.dispatch), false)
  assert.equal(available(s, catalog.rapid), false)
  assert.ok(buy(s, catalog.division))
  assert.deepEqual(rates(s), base)
  assert.equal(s.research, 0)
  assert.equal(s.owned.division, 1)
})

test('W01 · 최초 안내의 실제 분야, 기사 누적 순서, 기존 저장 계약을 대조한다', () => {
  const state = start()
  assert.equal(saveKey, '27project-v01')
  assert.equal(state.version, 1)
  assert.ok(Object.keys(guides).every(id => groups[id] && items.some(i => i.group === id)))
  for (const [index, entry] of news.entries()) {
    assert.ok(entry.title && (index === 0 || news[index - 1].goal < entry.goal))
    state.revenue = entry.goal
    assert.equal(headlines(state).length, index + 1)
    assert.equal(headlines(state).at(-1).title, entry.title)
  }
  assert.deepEqual(restore(JSON.stringify(state)), state)
})

test('v0.2-1 · 기명 사건 기사는 실제 보유 수 달성 후 1회만 발행되고 구형 저장과 호환된다', () => {
  const s = start()
  s.revenue = 10000
  s.gold = 10000
  const field = items.find(i => i.id === 'field')
  const stand = items.find(i => i.id === 'stand')
  // 구매 전에는 매출이 높아도 기명 사건 기사가 발행되지 않는다.
  assert.equal(s.newsLog.length, 0)
  assert.ok(buy(s, field))
  assert.ok(s.newsLog.includes('N07-02'))
  assert.ok(!s.newsLog.includes('N07-03'))
  // 밭 2개 구매 시 하루 우라라 재고 병목 기사 발행 (생산 3 > 판매 1)
  assert.ok(buy(s, field))
  assert.ok(s.newsLog.includes('N07-03'))
  // 가판대 1개는 골드 쉽만, 2개 구매 후 에어 그루브 기사 발행
  assert.ok(buy(s, stand))
  assert.ok(s.newsLog.includes('N07-04'))
  assert.ok(!s.newsLog.includes('N07-04b'))
  assert.ok(buy(s, stand))
  assert.ok(s.newsLog.includes('N07-04b'))
  assert.equal(new Set(s.newsLog).size, s.newsLog.length)
  // newsLog가 없는 구형 v0.1.1 저장도 안전하게 복원된다.
  const legacy = JSON.parse(JSON.stringify(s))
  delete legacy.newsLog
  const restored = restore(JSON.stringify(legacy))
  assert.deepEqual(restored.newsLog, [])
  assert.ok(eventNews.length >= 15)
})

test('2단계 연구 4종 효과와 구형 저장의 누락 연구 복원을 검증한다', () => {
  const s = start()
  s.life = 0
  s.revenue = 200000
  s.gold = 200000
  s.research = 2000000
  assert.ok(buy(s, items.find(i => i.id === 'division')))
  assert.ok(buy(s, items.find(i => i.id === 'field')))
  assert.ok(buy(s, items.find(i => i.id === 'sun')))
  const before = rates(s)
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) {
    assert.ok(buy(s, items.find(i => i.id === id)), id + ' 연구 구매')
  }
  const after = rates(s)
  const expectedEnergy = before.energy * catalog.rest.energyFactor * catalog.overclock.energyFactor
  const expectedSurplus = 1 + Math.log10(1 + expectedEnergy) * catalog.rest.surplusProdScale
  assert.ok(Math.abs(after.production - before.production * catalog.rest.productionFactor * expectedSurplus) < 1e-6)
  assert.ok(Math.abs(after.sales - before.sales * catalog.straight.salesFactor) < 1e-6)
  assert.ok(Math.abs(after.price - before.price * catalog.parfait.priceFactor) < 1e-6)
  assert.ok(Math.abs(after.energy - expectedEnergy) < 1e-6)
  assert.ok(Math.abs(after.research - before.research * catalog.overclock.researchFactor) < 1e-6)
  assert.equal(catalog.rest.afterName, '히시 미라클의 수력발전')
  assert.equal(catalog.rest.after, '속였겠다아아')
  // 두 번째 연구 단계가 추가되기 전의 키 구성을 복원한다.
  const oldSave = JSON.parse(JSON.stringify(s))
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) delete oldSave.owned[id]
  oldSave.newsLog = []
  const migrated = restore(JSON.stringify(oldSave))
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) assert.equal(migrated.owned[id], 0)
})

const catalog = Object.fromEntries(items.map(item => [item.id, item]))

function funded() {
  const s = start()
  s.life = 0
  s.revenue = 240000
  s.gold = 1e11
  s.energy = 10000
  return s
}

test('중반 시설 3종과 설비 연구 6종의 효과, 기념비의 중복 설치 방지를 검사한다', () => {
  const s = funded()
  for (const id of ['field', 'stand', 'sun', 'kitchen', 'express', 'crank']) {
    assert.ok(buy(s, catalog[id]), id)
  }
  for (const id of ['hoe', 'shelf', 'mirror', 'plow', 'pos', 'prism', 'jumbo', 'rail', 'gear']) {
    assert.ok(buy(s, catalog[id]), id)
    assert.ok(!buy(s, catalog[id]), id + ' 중복 구매')
  }
  const r = rates(s)
  assert.equal(r.production,
    catalog.field.production * catalog.hoe.factor * catalog.plow.factor +
    catalog.kitchen.production * catalog.jumbo.factor)
  assert.equal(r.sales,
    1 + catalog.stand.sales * catalog.shelf.factor * catalog.pos.factor +
    catalog.express.sales * catalog.rail.factor)
  assert.equal(r.energy,
    catalog.sun.energy * catalog.mirror.factor * catalog.prism.factor +
    catalog.crank.energy * catalog.gear.factor)
  assert.ok(buy(s, catalog.monument))
  assert.deepEqual(rates(s), r)
  assert.ok(!buy(s, catalog.monument))
  assert.equal(s.newsLog.filter(id => id === 'N07-18').length, 1)
  const snapshot = restore(JSON.stringify(s))
  assert.deepEqual(snapshot.owned, s.owned)
  assert.deepEqual(rates(snapshot), r)
})

test('구형 저장의 에너지와 정산 진행률을 유지하고 구매 시 전기를 차감하지 않는다', () => {
  const s = funded()
  s.revenue = 15000
  s.owned.field = 4
  s.cycle = 2.5
  s.capacity = 3
  s.energy = 119
  const legacy = structuredClone(s)
  const additions = ['kitchen', 'express', 'crank', 'monument', 'plow', 'jumbo', 'pos', 'rail', 'gear', 'prism']
  for (const id of [
    ...additions, 'gloves', 'tachyon', 'division', 'dispatch', 'rapid', 'menu',
    'saint_prayer', 'machan_doll', 'red_desire', 'shopping_street', 'fortune_stats',
    'magic_farm', 'creek_snack', 'falco_stage', 'karen_sns', 'clone_log', 'dubai_export', 'pearl_world',
    'ramen_shop', 'food_truck', 'goods_studio', 'sns_agency', 'orbital_power', 'carrot_complex', 'world_hub',
    'multiverse'
  ]) delete legacy.owned[id]
  delete legacy.life
  delete legacy.dream
  delete legacy.period
  delete legacy.menuQuota
  delete legacy.mealsSold
  delete legacy.mealRevenue
  delete legacy.productSales
  delete legacy.popularity
  delete legacy.spentResearch
  delete legacy.patronAt
  delete legacy.multiverse
  delete legacy.seenProducts
  delete legacy.drifted
  assert.equal(Object.keys(legacy.owned).length, 16)
  const restored = restore(JSON.stringify(legacy))
  assert.deepEqual(restored.owned, { ...s.owned, division:1 })
  assert.equal(restored.cycle, s.cycle)
  assert.equal(restored.capacity, s.capacity)
  assert.ok(buy(restored, catalog.kitchen))
  assert.equal(restored.gold, s.gold - catalog.kitchen.cost.gold)
  assert.equal(restored.energy, s.energy)
  assert.deepEqual(items.filter(item => 'energy' in item.cost).map(item => item.id), ['tachyon'])
  assert.deepEqual(restore(JSON.stringify(restored)), restored)
})

test('중반 기사 발행은 두 번째 담당자와 선행 설비, 실제 정산 매출을 확인한다', () => {
  const s = funded()
  s.revenue = 299999
  for (const id of ['kitchen', 'jumbo', 'express']) assert.ok(buy(s, catalog[id]))
  assert.ok(!s.newsLog.includes('N07-12') && !s.newsLog.includes('N07-14'))
  for (const id of ['kitchen', 'express']) assert.ok(buy(s, catalog[id]))
  assert.ok(s.newsLog.includes('N07-12') && s.newsLog.includes('N07-14'))
  assert.ok(!s.newsLog.includes('N07-20'))
  const old = structuredClone(s)
  old.revenue = 300000
  const upgraded = restore(JSON.stringify(old))
  assert.ok(upgraded.newsLog.includes('N07-20'))
  assert.deepEqual(restore(JSON.stringify(upgraded)), upgraded)
  advance(s, 5)
  assert.ok(s.newsLog.includes('N07-20'))
  advance(s, 5)
  assert.equal(restore(JSON.stringify(s)).newsLog.filter(id => id === 'N07-20').length, 1)
})

test('새 농장은 네 분야별로 첫 가격을 예고하고 특산 탭은 연구 전까지 비워둔다', () => {
  const s = start()
  const initial = shopStock(s)
  assert.deepEqual(Object.keys(initial).sort(), Object.keys(groups).sort())
  for (const group of ['farm', 'sales', 'power', 'lab']) {
    const tab = initial[group]
    assert.equal(tab.offers.length, 0)
    assert.ok(tab.preview)
    assert.ok(!canBuy(s, tab.preview))
  }
  assert.equal(initial.special.offers.length, 0)
  assert.equal(initial.special.preview, null)
  assert.equal(initial.farm.preview.id, 'gloves')
  assert.equal(initial.lab.preview.id, 'hoe')
  assert.equal(initial.sales.preview.id, 'stand')
  assert.equal(initial.power.preview.id, 'sun')
  assert.ok(!canBuy(s, initial.lab.preview))
  s.gold = 19.99
  assert.ok(!canBuy(s, catalog.gloves))
  s.gold = 20
  assert.ok(shopStock(s).farm.offers.includes(catalog.gloves))
  assert.equal(shopStock(s).farm.preview.id, 'field')
  assert.ok(buy(s, catalog.gloves))
  assert.equal(shopStock(s).farm.preview.id, 'field')
  s.revenue = 100000
  assert.ok(!canBuy(s, catalog.field))
  s.revenue = 0
  s.gold = catalog.field.cost.gold
  assert.ok(buy(s, catalog.field))
  s.gold = catalog.hoe.cost.gold
  assert.ok(buy(s, catalog.hoe))
  assert.equal(s.gold, 0)
  assert.ok(shopStock(s).lab.offers.includes(catalog.hoe))
})
