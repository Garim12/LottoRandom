<script setup lang="ts">
import { computed } from 'vue'
import { analyzePensionNumber, PENSION_RANGES } from '../../utils/pension'
import type { PensionTicket } from '../../types/lottery'
const props = defineProps<{ ticket: PensionTicket; analysis?: boolean }>()
const stats = computed(() => props.analysis ? analyzePensionNumber(props.ticket.number) : null)
</script>

<template>
  <div role="group" :aria-label="`${ticket.group}조 ${ticket.number}`">
    <div class="digits"><b>{{ ticket.group }}조</b><span v-for="(digit, i) in ticket.number" :key="i">{{ digit }}</span></div>
    <section v-if="stats" class="my-2 rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800" :aria-label="`${ticket.group}조 ${ticket.number} 조합 분석`">
      <dl class="grid grid-cols-3 gap-2 text-center">
        <div><dt class="text-slate-500 dark:text-slate-400">숫자 합계</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.sum }}</dd></div>
        <div><dt class="text-slate-500 dark:text-slate-400">홀수 : 짝수</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.odd }} : {{ stats.even }}</dd></div>
        <div><dt class="text-slate-500 dark:text-slate-400">다른 숫자 수</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.unique }}개</dd></div>
      </dl>
      <p class="mt-3 text-slate-500 dark:text-slate-400">같은 숫자 최대 {{ stats.maxRepeat }}개 · 끝자리 {{ ticket.number[5] }} · 조는 분석에서 제외</p>
      <div class="mt-3 grid grid-cols-3 gap-3 text-center text-slate-600 dark:text-slate-300"><div v-for="(label, range) in PENSION_RANGES" :key="label">{{ label }}<progress class="my-1 block h-2 w-full accent-violet-600" :value="stats.ranges[range]" max="6" :aria-label="`${label} 구간 ${stats.ranges[range]}개`"></progress>{{ stats.ranges[range] }}개</div></div>
    </section>
  </div>
</template>
