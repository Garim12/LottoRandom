import type {Purchase,Checked} from './ledger'

import type {LotteryTab} from '../types/lottery'

export const games=['lotto','pension'] as const
export const label=(game:LotteryTab)=>game==='lotto'?'로또':'연금복권'
export const money=(v:number)=>v.toLocaleString('ko-KR')+'원'
export const plusDays=(d:string,days:number)=>new Date(Date.parse(d)+days*86400000).toISOString().slice(0,10)
export const monday=(date:string)=>plusDays(date,-(new Date(date).getUTCDay()+6)%7)
export const weekOf=(rows:Purchase[],start:string,game?:LotteryTab)=>{
  const end=plusDays(start,7)
  return rows.filter(p=>p.date>=start&&p.date<end&&(!game||p.game===game)).reduce((s,p)=>s+p.cost,0)
}
export type Payment={day:string,amount:number}
export type Paper={slip?:string,place?:string,note?:string,shop?:string,moves?:string[],seen?:string,payments?:Payment[],expected?:number,periods?:number}
export function paper(p:Paper):Paper{
  const out:Paper={}
  for(const k of ['slip','place','note','shop','seen'] as const){
    const value=p[k]
    if(value===undefined)continue
    if(typeof value!=='string'||value.length>(k==='seen'?512:140)||k==='slip'&&!/^[a-f0-9-]{32,36}$/.test(value))throw Error('용지 정보를 확인하세요.')
    out[k]=value
  }
  const {moves,payments,periods,expected}=p
  if(moves!==undefined){
    if(!Array.isArray(moves)||moves.length>10||!moves.every(x=>typeof x==='string'&&x.length<=160))throw Error('보관 기록 오류')
    out.moves=moves
  }
  if(periods!==undefined||expected!==undefined){
    if(!Number.isInteger(periods)||periods!<1||periods!>600||!Number.isSafeInteger(expected)||expected!<0||expected!>1e12)throw Error('예상 합계와 지급 횟수를 확인하세요.')
    out.periods=periods;out.expected=expected
  }
  if(payments!==undefined){
    if(!Array.isArray(payments)||payments.length>600)throw Error('입금 기록 오류')
    out.payments=payments.map(({day,amount})=>{
      if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||plusDays(day,0)!==day||!Number.isSafeInteger(amount)||amount<1||amount>1e12)throw Error('입금일과 양수 금액을 확인하세요.')
      return {day,amount}
    })
  }
  return out
}
export function slips(rows:Checked[]){
  const map=new Map<string,Checked[]>()
  for(const p of rows){
    const key=[p.game,p.round,p.date,p.slip?'s'+p.slip:'i'+p.id].join('/')
    if(!map.has(key))map.set(key,[])
    map.get(key)!.push(p)
  }
  return [...map.values()]
}
export function reconcile(expected:string[],actual:string[],game:LotteryTab){
  const pending=actual.slice()
  const pairs=expected.map(want=>{
    const i=pending.indexOf(want)
    return {want,found:i<0?'':pending.splice(i,1)[0]!,exact:i>=0}
  })
  const digits=(c:string)=>game==='lotto'?c.match(/../g)!:[...c]
  for(const row of pairs.filter(p=>!p.exact)){
    const parts=digits(row.want)
    let best=-1,score=0
    pending.forEach((c,i)=>{
      const b=digits(c)
      const n=parts.filter((v,j)=>game==='lotto'?b.includes(v):b[j]===v).length
      if(n>score){score=n;best=i}
    })
    if(best>=0&&score>=(game==='lotto'?4:5))row.found=pending.splice(best,1)[0]!
  }
  return {pairs,extra:pending}
}
