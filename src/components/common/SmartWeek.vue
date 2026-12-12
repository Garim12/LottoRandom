<script setup lang="ts">
import {computed,ref} from 'vue'
import {weekly,update} from '../../weekly'
import {slips,plusDays,monday,weekOf,money,games,label} from '../../utils/week'
import {results,damaged} from '../../book'
import {totals} from '../../utils/ledger'
import {nextDraw} from '../../utils/results'
import {isChecked} from '../../weekly'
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
 ctx.fillStyle='#006956';ctx.fillRect(0,0,920,590)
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
<section v-if="weekly.smart" class="weekly">
  <div class="hero24">
    <svg aria-hidden="true" class="art25" viewBox="0 0 150 146">
<defs><linearGradient id="p" x2=".9" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#bbedd5"/></linearGradient>
<radialGradient id="q" cx=".29" cy=".17" r=".83"><stop stop-color="#fff8be"/><stop offset=".46" stop-color="#ffdc57"/><stop offset="1" stop-color="#ea9110"/></radialGradient></defs>
<circle cx="83" cy="81" r="62" fill="#98f6bb" opacity=".11"/>
<g transform="translate(48 19) rotate(14 36 49)">
<rect x="3" y="6" width="71" height="94" rx="8" fill="#05342b" opacity=".3"/>
<path fill="url(#p)" d="M0 7Q0 0 7 0H64Q71 0 71 7V65a6 6 0 0 0 0 12V89Q71 96 64 96H7Q0 96 0 89V77a6 6 0 0 0 0-12Z"/>
<rect x="9" y="9" width="33" height="6" rx="2" fill="#087961"/>
<rect x="47" y="9" width="15" height="6" rx="2" fill="#36b98e"/>
<circle cx="12" cy="28" r="3.6" fill="#b6dace"/><circle cx="21.3" cy="28" r="3.6" fill="#0ca881"/><circle cx="30.6" cy="28" r="3.6" fill="#b6dace"/><circle cx="39.900000000000006" cy="28" r="3.6" fill="#b6dace"/><circle cx="49.2" cy="28" r="3.6" fill="#0ca881"/><circle cx="58.5" cy="28" r="3.6" fill="#b6dace"/><circle cx="12" cy="41" r="3.6" fill="#0ca881"/><circle cx="21.3" cy="41" r="3.6" fill="#b6dace"/><circle cx="30.6" cy="41" r="3.6" fill="#b6dace"/><circle cx="39.900000000000006" cy="41" r="3.6" fill="#b6dace"/><circle cx="49.2" cy="41" r="3.6" fill="#0ca881"/><circle cx="58.5" cy="41" r="3.6" fill="#b6dace"/><circle cx="12" cy="54" r="3.6" fill="#b6dace"/><circle cx="21.3" cy="54" r="3.6" fill="#b6dace"/><circle cx="30.6" cy="54" r="3.6" fill="#b6dace"/><circle cx="39.900000000000006" cy="54" r="3.6" fill="#0ca881"/><circle cx="49.2" cy="54" r="3.6" fill="#b6dace"/><circle cx="58.5" cy="54" r="3.6" fill="#0ca881"/>
<path stroke="#6ca891" stroke-width="1.4" stroke-dasharray="3 3" d="M8 71H63"/>
<path stroke="#457e68" stroke-width="8" stroke-dasharray="2 2 1 1 3 1" d="M10 84H60"/></g>
<ellipse cx="55" cy="120" rx="35" ry="8" fill="#033631" opacity=".22"/><circle cx="50" cy="92" r="29" fill="url(#q)"/><circle cx="47" cy="88" r="18" fill="#fffde6"/><text x="47" y="98" transform="rotate(-13 47 88)" font-family="Arial" font-weight="900" font-size="27" fill="#24413a" text-anchor="middle">7</text><path d="M24 26q1 9 9 10-8 1-9 10-2-9-10-10 9-1 10-10M126 78q2 8 8 9-7 2-8 9-1-8-8-9 7-1 8-9" fill="#c8fa8d"/></svg>
    <span class="ring24" :style="{background:'conic-gradient(#d5ff98 '+(sheets.length?done/sheets.length*360:0)+'deg,#398d7e 0)'}"><b>{{done}} / {{sheets.length}}</b></span>
    <span class="text-sm font-semibold">{{start}} ~ {{end}}</span>
    <h2 class="text-2xl font-black mt-3">{{title}}</h2>
    <p class="text-sm my-2">구매일 기준 · 용지 {{sheets.length}}장 중 {{done}}장 확인</p>
    <button class="cta24" @click="$emit('review',start,needs?'todo':unclaimed?'unclaimed':sum.pending?'pending':'all')">{{needs?'용지 대조하기':unclaimed?'미수령 게임 확인':'용지와 수령 내역 보기'}}</button>
  </div>
  <slot/>
  <div class="week-tools">
  <details class="paper24">
    <summary>주간 결산 · {{money(sum.cost)}} 사용</summary>
    <div class="flex gap-2 flex-wrap"><button class="secondary-button" @click="offset--">이전 주</button><button v-if="offset" class="secondary-button" @click="offset=0">이번 주</button><button class="secondary-button" :disabled="!offset" @click="offset++">다음 주</button></div>
    <div v-for="g in games" :key="g" class="border-b border-slate-400/25 py-3">{{label(g)}} · {{money(weekOf(rows,start,g))}} · {{rows.filter(p=>p.game===g&&p.rank).length}}게임 당첨</div>
    <p>세전 당첨 합계 {{money(sum.prize)}} · 차액 {{money(sum.net)}}</p>
    <p>추첨 대기 {{sum.pending}} · 금액 미정 {{sum.unknown}}게임</p>
    <small>미확정 금액은 제외하고 연금은 전체 기간을 합산해요.</small>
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
    <button v-for="n in [1,2,4,0]" :key="n" class="secondary-button" @click="update({pause:n?plusDays(today,n*7):''})">{{n?n+'주 쉬기':'해제'}}</button>
  </details>
  </div>
</section>
</template>