<script setup lang="ts">
import {ArrowUp,ArrowDown} from 'lucide-vue-next'
import {homeSettings,homeLabels,type Panel} from '../../utils/studio'
const layout=defineModel<ReturnType<typeof homeSettings>>({required:true})
function move(i:number,d:number) {
  const order=[...layout.value.order]
  order.splice(i+d,0,...order.splice(i,1))
  layout.value={...layout.value,order}
}
function toggle(key:Panel) {
  const hidden=layout.value.hidden
  layout.value={...layout.value,hidden:hidden.includes(key)?hidden.filter(v=>v!==key):[...hidden,key]}
}
</script>
<template>
  <details class="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800">
    <summary class="cursor-pointer font-bold">홈 화면 편집</summary>
    <p class="my-3 text-xs">표시할 항목을 하나 이상 선택하고 화살표로 순서를 바꾸세요. 이 기기에 바로 저장돼요.</p>
    <div v-for="(key,i) in layout.order" :key="key" class="flex items-center border-t border-slate-300/40">
      <label class="flex min-h-12 flex-1 items-center gap-2"><input type="checkbox" class="size-5 accent-emerald-700" :checked="!layout.hidden.includes(key)" :disabled="layout.hidden.length===layout.order.length-1&&!layout.hidden.includes(key)" @change="toggle(key)"/>{{homeLabels[key]}}</label>
      <button class="icon-button" :aria-label="homeLabels[key]+' 위로'" :disabled="!i" @click="move(i,-1)"><ArrowUp :size="17"/></button>
      <button class="icon-button" :aria-label="homeLabels[key]+' 아래로'" :disabled="i===layout.order.length-1" @click="move(i,1)"><ArrowDown :size="17"/></button>
    </div>
    <button class="secondary-button mt-3" @click="layout=homeSettings(null)">기본 배치로 복원</button>
  </details>
</template>
