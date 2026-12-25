<script setup lang="ts">
import type {Component} from 'vue'
import {ChevronRight} from 'lucide-vue-next'
defineProps<{label:string,note?:string,value?:string,icon?:Component,tone?:string}>()
</script>
<template>
  <button type="button" class="list-row">
    <span v-if="icon" :class="tone?'tile '+tone:'grid w-7 place-items-center text-slate-500 dark:text-slate-300'"><component :is="icon" :size="21" aria-hidden="true"/></span>
    <span class="min-w-0 flex-1"><b>{{label}}</b><small v-if="note">{{note}}</small></span>
    <span v-if="value" class="max-w-3/5 text-right font-semibold text-slate-600 dark:text-slate-300">{{value}}</span>
    <ChevronRight :size="19" class="shrink-0 text-slate-400" aria-hidden="true"/>
  </button>
</template>
