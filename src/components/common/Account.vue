<script setup lang="ts">
import {computed,ref} from 'vue'
import {Wallet,CalendarCheck} from 'lucide-vue-next'
import {entries,changes} from '../../book'
import {desk,deskError,saveDesk} from '../../desk'
import {balance,monthSummary,type Move} from '../../utils/desk'
import {dayKST,formatCode,type Purchase} from '../../utils/ledger'
import {difference} from '../../utils/workspace'
import {money,label} from '../../utils/week'
const props=defineProps<{record:(rows:Purchase[])=>boolean}>()
const day=ref(dayKST()),amount=ref<number>(),kind=ref<Move['kind']>('충전'),month=ref(day.value.slice(0,7))
const msg=ref('')
const current=computed(()=>monthSummary(entries.value,month.value))
const closed=computed(()=>desk.value.closed[month.value])
const ledger=computed(()=>desk.value.moves.map((m,i)=>({...m,i})).sort((a,b)=>b.day.localeCompare(a.day)))
const checks=computed(()=>{
  const byDay=new Map<string,number>()
  for(const m of desk.value.moves)if(m.kind==='잔액 확인')byDay.set(m.day,m.amount)
  return [...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([day,value])=>({day,diff:value-balance(desk.value.moves,entries.value,day)}))
})
const firstGap=computed(()=>checks.value.find(v=>v.diff))
const limit=ref(12)
function add(){
  if(!day.value||day.value>dayKST()||amount.value===undefined){msg.value='거래일과 금액을 확인하세요.';return}
  const move={kind:kind.value,day:day.value,amount:amount.value}
  if(desk.value.moves.some(m=>m.day===move.day&&m.kind===move.kind&&m.amount===move.amount)&&!confirm('같은 날 같은 금액의 기록이 있어요. 추가할까요?'))return
  if(saveDesk({moves:[...desk.value.moves,move]})){amount.value=undefined;msg.value='기기 장부에만 기록했어요.'}
}
function remove(i:number){
  if(confirm('이 거래 기록을 지우면 추정 잔액이 다시 계산돼요. 지울까요?'))saveDesk({moves:desk.value.moves.filter((_,j)=>i!==j)})
}
function close(){
  if(!month.value||!confirm(month.value+' 장부의 현재 합계를 마감 기준으로 저장할까요? 기존 기준은 교체돼요.'))return
  saveDesk({closed:{...desk.value.closed,[month.value]:current.value}})
}
function describe(p?:Purchase){
  return p?label(p.game)+' '+p.round+'회 '+formatCode(p.game,p.code)+' · '+p.date+' · '+money(p.cost)+' · 수령 '+money(p.payments?.reduce((a,v)=>a+v.amount,0)??0)+(p.claimed?' · 완료':''):'없음'
}
function revert(i:number){
  const edit=changes.value[i]!
  const id=(edit.before??edit.after)!.id
  const now=entries.value.find(v=>v.id===id)
  if(JSON.stringify(now)!==JSON.stringify(edit.after)){alert('후속 변경이 있어 복구할 수 없어요. 최신 변경부터 확인하세요.');return}
  if(!confirm('선택한 게임의 변경 전 상태로 되돌릴까요? 수령 정보도 함께 바뀌어요.'))return
  const rows=entries.value.filter(v=>v.id!==id)
  try{props.record(edit.before?[edit.before,...rows]:rows)}catch(e){alert((e as Error).message)}
}
</script>
<template>
<div class="weekly desk26">
  <p v-if="deskError" role="alert">예치금 자료를 읽지 못했어요. 정상 전체 백업을 확인하세요.</p>
  <details v-else class="paper24">
    <summary><Wallet :size="18" class="inline"/> 예치금 장부 · 추정 {{money(balance(desk.moves,entries))}}</summary>
    <p>두 복권 공통 · 온라인 구매로 기록한 금액만 차감해요. 충전은 구매 지출에 포함되지 않아요. 실제 잔액은 공식 사이트에서 확인하세요.</p>
    <form class="grid gap-2" @submit.prevent="add">
      <div class="pair25"><select aria-label="예치금 내역 종류" v-model="kind"><option v-for="k in ['충전','출금','기타 입금','잔액 확인']" :key="k">{{k}}</option></select>
      <input aria-label="예치금 거래일" type="date" v-model="day" :max="dayKST()" required/></div>
      <label>{{kind==='잔액 확인'?'공식 잔액 대조':'기록할 금액'}} (원)<input aria-label="예치금 금액" type="number" step="1" v-model.number="amount" :min="kind==='잔액 확인'?0:1" max="1000000000" required/></label>
      <button class="cta24">예치금 {{kind}} 기록</button>
    </form>
    <p role="status">{{msg}}</p>
    <p>잔액 확인은 해당 날짜 말 기준으로 대조하며, 같은 날 마지막 입력을 사용해요.</p>
    <p v-if="firstGap">첫 차이 · {{firstGap.day}} 공식 잔액 − 추정액 {{money(firstGap.diff)}}</p>
    <p v-else-if="checks.length">모든 대조일의 잔액이 일치해요.</p>
    <p v-for="row in checks.slice(-5)" :key="row.day">{{row.day}} 차이 {{money(row.diff)}}</p>
    <div v-for="m in ledger.slice(0,limit)" :key="m.i" class="line26"><span>{{m.day}} · {{m.kind}} {{money(m.amount)}}</span><button class="secondary-button" @click="remove(m.i)">삭제</button></div>
    <button v-if="ledger.length>limit" class="secondary-button" @click="limit+=12">이전 내역</button>
  </details>
  <details v-if="!deskError" class="paper24"><summary><CalendarCheck class="inline" :size="18"/> 월말 마감 · 두 복권 합계</summary>
    <input aria-label="마감 월" type="month" v-model="month"/>
    <p v-if="!month">마감 월을 선택하세요.</p><p>구매일 기준 {{current.count}}게임 · {{money(current.spent)}}</p>
    <p>당첨금 실제 수령일 기준 {{money(current.received)}} · 직접 등록한 지급 일정 {{money(current.due)}}</p>
    <p v-if="closed">마감 후 차이 · 게임 {{current.count-closed.count}}개 · 구매 {{money(current.spent-closed.spent)}} · 수령 {{money(current.received-closed.received)}} · 일정 {{money(current.due-closed.due)}}</p>
    <p>마감은 비교용 기준이에요. 지난달의 기록을 수정해도 원래 마감 기준은 유지돼요.</p>
    <button class="secondary-button" :disabled="!month" @click="close">{{closed?'마감 기준 다시 저장':'선택한 달 마감'}}</button>
  </details>
  <details class="paper24"><summary>구매 장부 변경 이력 · {{changes.length}}건</summary>
    <p>이번 실행에서 바뀐 최근 50게임까지 보관해요. 한 번에 50게임을 넘게 바꾸면 일부만 되돌릴 수 있어요. 새로고침하거나 전체 복원하면 지워져요.</p>
    <article v-for="(e,i) in changes" :key="i">
      <p>전 · {{describe(e.before)}}</p><p>후 · {{describe(e.after)}}</p>
      <p v-for="line in e.before&&e.after?difference(e.before,e.after):[]" :key="line">{{line}}</p>
      <button class="secondary-button" @click="revert(i)">이 변경 되돌리기</button>
    </article>
  </details>
</div>
</template>
