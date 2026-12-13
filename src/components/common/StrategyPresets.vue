<script setup lang="ts">
import {validMix} from '../../utils/mix'
import {ref} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {readPresets,type Preset} from '../../utils/personal'
import {STRATEGIES} from '../../utils/lottoStrategies'
const props=defineProps<{game:LotteryTab,current:Omit<Preset,'name'>}>()
const emit=defineEmits<{apply:[value:Preset]}>()
const key='lotto-random:presets:'+props.game
const name=ref(''),notice=ref(''),rows=ref<Preset[]>([])
try {rows.value=readPresets(JSON.parse(localStorage.getItem(key)??'[]'))} catch {notice.value='프리셋을 불러올 수 없어요.'}
function write(next:Preset[]){
  try{localStorage.setItem(key,JSON.stringify(next));rows.value=next;name.value='';notice.value='이 기기에 저장했어요.'}
  catch{notice.value='저장 공간을 확인하세요.'}
}
function save(){
  const label=name.value.trim()
  if(!label)return
  if(props.current.strategy==='custom'&&(props.current.mix?!validMix(props.current.mix):!Object.values(props.current.weights).some(n=>n>0))){notice.value='가중치 한 개 이상을 올려 주세요.';return}
  const rest=rows.value.filter(r=>r.name!==label)
  if(rest.length>=20){notice.value='20개까지 저장할 수 있어요.';return}
  if(rest.length!==rows.value.length&&!confirm('같은 이름의 설정을 바꿀까요?'))return
  write([{...props.current,name:label,mix:props.current.mix?{...props.current.mix}:undefined,weights:{...props.current.weights}},...rest])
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
  <details class="my-3 rounded-2xl bg-black/20 p-3 text-sm">
    <summary class="cursor-pointer font-bold">내 전략 프리셋 · {{rows.length}}개</summary>
    <p class="my-2 text-xs leading-5">현재 전략과 분석 기간을 저장해요. AI 커스텀은 지금 비율을 저장하고 불러올 때 자동 조정을 꺼요.</p>
    <div class="flex gap-2"><input class="min-w-0 flex-1 rounded-xl bg-white px-3 text-slate-950" v-model="name" maxlength="24" placeholder="프리셋 이름" aria-label="프리셋 이름" @keydown.enter.prevent="save"/><button class="secondary-button" :disabled="!name.trim()" @click="save">프리셋 저장</button></div>
    <p role="status" class="mt-2 text-xs">{{notice}}</p>
    <div v-for="row in rows" :key="row.name" class="flex items-center gap-2 border-t border-white/20 py-2">
      <button class="flex-1 break-all text-left" @click="apply(row)"><b>{{row.name}}</b><small class="block">{{STRATEGIES.find(s=>s.id===row.strategy)?.name}} · {{row.period?row.period+'회':'전체'}} · 적용</small></button>
      <button class="min-h-11" :aria-label="row.name+' 삭제'" @click="remove(row)">삭제</button>
    </div>
  </details>
</template>
