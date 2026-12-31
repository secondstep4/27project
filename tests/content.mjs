// [09] 원고 대조 전용. 브라우저 저장을 열지 않고 매 시험마다 임시 농장을 만든다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { items, fever, rebirth } from '../data.mjs'
import { start, rewind, buy, available, shopStock, restore, visitor, feverGuest, discover } from '../game.mjs'

const manuscript = new URL('../docs/2026-12-31/', import.meta.url)
const candidates = await readFile(new URL('27project_07_탭별_콘텐츠텍스트_후보집.md', manuscript), 'utf8')
const requests = await readFile(new URL('27project_07_v0.2_협업작업.md', manuscript), 'utf8')
const catalog = Object.fromEntries(items.map(item => [item.id, item]))
const reload = state => restore(JSON.stringify(state))

test('07-09 · 두 원문의 채택 ID와 여섯 분류의 원고 수를 대조한다', () => {
  const adopted = ['TC-A12', 'TC-A61', 'TC-M15', 'TC-M16', 'TC-P11',
    'TC-R01', 'TC-R04', 'TC-R09', 'TC-S03', 'TC-S09']
  for (const document of [candidates, requests]) {
    const block = document.slice(0, document.indexOf('\n|'))
    assert.match(block, /2026-12-31/)
    assert.deepEqual([...new Set(block.match(/TC-[A-Z]\d{2}/g))].sort(), adopted)
  }
  // 0-1에 중복으로 있는 대표 ID 대조표는 원고 수에 넣지 않는다.
  const rows = candidates.split(/\r?\n/)
    .filter(line => /^\| TC-[A-Z]\d{2} \|/.test(line))
    .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
    .filter(cells => cells.length >= 4)
  const ids = rows.map(([id]) => id)
  assert.equal(new Set(ids).size, rows.length)
  for (const [group, count] of Object.entries({ P:12, S:9, E:5, R:20, A:61, M:16 })) {
    assert.equal(ids.filter(id => id.startsWith('TC-' + group)).length, count, group)
  }
  for (const id of adopted) assert.ok(ids.includes(id), id)
  assert.equal(ids.filter(id => id.startsWith('TC-R'))[0], 'TC-R04')
  assert.equal(ids.filter(id => id.startsWith('TC-M')).at(-1), 'TC-M16')
  const byId = Object.fromEntries(rows.map(([id, ...cells]) => [id, cells]))
  assert.equal(byId['TC-M15'].at(-1), 'P11')
  assert.equal(byId['TC-A61'][2], '마짱을 잊지 말아주세요')
  assert.equal(byId['TC-M16'][2], '실존한다고?')
  assert.equal(byId['TC-R09'][2].split('완료 후: ').at(-1), '속였겠다아아')
})

test('07-09-002 · 분열물약 이전에는 이후 연구가 예고나 구매 목록에도 나타나지 않는다', () => {
  const first = start()
  first.revenue = rebirth.goal
  const state = rewind(first)
  const saved = reload(state)
  assert.equal(saved.owned.division, 0)
  assert.deepEqual(shopStock(saved).lab.offers, [])
  assert.equal(shopStock(saved).lab.preview.id, 'division')
  saved.gold = rebirth.potionGold
  saved.research = 1000
  assert.deepEqual(shopStock(saved).lab.offers.map(item => item.id), ['division'])
  assert.equal(shopStock(saved).lab.preview, null)
  assert.ok(buy(saved, catalog.division))
  assert.ok(available(saved, catalog.straight))
  assert.ok(available(saved, catalog.rest))
  assert.equal(saved.newsLog.includes('N07-09'), false, '기존 논문 기사는 별도 사건')
})

test('07-09-002 · 연구 완료 상태와 일회성 기사 ID를 복원하고 새 회차에서는 초기화한다', () => {
  const first = start()
  first.revenue = rebirth.goal
  const state = rewind(first)
  state.gold = rebirth.potionGold
  assert.ok(buy(state, catalog.division))
  state.research = 100000
  for (const [id, event] of [['rest', 'N07-16'], ['straight', 'N07-13b']]) {
    assert.equal(reload(state).owned[id], 0)
    assert.ok(!state.newsLog.includes(event))
    assert.ok(buy(state, catalog[id]))
    const restored = reload(state)
    assert.equal(restored.owned[id], 1)
    assert.ok(!buy(restored, catalog[id]))
    assert.equal(restored.newsLog.filter(key => key === event).length, 1)
    const next = rewind(restored)
    assert.equal(next.owned[id], 0)
    assert.ok(!next.newsLog.includes(event))
  }
})

test('07-09-003 · 기존 피버 창의 경계와 재접속 시 방문자 및 중복 발동 차단', () => {
  const state = start()
  state.feverSeed = 42
  for (const slot of [0, 1, 2]) {
    const time = fever.start + slot * fever.interval
    state.time = time - 0.01
    assert.ok(!visitor(state))
    state.time = time
    const saved = reload(state)
    assert.ok(visitor(saved))
    assert.equal(feverGuest(saved), feverGuest(state))
    assert.ok(discover(saved))
    assert.ok(!discover(reload(saved)))
    state.time = time + fever.window
    assert.ok(!visitor(state))
  }
})
