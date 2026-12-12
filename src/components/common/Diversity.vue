<script setup lang="ts">
import {computed} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {diversity} from '../../utils/studio'
const props=defineProps<{game:LotteryTab,codes:string[]}>()
const info=computed(()=>diversity(props.game,props.codes))
</script>
<template>
  <div v-if="codes.length" class="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
    <div class="flex justify-between font-bold"><span>조합 다양성</span><span>고유 조합 {{info.unique}} / {{codes.length}}장</span></div>
    <p>{{game==='lotto'?'서로 다른 번호':'서로 다른 숫자'}} {{info.distinct}}개 · 끝자리 {{info.ends}}종</p>
    <template v-if="codes.length>1">
      <p>두 장 사이 최대 {{game==='lotto'?'중복 번호':'같은 위치의 숫자'}} {{info.max}} / 6개</p>
      <div class="flex gap-1"><i v-for="n in 6" :key="n" class="h-2 flex-1 rounded" :class="n<=info.max?'bg-amber-500':'bg-slate-200'"></i></div>
    </template>
    <p>조합 구성만 보여줘요. 당첨 확률을 예측하지 않아요.</p>
  </div>
</template>
