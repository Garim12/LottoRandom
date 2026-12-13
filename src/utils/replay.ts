import {windows} from './trial'
import {stream,samples} from './backtest'
import {generateLottoGames} from './lotto'
import {generatePensionNumber} from './pension'
import {strategyPlan,summarizeHistory,trainLottoModel,STRATEGIES} from './lottoStrategies'
import {pensionStrategyPlan,summarizePensionHistory,trainPensionModel} from './pensionStrategies'
import {lottoResult,pensionResult} from './results'
import type {LottoDraw} from './lottoHistory'
import type {PensionDraw} from './pensionHistory'
import type {Preset} from './personal'
import type {Purchase} from './ledger'

export type Draws=LottoDraw[]|PensionDraw[]
export type Request={draws:Draws,preset:Preset,start:number,end:number}
export function replay({draws,preset,start,end}:Request,progress?:(n:number)=>void){
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<101||end>draws.length||start>end)throw Error('분석 기간을 확인하세요.')
  const {strategy,period,weights}=preset
  const model=['ml','custom','ensemble'].includes(strategy)
  const index=STRATEGIES.findIndex(s=>s.id===strategy)
  const ranks=Array<number>(9).fill(0)
  const scores:number[]=[],base:number[]=[]
  let matches=0
  for(let i=start-1;i<end;i++){
    const before=matches
    let random=0
    const actual=draws[i]!
    const rng=stream(i*1000+('numbers' in actual?0:500)+index)
    const baseline=stream(i*1000+('numbers' in actual?0:500))
    const past=draws.slice(period?Math.max(0,i-period):0,i)
    if('numbers' in actual){
      const history=past as LottoDraw[]
      const plan=strategyPlan(strategy,summarizeHistory(history),model?trainLottoModel(history):null,weights,preset.mix)
      for(let j=0;j<samples;j++){
        random+=lottoResult(generateLottoGames(1,undefined,false,undefined,undefined,baseline)[0]!,actual).matches
        const ticket=generateLottoGames(1,undefined,false,plan.filters,plan.rules,rng)[0]!
        const result=lottoResult(ticket,actual)
        ranks[result.rank]!++
        matches+=result.matches
      }
    }else{
      const history=past as PensionDraw[]
      const plan=pensionStrategyPlan(strategy,summarizePensionHistory(history),model?trainPensionModel(history):null,weights,preset.mix)
      for(let j=0;j<samples;j++){
        random+=pensionResult(generatePensionNumber({},baseline),actual).matches
        const result=pensionResult(generatePensionNumber(plan,rng),actual)
        ranks[result.rank]!++
        matches+=result.matches
      }
    }
    scores.push(matches-before);base.push(random)
    if(i%5===0)progress?.(i-start+2)
  }
  const count=(end-start+1)*samples
  const blocks=windows(scores,base,start)
  return {count,ranks,mean:matches/count,blocks,delta:(matches-base.reduce((a,b)=>a+b,0))/count}
}
export function pastWins(draws:Draws,code:string){
  const numbers=code.match(/../g)!.map(Number)
  const ticket={group:Number(code[0]),number:code.slice(1)}
  return draws.map(draw=>({
    round:draw.round,date:draw.date,
    rank:'numbers' in draw?lottoResult(numbers,draw).rank:pensionResult(ticket,draw).rank,
  })).filter(r=>r.rank).reverse()
}
export function spending(rows:Purchase[],annual:boolean){
  const totals=new Map<string,{label:string,lotto:number,pension:number}>()
  for(const row of rows){
    const label=row.date.slice(0,annual?4:7)
    const group=totals.get(label)??{label,lotto:0,pension:0}
    group[row.game]+=row.cost
    totals.set(label,group)
  }
  return [...totals.values()].sort((a,b)=>b.label.localeCompare(a.label))
}
