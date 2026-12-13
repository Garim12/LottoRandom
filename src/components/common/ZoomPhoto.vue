<script setup lang="ts">
import {ref} from 'vue'
defineProps<{src:string,alt:string}>()
const zoom=ref(false)
</script>
<template>
  <button type="button" class="min-h-11 underline" :aria-pressed="zoom" @click="zoom=!zoom">{{zoom?'기본 크기':'원본 2배 확대'}}</button>
  <div class="max-h-72 overflow-auto" tabindex="0"><img :src="src" :alt="alt" loading="lazy" decoding="async" class="max-w-none" :style="{width:zoom?'200%':'100%'}"/></div>
</template>
