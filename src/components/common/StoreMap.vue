<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, MapPin, Navigation, ArrowUpRight } from 'lucide-vue-next'
import { storeMap } from '../../utils/receipt'
import type { LotteryTab } from '../../types/lottery'
const area = ref('')
const game = ref<LotteryTab>('lotto')
const url = computed(() => storeMap(area.value,game.value))
</script>
<template>
  <details class="group mt-3 rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
    <summary class="flex min-h-13 cursor-pointer list-none items-center gap-2 px-4 text-sm font-bold">
      <MapPin :size="19" class="text-emerald-600 dark:text-emerald-300" />내 주변 복권 판매점
      <ChevronDown :size="17" class="ml-auto group-open:rotate-180" />
    </summary>
    <div class="space-y-3 px-4 pb-4 text-sm">
      <a :href="storeMap('',game)" target="_blank" rel="noopener noreferrer" class="flex min-h-12 items-center gap-2 rounded-xl bg-emerald-800 px-4 font-bold text-white">
        <Navigation :size="16" />동행복권 주변 지도 열기<ArrowUpRight class="ml-auto" :size="16" />
      </a>
      <p class="text-xs leading-5">동행복권 지도에서 위치를 허용하면 주변 판매점을 볼 수 있어요. 위치를 공유하지 않으려면 지역으로 검색하세요.</p>
      <div class="flex flex-wrap gap-2">
        <select v-model="game" aria-label="판매 복권" class="min-h-11 rounded-xl border border-slate-300 bg-white px-2 dark:bg-slate-800"><option value="lotto">로또</option><option value="pension">연금복권</option></select>
        <input v-model="area" maxlength="50" aria-label="지역 또는 역 이름" placeholder="동네 또는 역 이름" class="min-h-11 min-w-28 flex-1 rounded-xl border border-slate-300 px-3" />
      </div>
      <a v-if="area.trim()" :href="url" target="_blank" rel="noopener noreferrer" class="secondary-button w-full justify-center">Google 지도에서 검색 <ArrowUpRight :size="16" /></a>
    </div>
  </details>
</template>
