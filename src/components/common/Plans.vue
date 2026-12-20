<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {weekly,update} from '../../weekly'
import {activePlan,plan} from '../../workspace'
import {budgets,entries} from '../../book'
import {dayKST,formatCode} from '../../utils/ledger'
import {savedCodes} from '../../utils/studio'
import {label,reconcile,monday,weekOf,money} from '../../utils/week'
import {nextDraw} from '../../utils/results'
import type {LotteryStore,LotteryTab} from '../../types/lottery'
import {randomId} from '../../utils/random'
import {pensionSet} from '../../utils/dhPurchase'
const digits=ref('')
function addSet(){
  try{
    const list=pensionSet(digits.value)
    const missing=list.filter(v=>!planned.value.includes(v))
    if(!missing.length){msg.value='이미 1~5조가 모두 계획에 있어요.';return}
    if(save([...planned.value,...missing],false))digits.value=''
  }catch(e){msg.value=(e as Error).message}
}
import Checkout from './Checkout.vue'
import {shared,parseLines} from '../../utils/desk'
import type {Purchase} from '../../utils/ledger'
const props=defineProps<{saved:LotteryStore,record:(rows:Purchase[])=>boolean}>()
const manual=ref<Record<number,string>>({})


const game=ref<LotteryTab>(activePlan.game),round=ref(activePlan.rounds[game.value]||nextDraw(game.value,Date.now()).round)
const key=computed(()=>game.value+'-'+round.value)
const planned=computed(()=>weekly.value.plans[key.value]??[])
const actual=computed(()=>entries.value.filter(p=>p.game===game.value&&p.round===round.value))
const compared=computed(()=>reconcile(planned.value,actual.value.map(p=>p.code),game.value))
watch([actual,planned],()=>{manual.value={}})
const msg=ref('')
const field=(k:'raw'|'name'|'memo'|'target')=>computed({get:()=>plan(key.value)[k],set:(v:string)=>{plan(key.value)[k]=v}})
const raw=field('raw'),name=field('name'),memo=field('memo'),target=field('target')
const month=dayKST().slice(0,7)
const plannedCost=computed(()=>1000*(compared.value.pairs.filter(r=>!r.exact).length+raw.value.split('\n').filter(s=>s.trim()).length))
const spend=computed(()=>weekOf(entries.value,monday(dayKST())))
const monthly=computed(()=>entries.value.filter(p=>p.date.startsWith(month)).reduce((s,p)=>s+p.cost,0))
const index=computed(()=>{
 const map=new Map<string,number[]>()
 for(const p of entries.value)if(p.game===game.value){
  if(!map.has(p.code))map.set(p.code,[])
  map.get(p.code)!.push(p.round)
 }
 return map
})
const expanded=ref('')
const favorites=computed(()=>[...props.saved.favorites,...props.saved.history].filter(i=>i.type===game.value))
const code=(s:string)=>formatCode(game.value,s)
watch(game,g=>{digits.value='';activePlan.game=g;round.value=activePlan.rounds[g]||nextDraw(g,Date.now()).round;msg.value='';expanded.value=''})
watch(round,n=>{if(Number.isInteger(n)&&n>0&&n<=9999)activePlan.rounds[game.value]=n})
function save(codes:string[],clear=true){
  if(!Number.isInteger(round.value)||round.value<1||round.value>9999){msg.value='회차를 확인하세요.';return}
  if(codes.length>100){msg.value='회차별 최대 100게임이에요. 기존 계획을 줄여 주세요. 추가한 게임은 없어요.';return false}
  const plans={...weekly.value.plans}
  if(codes.length)plans[key.value]=codes
  else delete plans[key.value]
  if(update({plans})){msg.value='계획에 '+codes.length+'게임을 기록했어요.';if(clear)raw.value='';return true}
}
function add(collection=false){
  try{
    const list=parseLines(game.value,raw.value)
    if(!collection){save([...planned.value,...list]);return}
    if(list.length!==1)throw Error('컬렉션에는 한 번에 한 게임을 등록하세요.')
    const old=weekly.value.collections.find(c=>c.id===target.value)
    const title=old?.name||name.value.trim()
    if(!title)throw Error('컬렉션 이름을 입력하세요.')
    const item={id:old?.id??randomId(),name:title,game:game.value,versions:[{at:dayKST(),code:list[0]!,note:memo.value},...old?.versions??[]]}
    if(update({collections:[item,...weekly.value.collections.filter(c=>c.id!==item.id)]})){
      msg.value='번호 이력을 저장했어요.';target.value='';name.value='';raw.value='';memo.value=''
    }
  }catch(e){msg.value=(e as Error).message}
}
function remove(id:string){
  if(confirm('컬렉션과 이력을 삭제할까요? 실제 구매 기록은 유지됩니다.')){update({collections:weekly.value.collections.filter(c=>c.id!==id)});target.value=''}
}
function used(s:string){
  return index.value.get(s)??[]
}
</script>
<template>
<div class="weekly"><details class="paper24" open>
  <summary>구매 계획 대조</summary>
  <select v-model="game" aria-label="계획 복권"><option value="lotto">로또</option><option value="pension">연금복권</option></select>
  <label>대조 회차<input type="number" v-model="round"/></label>
  <select aria-label="저장 번호 가져오기" @change="e=>{const node=e.target as HTMLSelectElement;const row=favorites[Number(node.value)];if(row){raw=savedCodes(row).map(code).join('\n');memo=(row.trace??row.strategy??'').slice(0,140)}node.selectedIndex=0}">
    <option disabled selected>저장 번호 · 최근 생성에서 가져오기</option>
    <option v-for="(row,i) in favorites" :key="i" :value="i">{{savedCodes(row).map(code).join(' / ')}}</option>
  </select>
  <details v-if="game==='pension'" class="desk26">
    <summary>같은 번호로 1~5조 세트 만들기</summary>
    <label>여섯 자리 번호<input inputmode="numeric" autocomplete="off" placeholder="예) 001234" v-model="digits"/></label>
    <button class="secondary-button" @click="addSet">계획에 없는 조만 추가</button>
    <p>5장 합계 5,000원 · 판매 여부는 동행복권에서 확인하세요.</p>
  </details>
  <textarea aria-label="예정 번호" placeholder="한 줄에 한 게임씩 입력" v-model="raw"></textarea>
  <p v-if="raw||name||memo">미저장 {{raw.split(/\n/).filter(v=>v.trim()).length}}게임 · 작성 중 · 이 탭에서 복권과 회차별로 보관해요. 새로고침 전에 저장하세요.</p>
  <button class="secondary-button" v-if="raw||name||memo" @click="raw='';memo='';name='';target=''">초안 지우기</button>
  <article class="forecast25"><b>지출 미리보기 · 미구매 계획과 입력 {{money(plannedCost)}}</b>
    <p>이번 주 {{money(spend)}} → {{money(spend+plannedCost)}} {{weekly.limit?'· 한도 잔액 '+money(weekly.limit-spend-plannedCost):''}}</p>
    <progress v-if="weekly.limit" :value="spend+plannedCost" :max="weekly.limit" class="w-full accent-emerald-700"/>
    <p>이번 달 예상 {{money(monthly+plannedCost)}} {{budgets[month]?'· 한도 '+money(budgets[month]!):''}}</p>
    <small>선택한 회차의 미일치 계획과 입력한 줄을 오늘 1게임 1,000원에 산다고 가정해요. 실제 지출에는 포함되지 않아요.</small>
  </article>
  <p role="status">{{msg}}</p>
  <button class="cta24" @click="add()">계획에 추가</button>
  <p>계획 {{planned.length}}게임 · 실제 {{actual.length}}게임 · 유사 대조는 전체 일치 수를 최대로 맞춘 예시예요. 동점이 있을 수 있어 원본을 확인하세요.</p>
  <div v-for="(r,i) in compared.pairs" :key="i">
    <b>{{code(r.want)}} · {{r.exact?'일치':r.found?'차이 있음':'미등록'}}</b>
    <p v-if="!r.exact&&r.found">실제 {{code(r.found)}} {{game==='pension'&&r.found[0]!==r.want[0]?'· 조 다름':''}}</p>
    <template v-if="!r.exact&&actual.length">
      <select :aria-label="(i+1)+'번째 수동 대조'" v-model="manual[i]">
        <option :value="undefined">자동 대조</option>
        <option v-for="(p,j) in actual" :key="p.id" :value="p.code">{{j+1}} · {{code(p.code)}}</option>
      </select>
      <p>공통 번호 · {{shared(game,r.want,manual[i]||r.found)}} · 수동 비교는 장부를 바꾸지 않아요.</p>
    </template>
    <button class="secondary-button" @click="save(planned.filter((_,j)=>i!==j))">계획에서 빼기</button>
  </div>
  <p v-if="compared.extra.length">계획 외 구매 {{compared.extra.length}}게임 · {{compared.extra.slice(0,10).map(code).join(' / ')}}</p>
  </details><Checkout @order="o=>{activePlan.rounds[o.game]=o.round;game=o.game;round=o.round}" :game="game" :round="round" :codes="planned" :record="record"/><details class="paper24"><summary>번호 컬렉션</summary>

  <select v-model="target" aria-label="컬렉션 선택"><option value="">새 컬렉션</option><option v-for="item in weekly.collections.filter(c=>c.game===game)" :key="item.id" :value="item.id">{{item.name}}</option></select>
  <input v-if="!target" placeholder="컬렉션 이름" v-model="name" maxlength="32"/>
  <input placeholder="설정 또는 변경 이유" v-model="memo" maxlength="140"/>
  <button class="secondary-button" @click="add(true)">위 번호를 컬렉션에 저장</button>
  <p role="status">{{msg}}</p>
  <details v-for="item in weekly.collections.filter(c=>c.game===game)" :key="item.id" :open="expanded===item.id" @toggle="e=>{if((e.target as HTMLDetailsElement).open)expanded=item.id;else if(expanded===item.id)expanded=''}">
    <summary>{{item.name}} · {{label(game)}} · {{item.versions.length}}개 버전</summary>
    <div v-for="(v,i) in expanded===item.id?item.versions:[]" :key="i"><button class="secondary-button" @click="raw=code(v.code);target=item.id">{{code(v.code)}} 불러오기</button>
      <p>{{v.at}} · {{v.note}} · 장부 동일 번호 {{used(v.code).length}}건</p>
      <p>{{used(v.code).slice(0,50).map(n=>n+'회').join(' · ')}}</p>
    </div>
    <button class="secondary-button" @click="remove(item.id)">컬렉션 삭제</button>
  </details>
</details></div>
</template>
