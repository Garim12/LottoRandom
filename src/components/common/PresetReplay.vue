<script setup lang="ts">
import {ref,onUnmounted} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {histories} from '../../utils/histories'
import {readPresets,type Preset} from '../../utils/personal'
import type {replay} from '../../utils/replay'
const props=defineProps<{game:LotteryTab,start:number,end:number}>()
const presets=ref<Preset[]>([])
try{presets.value=readPresets(JSON.parse(localStorage.getItem('lotto-random:presets:'+props.game)??'[]'))}catch{}
const running=ref(''),progress=ref(0),message=ref('')
const scores=ref(new Map<string,ReturnType<typeof replay>>())
let worker:Worker|undefined
function stop(){
  worker?.terminate()
  worker=undefined
  running.value=''
}
onUnmounted(stop)
function run(p:Preset){
  stop()
  running.value=p.name
  message.value=''
  progress.value=0
  function fail(text:string){message.value=text;stop()}
  try{
    const task=worker=new Worker(new URL('../../preset.worker.ts',import.meta.url),{type:'module'})
    task.onerror=()=>{if(worker===task)fail('분석을 시작하지 못했어요. 앱을 새로 열어 주세요.')}
    task.onmessage=({data})=>{
      if(worker!==task)return
      if(data.error)fail(data.error)
      else if(data.result){scores.value.set(p.name,data.result);stop()}
      else progress.value=data.progress
    }
    task.postMessage({preset:JSON.parse(JSON.stringify(p)),draws:histories[props.game].draws.slice(0,props.end),start:props.start,end:props.end})
  }catch{fail('이 기기에서 분석을 시작할 수 없어요.')}
}
</script>
<template>
  <details class="mt-3 rounded-2xl border border-slate-300/60 p-3 text-sm">
    <summary class="cursor-pointer py-1 font-bold">내 프리셋 백테스트</summary>
    <p v-if="!presets.length" class="mt-2">번호 생성 → 15가지 전략에서 프리셋을 먼저 저장하세요.</p>
    <p v-else class="my-3 text-xs leading-5">{{start}}~{{end}}회 · 매회 5장씩, 추첨 직전까지의 자료와 저장한 비율을 사용해요. 고정·제외 번호는 적용하지 않아요. 긴 기간은 시간이 걸릴 수 있어요.</p>
    <div v-for="p in presets" :key="p.name" class="border-t border-slate-300/50 py-2">
      <div class="flex items-center justify-between gap-2"><b class="break-all">{{p.name}} · {{p.period?'직전 최대 '+p.period+'회':'이전 전체'}}</b>
        <button v-if="running===p.name" class="secondary-button" @click="stop">중단</button>
        <button v-else class="secondary-button shrink-0" :disabled="!!running" @click="run(p)">성적 계산</button>
      </div>
      <progress v-if="running===p.name" :max="end-start+1" :value="progress" class="w-full" aria-label="계산 진행률"/>
      <div v-if="scores.has(p.name)" class="mt-2 space-y-1 text-xs" role="status">
        <b>일치율 {{(scores.get(p.name)!.mean/6*100).toFixed(2)}}% · {{scores.get(p.name)!.count}}장 중 {{scores.get(p.name)!.count-scores.get(p.name)!.ranks[0]!}}장 당첨</b>
        <div class="flex flex-wrap gap-2"><span v-for="n in game==='lotto'?5:8" :key="n">{{n===8?'보너스':n+'등'}} {{scores.get(p.name)!.ranks[n]}}장</span></div>
      </div>
    </div>
    <p role="alert">{{message}}</p>
  </details>
</template>
