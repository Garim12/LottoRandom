<script lang="ts">
// Typed budgets by month. Kept outside the component so they are still there after leaving the screen.
const drafts = ref<Record<string,number>>({})
</script>
<script setup lang="ts">
import {computed,ref} from 'vue'
import {CalendarDays,ChevronLeft,ChevronRight} from 'lucide-vue-next'
import {budgets,commit,damaged,entries,results} from '../../book'
import {histories} from '../../utils/histories'
import {formatCode} from '../../utils/ledger'
import {money} from '../../utils/week'
const props=defineProps<{today:string}>()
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
const selected = ref(props.today)
const month = computed(() => selected.value.slice(0,7))
const first = computed(() => new Date(month.value + '-01T00:00:00Z'))
const day = (d: number) => month.value + '-' + String(d).padStart(2,'0')
const days = computed(() => new Date(Date.UTC(first.value.getUTCFullYear(), first.value.getUTCMonth()+1,0)).getUTCDate())
const budget = computed(() => budgets.value[month.value] ?? 0)
const error = ref('')
function shift(by: number) {
  const date = new Date(first.value)
  date.setUTCMonth(date.getUTCMonth() + by)
  selected.value = date.toISOString().slice(0,10)
  error.value = ''
}
const editing = computed(() => month.value in drafts.value)
function edit() {
  if (editing.value) delete drafts.value[month.value]
  else drafts.value[month.value] = budget.value
}
function save() {
  try {
    const next = { ...budgets.value }
    const amount = drafts.value[month.value]!
    if (amount === 0) delete next[month.value]
    else next[month.value] = amount
    commit(entries.value, next)
    delete drafts.value[month.value]
    error.value = ''
  } catch (e) { error.value = (e as Error).message }
}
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
<section class="card">
  <div class="flex items-center justify-between">
    <h2 class="flex items-center gap-2 text-lg font-black"><CalendarDays :size="20"/>{{ month.replace('-', '년 ') }}월</h2>
    <div class="flex"><button class="icon-button" aria-label="이전 달" @click="shift(-1)"><ChevronLeft /></button><button class="icon-button" aria-label="다음 달" @click="shift(1)"><ChevronRight /></button></div>
  </div>
  <p v-if="damaged" role="alert">기록을 읽지 못했어요. 내 복권에서 복원해 주세요.</p>
  <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
    <p><span class="block text-xs font-bold text-slate-500 dark:text-slate-300">월 구매액</span><strong class="text-2xl font-black">{{ money(events.spent) }}</strong></p>
    <button class="secondary-button" @click="edit">{{ editing ? '취소' : budget ? '예산 ' + money(budget) + ' · 수정' : '예산 설정' }}</button>
  </div>
  <form v-if="editing" class="mt-3" @submit.prevent="save">
    <label class="text-sm">월 예산(원) · 0 입력 시 해제<input v-model.number="drafts[month]" class="my-2 min-h-11 w-full rounded-xl border px-3" type="number" min="0" max="100000000" required /></label>
    <button class="secondary-button">예산 저장</button><p role="alert">{{ error }}</p>
  </form>
  <template v-if="budget">
    <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-600"><div class="h-full" :class="events.spent > budget ? 'bg-rose-500' : 'bg-emerald-500'" :style="{width: Math.min(100,100*events.spent/budget)+'%'}"></div></div>
    <p role="status" class="mt-2 text-sm font-semibold" :class="{'text-rose-600 dark:text-rose-300':events.spent>budget}">{{ events.spent>budget?'월 예산 경고 · ':'' }}{{ money(Math.abs(budget-events.spent)) }} {{ events.spent > budget ? '초과' : '남음' }}</p>
  </template>
  <div class="mt-4 grid grid-cols-7 border-t border-slate-200 pt-3 text-center text-sm dark:border-slate-700">
    <small v-for="d in '일월화수목금토'" :key="d" class="pb-2">{{ d }}</small>
    <button v-for="d in days" :key="d" :aria-label="calendarText(d)" class="grid min-h-11 place-content-center rounded-xl font-semibold" :style="d===1 ? {gridColumnStart:first.getUTCDay()+1} : {}"
      :class="selected === day(d) ? 'bg-emerald-600 text-white' : today === day(d) ? 'ring-1 ring-emerald-500' : ''" :aria-pressed="selected === day(d)" @click="selected=day(d)">
      {{ d }}<span class="flex h-2 justify-center gap-1"><i v-if="events.map.get(day(d))?.bought.length" aria-label="구매" class="dot bg-emerald-400"></i><i v-if="events.map.get(day(d))?.won.length" aria-label="당첨" class="dot bg-amber-400"></i></span>
    </button>
  </div>
  <div class="mt-3 flex items-center gap-2 text-xs"><i class="dot bg-emerald-400"></i>구매일<i class="dot ml-2 bg-amber-400"></i>당첨 추첨일<button class="ml-auto p-2 font-bold" @click="selected=today">오늘</button></div>
  <div class="mt-2 space-y-1 rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-900">
    <strong>{{ selected }}</strong>
    <p v-if="!details">등록한 구매와 당첨 내역이 없어요.</p>
    <p v-for="(line,i) in details?.bought" :key="'b'+i">구매 · {{ line }}</p>
    <p v-for="(line,i) in details?.won" :key="'w'+i">당첨 · {{ line }}</p>
  </div>
</section>
</template>
<style scoped>
.dot { width:6px; height:6px; border-radius:100%; }
</style>
