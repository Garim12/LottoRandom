import { expect, it } from 'vitest'
import { advanced, analyzeSeries, blend } from './advanced'

it('uses a uniform prior and decays older hits while keeping all options possible', () => {
  const rows = Array.from({ length: 100 }, (_, i) => [Number(i >= 50)])
  const stats = analyzeSeries(rows, 3, 4)
  expect(stats.bayes[0]).toBeCloseTo(60 / 130)
  expect(stats.recent[1]).toBeGreaterThan(stats.recent[0]!)
  expect(stats.shares[2]).toBeGreaterThan(stats.shares[0]!)
  expect(stats.monte).toEqual(analyzeSeries(rows, 3, 4).monte)
  expect(stats.monte).not.toEqual(analyzeSeries(rows, 3, 5).monte)
  for (const { id } of advanced) {
    const p = blend(id, stats, [0, 0, 1])
    expect(p.reduce((a, b) => a + b)).toBeCloseTo(1)
    expect(p.every(n => n > 0)).toBe(true)
  }
  expect(() => blend('ensemble', stats)).toThrow()
})
