import type { LotteryTab } from '../types/lottery'
export const mixKeys=['random','ml','gap','bayes','monte','recent','adaptive','ensemble'] as const
type Key=typeof mixKeys[number]
export type Mix=Partial<Record<Key,number>>

export function validMix(m:Mix){
  return !!m && typeof m==='object' && !Array.isArray(m) &&
    Object.keys(m).every(k=>mixKeys.includes(k as Key)) &&
    Object.values(m).every(n=>Number.isInteger(n)&&n>=0&&n<=10) &&
    Object.values(m).some(n=>n>0)
}

export function combine(m:Mix,length:number,weights:(k:Key)=>readonly number[]|undefined){
  if(!validMix(m))throw Error('조합할 전략을 하나 이상 선택하세요.')
  const result=Array<number>(length).fill(0)
  for(const k of mixKeys){
    const amount=m[k]
    if(!amount)continue
    const values=weights(k)??Array<number>(length).fill(1)
    const sum=values.reduce((a,b)=>a+b,0)
    values.forEach((v,i)=>{result[i]!+=amount*v/sum})
  }
  return result
}

export function overlap(game:LotteryTab,codes:string[]){
  const rows=codes.map(code=>game==='lotto'?code.match(/../g)!:[...code.slice(1)])
  let peak=0,total=0
  for(const [i,a] of rows.entries())for(const b of rows.slice(i+1)){
    const n=a.filter((v,j)=>game==='lotto'?b.includes(v):b[j]===v).length
    peak=Math.max(peak,n)
    total+=n
  }
  return peak*(6*rows.length**2+1)+total
}

export function diverse<T>(make:()=>T[],encode:(v:T)=>string,game:LotteryTab,enabled:boolean,compare?:(before:T[],after:T[])=>void){
  const start=performance.now()
  let best=make()
  const first=best
  if(!enabled){compare?.(first,best);return best}
  let score=overlap(game,best.map(encode))
  for(let i=1;i<6 && score && performance.now()-start<120;i++){
    let candidate:T[]
    try{candidate=make()}catch{break}
    const next=overlap(game,candidate.map(encode))
    if(next<score){best=candidate;score=next}
  }
  compare?.(first,best)
  return best
}
