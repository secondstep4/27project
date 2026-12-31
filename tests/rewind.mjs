import { test } from 'node:test'
import assert from 'node:assert/strict'
import { items, rebirth, study, products } from '../data.mjs'
import { start, restore, rates, canBuy, buy, cost, available, grow, advance,
  canRewind, rewind, activeUnits, needsPotion, researchRefund, unlockProduct,
  multiverseBoost, multiverseStartGold, driftPreview } from '../game.mjs'

const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const reload = state => restore(JSON.stringify(state))

test('첫 회차는 두 담당자까지만 고용하고 연구로 복제를 우회할 수 없다', () => {
  const s = start()
  s.revenue = s.gold = rebirth.goal
  for (const key of ['field','stand','bike']) {
    const site = catalog[key]
    assert.ok(buy(s, site))
    assert.ok(buy(s, site))
    const previous = structuredClone(s)
    assert.ok(!canBuy(s, site))
    assert.ok(!buy(s, site))
    assert.deepEqual(s, previous)
  }
  s.gold = 99999
  assert.ok(buy(s, catalog.hoe))
  assert.equal(rates(s).production, 2 * catalog.field.production * catalog.hoe.factor)
  assert.equal(rates(s).research, 0)
  s.research = 100
  assert.ok(!available(s, catalog.division))
  assert.ok(!buy(s, catalog.division))
  assert.deepEqual(['sun','shelf','dispatch','house'].map(id => cost(s,catalog[id]).gold),
    [1200,3600,10800,32400])
  assert.deepEqual(reload(s), s)
})

test('시계 사용 후 물약은 연구 탭에서 골드로 한 번만 구매한다', () => {
  const first = start()
  first.revenue = rebirth.goal - 1
  assert.equal(rewind(first), undefined)
  first.revenue++
  const before = structuredClone(first)
  const s = reload(rewind(first))
  assert.deepEqual(first, before)
  assert.equal(s.life, 2)
  assert.equal(s.dream, 0)
  assert.equal(s.owned.division, 0)
  assert.ok(needsPotion(s))
  assert.equal(s.owned.field, 2)
  assert.equal(s.owned.stand, 2)
  assert.equal(rates(s).production, 3)
  assert.equal(rates(s).sales, 7)
  assert.ok(available(s, catalog.division))
  const waiting = reload(s)
  advance(waiting, 36)
  assert.ok(canBuy(waiting, catalog.division))
  assert.equal(waiting.owned.division, 0)
  assert.equal(rates(waiting).production, 3)
  assert.equal(rates(waiting).research, 0)
  assert.ok(!available(waiting, catalog.brand))
  assert.deepEqual(cost(s, catalog.division), { gold:rebirth.potionGold })
  s.gold = rebirth.potionGold - 1
  s.research = 200
  assert.ok(!buy(s, catalog.division))
  assert.equal(s.owned.division, 0)
  s.gold++
  assert.ok(!canBuy(s, catalog.field))
  assert.ok(buy(s, catalog.division))
  assert.equal(s.gold, 0)
  assert.equal(s.research, 200)
  assert.equal(s.revenue, 0)
  assert.equal(rates(s).research, study.rate)
  assert.ok(available(s, catalog.brand))
  assert.equal(s.owned.field, rebirth.firstCrew)
  assert.equal(s.owned.stand, rebirth.firstCrew)
  assert.equal(rates(s).production, 6)
  assert.equal(rates(s).sales, 13)
  assert.equal(cost(s, catalog.house).gold, catalog.house.cost.gold)
  const next = reload(s)
  next.revenue = next.gold = 900
  assert.ok(available(next, catalog.brand))
  assert.ok(!buy(next, catalog.division))
  assert.ok(buy(next, catalog.field))
  assert.ok(canRewind(next))
  assert.deepEqual(reload(next), next)
})

test('자동 지급된 이전 회차를 이관하고 물약을 결제하기 전에는 초과 시설을 대기시킨다', () => {
  const old = start()
  old.life = 2
  old.owned.field = 6
  old.owned.stand = 4
  old.owned.division = 1
  old.gold = 500
  delete old.divisionAt
  const s = reload(old)
  assert.equal(s.owned.division, 0)
  assert.equal(s.owned.field, 6)
  assert.equal(s.gold, 500)
  assert.equal(activeUnits(s, 'field'), 2)
  assert.equal(rates(s).production, 3)
  assert.deepEqual(reload(s), s)
  assert.ok(buy(s, catalog.division))
  assert.equal(reload(s).owned.field, 6)
  assert.equal(rates(reload(s)).production, 9)
  assert.equal(reload(s).gold, 500 - rebirth.potionGold)
  for (const dream of [1,2]) {
    const pending = start()
    delete pending.divisionAt
    pending.life = 2
    pending.dream = dream
    assert.deepEqual(reload(pending), rewind({ ...start(), revenue:rebirth.goal }))
  }
})

test('환생 도입 전 농장의 인원과 가격을 유지한다', () => {
  const old = start()
  delete old.life
  delete old.dream
  old.owned.field = 6
  old.owned.division = 1
  const s = reload(old)
  assert.equal(s.life, 0)
  assert.equal(s.owned.field, 6)
  assert.equal(rates(s).production, 9)
  assert.equal(cost(s, catalog.house).gold, catalog.house.cost.gold)
  assert.throws(() => reload({ ...start(), life:2.5 }))
  assert.throws(() => reload({ ...start(), dream:1 }))
})

test('3회차부터 분열물약이 기본 계승되고 다차원 해석이 운석(환생) 시 영구 각성한다', () => {
  const first = start()
  first.revenue = rebirth.goal - 1
  assert.ok(!canRewind(first))
  first.revenue++
  const second = reload(rewind(first))
  assert.equal(second.revenue, 0)
  assert.ok(needsPotion(second))
  assert.ok(canRewind(second))
  const third = reload(rewind(second))
  assert.equal(third.life, 3)
  assert.equal(third.owned.division, 1)
  assert.equal(third.owned.field, rebirth.firstCrew)
  assert.equal(third.owned.stand, rebirth.firstCrew)
  assert.ok(!needsPotion(third))
  assert.equal(rates(third).research, study.rate)
  advance(third, 1)
  third.gold = third.revenue = 1000
  assert.ok(buy(third, catalog.gloves))
  third.energy = catalog.tachyon.cost.energy
  assert.ok(buy(third, catalog.tachyon))
  // 다차원 해석 2단계 투자 (영구 투자이므로 spentResearch에 합산되지 않음)
  third.research = 200
  assert.ok(buy(third, catalog.multiverse))
  assert.ok(buy(third, catalog.multiverse))
  assert.equal(third.owned.multiverse, 2)
  assert.equal(third.multiverse, 0) // 아직 운석 전이라 미각성
  const expectedRefund = researchRefund(third)
  const fourth = reload(rewind(reload(third)))
  assert.equal(fourth.life, 4)
  assert.equal(fourth.owned.division, 1)
  assert.equal(fourth.owned.tachyon, 0)
  assert.equal(fourth.owned.gloves, 0)
  assert.equal(fourth.energy, 0)
  assert.equal(fourth.research, expectedRefund)
  assert.equal(fourth.spentResearch, 0)
  assert.equal(fourth.multiverse, 2)
  assert.equal(fourth.owned.multiverse, 2)
  assert.equal(fourth.gold, multiverseStartGold(2))
  assert.equal(rates(fourth).research, study.rate * multiverseBoost(2))
  assert.ok(fourth.newsLog.includes('N07-MV'))
  assert.ok(!needsPotion(fourth))
  assert.ok(canRewind(fourth))
})

test('환생 시 사용한 연구 포인트와 보유 연구 포인트를 전액 환급하고 중복 증식하지 않는다', () => {
  const s = start()
  s.life = 2
  s.owned.division = 1
  s.owned.field = 2
  s.owned.stand = 1
  s.research = 200
  s.popularity = 500
  assert.ok(buy(s, catalog.hoe))
  assert.ok(buy(s, catalog.rest))
  assert.ok(buy(s, catalog.menu))
  // 특산품 해금(research 15R 소모)도 spentResearch에 포함되어 환생 시 돌려받는다.
  assert.ok(unlockProduct(s, products[1].id))
  const spent = catalog.hoe.studyCost + catalog.rest.cost.research + catalog.menu.cost.research + products[1].research
  assert.equal(s.spentResearch, spent)
  assert.equal(s.research, 200 - spent)
  assert.equal(researchRefund(s), 200)
  const after = reload(rewind(reload(s)))
  assert.equal(after.research, 200)
  assert.equal(after.spentResearch, 0)
  assert.equal(after.popularity, 0)
  assert.equal(after.owned.hoe, 0)
  assert.equal(after.owned.rest, 0)
  assert.equal(after.owned.menu, 0)
  // 바로 다시 환생해도 연구 포인트가 늘어나지 않는다.
  const again = reload(rewind(after))
  assert.equal(again.research, 200)
  assert.equal(again.spentResearch, 0)
})

test('차원 표류 건축물: 3회차 이상 환생 시 이전 지구의 상위 시설 일부가 새 지구로 날아온다', () => {
  const s = start()
  s.life = 2
  s.owned.division = 1
  s.owned.bike = 4
  s.owned.house = 8
  s.owned.kitchen = 4
  // 각성 전(Lv.0) 3회차 환생: 가장 상위 1종(kitchen) 25%(1동) 표류
  const preview1 = driftPreview(s)
  assert.equal(preview1.length, 1)
  assert.equal(preview1[0].item.id, 'kitchen')
  assert.equal(preview1[0].count, 1)
  const third = reload(rewind(reload(s)))
  assert.equal(third.owned.kitchen, 1)
  assert.equal(third.owned.house, 0)
  assert.equal(third.drifted, 1)
  assert.ok(third.newsLog.includes('N07-DRIFT'))
  // 다차원 해석 Lv.2 투자 후 4회차 환생: 상위 2종 표류!
  third.owned.house = 8
  third.owned.kitchen = 8
  third.owned.multiverse = 2
  const preview2 = driftPreview(third)
  assert.equal(preview2.length, 2)
  assert.deepEqual(preview2.map(d => [d.item.id, d.count]), [['kitchen', 2], ['house', 2]])
  const fourth = reload(rewind(reload(third)))
  assert.equal(fourth.owned.kitchen, 2)
  assert.equal(fourth.owned.house, 2)
  assert.equal(fourth.drifted, 4)
})
