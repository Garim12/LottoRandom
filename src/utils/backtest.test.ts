import { describe, expect, it } from 'vitest'
import { backtest, compare, samples, simulateRound } from './backtest'
import { histories } from './histories'
import { DEFAULT_STRATEGY_WEIGHTS } from './lottoStrategies'
import { lottoResult, pensionResult } from './results'

describe('walk-forward replay', () => {
  for (const game of ['lotto', 'pension'] as const) {
    it(game + ' uses only the prior window and grades all independent tickets', () => {
      const draws = histories[game].draws.slice(0, 103)
      const report = backtest(draws)
      expect(report.results).toHaveLength(10)
      expect(report.rounds).toBe(3)
      expect(report.weights).toEqual(DEFAULT_STRATEGY_WEIGHTS)
      const counts = report.results.map(() => Array<number>(9).fill(0))
      for (let i = 100; i < draws.length; i++) {
        const { tickets } = simulateRound(draws.slice(i - 100, i), DEFAULT_STRATEGY_WEIGHTS)
        const actual = draws[i]!
        tickets.forEach((games, j) => {
          expect(games).toHaveLength(samples)
          for (const ticket of games) {
            if ('numbers' in actual && Array.isArray(ticket)) counts[j]![lottoResult(ticket, actual).rank]!++
            else if ('group' in actual && !Array.isArray(ticket)) counts[j]![pensionResult(ticket, actual).rank]!++
            else throw Error('mismatched game')
          }
        })
      }
      expect(report.results.map(row => row.ranks)).toEqual(counts)
    })
  }
  it('future changes cannot affect the preceding block, including the auto mixture', () => {
    const draws = histories.pension.draws.slice(0, 180)
    const original = backtest(draws)
    const changed = backtest(draws.map(d => d.round > 175 ? { ...d, number: '999999' } : d))
    expect(changed.results.map(r => r.trend.slice(0, 3))).toEqual(original.results.map(r => r.trend.slice(0, 3)))
    expect(changed.results.map(r => r.trend[r.trend.length - 1])).not.toEqual(original.results.map(r => r.trend[r.trend.length - 1]))
  })
  it('uses round-level differences, with a conservative threshold and zero-variance guard', () => {
    const base = Array<number>(100).fill(2)
    const scores = base.map((n, i) => n + (i % 2 ? 1 : -1))
    const same = compare(scores, base)
    expect(same.delta).toBeCloseTo(0)
    expect(same.margin).toBeCloseTo(2.773 / (5 * Math.sqrt(99)))
    expect(same.significant).toBe(false)
    expect(compare(base.map(n => n + 1), base).significant).toBe(false)
    expect(compare(base, base).significant).toBe(false)
    expect(compare(scores.map(v => v + 1), base).significant).toBe(true)
  })
})
