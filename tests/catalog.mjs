import assert from 'node:assert/strict'
import { test } from 'node:test'
import { items, groups, resources, news, eventNews, guides } from '../data.mjs'
import { start, available, headlines, restore, saveKey, buy, rates } from '../game.mjs'

test('W01 · 상점 ID, 비용, 강화 연결과 누적 매출 해금 경계를 실행 코드로 검사한다', () => {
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
    s.revenue = goal
    if (target) {
      assert.equal(available(s, entry), false, id + ' 선행 보유')
      assert.ok(items.some(i => i.id === target && i.growth && i.goal <= goal), id)
      s.owned[target] = 1
    }
    assert.ok(available(s, entry), id + ' 매출 달성')
    s.revenue -= 0.01
    assert.ok(!available(s, entry), id + ' 매출 미달')
  }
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

test('2단계 연구 4종 효과와 12품목 구형 저장의 16품목 호환 복원을 검증한다', () => {
  const s = start()
  s.revenue = 200000
  s.gold = 200000
  s.research = 1000
  assert.ok(buy(s, items.find(i => i.id === 'field')))
  assert.ok(buy(s, items.find(i => i.id === 'sun')))
  const before = rates(s)
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) {
    assert.ok(buy(s, items.find(i => i.id === id)), id + ' 연구 구매')
  }
  const after = rates(s)
  assert.ok(Math.abs(after.production - before.production * 1.4) < 1e-9)
  assert.ok(Math.abs(after.sales - before.sales * 1.5) < 1e-9)
  assert.ok(Math.abs(after.price - before.price * 1.6) < 1e-9)
  assert.ok(Math.abs(after.energy - before.energy * 2) < 1e-9)
  assert.ok(Math.abs(after.research - (before.research + 1)) < 1e-9)
  // 기존 12개 키만 있는 구형 저장을 16개 카탈로그로 복원할 때 누락 연구가 0으로 채워진다.
  const oldSave = JSON.parse(JSON.stringify(s))
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) delete oldSave.owned[id]
  oldSave.newsLog = []
  const migrated = restore(JSON.stringify(oldSave))
  for (const id of ['rest', 'straight', 'parfait', 'overclock']) assert.equal(migrated.owned[id], 0)
})
