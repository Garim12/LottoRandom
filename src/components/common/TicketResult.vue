<script setup lang="ts">
import { computed, ref } from 'vue'
import type { StoredLottery } from '../../types/lottery'
import { favoriteRounds } from '../../utils/favorite'
import { histories } from '../../utils/histories'
import { lottoResult, nextDraw, pensionResult, pensionTickets } from '../../utils/results'

const props = defineProps<{ item: StoredLottery }>()
const draws = computed(() => histories[props.item.type].draws)
const recent = computed(() => draws.value.slice(-52).reverse())
const latest = computed(() => draws.value.at(-1)!.round)
const saved = computed(() => {
  const time = Date.parse(props.item.createdAt)
  return Number.isFinite(time) ? nextDraw(props.item.type, time).round : null
})
const checked = computed(() => favoriteRounds(props.item))
const wins = computed(() => checked.value.filter(d => d.wins.length))
const limit = ref(5)
const selected = ref<number | null>(null)
const round = computed(() => selected.value ?? Math.max(saved.value ?? 0, latest.value))
const draw = computed(() => draws.value.find(d => d.round === round.value))
const lines = computed(() => {
  const item = props.item
  const actual = draw.value
  if (item.type === 'lotto') {
    const result = actual && 'numbers' in actual ? actual : null
    const grade = result && lottoResult(item.numbers, result)
    return [{ rank: grade?.rank, note: grade ? grade.matches + '개 일치' + (grade.matches === 5 && grade.bonus ? ' + 보너스' : '') : '',
      parts: item.numbers.map(n => ({ text: String(n).padStart(2, '0'), hit: result?.numbers.includes(n), bonus: result?.bonus === n })) }]
  }
  return pensionTickets(item).map(ticket => {
    const grade = actual && 'group' in actual ? pensionResult(ticket, actual) : null
    return { rank: grade?.rank, note: grade && grade.suffix > 0 && grade.rank !== 8 ? '끝 ' + grade.suffix + '자리 일치' : '',
      parts: [{ text: ticket.group + '조', hit: grade?.rank === 1, bonus: false },
        ...[...ticket.number].map((text, i) => ({ text, hit: grade && grade.rank !== 8 && i >= 6 - grade.suffix, bonus: grade?.rank === 8 }))] }
  })
})
</script>

<template>
  <div class="my-3">
    <label class="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">비교 회차
      <select v-model="selected" class="min-h-9 max-w-full rounded-lg border border-slate-200 bg-transparent px-2 text-xs dark:border-slate-600 dark:bg-slate-800">
        <option :value="null">{{ saved && saved > latest ? saved + '회 · 저장 후 첫 추첨' : latest + '회 · 최신 자동 비교' }}</option>
        <option v-if="selected && selected < latest-51" :value="selected">{{selected}}회</option>
        <option v-for="d in recent" :key="d.round" :value="d.round">{{ d.round }}회 · {{ d.date }}{{ d.round === latest ? ' (최신)' : '' }}</option>
      </select>
    </label>
    <details v-if="checked.length" class="my-3 rounded-xl bg-emerald-50 px-3 text-xs text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
      <summary class="cursor-pointer py-3 font-bold">{{ saved ? '저장 후' : '저장일 미상 · 최신만' }} {{ checked.length }}회 비교 · 당첨 {{ wins.length }}회</summary>
      <p class="pb-2">가상 비교 결과예요. 구매 성적에 포함하지 않아요.</p>
      <button v-for="d in checked.slice(0,limit)" :key="d.round" class="flex min-h-10 w-full flex-wrap items-center justify-between border-t border-current/10" :aria-pressed="d.round===round" @click="selected=d.round">
        <span>{{ d.round }}회 · {{ d.date }}</span>
        <b>{{ d.wins.map(n=>n===8?'보너스':n+'등').join(' · ') || '미당첨' }}</b>
      </button>
      <button v-if="checked.length>limit" class="mb-2 secondary-button" @click="limit+=20">이전 회차 더 보기</button>
    </details>
    <p v-if="!draw" class="mt-2 text-xs text-slate-500 dark:text-slate-400">{{ round }}회 결과가 반영되면 자동으로 비교해요.</p>
    <div v-for="(line, index) in lines" :key="index" class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div class="flex gap-1">
        <span v-for="(part, i) in line.parts" :key="i" class="grid min-h-7 min-w-6 place-items-center rounded-md px-1 text-xs font-bold tabular-nums sm:min-w-8 sm:text-sm"
          :class="part.bonus ? 'bg-amber-300 text-amber-950' : part.hit ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100'">
          {{ part.text }}<span v-if="part.hit || part.bonus" class="sr-only">{{ part.bonus ? '보너스' : '일치' }}</span>
        </span>
      </div>
      <span v-if="line.rank !== undefined" class="text-xs text-slate-600 dark:text-slate-300">
        <strong class="mr-1" :class="line.rank ? 'text-emerald-700 dark:text-emerald-300' : ''">{{ line.rank === 8 ? '보너스 당첨' : line.rank ? line.rank + '등' : '미당첨' }}</strong>{{ line.note }}
      </span>
    </div>
  </div>
</template>
