<script setup lang="ts">
import {computed} from 'vue'
import {tokens,alignTokens} from '../../utils/receipt'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab,text:string,alternate?:string[]}>()
const emit=defineEmits<{'update:text':[value:string]}>()
const rows=computed(()=>props.text.split('\n').map((line,i)=>{
  const current=tokens(props.game,line)
  return {current,other:alignTokens(props.game,current,tokens(props.game,props.alternate?.[i]??''))}
}))
function replace(row:number,index:number,value:string){
  const lines=props.text.split('\n')
  const next=rows.value[row]!.current.slice()
  next[index]=value
  if(props.game==='lotto')next.sort()
  lines[row]=next.join(props.game==='lotto'?' ':'')
  emit('update:text',lines.join('\n'))
}
</script>
<template>
  <details class="lab" :open="!!alternate">
    <summary>숫자별 대조 · {{alternate?'다른 판독과 비교':'원본 확인'}}</summary>
    <p>입력한 번호 아래에 다른 판독 값이 있으면 눌러 바꿀 수 있어요. 줄 순서와 회차도 확인하세요.</p>
    <div v-for="(row,i) in rows" :key="i">
      <b>{{i+1}}번째 줄</b>
      <div v-if="row.current.length" class="flex gap-1 text-center tabular-nums">
        <div v-for="(n,j) in row.current" :key="j" class="min-w-0 flex-1">
          <span class="block rounded-md py-1 font-bold" :class="row.other[j]&&row.other[j]!==n?'bg-amber-200 text-black':'bg-slate-100 text-slate-900'">{{n}}{{game==='pension'&&!j?'조':''}}</span>
          <button v-if="row.other[j]&&row.other[j]!==n" type="button" class="mt-1 min-h-11 w-full rounded-lg border font-bold" :aria-label="(i+1)+'줄 '+n+' 대신 '+row.other[j]+' 적용'" @click="replace(i,j,row.other[j]!)">{{row.other[j]}}</button>
        </div>
      </div>
      <p v-else>입력칸에서 번호를 확인하세요.</p>
    </div>
    <p v-if="alternate&&alternate.length!==rows.length">줄 수가 달라요. 다른 판독 전체 {{alternate.join(' / ')}}</p>
  </details>
</template>
