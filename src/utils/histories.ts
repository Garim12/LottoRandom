import {checkLab} from './diagnosis'
import { validReplay } from './ranges'
import { shallowReactive, shallowRef, ref } from 'vue'
import lottoData from '../data/lotto-history.json'
import pensionData from '../data/pension-history.json'
import initial from '../data/backtests.json'
import { validateHistory } from './lottoHistory'
import { validatePensionHistory } from './pensionHistory'
import { STRATEGIES } from './lottoStrategies'

import registry from '../data/trials.json'
import {validTrials} from './trial'
export const trials=shallowRef(validTrials(registry))
export const histories = shallowReactive({ lotto: validateHistory(lottoData), pension: validatePensionHistory(pensionData) })
export const reports = shallowReactive({ ...initial })
export const syncStatus = ref('')

// A cached pre-2.2 report has no diagnostic data. Reuse the richer report
// only when every input to the replay is unchanged, including corrections.
export function keepDiagnostics(game:keyof typeof reports,incoming:typeof initial.lotto,
  next:typeof histories.lotto.draws|typeof histories.pension.draws){
  if(incoming.lab||!reports[game].lab||reports[game].end!==incoming.end)return incoming
  const prior=histories[game].draws
  const identical=next.length===prior.length&&next.every((d,i)=>{
    const old=prior[i]!
    if('numbers' in d)return 'numbers' in old&&d.numbers.join()===old.numbers.join()&&d.bonus===old.bonus
    return 'number' in old&&d.group===old.group&&d.number===old.number&&d.bonus===old.bonus
  })
  return identical?reports[game]:incoming
}

export function validateSnapshot(value: unknown) {
  const data = value as { lotto: typeof lottoData, pension: typeof pensionData, reports: typeof initial }
  const games = { lotto: validateHistory(data.lotto), pension: validatePensionHistory(data.pension) }
  for (const game of ['lotto', 'pension'] as const) {
    const draws = games[game].draws
    const r = data.reports[game]
    // A pre-1.6 Android cache has aggregate reports only.
    const legacy = Array.isArray(r.results) && r.results.every(row => row.replay === undefined)
    if (r.lab!==undefined&&!checkLab(r,game))throw Error('전략 진단 데이터가 올바르지 않습니다.')
    if (draws[0]!.round !== 1 || draws.length < histories[game].draws.length ||
        Date.parse(games[game].retrievedAt) < Date.parse(histories[game].retrievedAt) ||
        r.end !== draws.length || r.start !== 101 || r.rounds !== r.end - 100 || r.samples !== 5 ||
        !['ml', 'frequency', 'gap', 'fibonacci'].every(k => {
          const n = r.weights[k as keyof typeof r.weights]
          return Number.isInteger(n) && n >= 0 && n <= 10
        }) || r.weights.ml <= 0 ||
        !Array.isArray(r.results) || r.results.length !== STRATEGIES.length || !r.results.every((row, i) =>
          (legacy || validReplay(row.replay,r.rounds,game==='lotto')) && row.id === STRATEGIES[i]!.id && [row.mean, row.margin, row.delta].every(Number.isFinite) &&
          typeof row.significant === 'boolean' && Array.isArray(row.trend) && row.trend.length === Math.ceil(r.rounds / 25) &&
          row.trend.every(Number.isFinite) && Array.isArray(row.ranks) && row.ranks.length === 9 &&
          row.ranks.every(n => Number.isInteger(n) && n >= 0) && row.ranks.reduce((a, b) => a + b, 0) === r.rounds * r.samples)) throw Error('이력과 전략 보고서가 일치하지 않습니다.')
  }
  if (games.lotto.draws.some(d => !d.prizes)) throw Error('당첨금 누락')
  return { ...games, reports: data.reports }
}
