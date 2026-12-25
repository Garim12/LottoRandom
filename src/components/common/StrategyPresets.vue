<script setup lang="ts">
import {ratio} from '../../utils/generation'
import {validMix} from '../../utils/mix'
import {ref} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {readPresets,type Preset} from '../../utils/personal'
import {STRATEGIES} from '../../utils/lottoStrategies'
const props=defineProps<{game:LotteryTab,current:Omit<Preset,'name'>}>()
const emit=defineEmits<{apply:[value:Preset]}>()
const key='lotto-random:presets:'+props.game
const name=ref(''),notice=ref(''),rows=ref<Preset[]>([])
let raw:string|null=null,invalid=false
function load(){
  try{
    raw=localStorage.getItem(key)
    const data=JSON.parse(raw??'[]')
    rows.value=readPresets(data)
    invalid=!Array.isArray(data)||rows.value.length!==data.length
  }catch{invalid=true}
  if(invalid)notice.value='프리셋 원본을 보호 중이에요. 백업을 확인하세요.'
}
load()
function write(next:Preset[]){
  if(invalid)return
  try{
    if(localStorage.getItem(key)!==raw){load();notice.value='다른 창의 변경을 반영했어요. 다시 선택하세요.';return}
    const text=JSON.stringify(next)
    localStorage.setItem(key,text)
    if(localStorage.getItem(key)!==text)throw Error()
    raw=text;rows.value=next;name.value='';notice.value='이 기기에 저장했어요.'}
  catch{notice.value='저장 공간을 확인하세요.'}
}
function save(){
  const label=name.value.trim()
  if(!label)return
  if(props.current.strategy==='custom'&&(props.current.mix?!validMix(props.current.mix):!Object.values(props.current.weights).some(n=>n>0))){notice.value='가중치 한 개 이상을 올려 주세요.';return}
  const rest=rows.value.filter(r=>r.name!==label)
  if(rest.length>=20){notice.value='20개까지 저장할 수 있어요.';return}
  if(rest.length!==rows.value.length&&!confirm('같은 이름의 설정을 바꿀까요?'))return
  const old=rows.value.find(r=>r.name===label)
  const previous=old?[{...old,previous:undefined},...old.previous??[]].slice(0,10):[]
  write([{...props.current,name:label,version:(old?.version??(old?1:0))+1,previous,mix:props.current.mix?{...props.current.mix}:undefined,weights:{...props.current.weights}},...rest])
  if(!name.value)apply(rows.value[0]!)
}
function remove(row:Preset){
  if(confirm('프리셋 ‘'+row.name+'’을 삭제할까요?'))write(rows.value.filter(r=>r!==row))
}
function apply(row:Preset){
  try{
    if(row.strategy==='custom')localStorage.setItem('lotto-random:auto:'+props.game,'false')
    emit('apply',{...row,weights:{...row.weights}})
    notice.value=row.name+' 적용 · 다음 생성부터 반영돼요.'
  }catch{notice.value='저장소 사용을 허용하세요.'}
}
</script>
<template>
  <details class="my-3 rounded-2xl bg-slate-100 dark:bg-slate-900 p-3 text-sm">
    <summary class="cursor-pointer font-bold">내 전략 프리셋 · {{rows.length}}개</summary>
    <p class="my-2 text-xs leading-5">현재 전략과 분석 기간을 저장해요. AI 커스텀은 지금 비율을 저장하고 불러올 때 자동 조정을 꺼요.</p>
    <div class="flex gap-2"><input class="min-w-0 flex-1 rounded-xl" v-model="name" maxlength="24" placeholder="프리셋 이름" aria-label="프리셋 이름" @keydown.enter.prevent="save"/><button class="secondary-button" :disabled="!name.trim()" @click="save">프리셋 저장</button></div>
    <p role="status" class="mt-2 text-xs">{{notice}}</p>
    <div v-for="row in rows" :key="row.name">
      <div class="flex items-center gap-2 border-t border-slate-200 dark:border-slate-700 py-2">
      <button class="flex-1 break-all text-left" @click="apply(row)"><b>{{row.name}} v{{row.version??1}}</b><small class="block">{{STRATEGIES.find(s=>s.id===row.strategy)?.name}} · {{row.period?row.period+'회':'전체'}} · 적용</small></button>
      <button class="min-h-11" :aria-label="row.name+' 삭제'" @click="remove(row)">삭제</button>
      </div>
      <details v-if="row.previous?.length" class="text-xs">
        <summary>이전 설정 비교 · 불러오기</summary>
        <button v-for="p in [row,...row.previous]" :key="p.version??1" class="block min-h-11 w-full border-t border-slate-200 dark:border-slate-700 py-2 text-left" @click="apply(p)">
          v{{p.version??1}} · {{STRATEGIES.find(s=>s.id===p.strategy)?.name}} · {{p.period||'전체'}}회
          {{p.strategy==='custom'?ratio(p.weights,p.mix):''}} · 적용
        </button>
      </details>
    </div>
  </details>
</template>
