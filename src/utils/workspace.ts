import type {Purchase,Checked} from './ledger'
import {money,plusDays,slips,label} from './week'
import type {LotteryTab} from '../types/lottery'
import type {StrategyWeights} from './lottoStrategies'
export type ListRule={name:string,game:string,state:string,start:string,end:string}
export type Experiment={game:LotteryTab,round:number,version:string,seed:number,when:string,a:StrategyWeights,b:StrategyWeights,scores:number[],digest:string}
export type Personal={lists:ListRule[],experiments:Experiment[],ignored:string[]}
export const statuses={all:'전체',todo:'확인 전',unclaimed:'안 받은 당첨금',paid:'받은 당첨금',won:'당첨',pending:'추첨 전'}
export function personal(raw:string|null):Personal{
  if(raw===null)return {lists:[],experiments:[],ignored:[]}
  const v=JSON.parse(raw) as Personal
  const text=(s:unknown,n=80)=>typeof s==='string'&&s.length<=n
  const weights=(w:StrategyWeights)=>Object.keys(w).length===4&&[w.ml,w.frequency,w.gap,w.fibonacci].every(i=>Number.isFinite(i)&&i>=0&&i<=10)
  if(!Array.isArray(v.lists)||v.lists.length>20||v.lists.some(r=>!text(r.name,32)||!['all','lotto','pension'].includes(r.game)||!Object.hasOwn(statuses,r.state)||![r.start,r.end].every(d=>text(d,10)&&(!d||plusDays(d,0)===d)))||
    !Array.isArray(v.ignored)||v.ignored.length>500||v.ignored.some(k=>!text(k,300))||
    !Array.isArray(v.experiments)||v.experiments.length>30||v.experiments.some(e=>!['lotto','pension'].includes(e.game)||!Number.isInteger(e.round)||!Number.isInteger(e.seed)||!text(e.digest)||!text(e.version)||!text(e.when)||!weights(e.a)||!weights(e.b)||!Array.isArray(e.scores)||e.scores.length!==2||!e.scores.every(Number.isFinite)))throw Error('목록과 실험 노트를 확인하세요.')
  return v
}
export function amount(p:Purchase){return p.payments?.reduce((s,t)=>s+t.amount,0)??0}
export function monthly<T extends Purchase>(rows:T[],month:string){
 const items=rows.flatMap(p=>[...(p.date.startsWith(month)?[{day:p.date,p,value:-p.cost}]:[]),...(p.payments??[]).filter(t=>t.day.startsWith(month)).map(t=>({day:t.day,p,value:t.amount}))]).sort((a,b)=>b.day.localeCompare(a.day))
 const income=items.reduce((s,i)=>s+Math.max(i.value,0),0),cost=items.reduce((s,i)=>s-Math.min(i.value,0),0)
 return {items,income,cost,net:income-cost}
}
export function counts(rows:Purchase[]){
 return (['lotto','pension'] as const).map(g=>{
  const group=rows.filter(p=>p.game===g)
  return label(g)+' '+slips(group).length+'장 '+group.length+'게임 · 입금 '+group.reduce((n,p)=>n+(p.payments?.length??0),0)+'건 '+money(group.reduce((s,p)=>s+amount(p),0))
 }).join(' / ')
}
export function difference(a:Purchase,b:Purchase){
 const names:Record<string,string>={online:'예치금 사용',game:'종류',code:'번호',round:'회차',date:'구매일',claimed:'수령',claimBy:'기한',strategy:'전략',cost:'구매액',trace:'생성 설정',place:'위치',note:'메모',moves:'이동',payments:'입금',expected:'예상액',periods:'횟수',seen:'확인 기록',shop:'구매처',slip:'용지',schedule:'입금 예정',origin:'연결'}
 return [...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(k=>{
   const show=(p:Purchase)=>{
    if(k==='payments')return p.payments?.map(t=>t.day+' '+money(t.amount)).join(', ')||'없음'
    return JSON.stringify(p[k as keyof Purchase])??'없음'
   }
   return show(a)===show(b)?[]:[(names[k]??k)+' · '+show(a)+' → '+show(b)]
 })
}
export function duplicateKey(p:Purchase){return [p.game,p.round,p.code].join('/')}
export function checks(rows:Checked[],isChecked:(p:Checked)=>boolean){
 const seen=new Map<string,number>()
 for(const row of rows){const k=duplicateKey(row);seen.set(k,(seen.get(k)??0)+1)}
 return rows.flatMap(p=>{
 const n=seen.get(duplicateKey(p))!
 const reasons=[n>1?'같은 번호 '+n+'건':'',p.claimed&&!amount(p)?'수령 후 입금 기록 없음':'',p.expected!=null&&amount(p)!==p.expected?'예상액과 입금 차이 '+money(p.expected-amount(p)):'',p.seen&&!isChecked(p)?'결과 재확인 필요':'',!p.rank&&amount(p)?'당첨 결과와 입금 확인':'']
 const kinds=['duplicate','missing','balance','correction','unexpected']
 return reasons.flatMap((reason,i)=>reason?[{p,reason,id:p.id+':'+duplicateKey(p)+':'+kinds[i]}]:[])
 })
}
export function scopeCount(game:LotteryTab,fixed:number[],excluded:number[],singleGroup=false){
 if(fixed.some(x=>excluded.includes(x)))return 0
 if(game==='pension')return (singleGroup?1:5)*(10-new Set(excluded).size)**(6-fixed.length)
 const n=45-fixed.length-new Set(excluded).size,r=6-fixed.length
 let result=1
 for(let i=1;i<=r;i++)result=result*(n-i+1)/i
 return Math.round(result)
}
