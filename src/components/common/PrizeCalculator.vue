<script setup lang="ts">
import { computed,ref } from 'vue'
import { Calculator } from 'lucide-vue-next'
import { payout,pensionPayout } from '../../utils/insights'

const pension=ref(false)
const rank=ref(1)
const gross=ref('1000000000')
const money=(n:number)=>n.toLocaleString('ko-KR')+'원'
const value=computed(()=>pension.value?pensionPayout(rank.value):
  /^\d{1,13}$/.test(gross.value) && Number(gross.value)<=1e12 ? payout(Number(gross.value)) : null)
</script>
<template>
  <details class="mt-3 rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
    <summary class="cursor-pointer list-none px-4 py-4 text-sm font-bold"><Calculator :size="19" class="mr-2 inline text-emerald-600"/>당첨금 세후 계산기</summary>
    <div class="space-y-3 px-4 pb-4 text-sm">
      <div class="grid grid-cols-2 gap-2">
        <button v-for="(name,i) in ['로또 일시금','연금복권 720+']" :key="name" class="selector-mode" :aria-pressed="pension===!!i" :class="{'selector-mode-active':pension===!!i}" @click="pension=!!i">{{name}}</button>
      </div>
      <select v-if="pension" v-model="rank" class="min-h-12 w-full rounded-xl border px-3 dark:bg-slate-900" aria-label="연금복권 등수">
        <option v-for="n in 8" :key="n" :value="n">{{n===8?'보너스':n+'등'}}</option>
      </select>
      <label v-else class="block">한 게임의 세전 당첨금(원)
        <input v-model="gross" inputmode="numeric" maxlength="13" class="mt-1 min-h-12 w-full rounded-xl border px-3 text-lg font-bold" />
      </label>
      <div v-if="value" role="status" class="rounded-2xl bg-emerald-950 p-4 text-white tabular-nums">
        <p class="text-xs text-emerald-200">예상 실수령액{{ value.months>1?' · 매월':'' }}</p>
        <strong class="block break-all text-2xl">{{ money(value.monthly) }}</strong>
        <p v-if="value.months>1" class="mt-1">{{ value.months }}개월 합계 {{ money(value.net) }}</p>
        <p class="mt-3 border-t border-white/20 pt-3 text-xs">세전 {{ money(value.gross) }} · 예상 세금 {{ money(value.tax) }}</p>
      </div>
      <p v-else role="alert">0~1조 원 범위의 숫자만 입력하세요.</p>
      <p class="text-xs leading-5">한 건당 200만 원 이하는 비과세로 계산해요. 로또는 구입비 1,000원을 뺀 금액에 3억 원까지 22%, 초과분에 33%를 적용해요. 연금식은 매월 22%로 추정해요. 실제 지급액과 차이가 있을 수 있어요.</p>
      <a href="https://www.dhlottery.co.kr/guide/wnrGuide?tab=3" target="_blank" rel="noopener" class="text-xs underline">동행복권 당첨금 안내 ↗</a>
    </div>
  </details>
</template>
