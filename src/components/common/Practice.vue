<script setup lang="ts">
import {ref} from 'vue'
import {parseCode,formatCode} from '../../utils/ledger'
import {lottoResult,pensionResult} from '../../utils/results'
const game=ref<'lotto'|'pension'>('lotto'),answer=ref(''),result=ref(''),paid=ref(false)
function reset(){answer.value='';result.value='';paid.value=false}
function grade(){
  try{
    const l=game.value==='lotto',code=parseCode(game.value,answer.value)
    const r=l?lottoResult(code.match(/../g)!.map(Number),{round:1,date:'2026-12-19',numbers:[1,8,13,21,34,45],bonus:17}):
      pensionResult({group:+code[0]!,number:code.slice(1)},{round:1,date:'2026-12-17',group:2,number:'012345',bonus:'987654'})
    const match=code===(l?'010813223540':'2012345')
    result.value=formatCode(game.value,code)+' · '+(match?'교정 성공':'원본과 달라요')+' · 모의 결과 '+(r.rank?r.rank===8?'보너스':r.rank+'등':'미당첨')
  }catch(e){result.value=(e as Error).message}
}
</script>
<template>
<details class="paper24 desk26" @toggle="!($event.target as HTMLDetailsElement).open&&reset()">
<summary>가상 용지로 연습하기</summary>
<p>연습 전용 · 실제 장부와 알림에 영향을 주지 않아요. 이 화면을 닫으면 초기화돼요.</p>
<div class="pair25"><button class="secondary-button" v-for="g in (['lotto','pension'] as const)" :key="g" :aria-pressed="game===g" @click="game=g;reset()">{{g==='lotto'?'로또':'연금복권'}}</button></div>
<div class="hero24"><p>연습 용지 · {{game==='lotto'?'로또 6/45':'연금복권 720+'}}</p>
<b class="text-xl">{{game==='lotto'?'01 08 13 22 35 40':'2조 012345'}}</b></div>
<p>잘못 인식한 숫자를 원본과 비교해 고쳐 보세요.</p>
<button class="secondary-button" @click="answer=game==='lotto'?'01 08 13 22 35 48':'2조 12345';result='';paid=false">인식 예시 불러오기</button>
<input aria-label="연습 번호" v-model="answer" @input="result='';paid=false"/>
<button class="cta24" @click="grade">모의 채점</button>
<p role="status">{{result}}</p>
<div v-if="result.includes('교정 성공')">
  <p>가상 장부 · 구매 1,000원 · {{game==='lotto'?'가상 수령 5,000원':'가상 월 지급 700만 원'}} · {{paid?'수령 완료':'미수령'}}</p>
  <button class="secondary-button" @click="paid=!paid">{{paid?'기록 취소':'수령 완료 연습'}}</button>
</div>
<button class="secondary-button" @click="reset">연습 초기화</button>
</details>
</template>
