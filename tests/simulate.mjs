import assert from 'node:assert/strict'
import { items, news, eventNews } from '../data.mjs'
import { start, advance, grow, canBuy, buy, cost, available, rates, discover, headlines, allNews } from '../game.mjs'

const labs = items.filter(item => item.cost.research || item.cost.energy)
const checkpoints = [20, 50]
const midgame = items.filter(item => item.goal >= 15000 && item.goal <= 240000)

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

// 연구는 골드 저축과 독립적으로 진행한다. 구매 가능한 연구 중 연구 속도를 높이는 항목을 우선한다.
function efficient(state) {
  const ready = labs.filter(item => canBuy(state, item))
  if (ready.length) return ready.find(item => item.researchBonus) ?? ready[0]
  if (headlines(state).length === news.length) {
    const missing = items.find(item => !state.owned[item.id] && canBuy(state, item))
    if (missing) return missing
  }
  const generator = items.find(item => item.energy)
  if (generator && !state.owned[generator.id] && canBuy(state, generator)) return generator
  // 한 번 구매했을 때 가격 대비 초당 매출 증가가 가장 큰 항목을 위해 저축한다.
  const base = incomeRate(state)
  let best, score = 0
  for (const item of items) {
    if (!available(state, item) || (!item.growth && state.owned[item.id] >= (item.levels ?? 1))) continue
    const { gold, research, energy } = cost(state, item)
    if (state.research < research || state.energy < energy) continue
    const next = { ...state, owned: { ...state.owned, [item.id]: state.owned[item.id] + 1 } }
    const benefit = (incomeRate(next) - base) / (gold ?? 1)
    if (benefit > score) {
      best = item
      score = benefit
    }
  }
  return best ?? items.find(item => canBuy(state, item))
}

function simulate(strategy, pick, participate) {
  const state = start()
  state.life = 0 // 기존 20분·50분 자료와 같은 기준선의 성장 구간을 측정한다.
  const milestones = midgame.map(item => ({ item, researchWait: 0 }))
  const duration = checkpoints.at(-1) * 60
  let first, bottleneck, revenueNews, research, complete, fevers = 0
  const results = []
  for (let second = 1; second <= duration; second++) {
    if (!state.owned.field) grow(state)
    if (participate && discover(state)) fevers++
    advance(state, 1)
    if (first && state.cycle === 0 && state.stock >= 1) bottleneck ??= second
    if (headlines(state).length === news.length) revenueNews ??= second
    const item = pick(state)
    if (item && buy(state, item)) first ??= second
    // 구매 직후부터 다음 1초 동안 연구량이 부족한 항목을 각각 센다.
    for (const row of milestones) {
      if (row.bought || !available(state, row.item)) continue
      row.unlocked ??= { second, stock: state.stock }
      if (state.owned[row.item.id]) {
        row.bought = { second, stock: state.stock }
      } else if (second < duration && state.research < (row.item.cost.research ?? 0)) {
        row.researchWait++
      }
    }
    if (labs.every(item => state.owned[item.id])) research ??= second
    if (items.every(item => state.owned[item.id])) complete ??= second
    for (const key of ['stock', 'gold', 'energy', 'research']) {
      assert.ok(Number.isFinite(state[key]) && state[key] >= 0, key)
    }
    assert.ok(Math.abs(state.stock + state.sold - state.made) < 1e-6)
    if (!checkpoints.includes(second / 60)) continue
    const missing = items.filter(item => !state.owned[item.id])
    const sales = headlines(state).length
    const total = allNews(state).length
    assert.equal(total, sales + state.newsLog.length)
    results.push({
      전략: strategy, 분: second / 60, 첫구매: first, 재고누적: bottleneck,
      매출기사완료: revenueNews ?? '진행 중', 전체연구완료: research ?? '진행 중',
      전품목구매: complete ?? '진행 중', 피버: fevers, 매출: Math.floor(state.revenue),
      초당매출: Number((state.revenue / second).toFixed(3)),
      매출기사: `${sales}/${news.length}`, 사건기사: `${total - sales}/${eventNews.length}`,
      전체기사: `${total}/${news.length + eventNews.length}`,
      미구매: missing.map(item => item.id).join(', ') || '없음'
    })
  }
  return { strategy, results, milestones }
}

function stockChange(from, to) {
  if (!from || !to) return '미도달'
  if (to.second < from.second) return '조리실 구매 이전'
  return Number((to.stock - from.stock).toFixed(2))
}

function logistics({ strategy, milestones }) {
  const kitchen = milestones.find(row => row.item.id === 'kitchen').bought
  const express = milestones.find(row => row.item.id === 'express')
  return {
    전략: strategy, 조리실구매: kitchen?.second ?? '미구매',
    물류소해금: express.unlocked?.second ?? '미해금', 물류소구매: express.bought?.second ?? '미구매',
    해금까지증감: stockChange(kitchen, express.unlocked), 구매까지증감: stockChange(kitchen, express.bought)
  }
}

for (const participate of [false, true]) {
  console.log(participate ? '피버 참여' : '피버 미참여', '(도달 시각 단위: 초)')
  const runs = [simulate('효율', efficient, participate), simulate('임의', randomPicker(27), participate)]
  console.table(runs.flatMap(run => run.results))
  console.log('조리실 첫 구매 기준 물류소 해금·첫 구매 시점의 재고 증감 (개)')
  console.table(runs.map(logistics))
  console.log('중반 선행 충족·첫 구매와 연구 부족 대기 (초, 같은 시각에 여러 연구가 대기할 수 있음)')
  console.table(runs.flatMap(({ strategy, milestones }) => milestones.map(row => ({
    전략: strategy, 품목: row.item.name, 이전매출기준: row.item.goal, 해금: row.unlocked?.second ?? '미해금',
    첫구매: row.bought?.second ?? '미구매', 연구부족: row.item.cost.research ? row.researchWait : '—'
  }))))
}
