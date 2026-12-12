<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {weekly,update} from '../../weekly'
import {entries} from '../../book'
import {dayKST,formatCode,parseCode} from '../../utils/ledger'
import {savedCodes} from '../../utils/studio'
import {label,reconcile} from '../../utils/week'
import {nextDraw} from '../../utils/results'
import type {LotteryStore,LotteryTab} from '../../types/lottery'
import {randomId} from '../../utils/random'
const props=defineProps<{saved:LotteryStore}>()
const game=ref<LotteryTab>('lotto'),round=ref(nextDraw('lotto',Date.now()).round)
const key=computed(()=>game.value+'-'+round.value)
const planned=computed(()=>weekly.value.plans[key.value]??[])
const actual=computed(()=>entries.value.filter(p=>p.game===game.value&&p.round===round.value))
const compared=computed(()=>reconcile(planned.value,actual.value.map(p=>p.code),game.value))
const raw=ref(''),msg=ref(''),name=ref(''),memo=ref(''),target=ref('')
const favorites=computed(()=>[...props.saved.favorites,...props.saved.history].filter(i=>i.type===game.value))
const code=(s:string)=>formatCode(game.value,s)
watch(game,g=>{round.value=nextDraw(g,Date.now()).round;raw.value='';msg.value='';target.value=''})
function save(codes:string[]){
  if(!Number.isInteger(round.value)||round.value<1||round.value>9999){msg.value='회차를 확인하세요.';return}
  const plans={...weekly.value.plans}
  if(codes.length)plans[key.value]=codes
  else delete plans[key.value]
  if(update({plans})){msg.value='계획에 '+codes.length+'게임을 기록했어요.';raw.value=''}
}
function add(collection=false){
  try{
    const list=raw.value.trim().split(/\n+/).map(s=>parseCode(game.value,s))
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
  return entries.value.filter(p=>p.game===game.value&&p.code===s)
}
</script>
<template>
<div class="weekly"><details class="paper24">
  <summary>구매 계획 대조 · 번호 컬렉션</summary>
  <select v-model="game" aria-label="계획 복권"><option value="lotto">로또</option><option value="pension">연금복권</option></select>
  <label>대조 회차<input type="number" v-model="round"/></label>
  <select aria-label="저장 번호 가져오기" @change="e=>{const node=e.target as HTMLSelectElement;const row=favorites[Number(node.value)];if(row){raw=savedCodes(row).map(code).join('\n');memo=(row.trace??row.strategy??'').slice(0,140)}node.selectedIndex=0}">
    <option disabled selected>저장 번호 · 최근 생성에서 가져오기</option>
    <option v-for="(row,i) in favorites" :key="i" :value="i">{{savedCodes(row).map(code).join(' / ')}}</option>
  </select>
  <textarea aria-label="예정 번호" placeholder="한 줄에 한 게임씩 입력" v-model="raw"></textarea>
  <button class="cta24" @click="add()">계획에 추가</button>
  <p>계획 {{planned.length}}게임 · 실제 {{actual.length}}게임 · 유사 번호는 원본을 확인하세요.</p>
  <div v-for="(r,i) in compared.pairs" :key="i">
    <b>{{code(r.want)}} · {{r.exact?'일치':r.found?'차이 있음':'미등록'}}</b>
    <p v-if="!r.exact&&r.found">실제 {{code(r.found)}} {{game==='pension'&&r.found[0]!==r.want[0]?'· 조 다름':''}}</p>
    <button class="secondary-button" @click="save(planned.filter((_,j)=>i!==j))">계획에서 빼기</button>
  </div>
  <p v-if="compared.extra.length">계획 외 구매 {{compared.extra.length}}게임 · {{compared.extra.slice(0,10).map(code).join(' / ')}}</p>
  <h3 class="font-black">번호 컬렉션 · 한 줄씩 버전 저장</h3>
  <select v-model="target" aria-label="컬렉션 선택"><option value="">새 컬렉션</option><option v-for="item in weekly.collections.filter(c=>c.game===game)" :key="item.id" :value="item.id">{{item.name}}</option></select>
  <input v-if="!target" placeholder="컬렉션 이름" v-model="name" maxlength="32"/>
  <input placeholder="설정 또는 변경 이유" v-model="memo" maxlength="140"/>
  <button class="secondary-button" @click="add(true)">위 번호를 컬렉션에 저장</button>
  <p role="status">{{msg}}</p>
  <details v-for="item in weekly.collections.filter(c=>c.game===game)" :key="item.id">
    <summary>{{item.name}} · {{label(game)}} · {{item.versions.length}}개 버전</summary>
    <div v-for="(v,i) in item.versions" :key="i"><button class="secondary-button" @click="raw=code(v.code);target=item.id">{{code(v.code)}} 불러오기</button>
      <p>{{v.at}} · {{v.note}} · 장부 동일 번호 {{used(v.code).length}}건</p>
      <p>{{used(v.code).map(p=>p.round+'회').join(' · ')}}</p>
    </div>
    <button class="secondary-button" @click="remove(item.id)">컬렉션 삭제</button>
  </details>
</details></div>
</template>
