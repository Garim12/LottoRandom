<script setup lang="ts">
import {computed,ref,watch,nextTick,onMounted,onUnmounted} from 'vue'
import {ExternalLink,Copy,ClipboardCheck} from 'lucide-vue-next'
import type {LotteryTab} from '../../types/lottery'
import {entries} from '../../book'
import {desk,saveDesk} from '../../desk'
import {duplicateRows,parseLines} from '../../utils/desk'
import {formatCode,dayKST,latestPurchaseDay,assess,type Purchase} from '../../utils/ledger'
import {drawTime,nextDraw} from '../../utils/results'
import {copyText} from '../../utils/clipboard'
import {randomId} from '../../utils/random'
import {native} from '../../sync'
import {weekly} from '../../weekly'
import {isSet,official,earliestDay,unbought,type Order} from '../../utils/dhPurchase'
import OrderFile from './OrderFile.vue'
import {money,label} from '../../utils/week'
const props=defineProps<{game:LotteryTab,round:number,codes:string[],record:(rows:Purchase[])=>boolean}>()
const emit=defineEmits<{order:[order:Order]}>()
const now=ref(Date.now())
const active=computed(()=>props.round===nextDraw(props.game,now.value).round)
const product=computed(()=>props.game==='lotto'?'로또6/45':'연금복권720+')
let timer:number
function refresh(){now.value=Date.now()}
onMounted(()=>{
  timer=window.setInterval(refresh,30000)
  window.addEventListener('focus',refresh)
  window.addEventListener('lucky-official',opened)
  document.addEventListener('visibilitychange',back)
})
onUnmounted(()=>{
  window.clearInterval(timer)
  window.removeEventListener('focus',refresh)
  window.removeEventListener('lucky-official',opened)
  document.removeEventListener('visibilitychange',back)
})
const text=ref(''),note=ref(''),checked=ref<number[]>([]),msg=ref(''),date=ref(dayKST())
const pendingOnly=ref(false)
const latest=computed(()=>Number.isInteger(props.round)&&props.round>0&&props.round<10000?latestPurchaseDay(props.game,props.round,dayKST(now.value)):'')
const earliest=computed(()=>latest.value?earliestDay(props.game,props.round):'')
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
watch(text,(value,previous)=>{if(previous.trim()&&!value.trim())date.value=latest.value})
watch(pendingOnly,()=>{checked.value=[]})
const chosen=computed(()=>preview.value.rows.filter((_,i)=>checked.value.includes(i)))
watch([()=>props.round,()=>props.game],()=>{text.value='';date.value=latest.value;note.value='';checked.value=[];msg.value=''},{immediate:true})
watch(preview,()=>{
  msg.value=checked.value.length?'대조 정보가 바뀌어 선택을 해제했어요. 확인 후 다시 골라 주세요.':''
  checked.value=[]
})
const format=(s:string)=>formatCode(props.game,s)
const selected=computed(()=>chosen.value.map(r=>r.code))
const fullSet=computed(()=>props.game==='pension'&&isSet(selected.value))
const amount=computed(()=>money(selected.value.length*1000))
const pending=computed(()=>preview.value.rows.flatMap((r,i)=>r.registered?[]:[i]))
// The app shows these below the official page: the selection here, otherwise what is still planned for the next draw.
// Numbers pasted for reconciliation are past purchases, so they count only when selected.
const strip=computed(()=>{
  const list=(game:LotteryTab)=>game===props.game&&selected.value.length?selected.value:
    unbought(weekly.value.plans,entries.value,game,nextDraw(game,now.value).round)
  const lotto=list('lotto'),pension=list('pension')
  return {lotto:lotto.slice(0,5),pension:pension.slice(0,5),cut:Math.max(lotto.length,pension.length)>5}
})
let visiting=false
function visit(e:MouseEvent){
  if(!native)return
  e.preventDefault()
  refresh()
  if(!active.value)return
  native.official(props.game,strip.value.lotto.join(),strip.value.pension.join())
}
// Sent by the app only after the browser was started.
function opened(){visiting=true}
function back(){
  if(document.hidden||!visiting)return
  visiting=false
  msg.value='구매를 마쳤다면 공식 구매 내역을 확인하고, 실제로 산 번호만 골라 기록하세요.'
}
function prepareOrder(order:Order){
  if((text.value.trim()||checked.value.length)&&!confirm('현재 대조 입력과 선택을 바꿀까요? 저장한 계획과 장부는 유지돼요.'))return false
  pendingOnly.value=false
  emit('order',order)
  void nextTick(()=>{
    if(props.game!==order.game||props.round!==order.round)return
    text.value=order.codes.map(format).join('\n')
    checked.value=[]
    date.value=order.date
  })
  return true
}
async function copy(s:string){msg.value=await copyText(format(s))?'선택한 번호 한 줄을 복사했어요.':'복사하지 못했어요. 번호를 직접 선택해 주세요.'}
async function copySelection(digitsOnly:boolean){
  const value=digitsOnly?selected.value[0]?.slice(1):selected.value.map(format).join('\n')
  if(value)msg.value=await copyText(value)?'복사했어요. 공식 사이트에서 회차와 번호를 확인하세요.':'복사하지 못했어요. 표시된 번호를 직접 선택하세요.'
}
function valid(){
  if(!latest.value||props.round>nextDraw(props.game,Date.now()).round||!chosen.value.length||chosen.value.length>5){
    msg.value='회차와 선택한 게임 수를 확인하세요. 한 번에 1~5게임까지 가능해요.';return false
  }
  return true
}
function store(){
  if(!valid())return
  if(earliest.value&&date.value<earliest.value){msg.value='구매일은 '+earliest.value+' 이후로 선택해 주세요.';return}
  if(!date.value||date.value>latest.value){msg.value='구매일은 '+latest.value+'까지 선택해 주세요.';return}
  const codes=chosen.value.map(r=>r.code)
  if(!confirm(label(props.game)+' '+props.round+'회 · '+date.value+' · '+money(codes.length*1000)+'\n'+codes.map(format).join('\n')+
    (chosen.value.some(r=>r.duplicate)?'\n중복 후보가 있어요. 별도로 구매한 게임인지 확인하세요.':'')+
    '\n동행복권에서 이미 구매한 내역을 기록하고 추정 예치금에서 뺄까요?'))return
  const slip=randomId()
  try{
    const rows:Purchase[]=codes.map(code=>({id:randomId(),game:props.game,code,round:props.round,date:date.value,slip,cost:1000,online:true,strategy:'manual',origin:'온라인 직접 확인'}))
    if(props.record([...rows,...entries.value])){
      checked.value=[];text.value='';date.value=latest.value;nextTick(()=>{msg.value=codes.length+'게임을 장부에 등록했어요.'})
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
  <summary id="purchase-ready" class="scroll-mt-24" tabindex="0"><ClipboardCheck class="inline" :size="19"/> 온라인 구매 확인 대기함</summary>
  <section class="official261" aria-label="공식 구매 안내">
    <h3>{{product}} · {{round||'회차 미선택'}}{{round?'회':''}}</h3>
    <p v-if="active">아래에서 번호를 복사하고 동행복권의 ‘바로구매’에서 직접 입력하세요. 판매 회차와 금액은 결제 전에 다시 확인하세요.</p>
    <p v-else>현재 추첨 예정 회차는 {{nextDraw(game,now).round}}회예요. 선택한 회차는 내역 대조만 가능해요.</p>
    <p v-if="active&&game==='lotto'">모바일 구매는 주말에 제한돼요. 판매 시간과 한도는 공식 안내를 확인하세요.</p>
    <p v-if="native&&active&&(strip.lotto.length||strip.pension.length)">구매 화면 아래에 {{[strip.lotto.length&&'로또 '+strip.lotto.length+'게임',strip.pension.length&&'연금복권 '+strip.pension.length+'장'].filter(Boolean).join(', ')}}의 번호가 표시돼요. 브라우저에 따라 잘리거나 안 보일 수 있으니 모두 보이는지 확인하세요. 도중에 다른 앱을 봤다면 앱 아이콘 대신 최근 앱 목록에서 돌아오세요. 아이콘으로 열면 구매 화면이 닫혀요.{{strip.cut?' 복권마다 5개까지만 보여요. 나머지는 해당 복권의 계획에서 번호를 골라 주세요.':''}}</p>
    <a v-if="active" class="cta24" :href="official[game]" target="_blank" rel="noopener noreferrer" @click="visit">동행복권에서 {{product}} 구매하기 <ExternalLink :size="16"/></a>
    <div class="pair25">
      <a href="https://www.dhlottery.co.kr/login" target="_blank" rel="noopener noreferrer">공식 로그인 ↗</a>
      <a href="https://www.dhlottery.co.kr/mypage/home" target="_blank" rel="noopener noreferrer">잔액·예치금 충전 ↗</a>
      <a href="https://www.dhlottery.co.kr/mypage/mylotteryledger" target="_blank" rel="noopener noreferrer">공식 구매 내역 ↗</a>
      <a href="https://www.dhlottery.co.kr/userGuide" target="_blank" rel="noopener noreferrer">이용 안내 ↗</a>
    </div>
    <details>
      <summary>가상계좌 입금과 구매 방법</summary>
      <p>19세 이상 본인이 공식 사이트에 로그인한 뒤 마이페이지에서 충전하기 → 가상계좌 입금을 선택하세요. 계좌와 금액을 확인하고 은행에서 이체한 뒤 공식 잔액을 확인하세요.</p>
      <p v-if="game==='pension'">낱장은 조와 여섯 자리를, 세트는 같은 번호의 1~5조를 확인하세요. 이미 판매된 번호가 있을 수 있어요.</p>
      <p>앱은 인증 정보와 계좌를 받지 않으며 구매·이체를 실행하지 않아요. 공식 사이트에서 돌아와도 기록은 바뀌지 않아요.</p>
      <div class="pair25"><a href="https://www.dhlottery.co.kr/" target="_blank" rel="noopener noreferrer">공식 홈페이지 ↗</a><a href="https://www.dhlottery.co.kr/trms/home" target="_blank" rel="noopener noreferrer">이용약관 ↗</a></div>
    </details>
  </section>
  <p>공식 구매 내역과 일치하는 게임만 직접 기록하세요. 자동으로 결제되거나 장부에 추가되지 않아요.</p>
  <OrderFile :game="game" :round="round" :pick-order="prepareOrder"/>
  <label>내역에서 번호만 붙여넣기<textarea v-model="text" maxlength="4000" placeholder="한 줄에 한 게임 · 계정·계좌 정보 제외"/></label>
  <p v-if="text.trim()">계획 대신 입력한 줄을 검토해요. 원문은 저장하지 않아요.</p>
  <button v-if="text" class="secondary-button" @click="text='';date=latest">입력 지우고 계획 보기</button>
  <p v-if="preview.error" role="alert">{{preview.error}}</p>
  <p v-else-if="!preview.rows.length">위에 계획을 추가하거나 번호를 입력해 주세요.</p>
  <label v-if="preview.rows.length"><input type="checkbox" v-model="pendingOnly"/> 확인 대기만 보기 · {{preview.rows.filter(r=>!r.registered).length}}게임</label>
  <div v-if="preview.rows.length" class="flex flex-wrap gap-2">
    <button v-if="pending.length>0&&pending.length<=5" class="secondary-button" @click="checked=[...pending]">미등록 {{pending.length}}게임 선택</button>
    <button v-if="selected.length" class="secondary-button" @click="checked=[]">선택 해제</button>
  </div>
  <div v-for="(row,i) in preview.rows" :key="i" v-show="!pendingOnly||!row.registered" class="line26">
    <label><input type="checkbox" :value="i" v-model="checked"/> {{i<5?String.fromCharCode(65+i):i+1}} · {{format(row.code)}} <b v-if="row.duplicate">중복 후보 {{row.registered?'· 장부 일치':'· 입력 내 중복'}}</b></label>
    <button class="secondary-button" :aria-label="(i+1)+'번째 줄 복사'" @click="copy(row.code)"><Copy :size="16"/></button>
  </div>
  <template v-if="preview.rows.length">
    <div v-if="selected.length" class="selection261">
      <strong aria-live="polite">{{fullSet?'1~5조 세트':product}} · {{selected.length}}게임 · {{amount}}</strong>
      <p v-if="selected.length>5" role="alert">한 번에 5게임까지 선택하세요.</p>
      <template v-else>
        <p class="whitespace-pre-line tabular-nums">{{selected.map(format).join('\n')}}</p>
        <button class="secondary-button" @click="copySelection(false)">선택 번호 복사</button>
        <button v-if="game==='pension'&&(fullSet||selected.length===1)" class="secondary-button" @click="copySelection(true)">여섯 자리만 복사</button>
      </template>
    </div>
    <label>온라인 구매일<input type="date" :min="earliest" :max="latest" v-model="date"/></label>
    <button class="cta24" :disabled="!chosen.length||chosen.length>5" @click="store">구매한 {{chosen.length}}게임 기록 · {{money(chosen.length*1000)}}</button>
    <p>장부만 바뀌어요. 조가 다르면 별도 게임이에요. 중복 후보는 확인 후 별도 구매분만 보관하세요.</p>
  </template>
  <p role="status">{{msg}}</p>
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
</details>
</template>
