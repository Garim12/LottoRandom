<script setup lang="ts">
import {forecast} from '../../utils/analysis'
import {dayKST} from '../../utils/ledger'
import {budgets} from '../../book'
import {computed,ref,onUnmounted} from 'vue'
import {spending} from '../../utils/replay'
import type {Purchase} from '../../utils/ledger'
const props=defineProps<{rows:Purchase[]}>()
const today=ref(dayKST())
const timer=setInterval(()=>today.value=dayKST(),60000)
onUnmounted(()=>clearInterval(timer))
const limit=computed(()=>budgets.value[today.value.slice(0,7)]??0)
const outlook=computed(()=>forecast(props.rows,today.value,limit.value))
const annual=ref(false)
const groups=computed(()=>spending(props.rows,annual.value))
const max=computed(()=>Math.max(1,...groups.value.map(g=>g.lotto+g.pension)))
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
</script>
<template>
  <section v-if="rows.length||limit" class="space-y-3 rounded-3xl p-4 text-sm">
    <h2 class="font-black">복권별 지출 분석</h2>
    <div class="space-y-2 rounded-2xl bg-slate-100 dark:bg-slate-900 p-4">
      <p class="text-xs text-slate-600 dark:text-slate-300">{{today.slice(0,7)}} · 월말 예상 지출</p>
      <b class="text-2xl tabular-nums">{{money(outlook.estimate)}}</b>
      <p>현재 {{money(outlook.spent)}} · 예산 {{limit?money(limit):'미설정'}}</p>
      <template v-if="outlook.balance!==null">
        <div class="relative h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <i class="absolute h-full bg-emerald-200 dark:bg-emerald-800" :style="{width:Math.min(100,outlook.estimate/limit*100)+'%'}"></i>
          <i class="absolute h-full bg-emerald-600" :style="{width:Math.min(100,outlook.spent/limit*100)+'%'}"></i>
        </div>
        <b class="block" :class="outlook.balance<0?'text-amber-700 dark:text-amber-300':'text-slate-600 dark:text-slate-300'">{{outlook.balance<0?'예산 초과 예상':'남을 예산'}} {{money(Math.abs(outlook.balance))}}</b>
      </template>
      <p class="text-xs leading-5 text-slate-600 dark:text-slate-300">오늘까지의 하루 평균 지출에 이번 달 일수를 곱했어요. 월초나 구매가 드문 달에는 차이가 클 수 있어요.</p>
    </div>
    <div class="grid grid-cols-2 gap-1"><button v-for="(label,i) in ['월별 지출','연간 지출']" :key="label" class="selector-mode" :class="{'selector-mode-active':annual===!!i}" :aria-pressed="annual===!!i" @click="annual=!!i">{{label}}</button></div>
    <p class="text-xs">전체 구매일 기준 · 추첨 대기 포함 · 지출이 가장 큰 기간이 막대의 최대 길이예요.</p>
    <div class="max-h-72 overflow-auto">
      <article v-for="r in groups" :key="r.label" class="py-2 tabular-nums">
        <div class="flex justify-between font-bold"><span>{{r.label}}</span>{{money(r.lotto+r.pension)}}</div>
        <div class="my-2 flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><i class="bg-teal-500" :style="{width:r.lotto/max*100+'%'}"></i><i class="bg-violet-500" :style="{width:r.pension/max*100+'%'}"></i></div>
        <div class="flex flex-wrap justify-between text-xs"><span class="text-teal-800 dark:text-teal-300">로또 {{money(r.lotto)}}</span><span class="text-violet-800 dark:text-violet-300">연금 {{money(r.pension)}}</span></div>
      </article>
    </div>
  </section>
</template>
