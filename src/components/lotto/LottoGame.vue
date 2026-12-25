<script setup lang="ts">
import { computed } from 'vue'
import { EllipsisVertical } from 'lucide-vue-next'
import LottoBall from './LottoBall.vue'
import { analyzeLottoNumbers, LOTTO_RANGES } from '../../utils/lotto'
const props = defineProps<{ numbers: number[]; index: number; analysis?: boolean }>()
const stats = computed(() => props.analysis ? analyzeLottoNumbers(props.numbers) : null)
defineEmits<{ more: [] }>()
</script>

<template>
  <article class="py-1.5">
    <div class="flex items-center gap-2">
      <span class="w-4 text-sm font-semibold text-slate-500 dark:text-slate-300" aria-hidden="true">{{ String.fromCharCode(65 + index) }}</span>
      <div class="flex min-w-0 flex-1 items-center justify-between" :aria-label="`게임 ${index + 1} 번호: ${numbers.join(', ')}`" role="group">
        <LottoBall v-for="number in numbers" :key="number" :number="number" />
      </div>
      <button type="button" class="small-icon-button -mr-3" :aria-label="`게임 ${index + 1} 더 보기`" @click="$emit('more')"><EllipsisVertical :size="20" aria-hidden="true" /></button>
    </div>
    <section v-if="stats" class="my-2 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800" :aria-label="`게임 ${index + 1} 조합 분석`">
      <dl class="grid grid-cols-3 gap-2 text-center text-xs">
        <div><dt class="text-slate-500 dark:text-slate-400">합계</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.sum }}</dd></div>
        <div><dt class="text-slate-500 dark:text-slate-400">홀수 : 짝수</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.odd }} : {{ stats.even }}</dd></div>
        <div><dt class="text-slate-500 dark:text-slate-400">최장 연속</dt><dd class="mt-1 font-bold text-slate-900 dark:text-white">{{ stats.longestRun === 1 ? '없음' : `${stats.longestRun}개` }}</dd></div>
      </dl>
      <div class="mt-4 grid grid-cols-5 gap-2" aria-label="구간별 번호 개수">
        <div v-for="(label, range) in LOTTO_RANGES" :key="label" class="text-center text-[11px] text-slate-600 dark:text-slate-300">
          <span>{{ label }}</span>
          <progress class="mt-1 block h-2 w-full accent-emerald-600" :value="stats.ranges[range]" max="6" :aria-label="`${label} 구간 ${stats.ranges[range]}개`"></progress>
          <span class="mt-1 block font-bold">{{ stats.ranges[range] }}개</span>
        </div>
      </div>
    </section>
  </article>
</template>
