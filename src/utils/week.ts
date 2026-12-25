import type {Purchase} from './ledger'

import type {LotteryTab} from '../types/lottery'

export const games=['lotto','pension'] as const
export const label=(game:LotteryTab)=>game==='lotto'?'로또':'연금복권'
export const money=(v:number)=>v.toLocaleString('ko-KR')+'원'
export const plusDays=(d:string,days:number)=>new Date(Date.parse(d)+days*86400000).toISOString().slice(0,10)
export const monday=(date:string)=>plusDays(date,-(new Date(date).getUTCDay()+6)%7)
export function weekTitle(day:string,today:string){
  const start=monday(today)
  if(monday(day)===start)return '이번 주'
  if(monday(day)===plusDays(start,-7))return '지난주'
  return (day.slice(0,4)===today.slice(0,4)?'':day.slice(0,4)+'년 ')+Number(day.slice(5,7))+'월'
}
export const weekOf=(rows:Purchase[],start:string,game?:LotteryTab)=>{
  const end=plusDays(start,7)
  return rows.filter(p=>p.date>=start&&p.date<end&&(!game||p.game===game)).reduce((s,p)=>s+p.cost,0)
}
export type Payment={day:string,amount:number}
export type Paper={online?:boolean,origin?:string,schedule?:Payment[],slip?:string,place?:string,note?:string,shop?:string,moves?:string[],seen?:string,payments?:Payment[],expected?:number,periods?:number}
export function paper(p:Paper):Paper{
  const out:Paper={}
  if(p.online!==undefined){
    if(typeof p.online!=='boolean')throw Error('구매 경로 오류')
    out.online=p.online
  }
  for(const k of ['origin','slip','place','note','shop','seen'] as const){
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
  if(p.schedule!==undefined){
    if(!Array.isArray(p.schedule)||p.schedule.length>600)throw Error('예정표 크기 오류')
    out.schedule=paper({payments:p.schedule}).payments
  }
  return out
}
export function slips<T extends Purchase>(rows:T[]){
  const map=new Map<string,T[]>()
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
  // Maximise shared numbers across the remaining pairs, regardless of input order.
  const rest=pairs.filter(p=>!p.exact).sort((a,b)=>a.want.localeCompare(b.want))
  const cols=pending.slice().sort()
  const score=rest.map(({want})=>{
    const parts=digits(want)
    return Int8Array.from(cols,c=>{
      const b=digits(c)
      const n=parts.filter((v,j)=>game==='lotto'?b.includes(v):b[j]===v).length
      return n>=(game==='lotto'?4:5)?n:0
    })
  })
  const n=rest.length,m=Math.max(n,cols.length)
  const u=new Int32Array(n+1),v=new Int32Array(m+1),owner=new Int32Array(m+1),prev=new Int32Array(m+1)
  for(let i=1;i<=n;i++){
    owner[0]=i
    let j=0
    const low=new Int32Array(m+1).fill(100000),used=new Uint8Array(m+1)
    do{
      used[j]=1
      const a=owner[j]!
      let delta=100000,next=0
      for(let k=1;k<=m;k++)if(!used[k]){
        const d=6-(score[a-1]![k-1]??0)-u[a]!-v[k]!
        if(d<low[k]!){low[k]=d;prev[k]=j}
        if(low[k]!<delta){delta=low[k]!;next=k}
      }
      for(let k=0;k<=m;k++){
        if(used[k]){const t=owner[k]!;u[t]=u[t]!+delta;v[k]=v[k]!-delta}
        else low[k]=low[k]!-delta
      }
      j=next
    }while(owner[j])
    do{const k=prev[j]!;owner[j]=owner[k]!;j=k}while(j)
  }
  for(let j=1;j<=m;j++){
    const i=owner[j]!-1
    if(i>=0&&score[i]![j-1]){
      rest[i]!.found=cols[j-1]!
      pending.splice(pending.indexOf(cols[j-1]!),1)
    }
  }
  return {pairs,extra:pending}
}
