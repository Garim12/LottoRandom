<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
const props = defineProps<{ open: boolean; title: string; description: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const cancelButton = ref<HTMLButtonElement | null>(null)
watch(() => props.open, async (visible) => { if (visible) { await nextTick(); cancelButton.value?.focus() } })
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5" @click.self="emit('cancel')" @keydown.esc="emit('cancel')">
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description"
        class="w-full max-w-sm rounded-3xl bg-white p-6 dark:bg-slate-800">
        <h2 id="confirm-title" class="text-xl font-extrabold text-slate-900 dark:text-white">{{ title }}</h2>
        <p id="confirm-description" class="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{{ description }}</p>
        <div class="mt-6 grid grid-cols-2 gap-2">
          <button ref="cancelButton" type="button" class="cta24 soft" @click="emit('cancel')">취소</button>
          <button type="button" class="cta24 bg-rose-600!" @click="emit('confirm')">모두 삭제</button>
        </div>
      </section>
    </div>
  </Teleport>
</template>
