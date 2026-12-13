<script setup lang="ts">
import {computed,ref} from 'vue'
import {results} from '../../book'
import {histories} from '../../utils/histories'
import {formatCode,totals} from '../../utils/ledger'
import {countdown,nextDraw} from '../../utils/results'
import MatchedNumbers from './MatchedNumbers.vue'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{now:number}>()
defineEmits<{open:[game:LotteryTab]}>()
const game=ref<LotteryTab>('lotto'),recent=ref(false),limit=ref(5)
const next=computed(()=>nextDraw(game.value,props.now))
const round=computed(()=>next.value.round-(recent.value?1:0))
const pending=computed(()=>!histories[game.value].draws[round.value-1])
const rows=computed(()=>results.value.filter(p=>p.game===game.value&&p.round===round.value))
const sum=computed(()=>totals(rows.value))
</script>
<template>
  <section class="lab">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-black">내 번호 · {{round}}회</h2>
      <select v-model="game" aria-label="회차별 내 복권" @change="limit=5"><option value="lotto">로또</option><option value="pension">연금복권</option></select>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <button v-for="(label,i) in ['다음 추첨','직전 추첨']" :key="i" class="selector-mode" :class="{'selector-mode-active':recent===!!i}" :aria-pressed="recent===!!i" @click="recent=!!i;limit=5">{{label}}</button>
    </div>
    <p class="font-bold">{{recent?(pending?'발표 결과 반영 대기':'추첨 완료 · '+sum.wins+'장 당첨'):'추첨까지 '+countdown(next.time-now)}}</p>
    <p v-if="rows.length">구매 {{rows.length}}장 · {{sum.cost.toLocaleString()}}원<span v-if="!pending"> · 미수령 {{rows.filter(p=>p.rank&&!p.claimed).length}}장</span></p>
    <p v-else>이 회차에 등록한 복권이 없어요.</p>
    <div v-for="p in rows.slice(0,limit)" :key="p.id" class="border-t border-slate-400/30 pt-2">
      <b v-if="pending" class="tracking-widest">{{formatCode(p.game,p.code)}}</b>
      <template v-else><MatchedNumbers :item="p"/>{{p.rank===8?'보너스':p.rank?p.rank+'등':'미당첨'}} {{p.rank&&!p.claimed?(p.claimBy?'수령 기한 '+p.claimBy:'용지 기한 확인'):''}}</template>
    </div>
    <button v-if="limit<rows.length" class="secondary-button" @click="limit+=20">더 보기</button>
    <button class="secondary-button w-full justify-center" @click="$emit('open',game)">내 복권에서 관리하기</button>
  </section>
</template>
