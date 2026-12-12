import type { LottoDraw } from './lottoHistory'
import type { PensionDraw } from './pensionHistory'
import { generateLottoGames } from './lotto.ts'
import { generatePensionNumber } from './pension.ts'
import { DEFAULT_STRATEGY_WEIGHTS, STRATEGIES, strategyPlan, summarizeHistory, trainLottoModel, type StrategyWeights, type StrategyId } from './lottoStrategies.ts'
import { pensionStrategyPlan, summarizePensionHistory, trainPensionModel } from './pensionStrategies.ts'
import { lottoResult, pensionResult } from './results.ts'

export const samples = 5
const candidates: StrategyWeights[] = [
  DEFAULT_STRATEGY_WEIGHTS,
  { ml: 6, frequency: 1, gap: 1, fibonacci: 0 },
  { ml: 2, frequency: 5, gap: 1, fibonacci: 0 },
  { ml: 2, frequency: 1, gap: 5, fibonacci: 0 },
  { ml: 2, frequency: 2, gap: 2, fibonacci: 2 },
]

// Deterministic Mulberry32 streams for replay only. Live tickets still use Web Crypto.
export function stream(seed: number) {
  return (min: number, max: number) => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t)
    return min + Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * (max - min + 1))
  }
}

function selectWeights(history: number[][]) {
  if (history.length < 50) return candidates[0]!
  const totals = candidates.map((_, i) => history.reduce((sum, scores) => sum + scores[i]!, 0))
  return candidates[totals.indexOf(Math.max(...totals))]!
}

export function simulateRound(past: LottoDraw[] | PensionDraw[], weights: StrategyWeights) {
  const last = past[past.length - 1]!
  const lotto = 'numbers' in last
  const seed = last.round * 1000 + (lotto ? 0 : 500)
  function makeGenerator() {
    if (lotto) {
      const stats = summarizeHistory(past as LottoDraw[])
      const model = trainLottoModel(past as LottoDraw[])
      return (id: StrategyId, mix: StrategyWeights, index: number) => {
        const plan = strategyPlan(id, stats, model, mix)
        const rng = stream(seed + index)
        return Array.from({ length: samples }, () => generateLottoGames(1, undefined, false, plan.filters, plan.rules, rng)[0]!)
      }
    }
    const stats = summarizePensionHistory(past as PensionDraw[])
    const model = trainPensionModel(past as PensionDraw[])
    return (id: StrategyId, mix: StrategyWeights, index: number) => {
      const plan = pensionStrategyPlan(id, stats, model, mix)
      const rng = stream(seed + index)
      return Array.from({ length: samples }, () => generatePensionNumber(plan, rng))
    }
  }
  const generate = makeGenerator()
  return {
    tickets: STRATEGIES.map(({ id }, i) => generate(id, weights, i)),
    trials: candidates.map(mix => generate('custom', mix, 20)),
  }
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
// One paired observation per draw, not per ticket. Two-sided normal approximation.
export function compare(scores: number[], baseline: number[]) {
  const n = scores.length
  if (n===1) return {delta:(scores[0]!-baseline[0]!)/samples, margin:0, significant:false}
  const differences = scores.map((v, i) => (v - baseline[i]!) / samples)
  const delta = sum(differences) / n
  const se = Math.sqrt(sum(differences.map(d => (d - delta) ** 2)) / (n * (n - 1)))
  // 2.915 is the conservative two-sided critical z for alpha .05 / 14.
  const margin = 2.915 * se
  return { delta, margin, significant: n >= 100 && se > Number.EPSILON * 100 && Math.abs(delta) > margin }
}

export function backtest(draws: LottoDraw[] | PensionDraw[]) {
  if (draws.length < 102) throw Error('백테스트에 필요한 회차가 부족합니다.')
  const tuning: number[][] = []
  const rows = STRATEGIES.map(({ id }) => ({ id, replay:"", scores: [] as number[], ranks: Array<number>(9).fill(0) }))
  for (let i = 100; i < draws.length; i++) {
    const prediction = simulateRound(draws.slice(i - 100, i), selectWeights(tuning))
    const actual = draws[i]!
    function score(ticket: (typeof prediction.tickets)[number][number]) {
      if (Array.isArray(ticket) && 'numbers' in actual) return lottoResult(ticket, actual)
      if (!Array.isArray(ticket) && 'group' in actual) return pensionResult(ticket, actual)
      throw Error('복권 종류가 일치하지 않습니다.')
    }
    rows.forEach((row, j) => {
      const results = prediction.tickets[j]!.map(score)
      row.scores.push(sum(results.map(r => r.matches)))
      // One base-36 match count (0..30) and five ranks per round.
      row.replay+=row.scores[row.scores.length-1]!.toString(36)+results.map(r=>r.rank).join('')
      for (const { rank } of results) row.ranks[rank]!++
    })
    // Only after grading this round can its candidate scores influence the next one.
    tuning.push(prediction.trials.map(tickets => sum(tickets.map(t => score(t).matches))))
    if (tuning.length > 50) tuning.shift()
  }
  const baseline = rows[0]!.scores
  const rounds = baseline.length
  const results = rows.map(({ id, scores, ranks, replay }) => {
    const trend = []
    for (let i = 0; i < rounds; i += 25) {
      const segment = scores.slice(i, i + 25)
      trend.push(sum(segment) / (segment.length * samples))
    }
    return { id, replay, ranks, trend, mean: sum(scores) / (rounds * samples), ...compare(scores, baseline) }
  })
  return { start: draws[100]!.round, end: draws[draws.length - 1]!.round, rounds, samples, results, weights: selectWeights(tuning) }
}
