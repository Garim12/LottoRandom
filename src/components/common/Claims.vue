<script setup lang="ts">
import ClaimCalendar from './ClaimCalendar.vue'
import {computed,onUnmounted,ref} from 'vue'
import { BellRing } from 'lucide-vue-next'
import { commit,entries } from '../../book'
import { dayKST,formatCode,type Checked } from '../../utils/ledger'
import { reminder } from '../../utils/performance'
import { histories } from '../../utils/histories'
import { native } from '../../sync'
const props=defineProps<{rows:Checked[]}>()
const today=ref(dayKST())
const timer=setInterval(()=>{today.value=dayKST()},60000)
onUnmounted(()=>clearInterval(timer))
const paid=ref(false), limit=ref(8),error=ref('')
const all=computed(()=>props.rows.filter(p=>p.rank).map(p=>({p,due:reminder(p,today.value)})))
const urgent=computed(()=>all.value.filter(r=>r.due && r.due.days>=0 && r.due.days<=30).length)
const list=computed(()=>all.value.filter(r=>!!r.p.claimed===paid.value).sort((a,b)=>{
  const order=(v:number)=>v<0?1000000-v:v
  return order(a.due?.days??0)-order(b.due?.days??0)
}))
function update(p:Checked,change:{claimed?:boolean,claimBy?:string}) {
  try {
    const min=histories[p.game].draws[p.round-1]!.date
    if(change.claimBy && change.claimBy<min) throw Error('추첨일 이후 날짜를 입력하세요.')
    commit(entries.value.map(row=>row.id===p.id?{...row,...change}:row))
    error.value=''
  } catch(e) {error.value=(e as Error).message}
}
</script>
<template>
  <details v-if="all.length" class="card">
    <summary class="cursor-pointer list-none font-extrabold">
      <BellRing class="mr-1 inline text-amber-600" :size="18"/>당첨금 수령 관리
      <span class="ml-1 rounded-lg bg-amber-100 px-2 py-1 text-xs text-amber-950">30일 이내 {{urgent}}장</span>
    </summary>
    <p class="my-3 text-xs leading-5">추첨일 1년 뒤를 임시 알림일로 표시해요. 실제 기한은 지급개시일과 은행 영업일에 따라 달라져요. 연금복권은 용지의 표시기한을 확인하고 날짜를 수정하세요. <a href="https://www.dhlottery.co.kr/guide/wnrGuide?tab=3" target="_blank" rel="noopener" class="underline">지급 안내 ↗</a></p>
    <p v-if="native" class="mb-3 text-xs">전체 메뉴의 알림에서 수령 기한 알림을 켜면 앱을 닫아도 알려드려요.</p>
    <ClaimCalendar :rows="all" :today="today"/>
    <div class="grid grid-cols-2 gap-2">
      <button v-for="(name,i) in ['미수령','수령 완료']" :key="name" class="selector-mode" :class="{'selector-mode-active':paid===!!i}" :aria-pressed="paid===!!i" @click="paid=!!i;limit=8">{{name}}</button>
    </div>
    <p role="alert" class="text-sm">{{error}}</p>
    <p v-if="!list.length" class="mt-4 text-sm">해당 기록이 없어요.</p>
    <article v-for="{p,due} in list.slice(0,limit)" :key="p.id" class="space-y-2 border-b border-slate-300/50 py-4 text-sm">
      <b>{{p.game==='lotto'?'로또':'연금'}} {{p.round}}회 · {{p.rank===8?'보너스':p.rank+'등'}}</b>
      <p>{{formatCode(p.game,p.code)}}</p>
      <template v-if="due">
        <p class="font-bold" :class="due.days<=30?'text-amber-700 dark:text-amber-300':''">
          {{due.estimated?'임시 알림일':'입력한 기한'}} {{due.date}} · {{due.days<0?'날짜 경과 · 기한 확인':due.days===0?'오늘':'D−'+due.days}}
        </p>
        <label class="block">용지에 표시된 지급기한
          <input type="date" class="max-w-full" :value="p.claimBy||''" :min="histories[p.game].draws[p.round-1]?.date" @change="update(p,{claimBy:($event.target as HTMLInputElement).value||undefined})"/>
        </label>
      </template>
      <button class="secondary-button" @click="update(p,{claimed:!p.claimed})">{{paid?'미수령으로 되돌리기':'수령 완료로 표시'}}</button>
    </article>
    <button v-if="limit<list.length" class="secondary-button" @click="limit+=20">수령 내역 더 보기</button>
  </details>
</template>
