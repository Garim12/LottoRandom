<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ number: number }>()
const tone = computed(() => ['bg-[#ffc83d] text-[#4a3200]','bg-[#1f6fd6] text-white','bg-[#d3354b] text-white','bg-[#64707e] text-white','bg-[#17804e] text-white'][Math.ceil(props.number / 10) - 1])
</script>

<template>
  <span class="lotto-ball" :class="tone" :aria-label="`${number}번`">{{ number }}</span>
</template>
