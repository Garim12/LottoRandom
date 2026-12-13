<script setup lang="ts">
import {computed,ref} from 'vue'
import {histories} from '../../utils/histories'
import {occurrences} from '../../utils/studio'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab}>()
const position=ref(5),windowSize=ref(100),gap=ref(false)
const draws=computed(()=>histories[props.game].draws.slice(-windowSize.value))
const values=computed(()=>occurrences(draws.value,position.value).map(r=>({...r,value:gap.value?r.gap:r.count})))
const heat=ref(true)
const maximum=computed(()=>Math.max(...values.value.map(r=>r.value)))
const shades=['#e4f1f4','#9edde0','#57c2be','#087c79','#094d57']
const peak=computed(()=>Math.max(1,maximum.value))
</script>
<template>
  <section class="mb-5 space-y-3 rounded-3xl bg-white p-4 text-sm text-slate-900 dark:bg-slate-800 dark:text-white">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-black">번호별 출현 기록</h2>
      <select v-model="windowSize" aria-label="출현 분석 기간" class="min-h-11 rounded-xl border px-2 dark:bg-slate-900">
        <option v-for="n in [10,30,50,100,0]" :key="n" :value="n">{{n?'최근 '+n+'회':'전체 회차'}}</option>
      </select>
    </div>
    <select v-if="game==='pension'" v-model="position" aria-label="연금복권 분석 자리" class="min-h-11 w-full rounded-xl border px-3 dark:bg-slate-900">
      <option v-for="(name,i) in ['십만 자리','만 자리','천 자리','백 자리','십 자리','일 자리','조']" :key="i" :value="i">{{name}}</option>
    </select>
    <div class="grid grid-cols-2 gap-2"><button v-for="(name,i) in ['출현 횟수','연속 미출현']" :key="name" class="selector-mode" :aria-pressed="gap===!!i" :class="{'selector-mode-active':gap===!!i}" @click="gap=!!i">{{name}}</button></div>
    <label class="flex min-h-11 items-center gap-2"><input type="checkbox" v-model="heat" class="size-5"/>히트맵
      <span v-if="heat" class="ml-auto flex items-center gap-1 text-xs">0회 <i v-for="c in shades" :key="c" class="size-4 rounded" :style="{background:c}"/> {{maximum}}회</span>
    </label>
    <p class="text-xs">{{draws[0]?.round}}~{{draws.at(-1)?.round}}회 · 보너스 제외 · {{gap?'최근 회차부터 세며 +는 기간 내 미출현':'가장 많이 나온 번호 기준'}}</p>
    <div class="grid grid-cols-5 gap-1.5 tabular-nums sm:grid-cols-10">
      <div v-for="v in values" :key="v.number" :style="heat?{background:shades[Math.round(v.value/peak*4)],color:v.value/peak>=0.625?'#fff':'#102844'}:{}" class="rounded-lg bg-slate-50 p-1.5 text-center dark:bg-slate-900">
        <b class="block text-base">{{v.number}}</b>
        <div v-if="!heat" class="my-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700"><div :class="gap?'bg-amber-500':'bg-emerald-600'" class="h-full rounded-full" :style="{width:v.value/peak*100+'%'}"></div></div>
        <span class="text-[11px]">{{v.value}}{{gap&&!v.count?'+':''}}회</span>
      </div>
    </div>
    <p class="text-xs">과거 빈도와 미출현 기간은 다음 추첨 확률을 바꾸지 않아요.</p>
  </section>
</template>
