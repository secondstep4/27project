import { carrot } from './data.mjs'

const grouped = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 })

// 999,999.9를 1,000,000으로 올려 표시하지 않는다. 계산에는 원값을 쓴다.
export function format(value, digits = 4) {
  if (!Number.isFinite(value)) return '한도 초과'
  if (Math.abs(value) < carrot.exponent) {
    // 프레임 적산 오차(예: 1.4999999999999998)는 기존처럼 보정하되 경계는 넘기지 않는다.
    const tenths = Math.floor(value * 10 + 1e-8)
    return grouped.format(Math.min(tenths, carrot.exponent * 10 - 1) / 10)
  }
  const [mantissa, exponent] = value.toExponential().split('e+')
  const short = mantissa.slice(0, digits + 1).replace(/\.?0+$/, '')
  return short + 'e' + exponent
}

// T08: 상단 보유량과 정산 표시는 100만 미만에서 소수점을 내림해 정수로 보여 준다.
export function formatInt(value, digits = 4) {
  if (!Number.isFinite(value)) return '한도 초과'
  if (Math.abs(value) < carrot.exponent) {
    const whole = Math.floor(value + 1e-8)
    return integer.format(Math.min(whole, carrot.exponent - 1))
  }
  const [mantissa, exponent] = value.toExponential().split('e+')
  const short = mantissa.slice(0, digits + 1).replace(/\.?0+$/, '')
  return short + 'e' + exponent
}

// 상세 화면에는 Number를 다시 읽어도 동일한 값으로 돌아오는 자릿수까지 제공한다.
export function exact(value) {
  if (!Number.isFinite(value)) return '한도 초과'
  const [whole, fraction] = String(value).split('.')
  if (String(value).includes('e')) return String(value)
  return integer.format(Number(whole)) + (fraction ? '.' + fraction : '')
}
