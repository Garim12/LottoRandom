<script setup lang="ts">
import type { Checked } from '../../utils/ledger'
import { matches } from '../../utils/performance'
defineProps<{item:Checked}>()
const labels={plain:'',hit:'일치',bonus:'보너스',group:'조 일치'}
const colors={
  plain:'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-100',
  hit:'bg-emerald-700 text-white',bonus:'bg-amber-300 text-amber-950',group:'bg-violet-700 text-white',
}
</script>
<template>
  <div class="flex flex-wrap gap-1 py-1 text-sm font-extrabold tabular-nums">
    <span v-for="({value,tone},i) in matches(item)" :key="i" :class="colors[tone]" class="grid min-h-8 min-w-8 place-items-center rounded-xl px-1">
      {{value}}<span class="sr-only">{{labels[tone]}}</span>
    </span>
  </div>
</template>
