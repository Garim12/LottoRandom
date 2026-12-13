import { STRATEGIES, type StrategyId,type StrategyWeights } from './lottoStrategies'
import { latestPurchaseDay,type Purchase,type Strategy } from './ledger'
import type { LotteryTab } from '../types/lottery'

import {validMix,type Mix} from './mix'
export type Preset={version?:number,previous?:Preset[],mix?:Mix,name:string,strategy:StrategyId,period:number,weights:StrategyWeights}
export function readPresets(rows:unknown):Preset[] {
  if(!Array.isArray(rows))return []
  const valid=(v:Preset)=>v && typeof v.name==='string' && v.name.trim() && v.name.length<=24 &&
    (v.version===undefined||(Number.isSafeInteger(v.version)&&v.version>0)) &&
    (v.mix===undefined || (v.strategy==='custom'&&validMix(v.mix))) && STRATEGIES.some(s=>s.id===v.strategy) && [0,100,300].includes(v.period) &&
    (['ml','frequency','gap','fibonacci'] as const).every(k=>typeof v.weights?.[k]==='number' &&
      v.weights[k]>=0 && v.weights[k]<=10 && Number.isInteger(v.weights[k]*2))
  return rows.filter(v=>valid(v)&&(v.previous===undefined||Array.isArray(v.previous)&&v.previous.length<=10&&v.previous.every((p:Preset)=>valid(p)&&!p.previous&&p.name===v.name))).slice(0,20)
}
export function similarities(game:LotteryTab,codes:string[]) {
  const parts=codes.map(code=>game==='lotto'?code.match(/../g)!:[...code.slice(1)])
  return parts.flatMap((a,i)=>parts.slice(i+1).map((b,k)=>{
    const j=i+1+k
    const common=a.filter((v,index)=>game==='lotto'?b.includes(v):v===b[index])
    return {i:i+1,j:j+1,count:common.length,common:common.join(' '),sameGroup:codes[i]![0]===codes[j]![0]}
  })).sort((a,b)=>b.count-a.count)
}

export type Reason={title:string,detail:string,items:{label:string,note:string,strength:number}[]}
export function factor(label:string,index:number,weights?:readonly number[],fixed=false,note='무작위') {
  const strength=weights?Math.round(100*weights[index]! / Math.max(...weights)):0
  return {label,note:fixed?'직접 고정':weights?'상대 가중치 '+strength:note,strength:fixed?0:strength}
}
export function editMany(rows:Purchase[],ids:Set<string>,patch:null|{cost?:number,date?:string,strategy?:Strategy}) {
  const targets=rows.filter(p=>ids.has(p.id))
  if(!targets.length || targets.length!==ids.size)throw Error('기록을 다시 선택하세요.')
  if(!patch)return rows.filter(p=>!ids.has(p.id))
  if(!patch.date && !patch.strategy && patch.cost===undefined)throw Error('바꿀 값을 입력하세요.')
  if(patch.cost!==undefined && (!Number.isInteger(patch.cost)||patch.cost<1||patch.cost>1000000))throw Error('금액을 확인하세요.')
  if(patch.date && targets.some(p=>patch.date!>latestPurchaseDay(p.game,p.round)))throw Error('구매일이 추첨일이나 오늘보다 늦어요.')
  return rows.map(p=>ids.has(p.id)?{...p,...patch,...(patch.strategy&&patch.strategy!==p.strategy?{trace:undefined}:{})}:p)
}

export function budgetLevel(spent:number,limit:number){
  return !limit?0:spent>=limit?100:spent*5>=limit*4?80:0
}
