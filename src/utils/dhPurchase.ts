import type { LotteryTab } from '../types/lottery'
import { dayKST, latestPurchaseDay, parseCode } from './ledger'
import { nextDraw, drawTime } from './results'

export const official = {
  lotto: 'https://www.dhlottery.co.kr/lt645/intro',
  pension: 'https://www.dhlottery.co.kr/pt720/intro',
}
export function pensionSet(digits:string) {
  if (!/^\d{6}$/.test(digits)) throw Error('앞자리 0을 포함해 숫자 여섯 자리를 입력하세요.')
  return [1,2,3,4,5].map(group=>String(group)+digits)
}
export function isSet(codes:string[]) {
  if (codes.length!==5 || !/^[1-5]\d{6}$/.test(codes[0]!)) return false
  return pensionSet(codes[0]!.slice(1)).every(c=>codes.includes(c))
}

// Each ledger row covers one planned game, so planning the same number twice needs two purchases.
export function unbought(plans:Record<string,string[]>,rows:{game:LotteryTab,round:number,code:string}[],game:LotteryTab,round:number) {
  const left=rows.filter(r=>r.game===game&&r.round===round).map(r=>r.code)
  return (plans[game+'-'+round]??[]).filter(code=>{
    const i=left.indexOf(code)
    if(i>=0)left.splice(i,1)
    return i<0
  })
}

// Lower bound for a normal weekly draw. The initial sales window may differ.
export function earliestDay(game:LotteryTab,round:number){
  if(round===1)return ''
  return dayKST(drawTime(game,round-1)+(game==='lotto'?86400000:0))
}

// roeniss/dhlottery-api show-buy-list JSON. Keep only fields needed to reconcile a single order.
export type Order={game:LotteryTab,round:number,date:string,codes:string[]}
function invalid(): never { throw Error('구입일자, 회차, 매수와 번호를 확인하세요.') }
function order(v:unknown,now:number):Order {
  if (!v || typeof v!=='object') invalid()
  const r=v as Record<string,unknown>
  const game=r['복권명']==='로또6/45'?'lotto':r['복권명']==='연금복권720+'?'pension':invalid()
  const roundText=r['회차'],qty=r['구입매수'],day=r['구입일자']
  if (typeof day!=='string'|| !['number','string'].includes(typeof roundText) ||
      !['number','string'].includes(typeof qty)|| !/^[1-5]$/.test(String(qty))) invalid()
  const round=Number(/^(?:제\s*)?([1-9]\d{0,3})\s*회?$/.exec(String(roundText))?.[1])
  const date=day.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
  if (!round||round>nextDraw(game,now).round||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
      !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
      date<earliestDay(game,round)||date>latestPurchaseDay(game,round,dayKST(now))) invalid()
  const codes:string[]=[]
  if (game==='lotto') {
    if (!Array.isArray(r.numbers)||r.numbers.length!==Number(qty)) invalid()
    const slots=new Set<string>()
    for (const row of r.numbers) {
      if (!row||typeof row.slot!=='string'||!/^[A-E]$/.test(row.slot)||slots.has(row.slot)||
          !Array.isArray(row.numbers)||row.numbers.length!==6||!row.numbers.every(Number.isInteger)) invalid()
      slots.add(row.slot)
      codes.push(parseCode(game,row.numbers.join(' ')))
    }
  } else {
    const ticket=r['선택번호/복권번호']
    if (typeof ticket!=='string'||ticket.length>160) invalid()
    for (const line of ticket.trim().split(/\r?\n/)) {
      if (!/^[1-5]\s*조\s*\d{6}$/.test(line.trim())) invalid()
      codes.push(parseCode(game,line))
    }
    if (codes.length!==Number(qty)||new Set(codes).size!==codes.length) invalid()
  }
  return {game,round,date,codes}
}
export function readOrders(text:string,now=Date.now()) {
  if (text.length>524288) throw Error('512KB 이하의 파일을 선택하세요.')
  let data:unknown
  try { data=JSON.parse(text.replace(/^\uFEFF/,'')) }
  catch { throw Error('JSON 형식의 구매 내역을 선택하세요.') }
  if (!Array.isArray(data)||!data.length||data.length>100) throw Error('1~100건의 구매 내역 목록을 선택하세요.')
  const orders:Order[]=[]
  for(const item of data) {
    try { orders.push(order(item,now)) }
    catch { /* Unknown products, ambiguous numbers and malformed receipts stay out of the ledger. */ }
  }
  return {orders, skipped:data.length-orders.length}
}
