<script setup lang="ts">
import { Heart, History } from 'lucide-vue-next'
import {ref} from 'vue'
import {EyeOff} from 'lucide-vue-next'
const shield=ref<HTMLDialogElement>()
import ThemeToggle from './ThemeToggle.vue'
import { SITE } from '../../config'

defineProps<{ dark: boolean; favoritesCount: number; historyCount: number }>()
defineEmits<{ toggleTheme: []; openFavorites: []; openHistory: [] }>()
</script>

<template>
  <header class="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-8">
    <a href="#top" class="group flex min-w-0 items-center gap-3" aria-label="행운번호 생성기 맨 위로">
      <img src="/icon-192.png" alt="" class="size-10 rounded-xl" />
      <span class="min-w-0">
        <strong class="block truncate text-[17px] font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">{{ SITE.name }}</strong>
        <span class="block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:text-xs">{{ SITE.subtitle }}</span>
      </span>
    </a>
    <nav class="flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="사이트 메뉴">
      <button type="button" class="icon-button relative" aria-label="저장한 번호 보기" @click="$emit('openFavorites')">
        <Heart :size="19" aria-hidden="true" />
        <span v-if="favoritesCount" class="count-dot">{{ favoritesCount > 99 ? '99+' : favoritesCount }}</span>
      </button>
      <button type="button" class="icon-button relative" aria-label="최근 생성 기록 보기" @click="$emit('openHistory')">
        <History :size="19" aria-hidden="true" />
        <span v-if="historyCount" class="count-dot">{{ historyCount > 99 ? '99+' : historyCount }}</span>
      </button>
      <button class="icon-button" aria-label="화면 가리기" @click="shield?.showModal()"><EyeOff :size="18"/></button>
      <ThemeToggle :dark="dark" @toggle="$emit('toggleTheme')" />
    </nav>
  </header>
  <dialog ref="shield" class="shield26" aria-label="화면 보호"><button class="secondary-button" @click="shield?.close()">화면 다시 보기</button></dialog>
</template>
