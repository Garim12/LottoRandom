import {simulateRound,stream} from './backtest.ts'
import {STRATEGIES,type StrategyWeights} from './lottoStrategies.ts'
import {drawTime,lottoResult,pensionResult} from './results.ts'
import type {LotteryTab} from '../types/lottery'
import type {LottoDraw} from './lottoHistory'
import type {PensionDraw} from './pensionHistory'
type Series=LottoDraw[]|PensionDraw[]
export interface Trial {
  game:LotteryTab
  round:number
  created:number
  version:string
  weights:StrategyWeights
  codes:Record<string,string[]>
}
export function register(rows:Trial[],game:LotteryTab,draws:Series,weights:StrategyWeights,version:string,now:number){
  const round=draws.length+1
  if(round<101||now>=drawTime(game,round)||now<drawTime(game,round-1)||rows.some(r=>r.game===game&&r.round===round))return rows
  const plan=simulateRound(draws.slice(-100),weights)
  const codes=Object.fromEntries(STRATEGIES.map(({id},i)=>[id,plan.tickets[i]!.map(t=>Array.isArray(t)?
    t.map(n=>String(n).padStart(2,'0')).join(''):String(t.group)+t.number)]))
  return [...rows,{game,round,created:now,version,weights,codes}]
}
export function validTrials(input:unknown):Trial[]{
  if(!Array.isArray(input))return []
  const seen=new Set<string>()
  return input.filter((row:Trial)=>{
    if(!row||!['lotto','pension'].includes(row.game)||!Number.isInteger(row.round)||row.round<101||row.round>10000||
      !Number.isFinite(row.created)||row.created>=drawTime(row.game,row.round)||row.created<drawTime(row.game,row.round-1)||
      !['frequency','ml','gap','fibonacci'].every(k=>{
        const n=row.weights?.[k as keyof StrategyWeights]
        return Number.isFinite(n)&&n>=0&&n<=10
      })||typeof row.version!=='string'||!row.version||!row.codes)return false
    const key=row.game+row.round
    if(seen.has(key))return false
    const valid=STRATEGIES.every(({id})=>{
      const list=row.codes[id]
      return Array.isArray(list)&&list.length===5&&list.every(c=>typeof c==='string'&&(row.game==='lotto'?
        /^\d{12}$/.test(c)&&c.match(/../g)!.every((n,i,a)=>+n>0&&+n<=45&&(!i||n>a[i-1]!)):/^[1-5]\d{6}$/.test(c)))
    })
    if(valid)seen.add(key)
    return valid
  })
}
export function grade(rows:Trial[],draws:Series){
  return STRATEGIES.map(({id,name})=>{
    let matches=0,wins=0,count=0
    const ranks=Array<number>(9).fill(0)
    for(const row of rows){
      const d=draws[row.round-1]
      if(!d||('numbers' in d)!==(row.game==='lotto'))continue
      for(const code of row.codes[id]!){
        const r='numbers' in d?lottoResult(code.match(/../g)!.map(Number),d):
          pensionResult({group:+code[0]!,number:code.slice(1)},d)
        matches+=r.matches
        ranks[r.rank]!++
        if(r.rank)wins++
        count++
      }
    }
    return {id,name,ranks,wins,count,mean:count?matches/count:0}
  })
}

// Each replay score is the number of matches for five tickets at that draw.
export function windows(scores:number[],base:number[],start:number){
  const groups=[]
  for(let i=100;i+25<=scores.length;i+=25){
    const diff=(a:number,b:number)=>scores.slice(a,b).reduce((n,v,j)=>n+v-base[a+j]!,0)/((b-a)*5)
    groups.push({from:start+i,to:start+i+24,prior:diff(i-100,i),delta:diff(i,i+25)})
  }
  return groups
}
export function repeated(game:LotteryTab,rounds:number,seed:number){
  const rng=stream(seed)
  // Lotto matches follow sampling without replacement. Pension scores use exact digit positions.
  const values=Array.from({length:200},()=>{
    let total=0
    for(let ticket=0;ticket<rounds*5;ticket++){
      let left=6
      for(let j=0;j<6;j++){
        if(game==='lotto'?rng(1,45-j)<=left:rng(0,9)===0){total++;left--}
      }
    }
    return total/(rounds*5)
  }).sort((a,b)=>a-b)
  return {low:values[4]!,high:values[194]!}
}
