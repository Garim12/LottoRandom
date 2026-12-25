<script setup lang="ts">
import { CheckCircle2, Info, X, XCircle } from 'lucide-vue-next'
import type { Toast } from '../../composables/useToast'
defineProps<{ toasts: Toast[] }>()
defineEmits<{ dismiss: [id: number] }>()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-4 bottom-[calc(150px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-sm flex-col gap-2" role="status" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-700 px-4 py-3 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900">
      <CheckCircle2 v-if="toast.tone === 'success'" :size="20" class="shrink-0 text-emerald-300 dark:text-emerald-600" aria-hidden="true" />
      <XCircle v-else-if="toast.tone === 'error'" :size="20" class="shrink-0 text-rose-300 dark:text-rose-600" aria-hidden="true" />
      <Info v-else :size="20" class="shrink-0 text-slate-300 dark:text-slate-500" aria-hidden="true" />
      <span class="flex-1">{{ toast.message }}</span>
      <button type="button" class="grid size-9 place-items-center rounded-lg" aria-label="알림 닫기" @click="$emit('dismiss', toast.id)"><X :size="16" aria-hidden="true" /></button>
    </div>
  </div>
</template>
