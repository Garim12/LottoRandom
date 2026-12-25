<script setup lang="ts">
import {computed,ref} from 'vue'
import type {Checked} from '../../utils/ledger'
import type {reminder} from '../../utils/performance'
const props=defineProps<{rows:{p:Checked,due:ReturnType<typeof reminder>}[],today:string}>()
const dates=computed(()=>props.rows.flatMap(({p,due})=>due?[{p,...due}]:[]).sort((a,b)=>a.date.localeCompare(b.date)))
const month=ref((dates.value.find(d=>d.days>=0)?.date??dates.value.at(-1)?.date??props.today).slice(0,7))
const selected=ref('')
const first=computed(()=>new Date(month.value+'-01T00:00:00Z'))
const count=computed(()=>new Date(Date.UTC(first.value.getUTCFullYear(),first.value.getUTCMonth()+1,0)).getUTCDate())
const days=computed(()=>{
  const map=new Map<number,number>()
  for(const r of dates.value)if(r.date.startsWith(month.value)){
    const n=+r.date.slice(-2)
    map.set(n,1+(map.get(n)??0))
  }
  return map
})
const detail=computed(()=>dates.value.filter(r=>r.date.startsWith(selected.value||month.value)))
function move(n:number){
  const d=new Date(first.value)
  d.setUTCMonth(d.getUTCMonth()+n)
  if(d.getUTCFullYear()>=2000&&d.getUTCFullYear()<=9999)month.value=d.toISOString().slice(0,7)
  selected.value=''
}
</script>
<template>
  <section v-if="dates.length" class="mb-4 space-y-2 rounded-2xl bg-teal-50 p-3 text-sm text-slate-900 dark:bg-slate-900 dark:text-white">
    <b>미수령 기한 달력</b>
    <div class="flex items-center justify-between">
      <button class="size-10 text-xl" aria-label="이전 달" @click="move(-1)">‹</button>
      <b>{{month}}</b>
      <button class="size-10 text-xl" aria-label="다음 달" @click="move(1)">›</button>
    </div>
    <div class="grid grid-cols-7 gap-1 text-center text-xs">
      <b v-for="d in '일월화수목금토'" :key="d">{{d}}</b>
      <i v-for="n in first.getUTCDay()" :key="'pad'+n"/>
      <button v-for="d in count" :key="d" class="min-h-10 rounded-lg tabular-nums aria-pressed:ring-2 aria-pressed:ring-teal-500" :class="days.has(d)?'bg-emerald-600 text-white':''" :disabled="!days.has(d)" :aria-pressed="selected===month+'-'+String(d).padStart(2,'0')" @click="selected=month+'-'+String(d).padStart(2,'0')">{{d}}<small v-if="days.has(d)" class="block">{{days.get(d)}}장</small></button>
    </div>
    <button v-if="selected" class="underline" @click="selected=''">이달 전체 보기</button>
    <p v-if="!detail.length">이달에는 미수령 일정이 없어요.</p>
    <div class="max-h-44 overflow-auto">
      <p v-for="r in detail" :key="r.p.id" class="py-1 text-xs">{{r.date}} · {{r.estimated?'임시':'입력'}} · {{r.p.game==='lotto'?'로또':'연금'}} {{r.p.round}}회 · {{r.p.rank===8?'보너스':r.p.rank+'등'}}</p>
    </div>
  </section>
</template>
