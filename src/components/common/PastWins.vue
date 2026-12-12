<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {histories} from '../../utils/histories'
import {formatCode} from '../../utils/ledger'
import {pastWins} from '../../utils/replay'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{codes:string[],game:LotteryTab}>()
const index=ref(0),limit=ref(8),opened=ref(false)
const draws=computed(()=>histories[props.game].draws)
const wins=computed(()=>pastWins(draws.value,props.codes[index.value]!))
watch(index,()=>limit.value=8)
</script>
<template>
  <details @toggle="opened=($event.target as HTMLDetailsElement).open">
    <summary class="cursor-pointer py-2 text-sm font-bold">이 번호의 역대 당첨 이력</summary>
    <div v-if="opened" class="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
      <select v-model="index" class="min-h-11 w-full rounded-lg border px-2 dark:bg-slate-800" aria-label="역대 당첨 조회 번호">
        <option v-for="(code,i) in codes" :key="i" :value="i">{{i+1}}번 · {{formatCode(game,code)}}</option>
      </select>
      <b class="block">1~{{draws.length}}회 중 {{wins.length}}회 일치</b>
      <p>현재 번호를 과거 결과와 대조했어요. 실제 구매 기록과는 별개예요.</p>
      <div v-for="r in wins.slice(0,limit)" :key="r.round" class="flex justify-between"><span>{{r.round}}회 · {{r.date}}</span><b>{{r.rank===8?'보너스':r.rank+'등'}}</b></div>
      <button v-if="wins.length>limit" class="secondary-button" @click="limit+=20">당첨 이력 더 보기</button>
    </div>
  </details>
</template>
