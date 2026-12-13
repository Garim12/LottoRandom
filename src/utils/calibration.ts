import {DEFAULT_STRATEGY_WEIGHTS,type StrategyWeights} from './lottoStrategies.ts'
export type Change={round:number,weights:StrategyWeights,reason:string}
const keys=['ml','frequency','gap','fibonacci'] as const
// Move one unit of an eight-unit budget. Preserve the integer contract of old APKs.
export function tune(history:number[][],current:StrategyWeights,options:StrategyWeights[]){
  const count=history.length
  if(count<100||count%10)return
  const tail=history.slice(-100)
  const rank=(n:number)=>options.map((_,i)=>tail.slice(-n).reduce((s,r)=>s+r[i]!,0))
  const a=rank(50),b=rank(100)
  const best=b.indexOf(Math.max(...b))
  const clear=best>0&&a[best]!>a[0]!&&b[best]!>b[0]! &&
    b.every((v,i)=>i===best||v<b[best]!)&&a.every((v,i)=>i===best||v<a[best]!)
  const target=clear?options[best]!:DEFAULT_STRATEGY_WEIGHTS
  const move=[...keys].sort((x,y)=>(target[y]-current[y])-(target[x]-current[x]))
  if(current[move[0]!]===target[move[0]!])return
  const weights={...current}
  weights[move[0]!]++
  weights[move[3]!]--
  const reason=clear?'50·100회 모두 '+['기본','학습','빈도','미출현','균형'][best]+' 우세 · 한 단계 조정':'일관된 우세 없음 · 기본값 쪽으로 한 단계 복귀'
  return {weights,reason}
}

export function bins(lotto:boolean){
  return {counts:Array<number>(lotto?45:60).fill(0),distinct:0,ends:'',groups:0}
}
export function observe(row:ReturnType<typeof bins>,tickets:(number[]|{number:string,group:number})[]){
  const seen=new Set<number>()
  for(const t of tickets){
    const parts=Array.isArray(t)?t.map(n=>n-1):[...t.number].map((n,j)=>j*10+Number(n))
    for(const x of parts){row.counts[x]!++;seen.add(x)}
  }
  row.distinct+=seen.size
}
