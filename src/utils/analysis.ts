import type {LotteryTab} from '../types/lottery'
import {parseCode,latestPurchaseDay,type Purchase} from './ledger'
import {nextDraw} from './results'

// Use only complete, equally sized blocks for dispersion.
export function stability(trend:number[],rounds:number){
  const blocks=trend.slice(0,Math.floor(rounds/25)).map(n=>100*n/6)
  if(blocks.length<2)return null
  const mean=blocks.reduce((a,b)=>a+b,0)/blocks.length
  return {n:blocks.length,mean,min:Math.min(...blocks),max:Math.max(...blocks),
    deviation:Math.sqrt(blocks.reduce((sum,n)=>sum+(n-mean)**2,0)/blocks.length)}
}
export function profile(game:LotteryTab,code:string){
  const lotto=game==='lotto'
  const values=lotto?code.match(/../g)!.map(Number):[...code.slice(1)].map(Number)
  const odd=values.filter(n=>n%2).length
  const low=values.filter(n=>n<=(lotto?22:4)).length
  const distinct=new Set(values.map(n=>n%10)).size
  const bins=Array<number>(5).fill(0)
  for(const n of values)bins[Math.floor(lotto?(n-1)/9:n/2)]!++
  const flags:string[]=[]
  if(odd===0||odd===6)flags.push(odd?'모두 홀수':'모두 짝수')
  if(low===0||low===6)flags.push(low?'낮은 구간에 집중':'높은 구간에 집중')
  if(distinct<=3)flags.push(lotto?'끝자리 반복':'같은 숫자 반복')
  return {sum:values.reduce((a,b)=>a+b,0),odd,low,distinct,bins,flags}
}
export type Draft={game:LotteryTab,round:number,text:string,date:string}
export function inspect(slips:Draft[],rows:Purchase[],except?:string){
  const seen=new Set(rows.filter(r=>r.id!==except).map(r=>[r.game,r.round,r.code].join('/')))
  const issues:string[]=[]
  let count=0,duplicates=0,skew=0
  for(const [i,s] of slips.entries()){
    const name=slips.length>1?(i+1)+'번째 용지 · ':''
    if(!Number.isInteger(s.round)||s.round<1||s.round>nextDraw(s.game,Date.now()).round)issues.push(name+'회차 확인')
    else if(!s.date||s.date>latestPurchaseDay(s.game,s.round))issues.push(name+'구매일 확인')
    const lines=s.text.trim().split(/\n+/)
    if(lines.length>5)issues.push(name+'최대 5장')
    for(const [j,line] of lines.entries()){
      try{
        const code=parseCode(s.game,line)
        const key=[s.game,s.round,code].join('/')
        count++
        if(seen.has(key)){duplicates++;issues.push(name+(j+1)+'줄 · 같은 회차 중복')}
        seen.add(key)
        const flags=profile(s.game,code).flags
        if(flags.length){skew++;issues.push(name+(j+1)+'줄 · '+flags.join(', '))}
      }catch{issues.push(name+(j+1)+'줄 · 번호 형식 확인')}
    }
  }
  return {count,duplicates,skew,issues}
}
export function forecast(rows:Purchase[],today:string,limit=0){
  const month=today.slice(0,7)
  const last=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate()
  const spent=rows.filter(p=>p.date.startsWith(month)&&p.date<=today).reduce((n,p)=>n+p.cost,0)
  const estimate=Math.round(spent*last/Number(today.slice(8)))
  return {spent,estimate,balance:limit?limit-estimate:null}
}
