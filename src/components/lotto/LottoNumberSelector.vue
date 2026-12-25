<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LottoSelection } from '../../types/lottery'

const props = defineProps<{ selection: LottoSelection; mode: 'fixed' | 'excluded' }>()
const emit = defineEmits<{ change: [value: LottoSelection] }>()
const error = ref('')
const all = Array.from({ length: 45 }, (_, index) => index + 1)
const fixedSet = computed(() => new Set(props.selection.fixed))
const excludedSet = computed(() => new Set(props.selection.excluded))

function toggle(number: number) {
  error.value = ''
  const fixed = [...props.selection.fixed]
  const excluded = [...props.selection.excluded]
  const source = props.mode === 'fixed' ? fixed : excluded
  const other = props.mode === 'fixed' ? excluded : fixed
  const index = source.indexOf(number)
  if (index >= 0) source.splice(index, 1)
  else {
    if (props.mode === 'fixed' && fixed.length >= 6) { error.value = '꼭 넣을 번호는 6개까지 고를 수 있어요.'; return }
    const otherIndex = other.indexOf(number)
    if (otherIndex >= 0) other.splice(otherIndex, 1)
    if (props.mode === 'excluded' && 45 - (excluded.length + 1) < 6) {
      error.value = '번호가 6개 이상 남아야 해요.'; return
    }
    source.push(number)
  }
  emit('change', { fixed: fixed.sort((a, b) => a - b), excluded: excluded.sort((a, b) => a - b) })
}
function clear() {
  error.value = ''
  emit('change', { ...props.selection, [props.mode]: [] })
}
</script>

<template>
  <div class="mt-1 flex items-center justify-between gap-2">
    <p class="lead">{{ mode === 'fixed' ? selection.fixed.length + '/6개' : selection.excluded.length + '개' }} 골랐어요</p>
    <button type="button" class="text-button" :disabled="!selection[mode].length" @click="clear">모두 지우기</button>
  </div>
  <p v-if="error" role="alert" class="mb-2 text-sm font-semibold text-rose-700 dark:text-rose-300">{{ error }}</p>
  <div class="grid grid-cols-7 gap-1.5" role="group" aria-label="1부터 45까지 번호 선택">
    <button v-for="number in all" :key="number" type="button" class="number-choice" :class="fixedSet.has(number) ? 'number-choice-fixed' : excludedSet.has(number) ? 'number-choice-excluded' : ''"
      :aria-pressed="mode === 'fixed' ? fixedSet.has(number) : excludedSet.has(number)" :aria-label="`${number}번 ${fixedSet.has(number) ? '꼭 넣기' : excludedSet.has(number) ? '빼기' : '선택 안 됨'}`" @click="toggle(number)">{{ number }}</button>
  </div>
  <p v-if="selection.fixed.length && selection.excluded.length" class="mt-3 text-xs text-slate-500 dark:text-slate-300">{{ mode === 'fixed' ? '줄이 그어진 번호는 뺄 번호예요.' : '색이 진한 번호는 꼭 넣을 번호예요.' }} 누르면 이쪽으로 옮겨요.</p>
</template>
