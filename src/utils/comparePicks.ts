import {stream} from './backtest'
import {generateLottoGames} from './lotto'
import {generatePensionNumber} from './pension'
import {strategyPlan,summarizeHistory,trainLottoModel,type StrategyWeights} from './lottoStrategies'
import {pensionStrategyPlan,summarizePensionHistory,trainPensionModel} from './pensionStrategies'
import type {LottoDraw} from './lottoHistory'
import type {PensionDraw} from './pensionHistory'
export function comparePicks(past:LottoDraw[]|PensionDraw[],a:StrategyWeights,b:StrategyWeights){
  const last=past.at(-1)!
  const make=()=>{
    if('numbers' in last){
      const rows=past as LottoDraw[], stats=summarizeHistory(rows),model=trainLottoModel(rows)
      return (weights:StrategyWeights)=>{
        const plan=strategyPlan('custom',stats,model,weights)
        return (rng:ReturnType<typeof stream>)=>generateLottoGames(1,undefined,false,plan.filters,plan.rules,rng)[0]!.map(String)
      }
    }
    const rows=past as PensionDraw[],stats=summarizePensionHistory(rows),model=trainPensionModel(rows)
    return (weights:StrategyWeights)=>{
      const plan=pensionStrategyPlan('custom',stats,model,weights)
      return (rng:ReturnType<typeof stream>)=>{
        const t=generatePensionNumber(plan,rng)
        return [String(t.group),...t.number]
      }
    }
  }
  const generate=make()
  return [a,b].map(weights=>{
    const sample=generate(weights)
    const groups:number[]=[],sizes:number[]=[]
    let first:string[][]=[]
    for(let i=0;i<50;i++){
      const rng=stream(last.round*100+i)
      const picks=Array.from({length:5},()=>sample(rng))
      if(!i)first=picks
      if('numbers' in last)sizes.push(new Set(picks.flat()).size)
      else{
        groups.push(new Set(picks.map(row=>row[0])).size)
        sizes.push(new Set(picks.flatMap(row=>row.slice(1).map((d,k)=>k+d))).size)
      }
    }
    const mean=(v:number[])=>Number((v.reduce((s,n)=>s+n,0)/50).toFixed(2))
    const runs=Array.from({length:10},(_,j)=>sizes.slice(j*5,j*5+5).reduce((s,n)=>s+n,0)/5)
    return {runs,mean:mean(sizes),min:Math.min(...sizes),max:Math.max(...sizes),groups:mean(groups),first}
  })
}
