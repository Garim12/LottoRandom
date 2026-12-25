<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {ChevronRight} from 'lucide-vue-next'
import {useLocalStorage} from '../../composables/useLocalStorage'
import {homeSettings} from '../../utils/studio'
import type {LotteryTab,StoredLottery} from '../../types/lottery'
import {jump,preset,saved,patch} from '../../workspace'
import {weekly} from '../../weekly'
import {simple} from '../../display'
import {budgets,results} from '../../book'
import {corrections} from '../../sync'
import {histories,syncStatus} from '../../utils/histories'
import {assessDraw,dayKST,formatCode,totals,type Purchase} from '../../utils/ledger'
import {countdown,drawWhen,nextDraw} from '../../utils/results'
import {games,label,money} from '../../utils/week'
import BuyCalendar from './BuyCalendar.vue'
import FavoriteChecklist from './FavoriteChecklist.vue'
import LottoBall from '../lotto/LottoBall.vue'
import PrizeCalculator from './PrizeCalculator.vue'
import RoundDesk from './RoundDesk.vue'
import RoundDetail from './RoundDetail.vue'
import SmartWeek from './SmartWeek.vue'
import StoreMap from './StoreMap.vue'
defineProps<{favorites:StoredLottery[]}>()
defineEmits<{review:[start:string,filter:string,game?:'all'|LotteryTab],desk:[game:LotteryTab],book:[],generate:[game:LotteryTab],scan:[],register:[item:StoredLottery]}>()
const layout=useLocalStorage('lotto-random:home:v1',homeSettings(null),homeSettings)
const visible=computed(()=>{
  const {order,hidden}=layout.value
  if(simple.value)return (['actions','draws','mine','week'] as const).filter(k=>k!=='week'||!hidden.includes(k))
  const shown=order.filter(k=>!hidden.includes(k))
  // Simple mode can hide the last card an expert layout had. Never leave that home empty.
  return shown.length?shown:['actions' as const]
})
const now=ref(Date.now())
const timer=setInterval(()=>{now.value=Date.now()},1000)
onUnmounted(()=>clearInterval(timer))
const today=computed(()=>dayKST(now.value))
const month=computed(()=>today.value.slice(0,7))
const draws=computed(()=>games.map(game=>({game,draw:histories[game].draws.at(-1)!,next:nextDraw(game,now.value)})))
const next=computed(()=>[...draws.value].sort((a,b)=>a.next.time-b.next.time)[0]!)
const paused=computed(()=>weekly.value.pause>today.value)
const date=(d:string)=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일'
const taken=(at:string)=>{const d=new Date(Date.parse(at)+32400000).toISOString();return date(d.slice(0,10))+' '+d.slice(11,16)}
const reload=()=>location.reload()
function impact(p:Purchase,raw:string){
  try{
    const r=assessDraw(p,JSON.parse(raw))
    return (r.rank===null?'미정':r.rank===8?'보너스':r.rank?r.rank+'등':'미당첨')+' '+(r.prize===null?'금액 미정':money(r.prize))
  }catch{return '비교 불가'}
}
const filter=useLocalStorage<'all'|LotteryTab>('lotto-random:home-filter','all',v=>v==='lotto'||v==='pension'?v:'all')
const rows=computed(()=>results.value.filter(p=>filter.value==='all'||p.game===filter.value))
const mine=computed(()=>totals(rows.value.filter(p=>p.date.startsWith(month.value))))
const waiting=computed(()=>rows.value.filter(p=>p.rank===null).length)
const unclaimed=computed(()=>rows.value.filter(p=>p.rank&&!p.claimed).length)
const budget=computed(()=>filter.value==='all'?budgets.value[month.value]??0:0)
</script>
<template>
  <div class="space-y-3">
    <details v-if="corrections.length" class="paper24">
      <summary>당첨 이력 변경 감지 · 장부 재판정</summary>
      <p>이 기기에서 확인한 최근 20건이에요. 공식 정정 여부는 출처를 확인하세요. 입금 기록은 유지돼요.</p>
      <div v-for="r in corrections" :key="r.at+'-'+r.game+'-'+r.round" class="break-all py-2 text-sm">
        <b>{{r.game==='lotto'?'로또':'연금'}} {{r.round}}회 · {{new Date(r.at).toLocaleString()}}</b>
        <p>관련 {{results.filter(p=>p.game===r.game&&p.round===r.round).length}}게임</p>
        <p v-for="p in results.filter(p=>p.game===r.game&&p.round===r.round)" :key="p.id">{{formatCode(p.game,p.code)}} · {{impact(p,r.before)}} → {{impact(p,r.after)}} · 수령 {{money(p.payments?.reduce((s,m)=>s+m.amount,0)??0)}} 유지</p>
        <p>변경 전 {{r.before}}</p><p>현재 {{r.after}}</p>
      </div>
    </details>
    <template v-for="key in visible" :key="key">
      <section v-if="key==='actions'" class="card">
        <p class="lead">{{label(next.game)}} {{next.next.round}}회 · <span role="timer">{{countdown(next.next.time-now)}}</span> 남았어요</p>
        <h2 class="screen-title mt-1">{{drawWhen(next.next.time,now)}}에 추첨해요</h2>
        <p v-if="paused" class="lead mt-3">{{date(weekly.pause)}}까지 쉬어가는 중이에요. 전체의 주간 결산과 한도에서 바꿀 수 있어요.</p>
        <div class="mt-5 grid gap-2">
          <button v-if="!paused" class="cta24" @click="$emit('generate',next.game)">번호 만들기</button>
          <button class="cta24 soft" @click="$emit('scan')">산 복권 등록하기</button>
        </div>
      </section>
      <section v-else-if="key==='draws'" class="card pb-0!">
        <h2>최근 당첨번호</h2>
        <article v-for="{draw,game,next:upcoming} in draws" :key="game" class="mt-4">
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <h3>{{label(game)}} {{draw.round}}회</h3>
            <a :href="histories[game].source" target="_blank" rel="noopener" class="text-sm text-slate-500 dark:text-slate-300" :aria-label="date(draw.date)+' 추첨 · 동행복권에서 보기'">{{date(draw.date)}}</a>
          </div>
          <div v-if="'numbers' in draw" class="flex items-center justify-between">
            <LottoBall v-for="n in draw.numbers" :key="n" :number="n"/><span aria-label="보너스" class="text-slate-500 dark:text-slate-400">+</span><LottoBall :number="draw.bonus"/>
          </div>
          <template v-else>
            <div class="digits"><b>{{draw.group}}조</b><span v-for="(digit,i) in draw.number" :key="i">{{digit}}</span></div>
            <p class="lead mt-2">보너스 {{draw.bonus}}</p>
          </template>
          <p v-if="upcoming.round>draw.round+1" role="status" class="lead mt-2">{{draw.round+1}}회 결과를 기다리고 있어요. <button class="font-bold underline" @click="reload">새로고침</button></p>
        </article>
        <button class="mt-5 -mx-5 flex min-h-14 w-[calc(100%+40px)] items-center justify-center gap-1 border-t border-slate-200 text-sm font-semibold dark:border-slate-700" @click="$emit('review','','todo')">내 복권이랑 맞춰 보기 <ChevronRight :size="17" aria-hidden="true"/></button>
      </section>
      <section v-else-if="key==='mine'" class="card pb-3!">
        <h2>내 복권</h2>
        <div v-if="filter!=='all'||new Set(results.map(p=>p.game)).size>1" class="seg mt-3">
          <button v-for="(name,id) in ({all:'전체',lotto:'로또',pension:'연금복권'} as const)" :key="id" :aria-pressed="filter===id" @click="filter=id">{{name}}</button>
        </div>
        <button class="list-row mt-2" @click="$emit('review','month','all',filter)"><span class="flex-1">이번 달에 쓴 돈<small>{{mine.count}}게임</small></span><b>{{money(mine.cost)}}</b><ChevronRight :size="17" class="text-slate-400" aria-hidden="true"/></button>
        <div v-if="budget" class="pb-2 text-xs"><progress class="h-2 w-full" :max="budget" :value="mine.cost" aria-label="이번 달 지출"/>한 달 예산 {{money(budget)}}</div>
        <button class="list-row" @click="$emit('review','','pending',filter)"><span class="flex-1">추첨을 기다려요</span><b>{{waiting}}게임</b><ChevronRight :size="17" class="text-slate-400" aria-hidden="true"/></button>
        <button class="list-row" @click="$emit('review','','unclaimed',filter)"><span class="flex-1">아직 안 받은 당첨금</span><b :class="{point:unclaimed}">{{unclaimed}}게임</b><ChevronRight :size="17" class="text-slate-400" aria-hidden="true"/></button>
        <p v-if="mine.wins" class="lead border-t border-slate-200 py-3 dark:border-slate-700">이번 달에 산 복권 중 {{mine.wins}}게임이 당첨됐어요. 세전 {{money(mine.prize)}}이에요.</p>
      </section>
      <RoundDesk v-else-if="key==='desk'" :now="now" @open="$emit('desk',$event)"/>
      <FavoriteChecklist v-else-if="key==='check'" :now="now" :favorites="favorites" @register="$emit('register',$event)"/>
      <RoundDetail v-else-if="key==='rounds'"/>
      <StoreMap v-else-if="key==='stores'"/>
      <PrizeCalculator v-else-if="key==='tax'"/>
      <BuyCalendar v-else-if="key==='calendar'" :today="today"/>
      <SmartWeek v-else :today="today" @review="(start,state)=>$emit('review',start,state)"/>
    </template>
    <section v-if="saved.lists.length" class="card pb-3!">
      <h2>내 목록</h2>
      <div v-for="(r,i) in saved.lists" :key="r.name" class="flex items-center gap-2">
        <button class="list-row" @click="preset=i;jump='용지';$emit('book')"><b class="flex-1">{{r.name}}</b></button>
        <button class="text-button shrink-0" :aria-label="r.name+' 목록에서 빼기'" @click="patch({lists:saved.lists.filter((_,j)=>i!==j)})">빼기</button>
      </div>
    </section>
    <p class="text-center text-xs text-slate-500 dark:text-slate-300">당첨번호는 로또 {{taken(histories.lotto.retrievedAt)}}, 연금복권 {{taken(histories.pension.retrievedAt)}}에 가져왔어요</p>
    <p v-if="syncStatus" class="text-center text-xs text-slate-500 dark:text-slate-300">{{syncStatus}}</p>
  </div>
</template>
