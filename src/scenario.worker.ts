import {simulateRound,stream} from './utils/backtest'
import {sample} from './utils/random'
import {lottoResult,pensionResult} from './utils/results'
import {mean} from './utils/evidence'
import type {LottoDraw} from './utils/lottoHistory'
import type {PensionDraw} from './utils/pensionHistory'
import type {StrategyWeights} from './utils/lottoStrategies'

self.onmessage=({data}:{data:{past:LottoDraw[]|PensionDraw[],index:number,weights:StrategyWeights}})=>{
  const tickets=simulateRound(data.past,data.weights).tickets[data.index]!
  const lotto=Array.isArray(tickets[0])
  const rng=stream(29999+data.past.at(-1)!.round)
  const pool=Array.from({length:45},(_,i)=>i+1)
  const digit=()=>String(rng(0,999999)).padStart(6,'0')
  const counts=Array<number>(6).fill(0),scores:number[]=[]
  const repeats=5000
  for(let i=0;i<repeats;i++){
    const values=sample(pool,7,rng)
    const draw={round:0,date:'',numbers:values.slice(0,6),bonus:values[6]!}
    const pension={round:0,date:'',group:rng(1,5),number:digit(),bonus:digit()}
    while(pension.bonus===pension.number)pension.bonus=digit()
    let wins=0,total=0
    for(const ticket of tickets){
      const r=Array.isArray(ticket)?lottoResult(ticket,draw):pensionResult(ticket,pension)
      if(r.rank)wins++
      total+='suffix' in r?r.suffix:r.matches
    }
    counts[wins]!++
    scores.push(total/5)
  }
  self.postMessage({counts,repeats,average:mean(scores),lotto})
}
