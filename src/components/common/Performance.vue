<script setup lang="ts">
import { computed,ref } from 'vue'
import { results } from '../../book'
import type { LotteryTab } from '../../types/lottery'
import { performance } from '../../utils/performance'
const props=defineProps<{game:LotteryTab}>()
const metric=ref<'rate'|'recovery'|'profit'>('rate')
const month=ref('')
const tickets=computed(()=>results.value.filter(p=>p.game===props.game))
const periods=computed(()=>[...new Set(tickets.value.map(p=>p.date.slice(0,7)))].sort().reverse())
const data=computed(()=>performance(tickets.value.filter(p=>!month.value || p.date.startsWith(month.value)))
  .map(s=>({...s,value:s[metric.value]}))
  .sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)))
const ceiling=computed(()=>Math.max(metric.value==='profit'?1:100,...data.value.map(s=>Math.abs(s.value??0))))
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
</script>
<template>
  <section class="mb-5 space-y-4 rounded-3xl bg-white p-5 text-slate-900 tabular-nums dark:bg-slate-800 dark:text-white">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-black">내 구매 전략 비교</h2>
      <select v-model="month" aria-label="전략별 구매월" class="min-h-11 rounded-xl border px-2 text-sm dark:bg-slate-900">
        <option value="">전체 구매월</option><option v-for="m in periods" :key="m">{{m}}</option>
      </select>
    </div>
    <div class="grid grid-cols-3 gap-1">
      <button v-for="(label,k) in {rate:'당첨률',recovery:'회수율',profit:'순손익'}" :key="k" class="selector-mode" :aria-pressed="metric===k" :class="{'selector-mode-active':metric===k}" @click="metric=k">{{ label }}</button>
    </div>
    <p v-if="!data.length" class="text-sm">내 복권에 구매한 번호와 AI 커스텀 등 선택 방법을 기록하면 비교할 수 있어요.</p>
    <div v-for="s in data" :key="s.id" class="space-y-1 text-xs">
      <div class="flex flex-wrap justify-between gap-1 text-sm font-bold"><span>{{s.name}}</span>
        <span>{{s.value===null?(s.count?'금액 미확인':'결과 대기'):metric==='profit'?money(s.value):s.value.toFixed(1)+'%'}}</span>
      </div>
      <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-600"><div v-if="s.value!==null" class="h-full rounded-full" :class="s.value<0?'bg-rose-500':'bg-emerald-500'" :style="{width:Math.abs(s.value)/ceiling*100+'%'}"></div></div>
      <p>추첨 {{s.count}}장 · 당첨 {{s.wins}}장 · 대기 {{s.pending}}장</p>
      <p v-if="s.count">구매 {{money(s.cost)}} · 세전 당첨 {{s.unknown?'금액 미확인':money(s.prize)}}</p>
    </div>
    <p class="text-xs leading-5">입력한 구매 기록 중 추첨이 끝난 건만 계산해요. 회수율은 세전 당첨금을 구매액으로 나눈 값이에요. 연금은 총 지급액 기준이며 결과가 적으면 비율이 크게 달라질 수 있어요.</p>
  </section>
</template>
