<script setup lang="ts">
import {ref,computed,watch,shallowRef,toRefs} from 'vue'
import {papers,isChecked,stamp} from '../../weekly'
import {commit,entries} from '../../book'
import {histories} from '../../utils/histories'
import {dayKST,formatCode,type Checked,type Purchase} from '../../utils/ledger'
import {CircleDot,Ticket} from 'lucide-vue-next'
import {label,money,weekTitle,type Paper} from '../../utils/week'
import {lottoResult,pensionResult} from '../../utils/results'
import MatchedNumbers from './MatchedNumbers.vue'
import {randomId} from '../../utils/random'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{selected:string[],desk:{filter:string,game:'all'|LotteryTab,start:string,end:string}}>()
const {filter,game,start,end}=toRefs(props.desk)
import {drafts,draftKey,saved,patch,preset,focusId,today} from '../../workspace'
import {statuses} from '../../utils/workspace'
const rule=saved.value.lists[preset.value??-1]
preset.value=undefined
const focus=ref(focusId.value)
focusId.value=''
const limit=ref(10)
if(focus.value)Object.assign(props.desk,{filter:'all',start:'',end:''})
else if(rule)Object.assign(props.desk,{filter:rule.state,game:rule.game,start:rule.start,end:rule.end})
function match(p:Checked){
 switch(filter.value){
 case 'todo':return p.rank!==null&&!isChecked(p)
 case 'won':return !!p.rank
 case 'paid':return !!p.rank&&!!p.claimed
 case 'unclaimed':return !!p.rank&&!p.claimed
 case 'pending':return p.rank===null
 default:return true
 }
}
const matched=computed(()=>papers.value.filter(sheet=>sheet.some(p=>focus.value?p.id===focus.value:
 (!start.value||p.date>=start.value)&&(!end.value||p.date<=end.value)&&(game.value==='all'||p.game===game.value)&&match(p))))
const cursorKey='lotto-random:pending-paper'
function scope(){return [game.value,start.value,end.value].join('/')}
const resume=ref('')
try{
 const cursor=JSON.parse(sessionStorage.getItem(cursorKey)??'null')
 if(cursor?.scope===scope()&&filter.value==='todo')resume.value=cursor.id
}catch{/* 세션 저장소를 쓰지 못해도 대조는 가능해요. */}
const displayed=computed(()=>{
 const all=[...matched.value].sort((a,b)=>b[0]!.date.localeCompare(a[0]!.date))
 if(!resume.value||filter.value!=='todo')return all
 const i=all.findIndex(s=>s[0]?.id===resume.value)
 return i<=0?all:[all[i]!,...all.slice(0,i),...all.slice(i+1)]
})
watch([game,start,end,filter],()=>{resume.value='';limit.value=10})
function remember(e:Event,id:string){
 if(filter.value!=='todo'||!(e.target as HTMLDetailsElement).open)return
 try{sessionStorage.setItem(cursorKey,JSON.stringify({scope:scope(),id}))}catch{/* 저장소 제한 */}
}
const notes=ref('')
const count=computed(()=>displayed.value.reduce((s,sheet)=>s+sheet.filter(match).length,0))
function saveList(){
 const name=prompt('홈에 고정할 목록 이름 · 최대 20개')?.trim()
 if(name&&name.length<=32)patch({lists:[{name,game:game.value,state:filter.value,start:start.value,end:end.value},...saved.value.lists.filter(r=>r.name!==name)]})
}
const deleted=shallowRef<{before:Purchase[],after:Purchase[]}>()
function clearLocations(sheet:Checked[]){
 if(!confirm(sheet.length+'게임의 위치와 이동 이력을 모두 지울까요? 다음 변경 전 10초 동안 취소할 수 있어요.'))return
 const before=entries.value
 if(change(sheet.map(p=>p.id),r=>({...r,place:undefined,moves:undefined}))){
   const after=entries.value
   deleted.value={before,after}
   setTimeout(()=>{if(deleted.value?.after===after)deleted.value=undefined},10000)
 }
}
function undoLocation(){
 if(deleted.value?.after===entries.value){
  try{commit(deleted.value.before);deleted.value=undefined;notes.value='위치 기록을 복구했어요.'}catch(e){notes.value=(e as Error).message}
 }
}
function change(ids:string[],fn:(p:Purchase)=>Purchase){
  try{
    const set=new Set(ids)
    commit(entries.value.map(p=>set.has(p.id)?fn(p):p))
    notes.value='장부에 저장했어요.';return true
  }catch(e){notes.value=(e as Error).message;return false}
}
function bind(){
  const group=entries.value.filter(p=>props.selected.includes(p.id))
  if(group.length<2||group.length>5||group.some(p=>p.date!==group[0]!.date||p.game!==group[0]!.game||p.round!==group[0]!.round)){
    notes.value='구매 내역에서 같은 구매일·복권·회차의 2~5개를 선택하세요.';return
  }
  if(!confirm('선택한 게임을 장부 순서대로 새 용지에 묶을까요? 기존 위치와 메모는 각 줄에 유지됩니다.'))return
  const slip=randomId()
  change(props.selected,p=>({...p,slip}))
}
function meta(sheet:Checked[],key:'place'|'note'|'shop'){
  if(sheet.length>1){
    const index=prompt(sheet.map((p,i)=>String(i+1)+'줄 · '+(p[key]||'없음')).join('\n')+'\n수정할 줄 번호를 입력하세요. 전체는 0이에요.','1')
    if(index===null||!/^\d+$/.test(index)||Number(index)>sheet.length)return
    if(Number(index))sheet=[sheet[Number(index)-1]!]
    else if(!confirm('모든 줄을 같은 내용으로 바꿀까요?'))return
  }
  const value=prompt((key==='place'?'보관 위치':key==='note'?'개인 메모':'구매처')+' · 선택한 줄에 적용 (140자)',sheet[0]![key]??'')
  if(value===null)return
  change(sheet.map(p=>p.id),p=>({...p,[key]:value.trim(),...(key==='place'&&p.place!==value?{moves:[dayKST()+' '+(value.trim()||'삭제'),...p.moves??[]].slice(0,10)}:{})}))
}
function explain(p:Checked){
  const d=histories[p.game].draws[p.round-1]
  if(!d)return '발표 대기'
  if('numbers' in d){
    const r=lottoResult(p.code.match(/../g)!.map(Number),d)
    return '본 번호 '+r.matches+'개 일치 · 보너스 '+(r.bonus?'일치':'불일치')
  }
  const r=pensionResult({group:Number(p.code[0]),number:p.code.slice(1)},d)
  return '조 '+(r.group?'일치':'불일치')+' · 오른쪽부터 '+(r.suffix?[...p.code.slice(-r.suffix)].reverse().join(' → ')+' · ':'')+r.suffix+'자리 일치 · 보너스 '+(p.code.slice(1)===d.bonus?'일치':'불일치')
}
function verify(sheet:Checked[]){
  if(sheet.some(p=>p.rank===null))return
  const marked=sheet.every(isChecked)
  change(sheet.map(p=>p.id),p=>({...p,seen:marked?undefined:stamp(sheet.find(r=>r.id===p.id)!)}))
}
function schedule(p:Checked){
 const {day,amount}=draft(p)
 if(!day||!amount||amount<1){notes.value='예정일과 금액을 입력하세요.';return}
 if(change([p.id],r=>({...r,schedule:[...r.schedule??[],{day,amount}]})))delete draft(p).amount
}
function unschedule(p:Checked,k:number){
 const due=p.schedule![k]!
 if(confirm(due.day+' '+money(due.amount)+' 지급 예정을 지울까요?'))change([p.id],r=>({...r,schedule:r.schedule?.filter((_,i)=>i!==k)}))
}
function draft(p:Checked){
  const key=draftKey(p)
  if(!drafts.has(key))drafts.set(key,{day:dayKST()})
  return drafts.get(key)!
}
function pay(p:Checked,remove=false){
  const payments=[...p.payments??[]]
  if(remove){
    if(!confirm('마지막 입금 기록을 지울까요?'))return
    payments.pop()
  }else{
    const {day,amount}=draft(p)
    if(!day||day>dayKST()||!amount||amount<1){notes.value='실제 입금일과 금액을 확인하세요.';return}
    payments.push({day,amount})
  }
  if(change([p.id],r=>({...r,payments}))&&!remove)delete draft(p).amount
}
function expected(p:Checked){
  const s=prompt('예상 실수령 합계(원)',String(p.expected??0))
  if(!s)return
  const n=prompt('예정 지급 횟수',String(p.periods??1))
  if(n)change([p.id],r=>({...r,expected:Number(s),periods:Number(n)}))
}
const group=(sheet:Checked[])=>weekTitle(sheet[0]!.date,today.value)
const day=(d:string)=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일'
function state(sheet:Checked[]){
  if(sheet[0]!.rank===null)return '추첨 전'
  const best=Math.min(...sheet.map(p=>p.rank||99))
  return best===99?'당첨 없음':(best===8?'보너스':best+'등')+' 당첨'
}
const paid=(p:Paper)=>p.payments?.reduce((s,n)=>s+n.amount,0)??0
</script>
<template>
<section class="weekly">
  <div class="filters25"><button v-for="k in (['all','todo','unclaimed'] as const)" :key="k" :aria-pressed="filter===k&&!focus" @click="focus='';filter=k">{{statuses[k]}}</button></div>
  <details class="text-sm"><summary>{{start||end||focus||game!=='all'||!['all','todo','unclaimed'].includes(filter)?'필터 적용 중 · '+statuses[filter as keyof typeof statuses]:'필터 더 보기'}}</summary>
    <div class="grid gap-3 pb-2">
      <label>상태<select v-model="filter" @change="focus=''"><option v-for="(name,k) in statuses" :key="k" :value="k">{{name}}</option></select></label>
      <label>복권<select v-model="game"><option value="all">두 복권</option><option value="lotto">로또</option><option value="pension">연금복권</option></select></label>
      <div class="pair25"><label>산 날 시작<input type="date" v-model="start"></label><label>산 날 끝<input type="date" v-model="end"></label></div>
      <div class="flex flex-wrap gap-2"><button class="secondary-button" @click="saveList">홈에 목록 저장</button>
      <button v-if="start||end||focus||game!=='all'||filter!=='all'" class="secondary-button" @click="start='';end='';focus='';game='all';filter='all'">필터 해제</button></div>
    </div>
  </details>
  <button v-if="selected.length" class="secondary-button" @click="bind">선택한 게임 묶기</button>
  <p role="status" :class="{'sr-only':!papers.length&&!notes}">{{displayed.length}}장, {{count}}게임 {{notes}}</p>
  <p v-if="filter==='todo'&&displayed.length" class="lead">용지를 다 맞춰 보면 다음 용지로 이어져요.</p>
  <button class="secondary-button" v-if="deleted?.after===entries" @click="undoLocation">위치 삭제 취소</button>
  <p v-if="!displayed.length" class="lead py-8 text-center">{{papers.length?'조건에 맞는 복권이 없어요.':'아직 등록한 복권이 없어요.'}}</p>
  <div>
  <template v-for="(sheet,i) in displayed.slice(0,limit)" :key="sheet[0]!.id">
  <h3 v-if="!i||group(sheet)!==group(displayed[i-1]!)" class="pt-3 pb-1 text-sm font-semibold text-slate-500 dark:text-slate-300">{{group(sheet)}}</h3>
  <details :open="!i&&(filter==='todo'||!!focus)" @toggle.self="remember($event,sheet[0]!.id)">
    <summary class="list-row">
      <span class="tile" :class="sheet[0]!.game"><component :is="sheet[0]!.game==='lotto'?CircleDot:Ticket" :size="21" aria-hidden="true"/></span>
      <span class="min-w-0 flex-1"><b>{{label(sheet[0]!.game)}} {{sheet[0]!.round}}회</b><small>{{sheet.length}}게임 · {{day(sheet[0]!.date)}}에 샀어요</small></span>
      <span class="shrink-0 text-right text-sm font-semibold text-slate-500 dark:text-slate-300"><span :class="{point:sheet.some(p=>p.rank)}">{{state(filter==='unclaimed'?sheet.filter(match):sheet)}}</span><small v-if="sheet[0]!.rank!==null&&!sheet.every(isChecked)">확인 전</small></span>
    </summary>
    <div class="mb-3 space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
    <div v-for="(p,j) in sheet" :key="p.id" :class="{'selected25':filter==='unclaimed'&&match(p)||focus===p.id}" class="border-t border-slate-200 pt-3 first:border-0 first:pt-0 dark:border-slate-700">
      <strong>{{String.fromCharCode(65+j)}}줄 · {{p.rank===null?'추첨 전':p.rank===8?'보너스':p.rank?p.rank+'등':'당첨 없음'}}</strong>
      <MatchedNumbers :item="p"/><p>{{explain(p)}}</p>
      <p v-if="p.seen&&!isChecked(p)" role="alert" class="font-bold">이전 확인 후 이력이 변경됐어요. 다시 대조하세요.</p>
      <button class="secondary-button" v-if="p.rank" @click="change([p.id],r=>({...r,claimed:!r.claimed}))">{{p.claimed?'미수령으로 되돌리기':'수령 완료로 표시'}}</button>
      <details v-if="p.rank||p.payments?.length||p.schedule?.length" :open="focus===p.id"><summary>입금 {{money(paid(p))}} · {{p.payments?.length??0}}회</summary>
        <p>세전 {{p.prize===null?'금액 미정':money(p.prize)}} · 수령 완료 표시는 별도예요.</p>
        <button class="secondary-button" @click="expected(p)">예상 수령액과 횟수 설정</button>
        <p v-if="p.periods">예상 {{money(p.expected!)}} · 잔여 {{money(Math.max(0,p.expected!-paid(p)))}} · 남은 {{Math.max(0,p.periods-(p.payments?.length??0))}}회</p>
        <p v-for="(t,k) in p.payments" :key="k">{{t.day}}　{{money(t.amount)}}</p>
        <input type="date" aria-label="실제 입금일" v-model="draft(p).day"/><input type="number" placeholder="입금액" aria-label="입금액" v-model="draft(p).amount"/>
        <p>날짜와 금액을 입력하고 실제 입금 또는 예정 중 하나를 선택하세요. 입력 중에는 이 탭에서만 보관해요.</p>
        <button class="secondary-button" @click="pay(p)">입금 추가</button>
        <button class="secondary-button" @click="schedule(p)">예정표에 추가</button>
        <button class="secondary-button" v-if="draft(p).amount" @click="delete draft(p).amount">입력 취소</button>
        <p v-for="(t,k) in p.schedule" :key="'due'+k">예정 {{t.day}}　{{money(t.amount)}} <button class="secondary-button" @click="unschedule(p,k)">예정 삭제</button></p>
        <button v-if="p.payments?.length" class="secondary-button" @click="pay(p,true)">마지막 입금 취소</button>
      </details>
    </div>
    <div class="flex flex-wrap gap-1">
      <button class="secondary-button" @click="meta(sheet,'place')">보관 위치</button>
      <button class="secondary-button" @click="meta(sheet,'shop')">구매처</button>
      <button class="secondary-button" @click="meta(sheet,'note')">메모</button>
    </div>
    <details v-if="sheet.some(p=>p.place||p.note||p.shop||p.moves?.length)"><summary>개인 기록 보기</summary>
      <p v-for="p in sheet" :key="p.id" class="break-all">{{formatCode(p.game,p.code)}} · {{p.shop}} {{p.place}} {{p.note}} {{p.moves?.join(' / ')}}</p>
      <button class="secondary-button" @click="clearLocations(sheet)">위치 기록 지우기</button>
    </details>
    <button v-if="sheet[0]!.rank!==null" class="cta24" @click="verify(sheet)">{{sheet.every(isChecked)?'확인 취소':'이 용지 확인 완료'}}</button>
    </div>
  </details>
  </template>
  </div>
  <button class="secondary-button" v-if="displayed.length>limit" @click="limit+=10">더 보기</button>
</section>
</template>