<script setup lang="ts">
import {ref,computed} from 'vue'
import {Share2} from 'lucide-vue-next'
import {formatCode} from '../../utils/ledger'
import {watch} from 'vue'
import {native} from '../../sync'
import type {LottoDraw} from '../../utils/lottoHistory'
import type {PensionDraw} from '../../utils/pensionHistory'
import type {Checked} from '../../utils/ledger'
const props=defineProps<{draw:LottoDraw|PensionDraw,purchases:Checked[]}>()
const open=ref(false),hideBonus=ref(false),hideGroup=ref(false)
const design=ref(0),selected=ref(0)
const masks=ref<string[]>([])
const fields=['구매 번호','구매 금액','메모','구매처']
watch(()=>[props.draw,props.purchases[selected.value]?.id,open.value],()=>{masks.value=[];include.value=false})
const include=ref(false),note=ref('')
const image=computed(()=>{
  const draw=props.draw
  const lotto='numbers' in draw
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=630+48*masks.value.length
  const ctx=canvas.getContext('2d')!
  const gradient=ctx.createLinearGradient(0,0,1080,630)
  gradient.addColorStop(0,design.value===1?'#1e40af':design.value===2?'#9f1239':lotto?'#064e3b':'#4c1d95')
  gradient.addColorStop(1,'#0f172a')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,canvas.height)
  if(design.value===2){
    ctx.strokeStyle='#fecdd3';ctx.lineWidth=3;ctx.strokeRect(28,24,1024,canvas.height-48)
  }
  function line(text:string,x:number,y:number,size:number,color='#ffffff'){
    ctx.fillStyle=color;ctx.font='bold '+size+'px sans-serif';ctx.fillText(text,x,y,950)
  }
  line('행운번호    /    '+draw.date+' 추첨',64,84,33,'#ccfbf1')
  line((lotto?'로또 6/45':'연금복권 720+')+'    제'+draw.round+'회',64,185,62)
  const values=lotto?draw.numbers.map(String):[hideGroup.value?'●조':draw.group+'조',...draw.number]
  ctx.textAlign='center'
  values.forEach((v,i)=>{
    const x=540+(i-(values.length-1)/2)*140
    ctx.fillStyle=i===0&&!lotto?'#ddd6fe':'#fff'
    if(design.value===1)ctx.fillRect(x-58,252,116,116)
    else {ctx.beginPath();ctx.arc(x,310,58,0,Math.PI*2);ctx.fill()}
    line(v,x,328,v.endsWith('조')?42:52,'#0f172a')
  })
  ctx.textAlign='left'
  line('보너스   '+(hideBonus.value?'●●●':draw.bonus),64,454,42,'#fde68a')
  if(include.value && props.purchases.length)line('내 기록   '+props.purchases.length+'게임 중 '+props.purchases.filter(p=>p.rank).length+'게임 당첨',64,528,37)
  const p=props.purchases[selected.value]
  if(p)masks.value.forEach((k,i)=>line(k+'   '+([formatCode(p.game,p.code),p.cost.toLocaleString('ko-KR')+'원',p.note,p.shop][fields.indexOf(k)]?.slice(0,60)||'없음'),64,580+i*48,30))
  line('동행복권 공식 결과와 복권 원본을 확인하세요.',64,590+masks.value.length*48,26,'#cbd5e1')
  return canvas.toDataURL('image/png')
})
async function send(download=false){
  note.value=''
  try{
    const url=image.value
    if(native){native.shareImage(url.split(',')[1]!);return}
    const name=('numbers' in props.draw?'lotto':'pension')+'-'+props.draw.round+'.png'
    const file=new File([Uint8Array.from(atob(url.split(',')[1]!),c=>c.charCodeAt(0))],name,{type:'image/png'})
    if(!download && navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return}
    const a=document.createElement('a')
    a.href=url;a.download=name;a.click()
    note.value='PNG 파일을 내려받아 공유하세요.'
  }catch(e){if((e as Error).name!=='AbortError')note.value='이미지를 공유하지 못했어요.'}
}
</script>
<template>
  <button class="secondary-button" @click="open=!open" :aria-expanded="open"><Share2 :size="16"/>당첨 결과 이미지</button>
  <div v-if="open" class="space-y-2">
    <div class="grid grid-cols-3 gap-1"><button v-for="(label,i) in ['클래식','블루 타일','로즈 프레임']" :key="label" class="selector-mode" :class="{'selector-mode-active':design===i}" :aria-pressed="design===i" @click="design=i">{{label}}</button></div>
    <label class="block py-2"><input type="checkbox" v-model="hideBonus"/> 보너스 가리기</label>
    <label v-if="'group' in draw" class="block py-2"><input type="checkbox" v-model="hideGroup"/> 당첨 조 가리기</label>
    <p class="text-sm">당첨 조와 보너스는 위에서 가려요. 아래에서 구매 번호를 포함하면 구매한 조도 표시돼요.</p>
    <img class="w-full rounded-xl"  :src="image" alt="공유할 당첨 결과 미리보기"/>
    <label v-if="purchases.length" class="flex min-h-11 items-center gap-2"><input type="checkbox" v-model="include"/>내 구매 게임 수와 당첨 게임 수 포함</label>
    <details v-if="purchases.length"><summary>공유할 정보 선택 · 기본 숨김</summary>
    <select v-model="selected" aria-label="공유 대상"><option v-for="(p,i) in purchases" :key="p.id" :value="i">{{i+1}}번 기록 · {{p.date}}</option></select>
    <label v-for="f in fields" :key="f" class="flex gap-2 py-2"><input type="checkbox" :value="f" v-model="masks">{{f}} 포함</label>
    <small>선택한 정보가 이미지에 표시돼요. 공유 전 미리보기를 확인하세요.</small></details>
    <button class="secondary-button mr-2" @click="send()">이미지 공유</button>
    <button v-if="!native" class="secondary-button" @click="send(true)">PNG 저장</button>
    <p role="status">{{note}}</p>
  </div>
</template>
