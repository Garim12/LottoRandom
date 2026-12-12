<script setup lang="ts">
import {computed,ref} from 'vue'
import {spending} from '../../utils/replay'
import type {Purchase} from '../../utils/ledger'
const props=defineProps<{rows:Purchase[]}>()
const annual=ref(false)
const groups=computed(()=>spending(props.rows,annual.value))
const max=computed(()=>Math.max(1,...groups.value.map(g=>g.lotto+g.pension)))
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
</script>
<template>
  <section v-if="rows.length" class="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800">
    <h2 class="font-black">복권별 지출 분석</h2>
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
