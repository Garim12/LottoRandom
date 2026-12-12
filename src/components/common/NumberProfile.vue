<script setup lang="ts">
import {computed} from 'vue'
import {profile} from '../../utils/analysis'
import {formatCode} from '../../utils/ledger'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab,codes:string[]}>()
const rows=computed(()=>props.codes.map(code=>({code,...profile(props.game,code)})))
const labels=computed(()=>props.game==='lotto'?['1~9','10~18','19~27','28~36','37~45']:['0~1','2~3','4~5','6~7','8~9'])
</script>
<template>
  <details>
    <summary class="cursor-pointer py-2 text-sm font-bold">조합별 번호 분석</summary>
    <p class="my-2">숫자 6개의 구간별 개수예요. 연금복권은 조를 제외해요.</p>
    <section v-for="(r,i) in rows" :key="i" class="my-2 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
      <b class="text-sm">{{i+1}}번 · {{formatCode(game,r.code)}}</b>
      <div class="grid grid-cols-5 gap-1 text-center tabular-nums" :aria-label="'구간별 숫자 개수 '+r.bins.join(', ')">
        <div v-for="(n,j) in r.bins" :key="j">
          <div class="flex h-16 flex-col justify-end"><b>{{n}}</b><i class="mx-auto block w-2/3 rounded-t bg-teal-500" :style="{height:n*8+'px'}"></i></div>
          <div class="border-t pt-1">{{labels[j]}}</div>
        </div>
      </div>
      <p>합계 {{r.sum}} · 홀수 {{r.odd}} / 짝수 {{6-r.odd}} · 끝자리 {{r.distinct}}종</p>
      <b v-if="r.flags.length" class="block text-amber-800 dark:text-amber-300">{{r.flags.join(' · ')}}</b>
    </section>
  </details>
</template>
