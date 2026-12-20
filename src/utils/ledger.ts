import type { LotteryTab } from '../types/lottery'
import { STRATEGIES, type StrategyId } from './lottoStrategies'
import { drawTime, lottoResult, pensionResult } from './results'
import { histories } from './histories'

export type Strategy = StrategyId | 'manual' | 'filtered' | 'spread'
export const choices = [
  { id: 'manual', name: '직접 구매 · 미지정' }, { id: 'filtered', name: '조건 생성' },
  { id: 'spread', name: '분산 생성' }, ...STRATEGIES,
] as const
import {paper,type Paper} from './week'
export interface Purchase extends Paper {
  trace?:string
  id: string
  date: string
  round: number
  game: LotteryTab
  code: string
  cost: number
  claimBy?:string
  claimed?:boolean
  strategy: Strategy
}
// A read failure must never be forwarded as a confirmed deletion.
export const notificationTickets = (purchases: Purchase[], damaged: boolean) => damaged ? '' :
  JSON.stringify(purchases.map(({ game, round, code }) => [game, round, code]))

export const dayKST = (now = Date.now()) => new Date(now + 32400000).toISOString().slice(0, 10)
export const key = 'lotto-random:purchases:v1'
export const formatCode = (game: LotteryTab, code: string) =>
  game === 'lotto' ? code.match(/../g)!.join(' ') : code[0] + '조 ' + code.slice(1)

export function parseCode(game: LotteryTab, line: string) {
  const raw = line.trim()
  if (game === 'pension') {
    const m = raw.match(/^([1-5])\s*조?\s*(\d{6})$/)
    if (!m) throw Error('1~5조와 여섯 자리를 입력해 주세요. 예) 2조 001234')
    return m[1]! + m[2]!
  }
  const parts = /^\d{12}$/.test(raw) ? raw.match(/../g)! : raw.split(/[,\s]+/)
  if (parts.length !== 6 || new Set(parts.map(Number)).size !== 6 ||
      !parts.every(n => /^\d{1,2}$/.test(n) && +n >= 1 && +n <= 45)) {
    throw Error('1~45 사이의 서로 다른 숫자 6개를 띄어 써 주세요.')
  }
  return parts.map(n => n.padStart(2, '0')).sort().join('')
}

// Decode locally. Never navigate to, persist or send the original QR contents.
export function parseQR(raw: string) {
  const invalid = Error('지원하는 동행복권 QR이 아니에요. 직접 입력해 주세요.')
  if (raw.length > 2048 || !/^https?:\/\/(?:(?:www|m|qr)\.)?dhlottery\.co\.kr\/(?:qr\.do)?\?v=[a-z0-9]+$/i.test(raw)) throw invalid
  const value = raw.split('=')[1]!.toLowerCase()
  const pension = value.startsWith('pd12')
  const game = pension ? 'pension' : 'lotto'
  const header = pension ? value.slice(4, 8) : value.slice(0, 4)
  if (!/^\d{4}$/.test(header) || +header < 1) throw invalid
  let rest = value.slice(pension ? 8 : 4)
  const codes: string[] = []
  for (let i = 0; i < 5; i++) {
    const match = rest.match(pension ? /^([1-5])[a-z](\d{6})/ : /^([qmsn])(\d{12})/)
    if (!match) break
    rest = rest.slice(match[0].length)
    if (match[1] === 'n' && match[2] === '000000000000') continue
    if (match[1] === 'n') throw invalid
    codes.push(parseCode(game, pension ? match[1]! + match[2]! : match[2]!))
  }
  if (!codes.length || !/^\d{0,32}$/.test(rest)) throw invalid
  return { game: game as LotteryTab, round: +header, codes }
}

export function latestPurchaseDay(game: LotteryTab, round: number, today = dayKST()) {
  const date = histories[game].draws[round - 1]?.date ?? dayKST(drawTime(game, round))
  return date < today ? date : today
}

// Stored rows must remain readable across draw updates and device clock changes.
export function readBackup(json: string): Purchase[] {
  const obj = JSON.parse(json)
  const invalid = Error('구매 기록의 날짜, 회차, 번호, 금액 또는 백업 형식을 확인해 주세요.')
  if (obj?.version !== 1 || !Array.isArray(obj.purchases) || obj.purchases.length > 5000) throw invalid
  const ids = new Set<string>()
  return obj.purchases.map((item: Purchase) => {
    if (!item || typeof item !== 'object') throw invalid
    const { id, date, round, game, code, cost, strategy } = item
    if (typeof id !== 'string' || !/^[0-9a-f-]{32,36}$/.test(id) || ids.has(id) ||
        typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        !Number.isInteger(round) || round < 1 || round > 9999 ||
        (game !== 'lotto' && game !== 'pension') || typeof code !== 'string' || code !== parseCode(game, code) ||
        !Number.isInteger(cost) || cost < 1 || cost > 1000000 || !choices.some(s => s.id === strategy)) throw invalid
    ids.add(id)
    const {trace}=item
    if(trace!==undefined&&(typeof trace!=='string'||trace.length>600))throw invalid
    const {claimBy,claimed}=item
    if (claimed!==undefined && typeof claimed!=='boolean') throw invalid
    if (claimBy!==undefined && (typeof claimBy!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(claimBy) ||
      !Number.isFinite(Date.parse(claimBy)) || new Date(claimBy).toISOString().slice(0,10)!==claimBy)) throw invalid
    return { id, date, round, game, code, cost, strategy,...paper(item), ...(trace?{trace}:{}), ...(claimBy?{claimBy}:{}), ...(claimed?{claimed}:{} ) }
  })
}

export const pensionPrizes = [0, 1680000000, 120000000, 1000000, 100000, 50000, 5000, 1000, 120000000]
export function assess(p: Purchase) {
  return assessDraw(p,histories[p.game].draws[p.round - 1])
}
export function assessDraw(p:Purchase,draw:typeof histories.lotto.draws[number]|typeof histories.pension.draws[number]|undefined){
  if (!draw || draw.round !== p.round) return { ...p, rank: null, prize: null }
  if ('numbers' in draw) {
    const { rank } = lottoResult(p.code.match(/../g)!.map(Number), draw)
    return { ...p, rank, prize: rank ? draw.prizes?.[rank - 1] || null : 0 }
  }
  const { rank } = pensionResult({ group: Number(p.code[0]), number: p.code.slice(1) }, draw)
  return { ...p, rank, prize: pensionPrizes[rank]! }
}
export type Checked = ReturnType<typeof assess>
export function totals(rows: Checked[]) {
  const cost = rows.reduce((a, p) => a + p.cost, 0)
  const prize = rows.reduce((a, p) => a + (p.prize ?? 0), 0)
  const pending = rows.filter(p => p.rank === null).length
  const unknown = rows.filter(p => p.rank !== null && p.prize === null).length
  return { cost, prize, net: prize - cost, pending, unknown, wins: rows.filter(p => p.rank).length, count: rows.length }
}
export function breakdown(rows: Checked[], by: 'month' | 'year' | 'strategy') {
  const groups = new Map<string, Checked[]>()
  for (const p of rows) {
    const label = by === 'strategy' ? choices.find(c => c.id === p.strategy)!.name : p.date.slice(0, by === 'month' ? 7 : 4)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(p)
  }
  return Array.from(groups, ([label, group]) => ({ label, ...totals(group) }))
    .sort((a, b) => by === 'strategy' ? b.count - a.count : b.label.localeCompare(a.label))
}
