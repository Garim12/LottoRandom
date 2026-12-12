<script setup lang="ts">
import { computed, ref } from 'vue'
import { FileSpreadsheet } from 'lucide-vue-next'
import type { Checked } from '../../utils/ledger'
import { monthlyReport, workbook } from '../../utils/report'
import { native } from '../../sync'

const props = defineProps<{rows:Checked[]}>()
import {summaryPdf} from '../../utils/pdf'
const yearly=ref(false)
const prior=computed(()=>yearly.value?'작년':'지난달')
const months = computed(()=>[...new Set(props.rows.map(p=>p.date.slice(0,yearly.value?4:7)))].sort().reverse())
const choice = ref('')
const month = computed(()=>months.value.includes(choice.value)?choice.value:months.value[0])
const stats = computed(()=>month.value ? monthlyReport(props.rows,month.value) : null)
const money = (amount:number) => amount.toLocaleString('ko-KR')+'원'
const saving = ref(false)
const error = ref('')
async function download(pdf=false) {
  const period=month.value!
  if(pdf&&!confirm('선택 기간의 구매액과 당첨 집계를 암호화하지 않은 PDF로 저장할까요?'))return
  if (!pdf&&!confirm('구매 번호와 금액이 담긴 일반 엑셀 파일을 저장할까요? 파일은 암호화되지 않아요.')) return
  saving.value = true
  error.value = ''
  try {
    const blob = pdf?summaryPdf(period,stats.value!):await workbook(props.rows)
    if (native) {
      const reader = new FileReader()
      const data = await new Promise<string>((resolve,reject)=>{
        reader.onload = () => resolve(String(reader.result).split(',')[1]!)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
      if(pdf)native.exportPdf(data)
      else native.exportExcel(data)
    } else {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = pdf?'행운번호-'+period+'.pdf':'행운번호-구매내역.xlsx'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }
  } catch { error.value = '파일을 만들지 못했어요. 다시 시도해 주세요.' }
  finally { saving.value = false }
}
</script>
<template>
  <section v-if="stats" class="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-black">{{yearly?'연간':'월별'}} 당첨 리포트</h2>
      <button class="secondary-button" :aria-pressed="yearly" @click="yearly=!yearly">{{yearly?'월별 보기':'연간 보기'}}</button>
      <select :aria-label="yearly?'리포트 구매연도':'리포트 구매월'" :value="month" class="min-h-11 rounded-xl border px-3 dark:bg-slate-900" @change="choice=($event.target as HTMLSelectElement).value">
        <option v-for="m in months" :key="m">{{m}}</option>
      </select>
    </div>
    <div class="rounded-2xl bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100" role="status">
      <p>{{ stats.pending || stats.unknown ? '잠정 ' : '' }}순손익 · 구매일 기준</p>
      <strong class="block break-all text-2xl">{{ money(stats.net) }}</strong>
      <p class="mt-2">구매 {{money(stats.cost)}} · 당첨 {{money(stats.prize)}}</p>
      <p v-if="stats.change!==null" class="mt-1 text-xs">{{ stats.change===0?prior+'과 같은 금액을':prior+'보다 '+money(Math.abs(stats.change))+(stats.change>0?' 더':' 덜') }} 썼어요.</p>
    </div>
    <p>추첨 완료 {{ stats.resolved }}장 중 당첨 {{ stats.wins }}장 · {{ stats.winRate===null?'결과 대기':stats.winRate.toFixed(1)+'%' }}</p>
    <div class="flex flex-wrap gap-2">
      <b v-for="r in stats.ranks" :key="r.rank" class="rounded-lg bg-violet-50 px-2 py-1 text-xs text-violet-900 dark:bg-violet-950 dark:text-violet-100">{{ r.rank===8?'보너스':r.rank+'등' }} {{r.count}}장</b>
    </div>
    <p v-for="g in stats.games" :key="g.game" class="flex flex-wrap justify-between gap-1 text-xs"><b>{{g.game==='lotto'?'로또':'연금복권'}} {{g.count}}장</b>당첨 {{ g.wins }}장 · {{ money(g.prize) }} · 대기 {{g.pending}}장</p>
    <p class="text-xs leading-5">세전 금액으로 연금은 전체 지급액을 합산해요. 대기 {{stats.pending}}장과 금액 미확인 {{stats.unknown}}장은 지출만 반영했어요.</p>
    <button class="secondary-button w-full justify-center" :disabled="saving" @click="download(true)">{{month}} 리포트 PDF 저장</button>
    <button class="secondary-button w-full justify-center" :disabled="saving" @click="download()"><FileSpreadsheet :size="17"/>{{ saving?'준비 중…':'엑셀 저장 · 선택한 복권 전체 기간 '+rows.length+'장' }}</button>
    <p v-if="error" role="alert">{{error}}</p>
  </section>
</template>
