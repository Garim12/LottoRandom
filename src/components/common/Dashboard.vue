<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {useLocalStorage} from '../../composables/useLocalStorage'
import {homeSettings} from '../../utils/studio'
import type {StoredLottery} from '../../types/lottery'
import {accent,colors} from './palette'
import {jump,preset,saved,patch} from '../../workspace'
import {NotebookPen,Wallet,Bookmark} from 'lucide-vue-next'
import SmartWeek from './SmartWeek.vue'
import {weekly} from '../../weekly'
import RoundDesk from './RoundDesk.vue'
import {simple} from '../../display'
import HomeEditor from './HomeEditor.vue'
import FavoriteChecklist from './FavoriteChecklist.vue'
import RoundDetail from './RoundDetail.vue'
import PrizeCalculator from './PrizeCalculator.vue'
import StoreMap from './StoreMap.vue'
import { ChevronLeft, ChevronRight, Clock3, Dices, ScanLine, CalendarDays } from 'lucide-vue-next'
import { budgets, commit, damaged, entries, results } from '../../book'
import {corrections} from '../../sync'
import { histories, syncStatus } from '../../utils/histories'
import { dayKST, formatCode } from '../../utils/ledger'
import { countdown, nextDraw } from '../../utils/results'
import LottoBall from '../lotto/LottoBall.vue'
defineProps<{favorites:StoredLottery[]}>()
defineEmits<{ favorites:[],review:[start:string,filter:string],desk:[game:'lotto'|'pension'],book:[], generate: [], scan: [], register:[item:StoredLottery] }>()
const layout=useLocalStorage('lotto-random:home:v1',homeSettings(null),homeSettings)
const visible=computed(()=>simple.value?(['draws','actions','desk','mine'] as const):layout.value.order.filter(k=>!layout.value.hidden.includes(k)))
const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 1000)
onUnmounted(() => clearInterval(timer))
const draws = computed(() => (['lotto', 'pension'] as const).map(game => ({
  game, draw: histories[game].draws.at(-1)!, next: nextDraw(game, now.value),
  label: game === 'lotto' ? '로또' : '연금복권',
})))
const next = computed(() => [...draws.value].sort((a,b) => a.next.time - b.next.time)[0]!)
const today = computed(() => dayKST(now.value))
import {assessDraw,type Purchase} from '../../utils/ledger'
function impact(p:Purchase,raw:string){
  try{
    const r=assessDraw(p,JSON.parse(raw))
    return (r.rank===null?'미정':r.rank===8?'보너스':r.rank?r.rank+'등':'미당첨')+' '+(r.prize===null?'금액 미정':money(r.prize))
  }catch{return '비교 불가'}
}
function calendarText(d:number){
  const date=day(d),eventsOnDay=events.value.map.get(date)
  const weekday=new Date(date).getUTCDay()
  return date+(weekday===4?' 연금 추첨':weekday===6?' 로또 추첨':'')+' 구매 '+(eventsOnDay?.bought.length??0)+'게임 당첨 '+(eventsOnDay?.won.length??0)+'게임 수령 '+(paid.value.get(date)??0)+'건'
}
const paid=computed(()=>{
 const days=new Map<string,number>()
 for(const p of results.value)for(const m of p.payments??[])days.set(m.day,(days.get(m.day)??0)+1)
 return days
})
import {totals} from '../../utils/ledger'
const filter=useLocalStorage<'all'|'lotto'|'pension'>('lotto-random:home-filter','all',v=>v==='lotto'||v==='pension'?v:'all')
const pendingCount=computed(()=>results.value.filter(p=>p.rank===null).length)
const mine=computed(()=>totals(results.value.filter(p=>p.date.startsWith(today.value.slice(0,7))&&(filter.value==='all'||p.game===filter.value))))
const selected = ref(today.value)
const month = computed(() => selected.value.slice(0,7))
const first = computed(() => new Date(month.value + '-01T00:00:00Z'))
const day = (d: number) => month.value + '-' + String(d).padStart(2,'0')
const days = computed(() => new Date(Date.UTC(first.value.getUTCFullYear(), first.value.getUTCMonth()+1,0)).getUTCDate())
const budget = computed(() => budgets.value[month.value] ?? 0)
const edit = ref(false)
const amount = ref(0)
const error = ref('')
function shift(by: number) {
  const date = new Date(first.value)
  date.setUTCMonth(date.getUTCMonth() + by)
  selected.value = date.toISOString().slice(0,10)
  edit.value = false
  error.value = ''
}
function save() {
  try {
    const next = { ...budgets.value }
    if (amount.value === 0) delete next[month.value]
    else next[month.value] = amount.value
    commit(entries.value, next)
    edit.value = false
    error.value = ''
  } catch (e) { error.value = (e as Error).message }
}
const money = (v: number) => v.toLocaleString('ko-KR') + '원'
const events = computed(() => {
  const map = new Map<string, { bought: string[], won: string[] }>()
  function date(key: string) {
    if (!map.has(key)) map.set(key, { bought: [], won: [] })
    return map.get(key)!
  }
  let spent = 0
  for (const p of results.value) {
    const wonOn=p.rank?histories[p.game].draws[p.round-1]?.date:undefined
    if(!p.date.startsWith(month.value)&&!wonOn?.startsWith(month.value))continue
    const title = (p.game === 'lotto' ? '로또 ' : '연금 ') + p.round + '회 · ' + formatCode(p.game,p.code)
    date(p.date).bought.push(title + ' · ' + money(p.cost))
    if (p.date.startsWith(month.value)) spent += p.cost
    if (p.rank) date(histories[p.game].draws[p.round-1]!.date).won.push(title + ' · ' + (p.rank === 8 ? '보너스' : p.rank+'등'))
  }
  return { map, spent }
})
const details = computed(() => events.value.map.get(selected.value))
</script>
<template>
  <div class="dashboard space-y-4 text-slate-900 tabular-nums dark:text-slate-50">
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
    <SmartWeek :today="today" @review="(start,filter)=>$emit('review',start,filter)">
    <div class="quick25" v-if="weekly.smart">
      <button @click="$emit('scan')"><ScanLine/>용지 등록</button>
      <button @click="jump='구매 계획';$emit('book')"><NotebookPen/>구매 계획</button>
      <button @click="jump='당첨금 수령';$emit('book')"><Wallet/>당첨금 수령</button>
      <button @click="$emit('favorites')"><Bookmark/>보관함</button>
    </div>
    </SmartWeek>
    <div v-if="saved.lists.length" class="paper24"><b>내 목록</b>
      <div v-for="(r,i) in saved.lists" :key="r.name" class="flex gap-2">
        <button class="row25" @click="preset=i;jump='용지';$emit('book')">{{r.name}}</button>
        <button class="secondary-button" @click="patch({lists:saved.lists.filter((_,j)=>i!==j)})">해제</button>
      </div></div>
    <template v-for="key in visible.filter(k=>k!=='actions'||weekly.pause<=today)" :key="key">
      <section v-if="key==='draws'" class="ticket overflow-hidden rounded-3xl bg-white ring-1 ring-emerald-900/10 dark:bg-slate-800 dark:ring-white/10">
        <div :style="{background:'linear-gradient(110deg,#102844 18%,'+colors[accent].color+')'}" class="flex items-center justify-between bg-linear-to-r from-emerald-950 via-emerald-900 to-teal-700 px-5 py-4 text-white dark:from-slate-950 dark:to-teal-900">
          <div><p class="mb-1 text-xs font-semibold text-emerald-200">{{today.replaceAll('-','.')}} · 한국 시간</p><h1 class="text-xl font-black">최근 당첨번호</h1></div>
          <div class="text-right"><strong class="block text-xl font-black">{{pendingCount}}장</strong><span class="text-xs text-emerald-100">추첨 대기</span></div>
        </div>
        <div class="px-4 sm:px-6">
          <article v-for="{ draw, game, label, next: upcoming } in draws" :key="game" class="border-b border-slate-200 py-4 last:border-0 dark:border-slate-700">
            <div class="mb-3 flex items-center justify-between gap-1">
              <h2 class="font-black">{{ label }} <span :class="game === 'lotto' ? 'text-emerald-700 dark:text-emerald-300' : 'text-violet-700 dark:text-violet-300'">{{ draw.round }}회</span></h2>
              <a :href="histories[game].source" target="_blank" rel="noopener" class="text-xs font-semibold text-slate-500 dark:text-slate-300">{{ draw.date }} ↗</a>
            </div>
            <div v-if="'numbers' in draw" class="flex items-center justify-between">
              <LottoBall v-for="n in draw.numbers" :key="n" :number="n" /><span aria-label="보너스">+</span><LottoBall :number="draw.bonus" />
            </div>
            <template v-else>
              <div class="grid grid-cols-7 gap-1 text-center font-black">
                <strong class="rounded-xl bg-violet-700 py-2 text-white">{{ draw.group }}조</strong>
                <span v-for="(digit,i) in draw.number" :key="i" class="grid place-items-center rounded-xl bg-violet-50 text-xl text-violet-950 dark:bg-violet-950 dark:text-violet-100">{{ digit }}</span>
              </div>
              <p class="mt-2 text-right text-xs">보너스 <b class="ml-1 tracking-widest">{{ draw.bonus }}</b></p>
            </template>
            <p v-if="upcoming.round > draw.round + 1" class="mt-2 text-xs">{{ draw.round+1 }}회 결과 반영 대기 중</p>
          </article>
        </div>
        <div :style="{'--ticket':colors[accent].color}" class="countdown flex flex-wrap items-center justify-between gap-1 border-t-2 border-dashed border-emerald-900/20 bg-emerald-50 px-5 py-4 text-sm font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          <span class="flex items-center gap-1"><Clock3 :size="16" /> {{ next.label }} {{ next.next.round }}회까지</span>
          <strong class="text-lg">{{ countdown(next.next.time-now) }}</strong>
        </div>
      </section>
      <div v-else-if="key==='actions'" class="grid grid-cols-2 gap-3">
        <button :style="{background:colors[accent].color,color:'white'}" class="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-700 font-bold text-white shadow-md shadow-emerald-900/10 dark:bg-emerald-300 dark:text-emerald-950" @click="$emit('generate')"><Dices :size="20" />번호 생성</button>
        <button class="secondary-button justify-center rounded-2xl text-base" @click="$emit('scan')"><ScanLine :size="20" />QR · 사진 등록</button>
      </div>
      <section v-else-if="key==='mine'" class="rounded-3xl bg-white p-5 dark:bg-slate-800">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-black">{{Number(today.slice(5,7))}}월 내 복권</h2>
          <button class="min-h-11 text-sm font-bold text-teal-800 dark:text-teal-200" @click="$emit('book')">구매 내역 열기 ›</button>
        </div>
        <div class="my-3 grid grid-cols-3 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
          <button v-for="(name,id) in {all:'전체',lotto:'로또',pension:'연금복권'}" :key="id" class="min-h-10 rounded-lg text-sm font-bold" :style="filter===id?{background:colors[accent].color,color:'white'}:{}" :aria-pressed="filter===id" @click="filter=id">{{name}}</button>
        </div>
        <p class="text-xs">구매 {{mine.count}}장 · 추첨 대기 {{mine.pending}}장</p>
        <strong class="mt-1 block break-all text-3xl tracking-tight">{{money(mine.cost)}}</strong>
        <div v-if="filter==='all'&&budgets[today.slice(0,7)]" class="mt-3 text-xs">
          <progress class="w-full" :style="{accentColor:colors[accent].color}" :max="budgets[today.slice(0,7)]" :value="mine.cost" aria-label="이번 달 지출"/>월 예산 {{money(budgets[today.slice(0,7)]!)}}
        </div>
        <p class="mt-4 border-t border-slate-400/25 pt-3 text-sm">당첨 {{mine.wins}}장 · 확인된 세전 당첨금 {{money(mine.prize)}}</p>
      </section>
      <RoundDesk v-else-if="key==='desk'" :now="now" @open="$emit('desk',$event)"/>
      <FavoriteChecklist v-else-if="key==='check'" :now="now" :favorites="favorites" @register="$emit('register',$event)" />
      <RoundDetail v-else-if="key==='rounds'" class="!mt-0"/>
      <StoreMap v-else-if="key==='stores'" class="!mt-0"/>
      <PrizeCalculator v-else-if="key==='tax'" class="!mt-0"/>
    <section v-else class="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-700 dark:bg-slate-800">
      <div class="flex items-center justify-between">
        <h2 class="flex items-center gap-2 text-lg font-black"><CalendarDays :size="20"/>{{ month.replace('-', '년 ') }}월</h2>
        <div class="flex"><button class="icon-button" aria-label="이전 달" @click="shift(-1)"><ChevronLeft /></button><button class="icon-button" aria-label="다음 달" @click="shift(1)"><ChevronRight /></button></div>
      </div>
      <p v-if="damaged" role="alert">기록을 읽지 못했어요. 내 복권에서 복원해 주세요.</p>
      <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p><span class="block text-xs font-bold text-slate-500 dark:text-slate-300">월 구매액</span><strong class="text-2xl font-black">{{ money(events.spent) }}</strong></p>
        <button class="secondary-button" @click="amount = budget; edit = !edit">{{ edit ? '취소' : budget ? '예산 ' + money(budget) + ' · 수정' : '예산 설정' }}</button>
      </div>
      <form v-if="edit" class="mt-3" @submit.prevent="save">
        <label class="text-sm">월 예산(원) · 0 입력 시 해제<input v-model.number="amount" class="my-2 min-h-11 w-full rounded-xl border px-3" type="number" min="0" max="100000000" required /></label>
        <button class="secondary-button">예산 저장</button><p role="alert">{{ error }}</p>
      </form>
      <template v-if="budget">
        <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-600"><div class="h-full" :class="events.spent > budget ? 'bg-rose-500' : 'bg-emerald-500'" :style="{width: Math.min(100,100*events.spent/budget)+'%'}"></div></div>
        <p role="status" class="mt-2 text-sm font-semibold" :class="{'text-rose-600 dark:text-rose-300':events.spent>budget}">{{ events.spent>budget?'월 예산 경고 · ':'' }}{{ money(Math.abs(budget-events.spent)) }} {{ events.spent > budget ? '초과' : '남음' }}</p>
      </template>
      <div class="mt-4 grid grid-cols-7 border-t border-slate-200 pt-3 text-center text-sm dark:border-slate-700">
        <small v-for="d in '일월화수목금토'" :key="d" class="pb-2">{{ d }}</small>
        <button v-for="d in days" :key="d" :aria-label="calendarText(d)" class="grid min-h-11 place-content-center rounded-xl font-semibold" :style="d===1 ? {gridColumnStart:first.getUTCDay()+1} : {}"
          :class="selected === day(d) ? 'bg-emerald-900 text-white' : today === day(d) ? 'ring-1 ring-emerald-500' : ''" :aria-pressed="selected === day(d)" @click="selected=day(d)">
          {{ d }}<span class="flex h-2 justify-center gap-1"><i v-if="events.map.get(day(d))?.bought.length" aria-label="구매" class="dot bg-emerald-400"></i><i v-if="events.map.get(day(d))?.won.length" aria-label="당첨" class="dot bg-amber-400"></i></span>
        </button>
      </div>
      <div class="mt-3 flex items-center gap-2 text-xs"><i class="dot bg-emerald-400"></i>구매일<i class="dot ml-2 bg-amber-400"></i>당첨 추첨일<button class="ml-auto p-2 font-bold" @click="edit=false; selected=today">오늘</button></div>
      <div class="mt-2 space-y-1 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-900">
        <strong>{{ selected }}</strong>
        <p v-if="!details">등록한 구매와 당첨 내역이 없어요.</p>
        <p v-for="(line,i) in details?.bought" :key="'b'+i">구매 · {{ line }}</p>
        <p v-for="(line,i) in details?.won" :key="'w'+i">당첨 · {{ line }}</p>
      </div>
    </section>
    </template>
    <HomeEditor v-if="!simple" v-model="layout"/>
    <p v-if="syncStatus" class="text-center text-xs text-slate-500 dark:text-slate-300">{{ syncStatus }}</p>
  </div>
</template>
<style scoped>
@media(min-width: 800px){.dashboard{columns:2;column-gap:1.25rem}.dashboard > *{break-inside:avoid}}
.countdown {background:color-mix(in srgb,var(--ticket) 9%,white);color:color-mix(in srgb,var(--ticket) 75%,black)}
:is(.dark .ticket) .countdown {background:color-mix(in srgb,var(--ticket) 36%,#0b1220);color:white}
.ticket { box-shadow: 0 10px 30px #0c463111; mask: radial-gradient(circle at 0 calc(100% - 61px), transparent 8px, black 9px) left / 51% 100% no-repeat, radial-gradient(circle at 100% calc(100% - 61px), transparent 8px, black 9px) right / 51% 100% no-repeat; }
.ticket :deep(.lotto-ball) { width: clamp(23px,9.5vw,48px); height:auto; aspect-ratio:1; font-size:clamp(11px,3.6vw,18px); }

.dot { width:6px; height:6px; border-radius:100%; }
</style>
