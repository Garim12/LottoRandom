import { choices, totals, type Checked } from './ledger'
import { histories } from './histories'
import { pensionResult } from './results'

type Tone='plain'|'hit'|'bonus'|'group'
export function matches(p:Checked) {
  const draw=histories[p.game].draws[p.round-1]
  const values=p.game==='lotto'?p.code.match(/../g)!:[p.code[0]+'조',...p.code.slice(1)]
  const tones:Tone[]=values.map(()=>'plain')
  if (draw && 'numbers' in draw) {
    values.forEach((v,i)=>{tones[i]=draw.numbers.includes(+v)?'hit':draw.bonus===+v?'bonus':'plain'})
  } else if(draw) {
    const grade=pensionResult({group:+p.code[0]!,number:p.code.slice(1)},draw)
    if (grade.rank===8) tones.fill('bonus',1)
    else {
      if (grade.group) tones[0]='group'
      tones.fill('hit',7-grade.suffix)
    }
  }
  return values.map((value,i)=>({value,tone:tones[i]!}))
}

export function performance(rows:Checked[]) {
  return choices.flatMap(({id,name})=>{
    const group=rows.filter(p=>p.strategy===id)
    if (!group.length) return []
    const done=group.filter(p=>p.rank!==null)
    const s=totals(done)
    return [{id,name:name.replace(/^\d+\. /,''),...s,pending:group.length-done.length,
      rate:s.count?100*s.wins/s.count:null,
      recovery:s.cost && !s.unknown?100*s.prize/s.cost:null,
      profit:s.count && !s.unknown?s.net:null}]
  })
}

// A conservative reminder date, not the bank's statutory closing date.
export function reminder(p:Checked,today:string) {
  const draw=histories[p.game].draws[p.round-1]
  if (!p.rank || !draw || p.claimed) return null
  const anniversary=new Date(draw.date)
  const month=anniversary.getUTCMonth()
  anniversary.setUTCFullYear(anniversary.getUTCFullYear()+1)
  if (month!==anniversary.getUTCMonth()) anniversary.setUTCDate(0)
  const date=p.claimBy || anniversary.toISOString().slice(0,10)
  return {date,days:(Date.parse(date)-Date.parse(today))/86400000,estimated:!p.claimBy}
}
