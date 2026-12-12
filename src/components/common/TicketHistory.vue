<script setup lang="ts">
import { computed,ref } from 'vue'
import { ticketHistory } from '../../utils/insights'
import type { Checked } from '../../utils/ledger'
const props=defineProps<{item:Checked,rows:Checked[]}>()
const shown=ref(false), limit=ref(5)
const info=computed(()=>ticketHistory(props.item,props.rows))
const money=(v:number)=>v.toLocaleString('ko-KR')+'원'
</script>
<template>
  <details @toggle="shown=($event.target as HTMLDetailsElement).open">
    <summary class="cursor-pointer py-2 font-bold">당첨 상세 · 같은 번호 구매 이력</summary>
    <div v-if="shown" class="space-y-2 rounded-xl bg-slate-50 p-3 leading-5 dark:bg-slate-900">
      <p v-if="info.date">{{info.date}} 추첨<br/><b>{{info.winning}}</b></p>
      <p class="font-bold text-emerald-700 dark:text-emerald-300">{{info.reason}}</p>
      <p v-if="info.estimate">예상 세후 {{ money(info.estimate.net) }}<span v-if="info.estimate.months>1"> · 월 {{money(info.estimate.monthly)}} × {{info.estimate.months}}개월</span></p>
      <p class="border-t border-slate-300 pt-2">같은 번호 구매 {{info.summary.count}}장 · 당첨 {{info.summary.wins}}장<br/>세전 당첨 {{money(info.summary.prize)}} · 지출 {{money(info.summary.cost)}}</p>
      <p v-for="row in info.bought.slice(0,limit)" :key="row.id" :class="{'font-bold':row.id===item.id}">
        {{ row.round }}회 · {{row.date}} · {{row.rank===null?'대기':row.rank===8?'보너스':row.rank?row.rank+'등':'미당첨'}}
        {{ row.prize===null && row.rank?'금액 미확인':row.prize?money(row.prize):'' }}
      </p>
      <button v-if="info.bought.length>limit" class="secondary-button" @click="limit+=20">이전 구매 더 보기</button>
    </div>
  </details>
</template>
