<script setup lang="ts">
import {computed,ref} from 'vue'
import {results,entries,commit} from '../../book'
import {monthly,checks} from '../../utils/workspace'
import {saved as data,patch} from '../../workspace'
import {isChecked,weekly} from '../../weekly'
import {dayKST,formatCode,type Checked} from '../../utils/ledger'
import {money,label} from '../../utils/week'
import {savedCodes} from '../../utils/studio'
import type {LotteryStore} from '../../types/lottery'
defineProps<{saved:LotteryStore}>()
defineEmits<{open:[id:string]}>()
const month=ref(dayKST().slice(0,7)),game=ref('all'),limit=ref(12)
const rows=computed(()=>results.value.filter(p=>game.value==='all'||p.game===game.value))
const stats=computed(()=>monthly(rows.value,month.value||dayKST().slice(0,7)))
const pending=computed(()=>rows.value.flatMap(p=>{
 let received=p.payments?.reduce((s,r)=>s+r.amount,0)??0
 return [...p.schedule??[]].sort((a,b)=>a.day.localeCompare(b.day)).flatMap(t=>{
  const left=t.amount-Math.min(received,t.amount)
  received=Math.max(0,received-t.amount)
  return left?[{day:t.day,p,left}]:[]
 })
}).sort((a,b)=>a.day.localeCompare(b.day)))
const issues=computed(()=>checks(rows.value,isChecked).filter(r=>!data.value.ignored.includes(r.id)))
const description=(p:Checked)=>label(p.game)+' '+p.round+'회 · '+formatCode(p.game,p.code)
function link(p:Checked,origin?:string){
 try{commit(entries.value.map(r=>r.id===p.id?{...r,origin}:r))}
 catch(e){alert((e as Error).message)}
}
const page=ref(10)
</script>
<template>
<section class="weekly">
 <div class="pair25"><input type="month" aria-label="입금 기준 월" v-model="month"/>
 <select aria-label="입금 복권" v-model="game"><option value="all">두 복권</option><option value="lotto">로또</option><option value="pension">연금복권</option></select></div>
 <article class="hero24"><b>{{month||dayKST().slice(0,7)}} 실제 입금액</b><h2 class="text-3xl font-black">{{money(stats.income)}}</h2><p>구매액 {{money(stats.cost)}} · 차액 {{money(stats.net)}}</p></article>
 <p>입금일과 구매일 기준이에요. 앞으로 받을 금액은 제외해요.</p>
 <details class="paper24" open><summary>입금 예정표 · 잔여 {{pending.length}}건</summary>
 <p>전체 기간 · 먼저 예정된 금액부터 입금을 차감해요. 예정일에 자동으로 입금 처리하지 않아요.</p>
 <button class="row25" v-for="(t,i) in pending.slice(0,page)" :key="i" @click="$emit('open',t.p.id)">{{t.day}} {{description(t.p)}} · {{money(t.left)}} {{t.day<dayKST()?'확인 필요':''}}</button>
 <button class="secondary-button" v-if="pending.length>page" @click="page+=20">일정 더 보기</button>
 </details>
 <details class="paper24"><summary>장부 점검 · 중복 검토 {{issues.length}}건</summary>
 <p>전체 기간 · 무시해도 구매 기록은 유지돼요.</p>
 <div v-for="r in issues.slice(0,page)" :key="r.id"><b>{{r.reason}}</b>
 <button class="row25" @click="$emit('open',r.p.id)">{{description(r.p)}} · {{r.p.date}}</button>
 <button class="secondary-button" @click="patch({ignored:[r.id,...data.ignored].slice(0,500)})">이 항목 유지하고 무시</button></div>
 <button class="secondary-button" v-if="issues.length>page" @click="page+=20">점검 더 보기</button>
 <button class="secondary-button" v-if="data.ignored.length" @click="patch({ignored:[]})">무시한 항목 다시 검사</button>
 </details>
 <article class="paper24"><h2>입출금 기록</h2>
 <div v-for="(t,i) in stats.items.slice(0,limit)" :key="t.p.id+'-'+i">
 <button class="row25" @click="$emit('open',t.p.id)"><span>{{t.day}} · {{label(t.p.game)}} {{t.p.round}}회</span><b>{{t.value>0?'+':''}}{{money(t.value)}}</b></button>
 <details v-if="t.value<0"><summary>번호 이동 이력 · {{formatCode(t.p.game,t.p.code)}}</summary>
 <p>{{[t.p.trace,t.p.origin].filter(Boolean).join(' → ')||'연결 없음'}} → 구매 {{t.p.date}} → {{t.p.rank===null?'추첨 대기':t.p.rank?'당첨':'미당첨'}} → 입금 {{t.p.payments?.length??0}}건</p>
 <p>같은 번호가 있어도 직접 선택한 경우에만 연결해요.</p>
 <button v-for="r in [...saved.history,...saved.favorites].filter(r=>r.type===t.p.game&&savedCodes(r).includes(t.p.code))" :key="r.id+r.createdAt" class="secondary-button" @click="link(t.p,(saved.history.includes(r)?'생성':'즐겨찾기')+' '+r.createdAt+' '+(r.strategy??'')+' '+r.id)">{{saved.history.includes(r)?'생성':'즐겨찾기'}} {{r.createdAt.slice(0,10)}} 연결</button>
 <button class="secondary-button" v-if="weekly.plans[t.p.game+'-'+t.p.round]?.includes(t.p.code)" @click="link(t.p,'구매 계획 '+t.p.round+'회')">계획에 연결</button>
 <button class="secondary-button" v-if="t.p.origin" @click="link(t.p)">연결 해제</button></details></div>
 <p v-if="!stats.items.length">선택한 달의 입출금 기록이 없어요.</p>
 <button class="secondary-button" v-if="stats.items.length>limit" @click="limit+=15">내역 더 보기</button>
 </article>
</section>
</template>