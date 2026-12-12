<script setup lang="ts">
import {computed,ref} from 'vue'
import {ListChecks} from 'lucide-vue-next'
import type {LotteryTab,StoredLottery} from '../../types/lottery'
import {checklist} from '../../utils/studio'
import {formatCode} from '../../utils/ledger'
import {entries,damaged} from '../../book'
import {nextDraw} from '../../utils/results'
const props=defineProps<{favorites:StoredLottery[],now:number}>()
defineEmits<{register:[item:StoredLottery]}>()
const game=ref<LotteryTab>('lotto')
const round=computed(()=>nextDraw(game.value,props.now).round)
const list=computed(()=>checklist(props.favorites,entries.value,game.value,round.value))
function item(code:string):StoredLottery {
  const base={id:code,createdAt:new Date().toISOString()}
  return game.value==='lotto'?{...base,type:'lotto',numbers:code.match(/../g)!.map(Number)}:
    {...base,type:'pension',mode:'single',ticket:{group:Number(code[0]),number:code.slice(1)}}
}
</script>
<template>
  <details class="rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
    <summary class="cursor-pointer list-none px-4 py-4 text-sm font-bold"><ListChecks :size="19" class="mr-2 inline text-emerald-600"/>즐겨찾기 구매 체크</summary>
    <div class="space-y-3 px-4 pb-4 text-sm">
      <div class="grid grid-cols-2 gap-2"><button v-for="(label,k) in {lotto:'로또',pension:'연금복권'}" :key="k" class="selector-mode" :class="{'selector-mode-active':game===k}" @click="game=k">{{label}}</button></div>
      <p v-if="damaged">구매 기록을 복원하고 다시 확인하세요.</p>
      <template v-else>
        <b class="block">{{round}}회 · 등록 {{list.filter(r=>r.done).length}} / {{list.length}}장</b>
        <p class="text-xs">저장한 번호와 이번 회차 구매 기록을 자동 대조해요. 실제 구매 후 기록만 등록하세요. 결제 기능은 없어요.</p>
        <p v-if="!list.length">번호 생성 화면에서 마음에 드는 번호를 저장하세요.</p>
        <div class="max-h-72 overflow-auto">
          <div v-for="row in list" :key="row.code" class="flex min-h-12 items-center justify-between border-t border-slate-200 font-bold tabular-nums">
            {{formatCode(game,row.code)}}<span v-if="row.done" class="text-emerald-700 dark:text-emerald-300">✓ 등록됨</span>
            <button v-else class="secondary-button" @click="$emit('register',item(row.code))">기록 등록</button>
          </div>
        </div>
      </template>
    </div>
  </details>
</template>
