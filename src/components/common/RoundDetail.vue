<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import { histories } from '../../utils/histories'
import { results } from '../../book'
import { pensionPrizes } from '../../utils/ledger'
import ShareResult from './ShareResult.vue'
import MatchedNumbers from './MatchedNumbers.vue'
import LottoBall from '../lotto/LottoBall.vue'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { LotteryTab } from '../../types/lottery'
const props=defineProps<{target?:{game:LotteryTab,round:number}}>()
const game=ref<LotteryTab>(props.target?.game??'lotto')
const history=computed(()=>histories[game.value])
const last=computed(()=>history.value.draws.length)
const chosen=ref(props.target?.round??0)
const round=computed(()=>chosen.value || last.value)
const input=ref(String(round.value))
const error=ref('')
const count=ref(5)
watch(round,n=>{input.value=String(n);count.value=5})
function show(n:number) {
  if (!Number.isInteger(n)||n<1||n>last.value) {error.value='1~'+last.value+'회 중에서 선택하세요.';return}
  chosen.value=n===last.value?0:n
  input.value=String(n)
  error.value=''
  count.value=5
}
const draw=computed(()=>history.value.draws[round.value-1]!)
const purchases=computed(()=>results.value.filter(p=>p.game===game.value && p.round===round.value))
import {profile} from '../../utils/analysis'
import {totals} from '../../utils/ledger'
import {lottoResult,pensionResult} from '../../utils/results'
const analysis=computed(()=>{
  const d=draw.value
  const metrics=profile(game.value,'numbers' in d?d.numbers.map(n=>String(n).padStart(2,'0')).join(''):d.group+d.number)
  const hits=Array<number>(7).fill(0)
  for(const p of purchases.value){
    const n='numbers' in d?lottoResult(p.code.match(/../g)!.map(Number),d).matches:
      pensionResult({group:Number(p.code[0]),number:p.code.slice(1)},d).suffix
    hits[n]!++
  }
  return {...metrics,...totals(purchases.value),hits}
})
const prizes=computed(()=>'numbers' in draw.value?draw.value.prizes??[]:pensionPrizes.slice(1))
</script>
<template>
  <details :open="!!target" class="mt-3 rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
    <summary class="cursor-pointer list-none px-4 py-4 text-sm font-bold"><CalendarRange :size="19" class="mr-2 inline text-emerald-600"/>회차별 당첨 결과</summary>
    <div class="space-y-4 p-4 pt-0 text-sm">
      <div class="grid grid-cols-2 gap-2">
        <button v-for="(name,k) in {lotto:'로또',pension:'연금복권'}" :key="k" class="selector-mode" :class="{'selector-mode-active':game===k}" :aria-pressed="game===k" @click="game=k;show(last)">{{name}}</button>
      </div>
      <form class="flex items-center justify-between gap-1" @submit.prevent="show(Number(input))">
        <button type="button" class="icon-button" aria-label="이전 회차" :disabled="round===1" @click="show(round-1)"><ChevronLeft/></button>
        <input v-model="input" inputmode="numeric" pattern="[0-9]{1,4}" required aria-label="조회 회차" class="h-11 w-16 rounded-lg border text-center font-bold"/>
        <button class="secondary-button">조회</button>
        <button type="button" class="text-xs underline" @click="show(last)">최신</button>
        <button type="button" class="icon-button" aria-label="다음 회차" :disabled="round>=last" @click="show(round+1)"><ChevronRight/></button>
      </form>
      <p v-if="error" role="alert">{{error}}</p>
      <p v-if="!draw" role="status">{{round}}회 결과를 동기화하고 있어요. 연결 상태를 확인해 주세요.</p>
      <template v-else>
      <div class="rounded-2xl bg-emerald-950 p-3 text-white" aria-live="polite">
        <p class="mb-3 flex justify-between"><b>제{{draw.round}}회</b><a :href="history.source" target="_blank" rel="noopener">{{draw.date}} 추첨 ↗</a></p>
        <div v-if="'numbers' in draw" class="numbers flex items-center justify-between">
          <LottoBall v-for="n in draw.numbers" :key="n" :number="n"/> + <LottoBall :number="draw.bonus"/>
        </div>
        <div v-else class="text-center"><b class="text-xl tracking-widest">{{draw.group}}조 {{draw.number}}</b><p>보너스 {{draw.bonus}}</p></div>
      </div>
      <div class="space-y-1 text-xs">
        <p v-for="(prize,i) in prizes" :key="i" class="flex justify-between border-b border-slate-300/30 py-1">
          <b>{{i===7?'보너스':(i+1)+'등'}}</b>
          <span>{{game==='pension'&&i===0?'월 700만 원 × 20년':game==='pension'&&(i===1||i===7)?'월 100만 원 × 10년':prize?prize.toLocaleString()+'원':'지급액 미확인'}}</span>
        </p>
      </div>
      <b class="block">내 구매 {{purchases.length}}장 · 당첨 {{purchases.filter(p=>p.rank).length}}장</b>
      <div class="space-y-2 rounded-xl bg-slate-100 p-3 text-xs dark:bg-slate-900">
        <b>당첨번호 분석 · {{game==='lotto'?'보너스 제외':'조 제외'}}</b>
        <p>합계 {{analysis.sum}} · 홀수 {{analysis.odd}}개 · 짝수 {{6-analysis.odd}}개 · 서로 다른 끝자리 {{analysis.distinct}}개</p>
        <template v-if="purchases.length">
          <p>구매 {{analysis.cost.toLocaleString()}}원 · 확인된 세전 당첨금 {{analysis.prize.toLocaleString()}}원</p>
          <b class="block">{{game==='lotto'?'본번호 일치':'1등 번호 끝자리부터 연속 일치'}}</b>
          <div v-for="(n,i) in analysis.hits" :key="i" class="flex items-center gap-2">{{i}}개 <div class="flex-1"><div class="h-2 rounded bg-teal-500" :style="{width:100*n/purchases.length+'%'}"></div></div>{{n}}장</div>
        </template>
      </div>
      <div v-for="p in purchases.slice(0,count)" :key="p.id">
        <MatchedNumbers :item="p"/>{{p.rank===8?'보너스':p.rank?p.rank+'등':'미당첨'}}
      </div>
      <button v-if="purchases.length>count" class="secondary-button" @click="count+=20">구매 더 보기</button>
      <ShareResult :key="game+round" :draw="draw" :purchases="purchases"/>
      </template>
    </div>
  </details>
</template>
<style scoped>
.numbers :deep(.lotto-ball){width:clamp(22px,7.4vw,39px);height:auto;aspect-ratio:1;font-size:clamp(11px,3vw,15px)}
</style>
