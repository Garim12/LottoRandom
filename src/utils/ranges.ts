import { compare,samples } from './backtest'
import type initial from '../data/backtests.json'
export function holdout(source:Report){
  if(source.rounds<150||!source.results.every(r=>r.replay?.length===source.rounds*6))return null
  const cut=source.end-Math.floor(source.rounds/3)
  const early=sliceReport(source,source.start,cut)
  const late=sliceReport(source,cut+1,source.end)
  const scores=early.results.slice(1).map((row,i)=>{
    const test=late.results[i+1]!
    return {id:row.id,early:row.delta,late:test.delta,
      warning:row.delta>0 && test.delta<=0?'우위 사라짐':late.rounds<100?'표본 적음':
        !test.significant?'차이 불확실':test.delta>0?'우위':'열세'}
  }).sort((a,b)=>b.early-a.early)
  return {cut,scores}
}
type Report = typeof initial.lotto

export function validReplay(value:unknown,count:number,lotto:boolean) {
  if(typeof value!=='string' || value.length!==count*6) return false
  const pattern=lotto?/^[0-9a-u][0-5]{5}$/:/^[0-9a-u][0-8]{5}$/
  for(let i=0;i<value.length;i+=6) if(!pattern.test(value.slice(i,i+6))) return false
  return true
}
export function sliceReport(source:Report,start:number,end:number) {
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<source.start||end>source.end||start>end)
    throw Error('시작 회차와 종료 회차를 확인하세요.')
  if(start===source.start && end===source.end) return source
  const rounds=end-start+1
  let base:number[]=[]
  const results=source.results.map((row,index)=>{
    const replay=row.replay.slice((start-source.start)*6,(end-source.start+1)*6)
    const ranks=Array<number>(9).fill(0)
    const scores:number[]=[]
    for(let i=0;i<replay.length;i+=6) {
      scores.push(parseInt(replay[i]!,36))
      for(const grade of replay.slice(i+1,i+6)) ranks[+grade]!++
    }
    if(!index) base=scores
    const avg=(v:number[])=>v.reduce((a,b)=>a+b,0)/(v.length*samples)
    const trend=Array.from({length:Math.ceil(rounds/25)},(_,i)=>avg(scores.slice(i*25,i*25+25)))
    return {...row,replay,ranks,trend,mean:avg(scores),...compare(scores,base)}
  })
  return {...source,start,end,rounds,results}
}
