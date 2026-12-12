<script setup lang="ts">
import {computed} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import NumberProfile from './NumberProfile.vue'
import PastWins from './PastWins.vue'
import {similarities} from '../../utils/personal'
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
      <details>
        <summary class="cursor-pointer py-2 font-bold">조합별 유사도 비교</summary>
        <p class="mb-2">{{game==='lotto'?'공통 번호':'같은 자리의 숫자'}}를 6개 기준으로 비교해요.</p>
        <div v-for="p in similarities(game,codes)" :key="p.i+'-'+p.j" class="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 border-t border-slate-300/40 py-2">
          <b>{{p.i}}번 ↔ {{p.j}}번</b>
          <div>{{p.common||'없음'}} {{game==='pension'&&p.sameGroup?'· 같은 조':''}}
            <div class="mt-1 h-1 rounded bg-slate-200 dark:bg-slate-600"><div class="h-1 rounded bg-teal-500" :style="{width:p.count/6*100+'%'}"></div></div></div>
          <strong class="text-right">{{Math.round(p.count/6*100)}}%</strong>
        </div>
      </details>
    </template>
    <NumberProfile :game="game" :codes="codes"/>
    <PastWins :game="game" :codes="codes" :key="codes.join('-')"/>
    <p>조합 구성만 보여줘요. 당첨 확률을 예측하지 않아요.</p>
  </div>
</template>
