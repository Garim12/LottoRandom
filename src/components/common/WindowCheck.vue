<script setup lang="ts">
import {ref,computed,onUnmounted,watch} from 'vue'
import {windows} from '../../utils/trial'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab,start:number,rows:{id:string,name:string,replay:string,mean:number}[]}>()
const index=ref(1),show=ref(false),error=ref('')
const chosen=computed(()=>props.rows[index.value]!)
const decode=(s:string)=>Array.from({length:s.length/6},(_,i)=>parseInt(s[i*6]!,36))
const groups=computed(()=>windows(decode(chosen.value.replay),decode(props.rows[0]!.replay),props.start))
const stats=computed(()=>{
  const a=groups.value.map(g=>g.delta)
  const mean=a.reduce((x,y)=>x+y,0)/a.length
  return {min:Math.min(...a),max:Math.max(...a),mean,sd:Math.sqrt(a.reduce((s,n)=>s+(n-mean)**2,0)/a.length)}
})
const interval=ref<{low:number,high:number}>()
let worker:Worker|undefined
const busy=ref(false)
function stop(){worker?.terminate();worker=undefined;busy.value=false}
onUnmounted(stop)
function run(){
  stop()
  error.value=''
  try{
    const w=new Worker(new URL('../../baseline.worker.ts',import.meta.url),{type:'module'})
    worker=w;busy.value=true
    w.onmessage=e=>{if(worker===w){interval.value=e.data;stop()}}
    w.onerror=()=>{if(worker===w){error.value='반복 계산을 마치지 못했어요.';stop()}}
    w.postMessage({game:props.game,rounds:chosen.value.replay.length/6,seed:props.start})
  }catch{stop();error.value='계산을 시작하지 못했어요.'}
}
watch(()=>props.rows,()=>{stop();interval.value=undefined})
</script>
<template>
  <details class="lab my-3" @toggle="show=($event.target as HTMLDetailsElement).open">
    <summary>워크포워드 검증 · 200회 무작위 비교</summary>
    <template v-if="show">
      <select v-model="index" aria-label="이동 검증 전략" class="w-full"><option v-for="(r,i) in rows.slice(1)" :value="i+1" :key="r.id">{{r.name}}</option></select>
      <p>각 추첨 직전 100회 자료를 사용한 전략 기록을 25회씩 이동하며 비교해요. 수치는 같은 기간 무작위보다 한 장당 더 일치한 개수예요.</p>
      <template v-if="groups.length">
        <strong>{{groups.length}}구간 중 {{groups.filter(g=>g.delta>0).length}}구간 우위 · 평균 {{stats.mean.toFixed(3)}}개</strong>
        <p>최저 {{stats.min.toFixed(3)}} · 최고 {{stats.max.toFixed(3)}} · 표준편차 {{stats.sd.toFixed(3)}}</p>
        <div class="max-h-56 overflow-auto"><table><thead><tr><th>검증 회차</th><th>직전 100회</th><th>이후 25회</th></tr></thead>
          <tbody><tr v-for="g in groups" :key="g.to"><td>{{g.from}}~{{g.to}}</td><td>{{g.prior.toFixed(3)}}</td><td>{{g.delta.toFixed(3)}}</td></tr></tbody>
        </table></div>
      </template>
      <p v-else>이동 검증은 125회 이상 선택하세요.</p>
      <button class="secondary-button" @click="busy?stop():run()">{{busy?'계산 중단':'무작위 200회 반복'}}</button>
      <p v-if="interval">선택 기간 전체에서 회차당 5장씩 반복한 무작위 평균의 가운데 약 95% 범위는 {{interval.low.toFixed(3)}}~{{interval.high.toFixed(3)}}개예요. 선택 전략은 {{chosen.mean.toFixed(3)}}개예요. 미래 성적을 보장하지 않아요.</p>
      <p role="status">{{error}}</p>
    </template>
  </details>
</template>
