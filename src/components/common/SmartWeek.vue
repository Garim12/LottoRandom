<script setup lang="ts">
import {computed,ref} from 'vue'
import {weekly,update} from '../../weekly'
import {slips,plusDays,monday,weekOf,money,games,label} from '../../utils/week'
import {results,damaged} from '../../book'
import {totals} from '../../utils/ledger'
import {nextDraw} from '../../utils/results'
import {isChecked} from '../../weekly'
import {accent,colors} from './palette'
const props=defineProps<{today:string}>()
defineEmits<{review:[start:string,filter:string]}>()
import {weekOffset as offset} from '../../workspace'
const start=computed(()=>plusDays(monday(props.today),offset.value*7))
const end=computed(()=>plusDays(start.value,6))
const rows=computed(()=>results.value.filter(p=>p.date>=start.value&&p.date<=end.value))
const sheets=computed(()=>slips(rows.value))
const sum=computed(()=>totals(rows.value))
const done=computed(()=>sheets.value.filter(s=>s.every(isChecked)).length)
const needs=computed(()=>sheets.value.filter(s=>s.some(p=>p.rank!==null&&!isChecked(p))).length)
const unclaimed=computed(()=>rows.value.filter(p=>p.rank&&!p.claimed).length)
const paused=computed(()=>weekly.value.pause>props.today)
const title=computed(()=>{
 if(damaged.value)return '장부 복원이 필요해요'
 if(needs.value)return '확인할 용지 '+needs.value+'장'
 if(unclaimed.value)return '미수령 '+unclaimed.value+'게임'
 if(sum.value.pending)return rows.value.some(p=>p.rank===null&&p.round<nextDraw(p.game,Date.now()).round)?'결과 반영 대기':'추첨 대기 '+sum.value.pending+'게임'
 if(paused.value)return '이번 주 쉬어가는 중'
 return sheets.value.length?'결과 확인 완료':'이번 주 구매 기록이 없어요'
})
function save(){
 const canvas=document.createElement('canvas')
 canvas.width=920;canvas.height=590
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle=colors[accent.value].color;ctx.fillRect(0,0,920,590)
 ctx.fillStyle='white';ctx.font='bold 38px sans-serif'
 const lines=['행운번호 · 주간 결산',start.value+' ~ '+end.value,...games.map(g=>label(g)+' · '+money(weekOf(rows.value,start.value,g))),'세전 당첨 합계 '+money(sum.value.prize),'미발표 '+sum.value.pending+'게임 · 금액 미정 '+sum.value.unknown+'게임','연금은 전체 기간의 합계 · 구매일 기준']
 lines.forEach((t,i)=>ctx.fillText(t,38,70+i*74,845))
 const data=canvas.toDataURL()
 if(native)native.shareImage(data.split(',')[1]!)
 else{const a=document.createElement('a');a.href=data;a.download='weekly-'+start.value+'.png';a.click()}
}
import {native} from '../../sync'
</script>
<template>
<section class="weekly">
  <div class="card">
    <p class="lead">{{start.replaceAll('-','.')}} – {{end.replaceAll('-','.')}}</p>
    <h2 class="screen-title mt-1">{{title}}</h2>
    <p class="lead mt-1">구매일 기준 · 용지 {{sheets.length}}장 중 {{done}}장을 확인했어요</p>
    <button class="cta24 mt-4" @click="$emit('review',start,needs?'todo':unclaimed?'unclaimed':sum.pending?'pending':'all')">{{needs?'용지 대조하기':unclaimed?'안 받은 당첨금 확인하기':'용지와 수령 내역 보기'}}</button>
    <div class="mt-3 flex flex-wrap gap-2"><button class="secondary-button" @click="offset--">이전 주</button><button v-if="offset" class="secondary-button" @click="offset=0">이번 주</button><button class="secondary-button" :disabled="!offset" @click="offset++">다음 주</button></div>
  </div>
  <details class="paper24" open>
    <summary>주간 결산 · {{money(sum.cost)}} 사용</summary>
    <div v-for="g in games" :key="g" class="line26"><span>{{label(g)}}</span><span>{{money(weekOf(rows,start,g))}} · {{rows.filter(p=>p.game===g&&p.rank).length}}게임 당첨</span></div>
    <p>세전 당첨 합계 {{money(sum.prize)}} · 차액 {{money(sum.net)}}</p>
    <p>추첨 대기 {{sum.pending}} · 금액 미정 {{sum.unknown}}게임</p>
    <p class="lead">미확정 금액은 제외하고 연금은 전체 기간을 합산해요.</p>
    <p>지난주 지출 {{money(weekOf(results,plusDays(start,-7)))}}</p>
    <button class="secondary-button" :disabled="damaged" @click="save">{{native?'이미지 공유 준비':'이미지 저장'}}</button>
  </details>
  <details class="paper24">
    <summary>주간 한도 · {{weekly.limit?money(weekly.limit):'설정 안 함'}}</summary>
    <progress v-if="weekly.limit" class="w-full accent-emerald-600" :max="weekly.limit" :value="sum.cost"></progress>
    <p>한국 시간 월요일부터 일요일까지 적용해요. 0원은 한도 해제예요.</p>
    <label v-for="key in (['limit','lotto','pension'] as const)" :key="key">{{key==='limit'?'전체':label(key)}} 한도
      <input type="number" min="0" max="100000000" :value="weekly[key]" @change="update({[key]:Number(($event.target as HTMLInputElement).value)})"/>
    </label>
    <p v-if="paused">{{weekly.pause}}까지 쉬어가기 · 결과와 수령 안내는 유지돼요.</p>
    <div class="flex flex-wrap gap-2"><button v-for="n in [1,2,4,0]" :key="n" class="secondary-button" @click="update({pause:n?plusDays(today,n*7):''})">{{n?n+'주 쉬기':'해제'}}</button></div>
  </details>
</section>
</template>
