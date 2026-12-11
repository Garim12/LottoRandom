import { readFile, writeFile } from 'node:fs/promises'
import { backtest } from '../src/utils/backtest.ts'
import { validateHistory } from '../src/utils/lottoHistory.ts'
import { validatePensionHistory } from '../src/utils/pensionHistory.ts'

const data = new URL('../src/data/', import.meta.url)
const reports = {}
for (const [game, validate] of [['lotto', validateHistory], ['pension', validatePensionHistory]]) {
  const { draws } = validate(JSON.parse(await readFile(new URL(game + '-history.json', data), 'utf8')))
  const report = backtest(draws)
  reports[game] = report
  console.log(game, report.start, report.end, report.weights)
  console.table(report.results.map(({ id, mean, significant, delta, margin }) => ({ id, mean, significant, delta, margin })))
}
await writeFile(new URL('backtests.json', data), JSON.stringify(reports) + '\n')
