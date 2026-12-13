import type {LotteryTab} from '../types/lottery'
import type {Trial} from './trial'
import type {LottoDraw} from './lottoHistory'
import type {PensionDraw} from './pensionHistory'
import {lottoResult,pensionResult} from './results'
import {STRATEGIES} from './lottoStrategies'
import {bins,observe,type Change} from './calibration'
import {mean,paired,holm,distance} from './evidence'

type Bin=ReturnType<typeof bins>
export type Lab={changes:Change[],rows:Bin[]}
type Report={start:number,end:number,rounds:number,results:{id:string,replay?:string}[],lab?:Lab}
export function checkLab(r:Report,game:LotteryTab){
  if(!r.lab)return false
  const {rows,changes}=r.lab
  const n=r.rounds,lotto=game==='lotto'
  return Array.isArray(changes)&&changes.length>0&&changes.every((c,i)=>
    Number.isInteger(c?.round)&&c.round<=r.end+1&&(i?c.round>changes[i-1]!.round:c.round===101)&&
    typeof c.reason==='string'&&(['ml','frequency','gap','fibonacci'] as const).every(k=>{
      const v=c.weights?.[k]
      return Number.isInteger(v)&&v>=0&&v<=8
    })&&c.weights.ml>0&&c.weights.ml+c.weights.frequency+c.weights.gap+c.weights.fibonacci===8)&&
    Array.isArray(rows)&&rows.length===STRATEGIES.length&&rows.every(b=>b&&Array.isArray(b.counts)&&
      b.counts.length===(lotto?45:60)&&b.counts.every(v=>Number.isInteger(v)&&v>=0&&v<=n*5)&&
      b.counts.reduce((a,b)=>a+b,0)===n*30&&(lotto||[0,10,20,30,40,50].every(k=>b.counts.slice(k,k+10).reduce((a,b)=>a+b,0)===n*5))&&Number.isInteger(b.distinct)&&b.distinct>=6*n&&b.distinct<=30*n&&
      Number.isInteger(b.groups)&&b.groups>=0&&b.groups<=(lotto?0:n*5)&&typeof b.ends==='string'&&
      b.ends.length===(lotto?0:n*5)&&!/[^0-6]/.test(b.ends))
}
function row(game:LotteryTab){
  return {...bins(game==='lotto'),scores:[] as number[],ranks:Array<number>(9).fill(0),positions:0}
}
type Row=ReturnType<typeof row>
export function historical(game:LotteryTab,report:Report){
  if(!checkLab(report,game)||!report.results.every(r=>r.replay?.length===6*report.rounds))return []
  return report.results.map((r,j)=>{
    const record=Object.assign(row(game),report.lab!.rows[j]!)
    for(let i=0;i<report.rounds;i++){
      const values=r.replay!.slice(i*6,i*6+6)
      const matches=parseInt(values[0]!,36)
      record.positions+=matches
      record.scores.push(game==='lotto'?matches/5:mean([...record.ends.slice(i*5,i*5+5)].map(Number)))
      for(const rank of values.slice(1))record.ranks[+rank]!++
    }
    return record
  })
}
export function prospect(game:LotteryTab,entries:Trial[],draws:LottoDraw[]|PensionDraw[]){
  const complete=entries.filter(r=>r.game===game&&r.round<=draws.length).sort((a,b)=>a.round-b.round)
  if(!complete.length)return []
  return STRATEGIES.map(({id})=>{
    const record=row(game)
    for(const round of complete){
      const draw=draws[round.round-1]!
      let sum=0
      const tickets=round.codes[id]!.map(code=>{
        const ticket={group:+code[0]!,number:code.slice(1)}
        const nums=code.match(/../g)!.map(Number)
        const r='numbers' in draw?lottoResult(nums,draw):pensionResult(ticket,draw)
        record.ranks[r.rank]!++
        record.positions+=r.matches
        if('suffix' in r){
          sum+=r.suffix
          record.ends+=r.suffix
          if(r.group)record.groups++
          return ticket
        }
        sum+=r.matches
        return nums
      })
      observe(record,tickets)
      record.scores.push(sum/5)
    }
    return record
  })
}
export function diagnoseScores(rows:Row[]){
  if(!rows.length)return []
  const base=rows[0]!.scores
  const tests=rows.map(row=>paired(row.scores.map((v,j)=>v-base[j]!)))
  const p=[1,...holm(tests.slice(1).map(t=>t.p))]
  return rows.map((r,i)=>{
    const {id,name}=STRATEGIES[i]!
    const test=tests[i]!,n=test.n,size=n*5
    const peers=rows.flatMap((b,j)=>i===j?[]:[{...distance(r.counts,b.counts),name:STRATEGIES[j]!.name}])
      .sort((a,b)=>b.rho-a.rho||a.tv-b.tv)
    const match=peers.filter(p=>p.rho>=.95&&p.tv<=.05).sort((a,b)=>a.tv-b.tv)[0]
    const nearest=match??peers[0]!
    const similar=n>=100&&!!match
    const wins=size-r.ranks[0]!
    const reversal=n>=100&&test.early>0&&test.late<=0
    const trend=Array.from({length:Math.floor(n/25)},(_,j)=>mean(r.scores.slice(j*25,j*25+25)))
    const sd=trend.length<2?null:Math.sqrt(mean(trend.map(x=>(x-mean(trend))**2)))
    const volatility=Math.sqrt(mean(r.scores.map((v,j)=>(v-base[j]!-test.delta)**2)))
    const jump=n>=50&&Math.abs(test.recent)>2*volatility*Math.sqrt(2/25)
    const bias=r.counts.reduce((s,v)=>s+Math.abs(v/(n*30)-1/r.counts.length),0)/2
    const status=!i?'무작위 기준':n<30?'자료 수집 중':n<100?'탐색 단계':
      similar?'통합 검토':p[i]!<.05&&test.delta>0&&test.early>0&&test.late>0?'후속 검증':
      jump||reversal||p[i]!<.05?'개선 검토':'유지'
    return {id,name:name.replace(/^\d+\. /,'').replace(' (로컬)',''),...test,status,adjusted:p[i]!,trend,sd,jump,
      reversal,bias,nearest,similar,wins,ranks:r.ranks,rate:wins/size,size,mean:mean(r.scores),positions:r.positions/size,
      coverage:r.distinct/n,groups:r.groups/size,ends:[1,2,3,4,5,6].map(k=>[...r.ends].filter(v=>+v>=k).length)}
  })
}
export type Summary=ReturnType<typeof diagnoseScores>[number]
