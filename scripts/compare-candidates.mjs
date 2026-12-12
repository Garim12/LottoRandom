// All ten candidate definitions are fixed before evaluating the next draw.
import {readFile,writeFile} from 'node:fs/promises'
import {stream,simulateRound} from '../src/utils/backtest.ts'
import {STRATEGIES} from '../src/utils/lottoStrategies.ts'
import {lottoResult,pensionResult} from '../src/utils/results.ts'
import {shuffle} from '../src/utils/random.ts'
import {latinBatch} from '../src/utils/coverage.ts'
import {distance,mean,paired,holm} from '../src/utils/evidence.ts'

const names=['커널 최근접 이웃','2차 전이','주기 스펙트럼','구간 중앙값','온라인 퍼셉트론','변화점 이후 빈도','규제 선형 추세','교대 구간 지속성','재출현 위험률','비복원 균형 묶음']
function models(rows,size){
  const bins=Array.from({length:9},()=>[])
  const last=rows.at(-1)
  const sim=rows.slice(0,-1).map(r=>Math.exp(1.3*r.filter(x=>last.includes(x)).length))
  for(let j=0;j<size;j++){
    const y=rows.map(r=>+r.includes(j)),f=mean(y)
    bins[0].push((1+sim.reduce((s,v,i)=>s+v*y[i+1],0))/(2+sim.reduce((s,v)=>s+v,0)))
    let ok=1,total=2,score=0,best=0,cut=0,tr=0,cycle=0,peak=0
    let cum=0,gap=0
    const gaps=[]
    for(let i=0;i<100;i++){
      if(i>=2&&y[i-1]===y[99]&&y[i-2]===y[98]){ok+=y[i];total++}
      if(y[i]){gaps.push(gap);gap=0}else gap++
      cum+=y[i]-f
      if(i>=19&&i<80&&Math.abs(cum)>best){best=Math.abs(cum);cut=i+1}
      tr+=(i-49.5)*y[i]
    }
    bins[1].push(ok/total)
    for(const period of [3,5,7,10,14,20,25]){
      let a=0,b=0
      for(let i=0;i<100;i++){
        const t=2*Math.PI*(i-100)/period
        a+=(y[i]-f)*Math.cos(t);b+=(y[i]-f)*Math.sin(t)
      }
      if(a*a+b*b>peak){peak=a*a+b*b;cycle=a/100}
    }
    bins[2].push(Math.max(.01,f+cycle))
    const chunks=Array.from({length:5},(_,i)=>mean(y.slice(i*20,i*20+20)))
    bins[3].push(.01+[...chunks].sort((a,b)=>a-b)[2])
    const w=[-1,0,0,0]
    for(let i=3;i<=100;i++){
      const x=[1,y[i-1],y[i-2],y[i-3]]
      score=w.reduce((a,v,k)=>a+x[k]*v,0)
      if(i<100&&+(score>0)!==y[i])x.forEach((v,k)=>{w[k]+=.2*(2*y[i]-1)*v})
    }
    bins[4].push(1/(1+Math.exp(-score)))
    bins[5].push(.01+mean(y.slice(cut)))
    bins[6].push(.01+Math.max(0,f+50.5*tr/(83325+50000)))
    bins[7].push(.01+Math.sqrt(mean([chunks[0],chunks[2],chunks[4]])*mean([chunks[1],chunks[3]])))
    const observed=gaps.slice(1)
    bins[8].push((1+observed.filter(g=>g===gap).length)/(10+observed.filter(g=>g>=gap).length))
  }
  return bins
}
function sample(weights,n,rng){
  return weights.map((w,i)=>[i,-Math.log(rng(1,2**32)/(2**32+1))/w]).sort((a,b)=>a[1]-b[1]).slice(0,n).map(([i])=>i)
}
const results=[]
for(const game of ['lotto','pension']){
  const lotto=game==='lotto'
  const {draws}=JSON.parse(await readFile('src/data/'+game+'-history.json','utf8'))
  const report=JSON.parse(await readFile('src/data/backtests.json','utf8'))[game]
  if(report.end!==draws.length||!report.lab)throw Error('Run npm run backtest first')
  const stats=Array.from({length:25},()=>({counts:Array(lotto?45:60).fill(0),scores:[],wins:0,distinct:0}))
  let weights={ml:4,frequency:2,gap:2,fibonacci:0}
  for(let t=100;t<draws.length;t++){
    const past=draws.slice(t-100,t),actual=draws[t]
    const input=lotto?[models(past.map(r=>r.numbers.map(n=>n-1)),45)]:Array.from({length:7},(_,i)=>
      models(past.map(r=>[i?+r.number[i-1]:r.group-1]),i?10:5))
    const update=report.lab.changes.find(r=>r.round===t+1)
    if(update)weights=update.weights
    const {tickets}=simulateRound(past,weights)
    names.forEach((_,k)=>{
      const rng=stream(10000000+t*100+(lotto?0:30)+k)
      if(k===9){
        const values=shuffle(Array.from({length:45},(_,j)=>j+1),rng)
        tickets.push(lotto?Array.from({length:5},(_,i)=>values.slice(6*i,6*i+6)):latinBatch(rng))
      }else tickets.push(Array.from({length:5},()=>lotto?sample(input[0][k],6,rng).map(n=>n+1):{
        group:sample(input[0][k],1,rng)[0]+1,number:input.slice(1).map(b=>sample(b[k],1,rng)[0]).join('')
      }))
    })
    tickets.forEach((set,i)=>{
      const row=stats[i],seen=new Set()
      let score=0
      for(const ticket of set){
        const outcome=lotto?lottoResult(ticket,actual):pensionResult(ticket,actual)
        score+=lotto?outcome.matches:outcome.suffix
        if(outcome.rank)row.wins++
        const values=lotto?ticket.map(x=>x-1):[...ticket.number].map((x,j)=>j*10+Number(x))
        for(const x of values){row.counts[x]++;seen.add(x)}
      }
      row.distinct+=seen.size
      row.scores.push(score/5)
    })
  }
  const n=draws.length-100
  const rows=stats.map((s,i)=>{
    const d=paired(s.scores.map((v,k)=>v-stats[0].scores[k]),3.024)
    const peers=stats.slice(0,15).map((r,j)=>({...distance(s.counts,r.counts),id:STRATEGIES[j].id})).sort((a,b)=>b.rho-a.rho)
    if(i<15&&s.wins!==report.results[i].ranks.slice(1).reduce((a,b)=>a+b,0))throw Error('Replay mismatch')
    return {name:STRATEGIES[i]?.name??names[i-15],mean:mean(s.scores),wins:s.wins,distinct:s.distinct/n,delta:d.delta,late:d.late,p:d.p,closest:peers[0]}
  })
  results.push({game,start:101,end:draws.length,baseline:rows[0],candidates:rows.slice(15)})
}
const all=results.flatMap(r=>r.candidates)
holm(all.map(r=>r.p)).forEach((p,i)=>{all[i].adjusted=p})
const output=JSON.stringify(results,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2)
await writeFile('experiments-v22.json',output+'\n')
console.log(output)
