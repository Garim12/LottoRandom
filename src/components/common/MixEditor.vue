<script setup lang="ts">
import {computed} from 'vue'
import {mixKeys,type Mix} from '../../utils/mix'
import {STRATEGIES} from '../../utils/lottoStrategies'
const mix=defineModel<Mix>()
const sum=computed(()=>Object.values(mix.value??{}).reduce((a,b)=>a+b,0))
</script>
<template>
  <section class="my-3 rounded-2xl bg-slate-100 dark:bg-slate-900 px-4 py-2 text-sm">
    <label class="flex min-h-11 items-center gap-3 font-bold"><input class="size-5" type="checkbox" :checked="!!mix" @change="mix=mix?undefined:{random:4,ml:4,gap:2}"/>내 전략 조합 편집</label>
    <template v-if="mix">
      <p class="mb-2 text-xs leading-5">각 전략의 번호별 선택 비중을 섞어요. 0은 제외하며 비율은 당첨 확률과 무관해요. 위 프리셋에 저장할 수 있어요.</p>
      <label v-for="k in mixKeys" :key="k" class="flex min-h-11 items-center gap-2 border-t border-slate-200 dark:border-slate-700 text-xs">
        <span class="w-24">{{STRATEGIES.find(s=>s.id===k)?.name.replace(/^\d+\. /,'')}}</span>
        <input type="range" min="0" max="10" class="min-w-0 flex-1" :value="mix[k]??0" @input="mix={...mix,[k]:Number(($event.target as HTMLInputElement).value)}"/>
        <b class="w-11 text-right">{{Math.round(100*(mix[k]??0)/(sum||1))}}%</b>
      </label>
      <p v-if="!sum" role="alert">전략을 하나 이상 선택하세요.</p>
    </template>
  </section>
</template>
