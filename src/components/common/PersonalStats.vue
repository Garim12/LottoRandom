<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Checked } from '../../utils/ledger'
import { personalStats } from '../../utils/receipt'
const props = defineProps<{ rows: Checked[] }>()
const stats = computed(() => personalStats(props.rows))
const peak = computed(() => Math.max(1,...stats.value.trend.flatMap(s => [s.cost,s.prize])))
const month = ref('')
const selected = computed(() => stats.value.trend.find(s => s.month === month.value) ?? stats.value.trend.at(-1))
watch(() => props.rows, () => { month.value = '' })
const percent = (n: number | null) => n === null ? '—' : n.toLocaleString('ko-KR',{maximumFractionDigits:1}) + '%'
const money = (n: number) => n.toLocaleString('ko-KR') + '원'
</script>
<template>
  <section class="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 tabular-nums dark:border-slate-700 dark:bg-slate-800">
    <h2 class="font-black">누적 구매 성적</h2>
    <div class="grid grid-cols-2 gap-3">
      <p class="text-xs">당첨률<strong class="mt-1 block text-xl text-emerald-700 dark:text-emerald-300">{{ percent(stats.winRate) }}</strong></p>
      <p class="text-xs">구매액 대비 당첨금<strong class="mt-1 block break-all text-xl">{{ percent(stats.recovery) }}</strong></p>
    </div>
    <p class="text-xs leading-5">추첨이 끝난 {{ stats.resolved }}장 기준 · 세전 당첨금을 구매액으로 나눠요. 금액 미확인 건이 있으면 비율을 보류해요.</p>
    <div v-if="stats.ranks.length" class="flex flex-wrap gap-2">
      <span v-for="r in stats.ranks" :key="r.rank" class="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{{ r.rank===8?'보너스':r.rank+'등' }} · {{ r.count }}장</span>
    </div>
    <template v-if="selected">
      <div class="flex flex-wrap items-center gap-2 text-xs"><strong class="mr-auto">최근 구매한 6개월</strong><span class="text-emerald-700 dark:text-emerald-300">● 구매액</span><span class="text-violet-700 dark:text-violet-300">● 당첨금</span></div>
      <div class="flex gap-1">
        <button v-for="s in stats.trend" :key="s.month" class="min-w-0 flex-1 rounded-xl py-2 text-[11px] aria-pressed:bg-slate-100 dark:aria-pressed:bg-slate-700"
          :aria-label="s.month+' 구매액 '+money(s.cost)+' 당첨금 '+money(s.prize)" :aria-pressed="s.month===selected.month" @click="month=s.month">
          <span class="mb-1 flex h-20 items-end justify-center gap-1">
            <i class="w-2.5 rounded-t bg-emerald-500" :style="{height:Math.max(2,80*s.cost/peak)+'px'}"></i>
            <i class="w-2.5 rounded-t bg-violet-500" :style="{height:(s.prize?Math.max(2,80*s.prize/peak):0)+'px'}"></i>
          </span>{{ s.month.slice(2).replace('-','.') }}
        </button>
      </div>
      <p class="text-xs leading-5" role="status">{{ selected.month }} · 구매 {{ money(selected.cost) }} · 당첨 {{ money(selected.prize) }}<span v-if="selected.unknown"> · 미확인 {{ selected.unknown }}장</span></p>
    </template>
    <p v-else class="text-sm">구매 기록을 추가하면 월별 그래프를 볼 수 있어요.</p>
  </section>
</template>
