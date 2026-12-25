<script setup lang="ts">
import { ArrowLeft, EyeOff, Heart } from 'lucide-vue-next'
import { ref } from 'vue'
const shield = ref<HTMLDialogElement>()
const cover = () => shield.value?.showModal()

defineProps<{ title: string; favoritesCount: number; back?: boolean; saved?: boolean }>()
defineEmits<{ openFavorites: []; back: [] }>()
defineExpose({ cover })
</script>

<template>
  <header class="mx-auto flex min-h-16 w-full items-center gap-1 px-5 pt-3 pb-2">
    <button v-if="back" type="button" class="icon-button -ml-2.5" aria-label="뒤로" @click="$emit('back')"><ArrowLeft :size="24" aria-hidden="true" /></button>
    <slot><h1 v-if="title" class="min-w-0 text-[1.375rem] font-black">{{ title }}</h1></slot>
    <nav class="-mr-2.5 ml-auto flex shrink-0 items-center" aria-label="빠른 메뉴">
      <slot name="actions" />
      <button v-if="saved" type="button" class="icon-button" :aria-label="'저장한 번호 보기 · ' + favoritesCount + '개'" @click="$emit('openFavorites')">
        <Heart :size="22" aria-hidden="true" />
        <span v-if="favoritesCount" class="count-dot" aria-hidden="true">{{ favoritesCount > 99 ? '99+' : favoritesCount }}</span>
      </button>
      <button type="button" class="icon-button" aria-label="화면 가리기" @click="cover"><EyeOff :size="22" aria-hidden="true" /></button>
    </nav>
  </header>
  <dialog ref="shield" class="shield26" aria-label="화면 보호"><button class="secondary-button" @click="shield?.close()">화면 다시 보기</button></dialog>
</template>
