<script setup lang="ts">
import {computed,ref,watch,nextTick} from 'vue'
import {ExternalLink,Copy,ClipboardCheck} from 'lucide-vue-next'
import type {LotteryTab} from '../../types/lottery'
import {entries} from '../../book'
import {desk,saveDesk} from '../../desk'
import {duplicateRows,parseLines} from '../../utils/desk'
import {formatCode,dayKST,latestPurchaseDay,assess,type Purchase} from '../../utils/ledger'
import {drawTime,nextDraw} from '../../utils/results'
import {copyText} from '../../utils/clipboard'
import {randomId} from '../../utils/random'
import {money,label} from '../../utils/week'
const props=defineProps<{game:LotteryTab,round:number,codes:string[],record:(rows:Purchase[])=>boolean}>()
const text=ref(''),note=ref(''),checked=ref<number[]>([]),msg=ref(''),date=ref(dayKST())
const pendingOnly=ref(false)
const latest=computed(()=>Number.isInteger(props.round)&&props.round>0&&props.round<10000?latestPurchaseDay(props.game,props.round):'')
const preview=computed(()=>{
  try{
    const codes=text.value.trim()?parseLines(props.game,text.value):props.codes
    const flags=duplicateRows(props.game,props.round,codes,entries.value)
    const purchased=new Map<string,number>()
    for(const p of entries.value)if(p.game===props.game&&p.round===props.round)purchased.set(p.code,(purchased.get(p.code)??0)+1)
    return {rows:codes.map((code,i)=>{
      const have=purchased.get(code)??0
      if(have)purchased.set(code,have-1)
      return {code,duplicate:flags[i],registered:have>0}
    }),error:''}
  }catch(e){return {rows:[],error:(e as Error).message}}
})
watch(pendingOnly,()=>{checked.value=[]})
const chosen=computed(()=>preview.value.rows.filter((_,i)=>checked.value.includes(i)))
watch([()=>props.round,()=>props.game],()=>{text.value='';date.value=latest.value;note.value='';checked.value=[];msg.value=''},{immediate:true})
watch(preview,()=>{
  msg.value=checked.value.length?'대조 정보가 바뀌어 선택을 해제했어요. 확인 후 다시 골라 주세요.':''
  checked.value=[]
})
const format=(s:string)=>formatCode(props.game,s)
async function copy(s:string){msg.value=await copyText(format(s))?'선택한 번호 한 줄을 복사했어요.':'복사하지 못했어요. 번호를 직접 선택해 주세요.'}
function valid(){
  if(!latest.value||props.round>nextDraw(props.game,Date.now()).round||!chosen.value.length||chosen.value.length>5){
    msg.value='회차와 선택한 게임 수를 확인하세요. 한 번에 1~5게임까지 가능해요.';return false
  }
  return true
}
function store(){
  if(!valid())return
  if(!date.value||date.value>latest.value){msg.value='구매일은 '+latest.value+'까지 선택해 주세요.';return}
  const codes=chosen.value.map(r=>r.code)
  if(!confirm(label(props.game)+' '+props.round+'회 · '+date.value+' · '+money(codes.length*1000)+'\n'+codes.map(format).join('\n')+
    (chosen.value.some(r=>r.duplicate)?'\n중복 후보가 있어요. 별도로 구매한 게임인지 확인하세요.':'')+
    '\n동행복권에서 이미 구매한 내역을 기록하고 추정 예치금에서 뺄까요?'))return
  const slip=randomId()
  try{
    const rows:Purchase[]=codes.map(code=>({id:randomId(),game:props.game,code,round:props.round,date:date.value,slip,cost:1000,online:true,strategy:'manual',origin:'온라인 직접 확인'}))
    if(props.record([...rows,...entries.value])){
      checked.value=[];text.value='';nextTick(()=>{msg.value=codes.length+'게임을 장부에 등록했어요.'})
    }
  }catch(e){msg.value=(e as Error).message}
}
const marks=computed(()=>desk.value.marks.filter(m=>m.game===props.game))
function mark(){
  if(!valid())return
  const at=Date.now()
  if(at>=drawTime(props.game,props.round)||marks.value.some(m=>m.round===props.round)){msg.value='추첨 전 한 회차에 한 번만 등록할 수 있어요.';return}
  if(saveDesk({marks:[{at,round:props.round,game:props.game,codes:chosen.value.map(v=>v.code),note:note.value},...desk.value.marks].slice(0,100)})){
    msg.value='개인 실험을 고정했어요. 장부에는 포함되지 않아요.';note.value=''
  }
}
function grade(game:LotteryTab,round:number,code:string){
  const r=assess({id:'',game,code,round,strategy:'manual',date:'',cost:1000})
  return r.rank===null?'발표 대기':r.rank===8?'보너스':r.rank?r.rank+'등':'미당첨'
}
</script>
<template>
<details class="paper24 desk26" open>
  <summary><ClipboardCheck class="inline" :size="19"/> 온라인 구매 확인 대기함</summary>
  <p>계획을 저장하면 여기에 표시돼요. 공식 사이트에서 직접 확인한 게임만 체크하세요. 앱에서 구매나 이체를 실행하지 않아요.</p>
  <a class="cta24" href="https://www.dhlottery.co.kr/userGuide" target="_blank" rel="noopener noreferrer">동행복권 이용 안내 <ExternalLink :size="16"/></a>
  <div class="pair25"><a href="https://www.dhlottery.co.kr/" target="_blank" rel="noopener noreferrer">공식 홈페이지 ↗</a><a href="https://www.dhlottery.co.kr/trms/home" target="_blank" rel="noopener noreferrer">이용약관 ↗</a></div>
  <p>성인 본인만 이용해 주세요. 충전 신청은 공식 마이페이지에서, 이체는 은행에서 직접 진행하세요. 한도·판매 시간은 공지를 확인하세요.</p>
  <label>내역에서 번호만 붙여넣기<textarea v-model="text" maxlength="4000" placeholder="한 줄에 한 게임 · 계정·계좌 정보 제외"/></label>
  <p v-if="text.trim()">계획 대신 붙여넣은 줄을 검토해요. 원문은 저장하지 않아요.</p>
  <p v-if="preview.error" role="alert">{{preview.error}}</p>
  <p v-else-if="!preview.rows.length">위에 계획을 추가하거나 번호를 입력해 주세요.</p>
  <label v-if="preview.rows.length"><input type="checkbox" v-model="pendingOnly"/> 확인 대기만 보기 · {{preview.rows.filter(r=>!r.registered).length}}게임</label>
  <div v-for="(row,i) in preview.rows" :key="i" v-show="!pendingOnly||!row.registered" class="line26">
    <label><input type="checkbox" :value="i" v-model="checked"/> {{i<5?String.fromCharCode(65+i):i+1}} · {{format(row.code)}} <b v-if="row.duplicate">중복 후보 {{row.registered?'· 장부 일치':'· 입력 내 중복'}}</b></label>
    <button class="secondary-button" :aria-label="(i+1)+'번째 줄 복사'" @click="copy(row.code)"><Copy :size="16"/></button>
  </div>
  <template v-if="preview.rows.length">
    <label>온라인 구매일<input type="date" :max="latest" v-model="date"/></label>
    <button class="cta24" :disabled="!chosen.length||chosen.length>5" @click="store">구매한 {{chosen.length}}게임 기록 · {{money(chosen.length*1000)}}</button>
    <p>장부만 바뀌어요. 조가 다르면 별도 게임이에요. 중복 후보는 확인 후 별도 구매분만 보관하세요.</p>
  </template>
  <details><summary>개인 실험 · 추첨 전 고정</summary>
    <p>선택한 줄을 기기 시간 기준으로 고정해요. 100건까지 보관하며 공식 인증 자료가 아니에요.</p>
    <input aria-label="실험 조건" v-model="note" maxlength="80" placeholder="고정 번호·전략 등 조건"/>
    <button class="secondary-button" @click="mark">선택한 번호를 실험으로 고정</button>
    <article v-for="m in marks" :key="m.at">
      <b>{{m.round}}회 · {{m.note}} · {{new Date(m.at).toLocaleString('ko-KR')}}</b>
      <p v-for="(code,i) in m.codes" :key="i">{{format(code)}} · {{grade(m.game,m.round,code)}}</p>
      <button class="secondary-button" @click="text=m.codes.map(format).join('\n')">검토 입력란으로 복사</button>
    </article>
  </details>
  <p role="status">{{msg}}</p>
</details>
</template>
