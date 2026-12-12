import { type Checked, type Purchase, pensionPrizes, totals } from './ledger'
import { histories } from './histories'
import { lottoResult, pensionResult } from './results'

export function budgetWarnings(before:Purchase[], after:Purchase[], budgets:Record<string,number>) {
  const costs=(rows:Purchase[])=>{
    const result=new Map<string,number>()
    for(const row of rows) {
      const month=row.date.slice(0,7)
      result.set(month,(result.get(month)??0)+row.cost)
    }
    return result
  }
  const initial=costs(before)
  return [...costs(after)].flatMap(([month,spent])=>{
    const limit=budgets[month]
    return limit && spent>limit && spent>(initial.get(month)??0)?[{month,spent,limit,over:spent-limit}]:[]
  })
}

// Approximate withholding per game. The pension exemption is tested on the
// entire prize and the rate is applied to each installment.
export function payout(gross:number,months=1) {
  if (!Number.isSafeInteger(gross) || gross<0 || gross>1e12 ||
    ![1,120,240].includes(months) || gross%months) throw Error('금액과 지급 기간을 확인하세요.')
  const amount=gross/months
  const base=gross<=2000000 ? 0 : Math.max(0,amount-(months===1?1000:0))
  const income=Math.floor((Math.min(300000000,base)*2+Math.max(0,base-300000000)*3)/100)*10
  const local=Math.floor(income/100)*10
  const tax=(income+local)*months
  return {gross,tax,net:gross-tax,months,monthly:amount-income-local}
}
export function pensionPayout(rank:number) {
  return payout(pensionPrizes[rank]!,rank===1?240:rank===2 || rank===8?120:1)
}
export function estimate(row:Checked) {
  if (row.prize===null || !row.rank) return null
  return row.game==='pension'?pensionPayout(row.rank):payout(row.prize)
}

export function ticketHistory(item:Checked, rows:Checked[]) {
  const bought=rows.filter(p=>p.game===item.game && p.code===item.code)
    .sort((a,b)=>b.round-a.round || b.date.localeCompare(a.date))
  const draw=histories[item.game].draws[item.round-1]
  let reason='추첨 결과 대기 중'
  let winning=''
  if (draw && 'numbers' in draw) {
    const nums=item.code.match(/../g)!.map(Number)
    const grade=lottoResult(nums,draw)
    const hits=nums.filter(n=>draw.numbers.includes(n))
    reason='본번호 '+grade.matches+'개 일치'+(hits.length?' ('+hits.join(', ')+')':'')+(grade.bonus?' · 보너스 일치':'')
    winning=draw.numbers.join(' ')+' + '+draw.bonus
  } else if (draw) {
    const grade=pensionResult({group:Number(item.code[0]),number:item.code.slice(1)},draw)
    reason=grade.rank===8?'보너스 여섯 자리 일치':(grade.group?'조 일치':'조 불일치')+' · 끝에서 '+grade.suffix+'자리 연속 일치'
    winning=draw.group+'조 '+draw.number+' · 보너스 '+draw.bonus
  }
  return {bought,summary:totals(bought),reason,winning,date:draw?.date,estimate:estimate(item)}
}

export function windowMean(trend:number[],rounds:number,blocks:number) {
  let sum=0,count=0
  for(let i=Math.max(0,trend.length-blocks);i<trend.length;i++) {
    const n=Math.min(25,rounds-i*25)
    sum+=trend[i]!*n
    count+=n
  }
  return {mean:sum/count,count}
}
