<script setup lang="ts">
import {ref,computed,watch,shallowRef} from 'vue'
import {histories} from '../../utils/histories'
import {comparePicks} from '../../utils/comparePicks'
import type {LotteryTab} from '../../types/lottery'
import {DEFAULT_STRATEGY_WEIGHTS,type StrategyWeights} from '../../utils/lottoStrategies'
import {entries} from '../../book'
import {weekly} from '../../weekly'
import {dayKST,choices} from '../../utils/ledger'
import {plusDays} from '../../utils/week'
import {ratio} from '../../utils/generation'
const props=defineProps<{game:LotteryTab}>()
const a=ref({...DEFAULT_STRATEGY_WEIGHTS}),b=ref({ml:6,frequency:1,gap:1,fibonacci:0})
const data=shallowRef<ReturnType<typeof comparePicks>>(),error=ref('')
const weights={ml:'학습',frequency:'출현',gap:'미출현',fibonacci:'수열'}
const draws=computed(()=>histories[props.game].draws)
watch([a,b,draws],()=>{data.value=undefined;error.value=''},{deep:false})
function run(){
  try{
    if([a.value,b.value].some(w=>!Object.values(w).some(n=>n>0)))throw Error()
    data.value=comparePicks(draws.value.slice(-100),a.value,b.value)
  }catch{error.value='각 설정에서 한 가지 이상 비율을 올려 주세요.'}
}
function set(w:StrategyWeights,k:keyof StrategyWeights,e:Event){
  w[k]=Number((e.target as HTMLInputElement).value);data.value=undefined;error.value=''
}
const profile=computed(()=>{
  const rows=entries.value.filter(p=>p.game===props.game&&p.date>=plusDays(dayKST(),-83))
  const counts=new Map<string,number>()
  for(const r of rows){
    for(const key of r.game==='lotto'?r.code.match(/../g)!:[r.code[0]+'조','끝 '+r.code.at(-1)])counts.set(key,(counts.get(key)??0)+1)
  }
  return {n:rows.length,top:[...counts].sort((a,b)=>b[1]-a[1]).slice(0,6),choices:choices.map(s=>({name:s.name,n:rows.filter(p=>p.strategy===s.id).length})).filter(s=>s.n).sort((a,b)=>b.n-a.n)}
})
</script>
<template><section class="weekly mb-3">
<details class="paper24"><summary>AI 비율 실험 · 내 조건으로 비교</summary>
  <p>최근 100회 · 같은 난수로 5게임씩 50묶음을 비교해요. 비교용 비율은 실제 설정에 영향을 주지 않아요.</p>
  <div class="grid grid-cols-2 gap-3">
    <div v-for="(w,i) in [a,b]" :key="i" class="min-w-0">
      <b>설정 {{i?'B':'A'}}</b>
      <label v-for="(name,k) in weights" :key="k">{{name}} {{w[k]}}
      <input type="range" min="0" max="10" step=".5" :value="w[k]" @input="set(w,k,$event)"/></label>
      <small>{{ratio(w)}}</small>
    </div>
  </div>
  <button class="cta24" @click="run">50묶음 비교하기</button>
  <p role="status">{{error}}</p>
  <div v-for="(d,i) in data" :key="i">
    <b>{{i?'B':'A'}} · {{game==='lotto'?'고유 번호':'서로 다른 위치·숫자'}} 평균 {{d.mean}}개</b>
    <progress class="accent-emerald-700 w-full" :value="d.mean" max="30"></progress>
    <p>범위 {{d.min}}~{{d.max}} · 평균 반복 {{(30-d.mean).toFixed(2)}}칸 <span v-if="game==='pension'">· 평균 {{d.groups}}개 조</span></p>
    <details><summary>첫 묶음 펼쳐 보기</summary><p v-for="(r,j) in d.first" :key="j">{{game==='lotto'?r.join(' '):r[0]+'조 '+r.slice(1).join('')}}</p></details>
  </div>
  <p>번호가 다양해져도 한 게임의 당첨 확률은 같아요.</p>
</details>
<details v-if="weekly.analyze" class="paper24"><summary>최근 12주 내 선택 성향</summary>
<p>장부 {{profile.n}}게임 · 자주 선택한 번호</p>
<p>{{profile.top.map(([k,n])=>k+' '+n+'회').join(' · ')}}</p>
<p v-for="r in profile.choices" :key="r.name">{{r.name}} · {{r.n}}게임 · {{Math.round(r.n/profile.n*100)}}%</p></details>
</section></template>
