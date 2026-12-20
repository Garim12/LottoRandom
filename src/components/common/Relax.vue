<script setup lang="ts">
import {computed} from 'vue'
import {possibilities} from '../../utils/desk'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab,fixed:(number|null)[],excluded:number[],group?:number|null,bundle?:boolean}>()
const count=(fixed=props.fixed,excluded=props.excluded)=>possibilities(props.game,fixed,excluded,props.group).toLocaleString('ko-KR')
const tails=computed(()=>possibilities(props.game,props.fixed,props.excluded,props.group)===0?0:props.fixed[5]!=null?1:10-props.excluded.length)
</script>
<template>
<details class="my-3 rounded-xl border border-current p-3 text-sm leading-6">
  <summary class="cursor-pointer font-bold">조건을 하나 풀면? · 후보 {{count()}}개</summary>
  <p>고정·제외만 적용한 {{bundle?'한 세트':'한 장'}} 기준이에요. 합계·전략·기존 기록은 제외해요. 현재 설정은 유지돼요.</p>
  <p v-if="game==='pension'&&!bundle">가능한 끝자리 {{tails}}개 · 최대 {{Math.min(5,tails)}}장 분산</p>
  <template v-for="(v,i) in fixed" :key="i"><p v-if="v!==null">{{game==='lotto'?v+'번':(i+1)+'번째 자리'}} 고정 해제 → {{count(fixed.map((n,j)=>i===j?null:n))}}개</p></template>
  <p v-for="v in excluded" :key="'e'+v">{{v}} 제외 해제 → {{count(fixed,excluded.filter(n=>n!==v))}}개</p>
</details>
</template>
