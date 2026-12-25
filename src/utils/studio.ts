import type {LotteryTab,StoredLottery,PensionTicket} from '../types/lottery'
import {choices,formatCode,parseCode,type Purchase} from './ledger'
import {pensionTickets} from './results'
import type {LottoDraw} from './lottoHistory'
import type {PensionDraw} from './pensionHistory'

export const pensionCode=(t:PensionTicket)=>String(t.group)+t.number
export const lottoCode=(numbers:number[])=>numbers.map(n=>String(n).padStart(2,'0')).join('')
export function savedCodes(item:StoredLottery) {
  return item.type==='lotto'?[lottoCode(item.numbers)]:pensionTickets(item).map(pensionCode)
}
export function checklist(items:StoredLottery[], purchases:Purchase[],game:LotteryTab,round:number) {
  const bought=new Set(purchases.filter(p=>p.game===game&&p.round===round).map(p=>p.code))
  const unique=new Set(items.filter(i=>i.type===game).flatMap(savedCodes))
  return [...unique].map(code=>({code,done:bought.has(code)}))
}
export function diversity(game:LotteryTab,codes:string[]) {
  const parts=codes.map(code=>game==='lotto'?code.match(/../g)!:[...code.slice(1)])
  let max=0
  parts.forEach((a,i)=>parts.slice(i+1).forEach(b=>{
    max=Math.max(max,a.filter((v,j)=>game==='lotto'?b.includes(v):b[j]===v).length)
  }))
  return {unique:new Set(codes).size,distinct:new Set(parts.flat()).size,max,ends:new Set((game==='lotto'?parts.flat():codes).map(c=>c.at(-1))).size}
}
export function occurrences(draws:LottoDraw[]|PensionDraw[],position:number) {
  if(!draws.length) return []
  const lotto='numbers' in draws[0]!
  const rows=Array.from({length:lotto?45:position===6?5:10},(_,i)=>({number:i+(lotto||position===6?1:0),count:0,gap:draws.length}))
  draws.forEach((d,i)=>{
    const indexes='numbers' in d?d.numbers.map(n=>n-1):[position===6?d.group-1:Number(d.number[position])]
    for(const index of indexes) {
      const row=rows[index]!
      row.count++
      row.gap=draws.length-1-i
    }
  })
  return rows
}
export function findPurchases<T extends Purchase>(rows:T[],query:string) {
  const q=query.trim().replace(/\s/g,'')
  if(!q) return rows
  return rows.filter(p=>[p.date,String(p.round)+'회',p.code,formatCode(p.game,p.code).replace(/\s/g,''),choices.find(c=>c.id===p.strategy)?.name.replace(/\s/g,'')??''].some(v=>v.includes(q)))
}
export function revise(before:Purchase,next:Purchase) {
  const changed=before.game!==next.game||before.round!==next.round||before.code!==next.code
  const row={...before,...next,id:before.id}
  if(changed||before.strategy!==next.strategy)delete row.trace
  if(changed) {
    if(before.payments?.length)throw Error('입금 기록이 있는 게임이에요. 기록을 보존하려면 새 게임으로 등록하세요.')
    delete row.origin;delete row.schedule;delete row.claimBy;delete row.claimed;delete row.seen;delete row.periods;delete row.expected
    if(before.game!==next.game||before.round!==next.round)delete row.slip
  }else if(before.slip)row.slip=before.slip
  return row
}
export function batchCodes(game:LotteryTab,text:string) {
  const rows=text.trim().split(/\n+/)
  if(rows.length>5) throw Error('용지 한 장은 최대 5게임입니다.')
  return rows.map(s=>parseCode(game,s))
}
export const homeLabels={actions:'다음 추첨과 번호 만들기',draws:'최근 당첨번호',mine:'내 복권',desk:'회차별 내 번호',check:'저장한 번호 구매 체크',rounds:'회차별 당첨 결과',stores:'주변 판매점',tax:'당첨금 세금 계산',calendar:'구매 달력과 예산',week:'주간 결산과 한도'}
export type Panel=keyof typeof homeLabels
export const panels=Object.keys(homeLabels) as Panel[]
export function homeSettings(input:unknown) {
  if(input===null)return {order:[...panels],hidden:panels.slice(3)}
  const state=input as {order?:unknown,hidden?:unknown}
  const valid=(v:unknown):Panel[]=>Array.isArray(v)?[...new Set(v.filter((k):k is Panel=>panels.includes(k)))]:[]
  const kept=valid(state?.order)
  const order=[...new Set([...kept,...panels])]
  // Layouts saved before the week card existed keep what the user arranged.
  const hidden=[...new Set([...valid(state?.hidden),...(kept.includes('week')?[]:['week' as const])])]
  return {order,hidden}
}
