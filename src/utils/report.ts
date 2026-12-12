import { breakdown, choices, formatCode, totals, type Checked } from './ledger'
import { personalStats } from './receipt'

export function monthlyReport(rows: Checked[], month: string) {
  const annual=month.length===4
  const selected = rows.filter(p=>p.date.startsWith(month))
  const previous = new Date(month+(annual?'-01':'')+'-01T00:00:00Z')
  previous.setUTCMonth(previous.getUTCMonth()-(annual?12:1))
  const prior = previous.toISOString().slice(0,month.length)
  const before = rows.filter(p=>p.date.startsWith(prior))
  const stats = totals(selected)
  return {
    ...stats, ...personalStats(selected),
    change: before.length ? stats.cost - totals(before).cost : null,
    games: (['lotto','pension'] as const).map(game => ({
      game, ...totals(selected.filter(p=>p.game===game)),
    })).filter(g=>g.count),
  }
}

export function workbookRows(rows: Checked[]) {
  return rows.map(p=>[
    p.date, p.game==='lotto'?'로또':'연금복권',p.round,formatCode(p.game,p.code),
    choices.find(c=>c.id===p.strategy)!.name,p.cost,
    p.rank === null ? '결과 대기' : p.rank===8 ? '보너스' : p.rank ? p.rank+'등' : '미당첨',
    p.prize ?? (p.rank===null ? null : '금액 미확인'),p.prize===null ? null : p.prize-p.cost,
  ])
}

export async function workbook(rows: Checked[]) {
  const { default: write } = await import('write-excel-file/universal-single-thread')
  const header = (labels:string[]) => labels.map(value=>({value,bold:true,color:'#FFFFFF',backgroundColor:'#064E3B'}))
  const months = breakdown(rows,'month')
  const options = (widths:number[],count:number) => ({
    stickyRowsCount:1,columns:widths.map(width=>({width})),
    autoFilter:{from:{row:1,column:1},to:{row:count+1,column:widths.length}},
  })
  return write([
    { sheet:'구매 내역', ...options([16,15,10,26,30,14,16,21,21],rows.length),
      data:[header(['구매일','종류','회차','번호','선택 방법','구매액(원)','결과','세전 당첨금(원)','확정 순손익(원)']),...workbookRows(rows)] },
    { sheet:'월별 성적', ...options([15,10,10,12,16,18,23,21],months.length),
      data:[header(['구매월','구매','당첨','대기','금액 미확인','구매액(원)','확인된 세전 당첨금(원)','확정 순손익(원)']),
        ...months.map(m=>[m.label,m.count,m.wins,m.pending,m.unknown,m.cost,m.prize,m.pending||m.unknown?null:m.net])] },
  ]).toBlob()
}
