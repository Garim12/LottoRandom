import {scopeCount} from './workspace'
import {parseCode, type Purchase} from './ledger'
import type {LotteryTab} from '../types/lottery'
export type Move={day:string,amount:number,kind:'충전'|'출금'|'기타 입금'|'잔액 확인'}
export type Mark={game:LotteryTab,round:number,at:number,codes:string[],note:string}
export type Summary={spent:number,received:number,count:number,due:number}
export type Desk={moves:Move[],marks:Mark[],closed:Record<string,Summary>}
export function readDesk(text:string|null):Desk{
  if(text===null)return {moves:[],marks:[],closed:{}}
  const {moves,marks,closed}=JSON.parse(text)
  const fail=()=>{throw Error('예치금·마감 자료를 확인하세요.')}
  if(!Array.isArray(moves)||moves.length>2000||!Array.isArray(marks)||marks.length>100||
    !closed||typeof closed!=='object'||Array.isArray(closed)||Object.keys(closed).length>240)fail()
  for(const m of moves){
    if(!['충전','출금','기타 입금','잔액 확인'].includes(m.kind)||!Number.isInteger(m.amount)||m.amount<(m.kind==='잔액 확인'?0:1)||m.amount>1e9||
      typeof m.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(m.day)||new Date(m.day).toISOString().slice(0,10)!==m.day)fail()
  }
  for(const m of marks){
    if(!['lotto','pension'].includes(m.game)||!Number.isInteger(m.round)||m.round<1||m.round>9999||
       !Number.isSafeInteger(m.at)||m.at<0||m.at>8e12||typeof m.note!=='string'||m.note.length>80||
       !Array.isArray(m.codes)||!m.codes.length||m.codes.length>5||m.codes.some((v:string)=>parseCode(m.game,v)!==v))fail()
  }
  for(const [key,v] of Object.entries(closed as Desk['closed'])){
    if(!/^\d{4}-(0[1-9]|1[012])$/.test(key)||![v.spent,v.received,v.count,v.due].every(n=>Number.isSafeInteger(n)&&n>=0))fail()
  }
  return {moves,marks,closed}
}
export function balance(moves:Move[],rows:Purchase[],through='9999-12-31'){
  const movement=moves.reduce((n,m)=>m.day>through||m.kind==='잔액 확인'?n:n+(m.kind==='출금'?-1:1)*m.amount,0)
  return movement-rows.reduce((n,p)=>n+(p.online&&p.date<=through?p.cost:0),0)
}
export function monthSummary(rows:Purchase[],month:string):Summary{
  const sum={spent:0,received:0,count:0,due:0}
  if(!/^\d{4}-(0[1-9]|1[012])$/.test(month))return sum
  for(const r of rows){
    if(r.date.startsWith(month)){sum.spent+=r.cost;sum.count++}
    for(const p of r.payments??[])if(p.day.startsWith(month))sum.received+=p.amount
    for(const p of r.schedule??[])if(p.day.startsWith(month))sum.due+=p.amount
  }
  return sum
}
export function parseLines(game:LotteryTab,text:string){
  if(text.length>4000)throw Error('입력은 4,000자까지 가능해요.')
  if(!text.trim())throw Error('번호를 한 줄 이상 입력하세요.')
  return text.split(/\r?\n/).flatMap((line,i)=>{
    if(!line.trim())return []
    try{return parseCode(game,line.replace(/^\s*[A-E]\s*[.)·:]?\s*/i,''))}
    catch(e){throw Error((i+1)+'번째 줄 · '+(e as Error).message)}
  })
}
export function duplicateRows(game:LotteryTab,round:number,codes:string[],rows:Purchase[]){
  const seen=new Set(rows.filter(r=>r.game===game&&r.round===round).map(p=>p.code))
  return codes.map(code=>{const duplicate=seen.has(code);seen.add(code);return duplicate})
}
export function shared(game:LotteryTab,a:string,b:string){
  if(!b)return ''
  if(game==='lotto')return (a.match(/../g)??[] as string[]).filter(v=>b.match(/../g)?.includes(v)).join(' ')||'없음'
  return (a[0]===b[0]?'같은 조':'다른 조')+' · '+Array.from(a.slice(1),(n,i)=>n===b[i+1]?n:'–').join('')
}

export function possibilities(game:LotteryTab,fixed:(number|null)[],excluded:number[],group?:number|null){
  return scopeCount(game,fixed.filter((n):n is number=>n!==null),excluded,!!group)
}
export function peak(game:LotteryTab,codes:string[],fixed:(number|null)[]){
  const rows=codes.map(c=>game==='lotto'?c.match(/../g)!.filter(n=>!fixed.includes(+n)):
    [...c.slice(1)].map((n,i)=>fixed[i]==null?i+n:'').filter(Boolean))
  return Math.max(0,...rows.flatMap((a,i)=>rows.slice(i+1).map(b=>a.filter(v=>b.includes(v)).length)))
}
