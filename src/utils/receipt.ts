import type { LotteryTab } from '../types/lottery'
import { parseCode, type Checked, totals } from './ledger'

export function receipt(text: string):{game:LotteryTab,codes:string[],round:number,date:string,quality?:string,alternate?:string[],preview?:string} {
  const clean = text.normalize('NFKC').split(/\r?\n/).map(line=>{
    // Repair only digit-like glyphs within clearly labelled number fields.
    const label=line.match(/(?:[자수]\s*동|[1-5]\s*(?:조|GROUP))\s*/i)
    if(!label)return line
    const start=label.index!+label[0].length
    const value=line.slice(start)
    if(!/^[\dOoIl| ,\t-]+$/.test(value) || !/\d/.test(value))return line
    return line.slice(0,start)+value.replace(/[Oo]/g,'0').replace(/[Il|]/g,'1')
  }).join('\n')
  const round = clean.match(/(?:제\s*)?(\d{1,4})\s*회|(?:ROUND|DRAW)\s*#?\s*(\d{1,4})\b/i)
  const day = clean.match(/(?:발\s*행|구\s*매|ISSUED)[^\d\n]{0,8}(20\d\d)[./-]\s*(\d{1,2})[./-]\s*(\d{1,2})/i)
  const date = day ? day[1] + '-' + day[2]!.padStart(2,'0') + '-' + day[3]!.padStart(2,'0') : ''
  const games: Record<LotteryTab, string[]> = { lotto: [], pension: [] }
  for (const row of clean.split(/[\r\n]+/)) {
    const pension = row.match(/(?:^|[^\d])([1-5])\s*(?:조|GROUP)\s*((?:\d[ \t]*){6})(?!\d)/i)
    if (pension) {
      games.pension.push(parseCode('pension', pension[1]! + pension[2]!.replace(/\s/g,'')))
      continue
    }
    if (/[회조원:./]|date|draw|round/i.test(row)) continue
    const labeled = /[자수]\s*동/.test(row)
    const parts = row.replace(/^.*(?:반\s*)?[자수]\s*동\s*/, '').match(/\d+/g)
    if (labeled && parts && parts.length < 6 && parts.join('').length===12) {
      try { games.lotto.push(parseCode('lotto',parts.join(''))) } catch { /* ambiguous OCR */ }
      continue
    }
    if (parts?.length !== 6 || parts.some(n => n.length > 2)) continue
    try { games.lotto.push(parseCode('lotto', parts.join(' '))) } catch { /* not a valid line */ }
  }
  const game = games.pension.length ? 'pension' : 'lotto'
  if (games.lotto.length && games.pension.length || games[game].length > 5 || !games[game].length)
    throw Error('용지 한 장의 회차와 구매 번호가 선명하게 보이도록 잘라서 다시 선택해 주세요.')
  return { game: game as LotteryTab, codes: games[game], round: Number(round?.[1] ?? round?.[2] ?? 0), date }
}

export function tokens(game:LotteryTab,line:string){
  try{
    const code=parseCode(game,line)
    return game==='lotto'?code.match(/../g)!:[...code]
  }catch{return []}
}
// 로또 번호에는 순서가 없으므로 공통 번호는 그대로 두고 서로 다른 번호끼리 짝짓는다.
export function alignTokens(game:LotteryTab,current:string[],other:string[]){
  if(game!=='lotto'||!other.length)return other
  const remaining=other.filter(n=>!current.includes(n))
  return current.map(n=>other.includes(n)?n:remaining.shift()??n)
}
type Reading = ReturnType<typeof receipt>
export function combineReadings(first:Reading|null,second:Reading|null) {
  if (!first) return second
  if (!second) return first
  if (second.game!==first.game) return second.codes.length>first.codes.length ? second : first
  const selected=second.codes.length>first.codes.length ||
    (second.codes.length===first.codes.length && !first.round && second.round) ? second : first
  if (first.round && second.round && first.round!==second.round) return selected
  return {...selected, round:selected.round || first.round || second.round,
    date:selected.date || first.date || second.date}
}

export function personalStats(rows: Checked[]) {
  const summary = totals(rows)
  const resolved = summary.count - summary.pending
  const paid = rows.reduce((sum, p) => sum + (p.rank === null ? 0 : p.cost), 0)
  const months = new Map<string, Checked[]>()
  for (const row of rows) {
    const month = row.date.slice(0,7)
    if (!months.has(month)) months.set(month,[])
    months.get(month)!.push(row)
  }
  return {
    winRate: resolved ? summary.wins * 100 / resolved : null,
    recovery: paid && !summary.unknown ? summary.prize * 100 / paid : null,
    resolved,
    ranks: Array.from({ length: 8 }, (_,i) => ({ rank:i+1, count: rows.filter(p => p.rank === i+1).length })).filter(r => r.count),
    trend: [...months.keys()].sort().slice(-6).map(month => ({ month, ...totals(months.get(month)!) })),
  }
}

export function storeMap(area: string, game: LotteryTab) {
  const keyword = area.trim()
  if (!keyword) return 'https://www.dhlottery.co.kr/prchsplcsrch/home'
  return 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(keyword + (game === 'lotto' ? ' 로또 판매점' : ' 연금복권 판매점'))
}
