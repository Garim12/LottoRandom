<script setup lang="ts">
import type {Reason} from '../../utils/personal'
defineProps<{rows:Reason[]}>()
</script>
<template>
  <details v-if="rows.length" class="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800 text-slate-900 dark:text-slate-100">
    <summary class="cursor-pointer font-bold">이 번호가 선택된 이유</summary>
    <p class="mt-2 text-xs leading-5">생성 당시 기준이에요. 가중치는 후보 중 가장 큰 값을 100으로 표시해요. 실제 선택에는 무작위 추출도 쓰여요.</p>
    <section v-for="(row,i) in rows" :key="i" class="mt-3 border-t border-slate-300/40 pt-3">
      <b>{{i+1}} · {{row.title}}</b>
      <p class="my-2 text-xs leading-5">{{row.detail}}</p>
      <div class="grid grid-cols-3 gap-1">
        <div v-for="(item,j) in row.items" :key="j" class="rounded-lg bg-slate-100 p-2 text-center dark:bg-slate-700">
          <b>{{item.label}}</b><small class="block text-[11px]">{{item.note}}</small>
          <div v-if="item.strength" class="mt-1 h-1 rounded bg-slate-300 dark:bg-slate-600"><div class="h-1 rounded bg-emerald-600 dark:bg-emerald-300" :style="{width:item.strength+'%'}"></div></div>
        </div>
      </div>
    </section>
  </details>
</template>
