<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ArrowUpRight, ChartNoAxesCombined, Clock3, TicketCheck } from 'lucide-vue-next'
import type { LotteryTab } from '../../types/lottery'
import { histories, syncStatus } from '../../utils/histories'
import { countdown, nextDraw } from '../../utils/results'
import LottoBall from '../lotto/LottoBall.vue'

const props = defineProps<{ game: LotteryTab }>()
defineEmits<{ compare: []; saved: [] }>()
const refresh = () => window.location.reload()
const now = ref(Date.now())
let timer: number
onMounted(() => { timer = window.setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => window.clearInterval(timer))
const history = computed(() => histories[props.game])
const latest = computed(() => history.value.draws.at(-1)!)
const next = computed(() => nextDraw(props.game, now.value))
const kst = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
</script>

<template>
  <section aria-label="당첨 결과" class="mb-5 overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50">
    <div class="grid items-center gap-5 p-4 sm:p-6 md:grid-cols-[1fr_auto]">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 class="text-lg font-black tracking-tight">{{ latest.round }}회 당첨번호</h2>
          <a class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:underline dark:text-slate-300" :href="history.source" target="_blank" rel="noopener noreferrer">{{ latest.date }} 추첨 <ArrowUpRight :size="14" aria-hidden="true" /></a>
        </div>
        <div v-if="'numbers' in latest" class="draw-balls mt-3 flex items-center gap-1 sm:gap-2">
          <LottoBall v-for="n in latest.numbers" :key="n" :number="n" />
          <span aria-label="보너스" class="text-sm font-bold text-slate-400 sm:px-1">+</span>
          <LottoBall :number="latest.bonus" />
        </div>
        <div v-else class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 tabular-nums">
          <div class="flex items-center gap-1">
            <strong class="mr-1 rounded-lg bg-violet-700 px-2 py-1.5 text-sm text-white">{{ latest.group }}조</strong>
            <span v-for="(digit, i) in latest.number" :key="i" class="grid h-10 w-7 place-items-center rounded-lg bg-violet-50 text-xl font-black text-violet-900 dark:bg-violet-950 dark:text-violet-100 sm:h-12 sm:w-9">{{ digit }}</span>
          </div>
          <span class="text-xs font-semibold">보너스 <b class="ml-1 text-base tracking-widest">{{ latest.bonus }}</b></span>
        </div>
        <p class="mt-3 text-xs text-slate-500 dark:text-slate-300">자료 수집 {{ kst.format(Date.parse(history.retrievedAt)) }} · 한국 시간 <span v-if="syncStatus">· {{ syncStatus }}</span></p>
        <p v-if="next.round > latest.round + 1" role="status" class="mt-2 text-sm font-semibold text-amber-800 dark:text-amber-300">{{ latest.round + 1 }}회 반영 대기 · 설정에서 갱신 진단 또는 <button class="underline" @click="refresh">새로고침</button></p>
      </div>
      <div class="border-t border-dashed border-slate-200 pt-4 dark:border-slate-600 md:min-w-64 md:border-t-0 md:border-l md:pt-0 md:pl-7">
        <p class="flex items-center gap-1.5 text-sm font-bold"><Clock3 :size="16" aria-hidden="true" />{{ next.round }}회 추첨까지</p>
        <p role="timer" class="my-1 text-2xl font-black tabular-nums tracking-tight" :class="game === 'lotto' ? 'text-emerald-700 dark:text-emerald-300' : 'text-violet-700 dark:text-violet-300'">{{ countdown(next.time - now) }}</p>
        <p class="text-xs text-slate-500 dark:text-slate-300">{{ kst.format(next.time) }} 예정 · 한국 시간</p>
      </div>
    </div>
    <div class="grid grid-cols-2 divide-x divide-slate-200 border-t border-slate-100 bg-slate-50 text-xs font-bold sm:text-sm dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900/60">
      <button class="flex min-h-12 items-center justify-center gap-2 hover:underline" @click="$emit('saved')"><TicketCheck :size="17" aria-hidden="true" />저장 번호 확인</button>
      <button class="flex min-h-12 items-center justify-center gap-2 hover:underline" @click="$emit('compare')"><ChartNoAxesCombined :size="17" aria-hidden="true" />전략 성적 비교</button>
    </div>
  </section>
</template>

<style scoped>
.draw-balls :deep(.lotto-ball) { width: clamp(24px, 9vw, 43px); height: auto; aspect-ratio: 1; font-size: clamp(11px, 3.5vw, 16px); }
</style>
