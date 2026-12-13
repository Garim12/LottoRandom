<script setup lang="ts">
import {ref,computed,watch,reactive} from 'vue'
import {papers,isChecked,stamp} from '../../weekly'
import {commit,entries} from '../../book'
import {histories} from '../../utils/histories'
import {dayKST,formatCode,type Checked,type Purchase} from '../../utils/ledger'
import {label,money,plusDays,type Paper} from '../../utils/week'
import {lottoResult,pensionResult} from '../../utils/results'
import MatchedNumbers from './MatchedNumbers.vue'
import {randomId} from '../../utils/random'
const props=defineProps<{selected:string[],week?:{start:string,filter:string}}>()
const filter=ref(props.week?.filter??'todo'),limit=ref(6)
const start=ref(props.week?.start??'')
const displayed=computed(()=>papers.value.filter(sheet=>(!start.value||sheet.some(r=>r.date>=start.value&&r.date<plusDays(start.value,7)))&&sheet.some(p=>filter.value==='all'||(filter.value==='todo'?p.rank!==null&&!isChecked(p):filter.value==='won'?!!p.rank:p.rank===null))))
const notes=ref('')
watch(filter,()=>limit.value=6)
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
  const value=prompt((key==='place'?'보관 위치':key==='note'?'개인 메모':'구매처')+' · 용지 전 줄에 적용 (140자)',sheet[0]![key]??'')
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
const drafts=reactive(new Map<string,{day:string,amount?:number}>())
function draft(p:Checked){
  const key=JSON.stringify([p.id,p.game,p.round,p.code])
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
const paid=(p:Paper)=>p.payments?.reduce((s,n)=>s+n.amount,0)??0
</script>
<template>
<section class="weekly">
  <h2 class="text-xl font-black">용지별 결과 확인</h2>
  <div class="flex gap-2 flex-wrap">
    <select v-model="filter" aria-label="용지 상태"><option value="todo">미확인</option><option value="pending">발표 대기</option><option value="won">당첨</option><option value="all">모든 용지</option></select>
    <button class="secondary-button" @click="bind">선택한 게임 묶기</button>
  </div>
  <button v-if="start" class="secondary-button" @click="start=''">{{start}} 주간 필터 해제</button>
  <p role="status">{{displayed.length}}장 {{notes}}</p>
  <details v-for="(sheet,i) in displayed.slice(0,limit)" :key="sheet[0]!.id" class="paper24 slip24" :open="i===0">
    <summary>{{label(sheet[0]!.game)}} {{sheet[0]!.round}}회 · {{sheet[0]!.date}} · {{sheet.length}}게임</summary>
    <div v-for="(p,j) in sheet" :key="p.id" class="py-3 border-t border-dashed border-slate-400">
      <strong>{{String.fromCharCode(65+j)}}줄 · {{p.rank===null?'대기':p.rank===8?'보너스':p.rank?p.rank+'등':'미당첨'}}</strong>
      <MatchedNumbers :item="p"/><p>{{explain(p)}}</p>
      <p v-if="p.seen&&!isChecked(p)" role="alert" class="font-bold">이전 확인 후 이력이 변경됐어요. 다시 대조하세요.</p>
      <details v-if="p.rank||p.payments?.length"><summary>입금 {{money(paid(p))}} · {{p.payments?.length??0}}회</summary>
        <p>세전 {{p.prize===null?'금액 미정':money(p.prize)}} · 수령 완료 표시는 별도예요.</p>
        <button class="secondary-button" @click="expected(p)">예상 수령액과 횟수 설정</button>
        <p v-if="p.periods">예상 {{money(p.expected!)}} · 잔여 {{money(Math.max(0,p.expected!-paid(p)))}} · 남은 {{Math.max(0,p.periods-(p.payments?.length??0))}}회</p>
        <p v-for="(t,k) in p.payments" :key="k">{{t.day}}　{{money(t.amount)}}</p>
        <input type="date" aria-label="실제 입금일" v-model="draft(p).day"/><input type="number" placeholder="입금액" aria-label="입금액" v-model="draft(p).amount"/>
        <button class="secondary-button" @click="pay(p)">입금 추가</button>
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
      <button class="secondary-button" @click="change(sheet.map(p=>p.id),r=>({...r,place:undefined,moves:undefined}))">위치 기록 지우기</button>
    </details>
    <button v-if="sheet[0]!.rank!==null" class="cta24" @click="verify(sheet)">{{sheet.every(isChecked)?'확인 취소':'이 용지 확인 완료'}}</button>
  </details>
  <button class="secondary-button" v-if="displayed.length>limit" @click="limit+=10">용지 더 보기</button>
</section>
</template>