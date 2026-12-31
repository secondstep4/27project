import { test } from 'node:test'
import assert from 'node:assert/strict'
import { format, formatInt, exact } from '../numbers.mjs'
import { items } from '../data.mjs'
import { start, cost, canBuy, buy } from '../game.mjs'

test('재화 표시는 천 단위 구분과 지수 경계에서 반올림 없이 낮은 자리를 생략한다', () => {
  for (const [amount, shown] of [
    [9,'9'], [10,'10'], [99,'99'], [100,'100'], [999,'999'], [1000,'1,000'],
    [1.4999999999999998,'1.5'], [999999,'999,999'], [999999.99,'999,999.9'],
    [999999.9999999999,'999,999.9'], [1000000,'1e6'],
    [1234567,'1.234e6'], [9999999999,'9.999e9'], [1e10,'1e10'], [1.123499e100,'1.123e100']
  ]) {
    assert.equal(format(amount), shown)
    assert.equal(Number(exact(amount).replaceAll(',', '')), amount)
  }
  assert.equal(format(1234567, 3), '1.23e6')
})

test('T08 · 상단 일반 보유량과 정산은 100만 미만에서 소수점을 내림한 정수로 표시한다', () => {
  for (const [amount, shown] of [
    [0, '0'], [0.85, '0'], [0.99, '0'], [1.0, '1'], [9.99, '9'], [10.0, '10'],
    [12.73, '12'], [999.99, '999'], [1000, '1,000'], [999999.99, '999,999'],
    [1000000, '1e6'], [1234567, '1.234e6']
  ]) {
    assert.equal(formatInt(amount), shown)
  }
})

test('표시가 같아도 시설 가격과 보유량은 원값으로 비교한다', () => {
  const field = items.find(item => item.id === 'field')
  const state = start()
  state.revenue = 1e8
  state.life = 2
  state.owned.division = 1
  state.owned.field = 33
  const { gold } = cost(state, field)
  state.gold = gold - 1
  assert.equal(format(state.gold), format(gold))
  assert.equal(canBuy(state, field), false)
  state.gold++
  assert.equal(buy(state, field), true)
  assert.equal(state.gold, 0)
})
