<script setup lang="ts">
import { computed } from 'vue'
import type { LotteryTab } from '../../types/lottery'

const props = defineProps<{ modelValue: LotteryTab;report?:boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: LotteryTab] }>()
const tabs: { value: LotteryTab; label: string }[] = [
  { value: 'lotto', label: '로또' },
  { value: 'pension', label: '연금복권' },
]
const selected = computed(() => tabs.findIndex((tab) => tab.value === props.modelValue))
function onKeydown(event: KeyboardEvent) {
  const next = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!next) return
  event.preventDefault()
  const index=(selected.value + next + tabs.length) % tabs.length
  emit('update:modelValue', tabs[index]!.value)
  const node=event.currentTarget as HTMLElement
  node.querySelectorAll('button')[index]?.focus()
}
</script>

<template>
  <div role="tablist" aria-label="복권 종류" class="flex gap-5" @keydown="onKeydown">
    <button v-for="tab in tabs" :key="tab.value" type="button" role="tab" :aria-selected="modelValue === tab.value"
      :tabindex="modelValue === tab.value ? 0 : -1" :aria-controls="modelValue===tab.value?tab.value+(report?'-analysis':'-panel'):undefined"
      class="min-h-11 text-[1.375rem] font-black tracking-tight"
      :class="modelValue === tab.value ? '' : 'text-slate-500 dark:text-slate-400'"
      @click="$emit('update:modelValue', tab.value)">{{ tab.label }}</button>
  </div>
</template>
