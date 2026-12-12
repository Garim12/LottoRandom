<script setup lang="ts">
import {computed,ref,watch,onUnmounted} from 'vue'
import {entries,budgets} from '../../book'
import {dayKST} from '../../utils/ledger'
import {budgetLevel} from '../../utils/personal'
import {native} from '../../sync'
import {budgetEnabled} from './budget'
const month=ref(dayKST().slice(0,7))
const limit=computed(()=>budgets.value[month.value]??0)
const spent=computed(()=>entries.value.reduce((sum,p)=>sum+(p.date.startsWith(month.value)?p.cost:0),0))
const level=computed(()=>budgetEnabled.value?budgetLevel(spent.value,limit.value):0)
function check(){
  month.value=dayKST().slice(0,7)
  native?.budgetAlert?.(month.value,level.value)
}
const timer=setInterval(check,60000)
window.addEventListener('lucky-status',check)
watch([month,level],check,{immediate:true})
onUnmounted(()=>{clearInterval(timer);window.removeEventListener('lucky-status',check)})
</script>
<template>
  <aside v-if="level" role="status" class="mb-4 flex flex-wrap items-center justify-between gap-1 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
    <b>이번 달 예산 {{level}}% 도달</b>
    <span>{{spent.toLocaleString('ko-KR')}}원 / {{limit.toLocaleString('ko-KR')}}원</span>
  </aside>
</template>
