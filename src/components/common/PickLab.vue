<script setup lang="ts">
import {ref,computed,watch,shallowRef} from 'vue'
import {histories} from '../../utils/histories'
import {comparePicks} from '../../utils/comparePicks'
import type {LotteryTab} from '../../types/lottery'
import {DEFAULT_STRATEGY_WEIGHTS,type StrategyWeights} from '../../utils/lottoStrategies'
import {saved,patch} from '../../workspace'
import type {Experiment} from '../../utils/workspace'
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
const end=ref(0)
const notes=computed(()=>saved.value.experiments.filter(e=>e.game===props.game))
const period=computed(()=>end.value||draws.value.length)
const sample=computed(()=>draws.value.slice(period.value-100,period.value))
function digest(){
 let h=0
 for(const c of JSON.stringify(sample.value))h=(Math.imul(31,h)+c.charCodeAt(0))|0
 return h.toString(16)
}
watch([a,b,draws,end],()=>{data.value=undefined;error.value=''},{flush:'sync'})
function store(){
 if(!data.value)return
 const note={game:props.game,round:period.value,seed:period.value*100,when:dayKST(),version:'2.7.0',digest:digest(),a:{...a.value},b:{...b.value},scores:data.value.map(r=>r.mean)}
 if(patch({experiments:[note,...saved.value.experiments].slice(0,30)}))error.value='실험을 저장했어요. 최신 30건을 보관해요.'
}
function replay(note:Experiment){
 if(note.round<100||note.round>draws.value.length){error.value='해당 회차가 없어요.';return}
 end.value=note.round;a.value={...note.a};b.value={...note.b}
 if(!['2.5.0','2.6.0','2.6.1','2.7.0'].includes(note.version)||note.digest!==digest()||note.seed!==period.value*100){error.value='실험 버전이나 이력이 달라졌어요.';return}
 run()
 if(data.value)error.value=data.value.every((d,i)=>d.mean===note.scores[i])?'저장한 평균값과 일치해요.':'평균값이 달라요.'
}
function pct(w:StrategyWeights,k:keyof StrategyWeights){
 return Math.round(1000*w[k]/(Object.values(w).reduce((s,v)=>s+v,0)||1))/10
}
function run(){
  try{
    if([a.value,b.value].some(w=>!Object.values(w).some(n=>n>0)))throw Error()
    data.value=comparePicks(sample.value,a.value,b.value)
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
  <p>{{period-99}}~{{period}}회 · 같은 난수로 5게임씩 50묶음을 비교해요. 비교용 비율은 실제 설정에 영향을 주지 않아요.</p>
  <div class="grid grid-cols-2 gap-3">
    <div v-for="(w,i) in [a,b]" :key="i" class="min-w-0">
      <div class="mix25"><i v-for="(_,k) in weights" :key="k" :style="{width:pct(w,k)+'%'}"></i></div>
      <b>설정 {{i?'B':'A'}}</b>
      <label v-for="(name,k) in weights" :key="k">{{name}} {{pct(w,k)}}%
      <input type="range" min="0" max="10" step=".5" :value="w[k]" @input="set(w,k,$event)"/></label>
      <small v-if="game==='pension'">조는 수열 제외 · {{w.ml+w.frequency+w.gap?ratio({...w,fibonacci:0}):'균등 선택'}}</small>
    </div>
  </div>
  <p>학습 50%는 후보 점수에 주는 비중이에요. 고정·제외 조건은 적용하지 않아요. 평균은 {{game==='lotto'?'고유 번호':'서로 다른 위치와 숫자 쌍'}} 수이며 당첨 확률과 무관해요.</p>
  <button v-if="end" class="secondary-button" @click="end=0">최신 회차로</button>
  <button class="cta24" @click="run">50묶음 비교하기</button>
  <details v-if="data"><summary>난수 민감도 · 10세트 비교</summary>
    <p>같은 조건에서 5묶음씩 평균을 내요. 고유 숫자 수가 A보다 B에서 더 많았던 세트는 {{data[1]!.runs.filter((v,i)=>v>data![0]!.runs[i]!).length}}개예요. 당첨 성적과는 무관해요.</p>
    <div v-for="(v,i) in data[0]!.runs" :key="i" class="pair25"><label>A {{v}}<progress max="30" :value="v"/></label><label>B {{data[1]!.runs[i]}}<progress max="30" :value="data[1]!.runs[i]"/></label></div>
  </details>
  <button class="secondary-button" v-if="data" @click="store">실험 노트에 저장</button>
  <details><summary>AI 실험 노트 · {{notes.length}}건</summary>
    <button class="row25" v-for="(n,i) in notes" :key="i" @click="replay(n)">{{n.when}} · {{n.round}}회 · {{n.scores.join(' / ')}} · 재현</button>
  </details>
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
