<script setup lang="ts">
import {ref,onUnmounted,computed,watch} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {histories} from '../../utils/histories'
import {readPresets,type Preset} from '../../utils/personal'
import type {replay} from '../../utils/replay'
const props=defineProps<{game:LotteryTab,start:number,end:number}>()
const presets=ref<Preset[]>([])
try{presets.value=readPresets(JSON.parse(localStorage.getItem('lotto-random:presets:'+props.game)??'[]'))}catch{}
const progress=ref(new Map<string,number>()),message=ref('')
const scores=ref(new Map<string,ReturnType<typeof replay>>())
const selected=ref<string[]>([])
const cache=new Map<string,ReturnType<typeof replay>>()
const tasks=new Map<string,Worker>()
const queue:Preset[]=[]
const ranking=computed(()=>[...scores.value.entries()].sort((a,b)=>b[1].mean-a[1].mean||a[0].localeCompare(b[0],'ko')))
function stop(){
  queue.length=0
  tasks.forEach(w=>w.terminate())
  tasks.clear()
  progress.value.clear()
}
onUnmounted(stop)
watch(()=>histories[props.game],()=>{stop();cache.clear();scores.value.clear()})
function run(list:Preset[]){
  stop()
  message.value=''
  if(list.length>1||selected.value.length)scores.value.clear()
  queue.push(...list)
  for(const p of list)progress.value.set(p.name,0)
  pump()
}
function pump(){
  while(tasks.size<2&&queue.length){
    const p=queue.shift()!
    const key=JSON.stringify([props.game,histories[props.game].retrievedAt,props.start,props.end,p])
    const hit=cache.get(key)
    if(hit){scores.value.set(p.name,hit);progress.value.delete(p.name);continue}
    function fail(text:string){message.value=text;stop()}
    try{
      const task=new Worker(new URL('../../preset.worker.ts',import.meta.url),{type:'module'})
      tasks.set(p.name,task)
      task.onerror=()=>{if(tasks.get(p.name)===task)fail('분석을 시작하지 못했어요. 앱을 새로 열어 주세요.')}
      task.onmessage=({data})=>{
        if(tasks.get(p.name)!==task)return
        if(data.error)fail(data.error)
        else if(data.result){
          cache.set(key,data.result)
          scores.value.set(p.name,data.result)
          task.terminate()
          tasks.delete(p.name)
          progress.value.delete(p.name)
          pump()
        }else progress.value.set(p.name,data.progress)
      }
      task.postMessage({preset:JSON.parse(JSON.stringify(p)),draws:histories[props.game].draws.slice(0,props.end),start:props.start,end:props.end})
    }catch{fail('이 기기에서 분석을 시작할 수 없어요.')}
  }
}
</script>
<template>
  <details class="mt-3 rounded-2xl border border-slate-300/60 p-3 text-sm">
    <summary class="cursor-pointer py-1 font-bold">내 프리셋 백테스트</summary>
    <p v-if="!presets.length" class="mt-2">번호의 고르는 방식 → 15가지 전략에서 프리셋을 먼저 저장하세요.</p>
    <p v-else class="my-3 text-xs leading-5">{{start}}~{{end}}회 · 매회 5장씩, 추첨 직전까지의 자료와 저장한 비율을 사용해요. 고정·제외 번호는 적용하지 않아요. 긴 기간은 시간이 걸릴 수 있어요.</p>
    <div v-if="presets.length>1" class="mb-2 space-y-2">
      <button v-if="!progress.size" class="min-h-11 w-full rounded-xl bg-emerald-700 font-bold text-white" @click="run(selected.length?presets.filter(p=>selected.includes(p.name)):presets)">{{selected.length?'선택 '+selected.length+'개':'전체 '+presets.length+'개'}} 비교 계산</button>
      <button v-else class="secondary-button" @click="stop">계산 중단 · {{progress.size}}개 남음</button>
      <div v-if="ranking.length" class="rounded-xl bg-slate-100 dark:bg-slate-900 p-3">
        <b>프리셋 순위 · 일치율 기준</b>
        <div v-for="[name,r] in ranking" :key="name" class="mt-2 flex items-baseline justify-between gap-2 text-xs tabular-nums">
          <span class="break-all">{{ranking.findIndex(row=>row[1].mean===r.mean)+1}}위 {{name}}</span><b class="shrink-0 point">{{(r.mean/6*100).toFixed(2)}}% · {{r.count-r.ranks[0]!}}장 당첨</b>
        </div>
      </div>
    </div>
    <div v-for="p in presets" :key="p.name" class="border-t border-slate-300/50 py-2">
      <div class="flex items-center justify-between gap-2"><input v-if="presets.length>1" :disabled="!!progress.size" v-model="selected" type="checkbox" class="size-5 shrink-0" :aria-label="p.name+' 비교'" :value="p.name"><b class="break-all">{{p.name}} · {{p.period?'직전 최대 '+p.period+'회':'이전 전체'}}</b>
        <button v-if="progress.has(p.name)" class="secondary-button" @click="stop">전체 중단</button>
        <button v-else class="secondary-button shrink-0" :disabled="!!progress.size" @click="run([p])">성적 계산</button>
      </div>
      <progress v-if="progress.has(p.name)" :max="end-start+1" :value="progress.get(p.name)" class="w-full" aria-label="계산 진행률"/>
      <div v-if="scores.has(p.name)" class="mt-2 space-y-1 text-xs" role="status">
        <b>일치율 {{(scores.get(p.name)!.mean/6*100).toFixed(2)}}% · {{scores.get(p.name)!.count}}장 중 {{scores.get(p.name)!.count-scores.get(p.name)!.ranks[0]!}}장 당첨</b>
        <p>무작위 대비 {{scores.get(p.name)!.delta.toFixed(3)}}개 · {{scores.get(p.name)!.blocks.length?'이동 검증 '+scores.get(p.name)!.blocks.length+'구간 중 '+scores.get(p.name)!.blocks.filter(b=>b.delta>0).length+'구간 우위':'이동 검증은 125회부터'}}</p>
        <div class="flex flex-wrap gap-2"><span v-for="n in game==='lotto'?5:8" :key="n">{{n===8?'보너스':n+'등'}} {{scores.get(p.name)!.ranks[n]}}장</span></div>
      </div>
    </div>
    <p role="alert">{{message}}</p>
  </details>
</template>
