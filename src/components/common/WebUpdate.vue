<script setup lang="ts">
import { onMounted,onUnmounted,ref } from 'vue'
import { version } from '../../../package.json'
const available=ref('')
let timer=0
let last=0
async function check() {
  if (document.hidden || Date.now()-last<60000) return
  last=Date.now()
  try {
    const res=await fetch(import.meta.env.BASE_URL+'version.json',{cache:'no-store'})
    if (!res.ok) return
    const data=await res.json()
    if (typeof data.version==='string' && /^\d+\.\d+\.\d+$/.test(data.version) &&
      data.version.localeCompare(version,'en',{numeric:true})>0) available.value=data.version
  } catch { /* offline */ }
}
onMounted(()=>{
  void check()
  timer=window.setInterval(check,15*60000)
  document.addEventListener('visibilitychange',check)
})
onUnmounted(()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check)})
function update() {
  if (confirm('저장하지 않은 입력 내용은 사라져요. 새 버전으로 다시 열까요?')) location.reload()
}
</script>
<template>
  <aside v-if="available" class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 py-3 pr-3 pl-4 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-100" role="status">
    행운번호 v{{available}}이 나왔어요.
    <button class="secondary-button" @click="update">새로고침</button>
  </aside>
</template>
