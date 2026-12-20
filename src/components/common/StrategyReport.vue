<script setup lang="ts">
import {stability} from '../../utils/analysis'
import WindowCheck from './WindowCheck.vue'
import PresetReplay from './PresetReplay.vue'
import { holdout, sliceReport } from '../../utils/ranges'
import { computed, ref, watch } from 'vue'
import { windowMean } from '../../utils/insights'
import { X } from 'lucide-vue-next'
import { reports } from '../../utils/histories'
import { PENSION_STRATEGIES } from '../../utils/pensionStrategies'
import { STRATEGIES } from '../../utils/lottoStrategies'
import type { LotteryTab } from '../../types/lottery'

const props = defineProps<{ game: LotteryTab,detail:boolean }>()
defineEmits<{ close: [] }>()
const index = ref(14)
const source=computed(()=>reports[props.game])
const from=ref(source.value.start),to=ref(source.value.end)
const range=ref<[number,number]>()
const hasReplay=computed(()=>!!source.value.results[0]?.replay)
const report=computed(()=>hasReplay.value && range.value?sliceReport(source.value,...range.value):source.value)
const error=ref('')
function reset() {
  from.value=source.value.start
  to.value=source.value.end
  range.value=undefined
  blocks.value=0
  error.value=''
}
function apply() {
  const a=from.value,b=to.value
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<source.value.start||b>source.value.end||a>b) {
    error.value='101회부터 '+source.value.end+'회까지 순서대로 입력하세요.'
    return
  }
  error.value=''
  blocks.value=0
  range.value=[a,b]
}
watch(()=>props.game,reset)
watch(()=>source.value.end,()=>{if(!range.value)reset()})
const rows = computed(() => report.value.results.map(row => ({
  ...row, name: STRATEGIES.find(s => s.id === row.id)!.name.replace(/^\d+\. /, '').replace(' (로컬)', ''),
})))
const blocks=ref(0)
const all=ref(true)
const peer=ref(0)
const other=computed(()=>rows.value[peer.value]!)
const comparison=computed(()=>{
  const ranked=rows.value.map((row,i)=>({
    ...row,i,...windowMean(row.trend,report.value.rounds,blocks.value || row.trend.length),
    wins:total.value-row.ranks[0]!,
  }))
  const random=ranked[0]!.mean
  return ranked.filter(r=>all.value || ['random','ml','ensemble','bayes','adaptive','custom','monte','recent'].includes(r.id))
    .map(r=>({...r,diff:(r.mean-random)/6*100})).sort((a,b)=>b.mean-a.mean)
})
const stable=computed(()=>rows.value.map(r=>({name:r.name,stats:stability(r.trend,report.value.rounds)})).sort((a,b)=>(a.stats?.deviation??0)-(b.stats?.deviation??0)))
const chosen = computed(() => rows.value[index.value]!)
const base = computed(() => rows.value[0]!)
const split=computed(()=>holdout(report.value))
const total = computed(() => report.value.rounds * report.value.samples)
const rate = (mean: number) => (mean / 6 * 100).toFixed(2) + '%'
const signed = (n: number) => (n > 0 ? '+' : '') + n.toFixed(3)
const label = (i: number) => i === 8 ? '보너스' : i + '등'
const scale = computed(() => Math.max(20, Math.ceil(Math.max(...rows.value.map(r=>r.mean)) / 6 * 10) * 10))
const ceiling = computed(() => Math.max(1, ...chosen.value.trend, ...other.value.trend))
const points = (values: number[]) => values.map((v, i) =>
  [i * 360 / Math.max(1, values.length - 1), 100 - 96 * v / ceiling.value].join(',')).join(' ')
const summary = computed(() => rows.value.filter(r => r.significant && r.delta > 0).map(r => r.name))
</script>

<template>
  <section class="mb-6 rounded-3xl border border-slate-200 bg-white p-4 text-slate-900 sm:p-6 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50" aria-labelledby="report-title">
    <div class="flex items-start justify-between gap-2">
      <div>
        <h2 id="report-title" class="text-xl font-black">{{ game === 'lotto' ? '로또' : '연금복권' }} 전략 성적 비교</h2>
        <p class="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{{ report.start }}~{{ report.end }}회 · 매회 {{ report.samples }}장씩, 전략별 {{ total.toLocaleString('ko-KR') }}장</p>
      </div>
      <button class="icon-button" aria-label="전략 성적 닫기" @click="$emit('close')"><X :size="19" aria-hidden="true" /></button>
    </div>
    <p v-if="game==='pension'" class="my-2 text-xs leading-5">이 보고서는 같은 위치의 숫자 일치 개수를 비교합니다. 예를 들어 123456과 193406은 같은 위치 4개, 끝자리 연속 1개예요. 요약 탭의 전략 진단에서는 당첨 방식에 맞춰 오른쪽 끝부터 연속으로 맞은 길이를 비교합니다.</p>
    <form v-if="hasReplay" class="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900" @submit.prevent="apply">
      <label v-for="(_,i) in 2" :key="i">{{i?'종료 회차':'시작 회차'}}
        <input :value="i?to:from" @input="i?to=Number(($event.target as HTMLInputElement).value):from=Number(($event.target as HTMLInputElement).value)" type="number" required min="101" :max="source.end" class="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-base font-bold"/>
      </label>
      <button class="secondary-button justify-center" type="button" @click="reset">전체 회차</button>
      <button class="rounded-xl bg-emerald-700 font-bold text-white">기간 적용</button>
      <p v-if="error" role="alert" class="col-span-2 text-rose-600">{{error}}</p>
      <p class="col-span-2 text-xs">101~{{source.end}}회 중에서 선택하세요. 각 추첨 직전 자료로 생성한 결과를 집계해요.</p>
    </form>
    <p v-else class="my-3 text-xs">이전 버전의 전체 성적이에요. 최신 자료를 받아오면 회차를 선택할 수 있어요.</p>
    <template v-if="detail">
    <details class="mt-4 rounded-2xl border border-slate-300/60 p-3 text-sm">
      <summary class="cursor-pointer py-1 font-bold">장기 성적 안정성</summary>
      <p v-if="!stable[0]?.stats" class="mt-2">최소 50회 이상 선택하세요.</p>
      <template v-else>
        <p class="my-3 text-xs leading-5">선택 기간의 25회 단위 {{stable[0].stats.n}}구간을 비교해요. 마지막 25회 미만은 제외해요. 일치율 표준편차가 작을수록 구간 간 차이가 작아요. 평균 성적과 함께 확인하세요.</p>
        <div class="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-2 text-xs tabular-nums">
          <b>전략 · 최저~최고</b><b>평균</b><b>표준편차</b>
          <template v-for="s in stable" :key="s.name">
            <div>{{s.name}}<small class="block">{{s.stats?.min.toFixed(1)}}~{{s.stats?.max.toFixed(1)}}%</small></div>
            <span>{{s.stats?.mean.toFixed(2)}}%</span><b>{{s.stats?.deviation.toFixed(2)}}%p</b>
          </template>
        </div>
      </template>
    </details>
    <details class="my-4 rounded-2xl border border-slate-300/40 p-4 text-xs">
      <summary class="cursor-pointer text-sm font-bold">과적합 점검 · 무작위와 비교</summary>
      <template v-if="split">
        <p class="my-3 leading-5">앞 {{report.start}}~{{split.cut}}회 성적으로 순위를 정하고 뒤 {{split.cut+1}}~{{report.end}}회에서 다시 비교했어요. 각 기간에 무작위보다 한 장당 평균 몇 개 더 맞혔는지 보여 줘요.</p>
        <table class="w-full text-right tabular-nums"><thead><tr><th class="text-left">전략</th><th>앞 구간</th><th>뒤 구간</th><th>검증</th></tr></thead>
          <tbody><tr v-for="r in split.scores" :key="r.id" class="border-t border-slate-400/20">
            <th class="py-2 text-left">{{rows.find(x=>x.id===r.id)?.name}}</th><td>{{signed(r.early)}}</td><td>{{signed(r.late)}}</td>
            <td :class="{'font-bold text-amber-800 dark:text-amber-300':r.warning==='우위 사라짐'}">{{r.warning}}</td>
          </tr></tbody>
        </table>
        <p class="mt-3 leading-5">앞에서만 좋았다면 과거 표본에 맞춰졌거나 우연일 수 있어요. 뒤 구간 100회 이상부터 보정 구간으로 우위·열세를 표시해요. 구간을 반복 선택하면 결과가 편향될 수 있고 미래 당첨을 예측하지 않아요.</p>
      </template>
      <p v-else class="mt-2">회차별 자료가 있는 150회 이상을 선택해 주세요.</p>
    </details>
    <WindowCheck v-if="hasReplay" :game="game" :rows="rows" :start="report.start" />
    <PresetReplay :key="game+report.start+'-'+report.end" :game="game" :start="report.start" :end="report.end"/>
    </template>
    <p v-if="report.rounds<100" class="my-3 text-xs">100회 미만 구간은 표본이 적어 통계적 유의성을 판단하지 않아요.</p>
    <p v-else class="mt-4 border-l-4 border-emerald-500 pl-3 text-sm font-semibold leading-6">{{ summary.length ? summary.join(', ') + '의 과거 일치율이 무작위보다 유의하게 높았습니다.' : '무작위보다 일치율이 유의하게 높은 전략은 없었습니다.' }} 미래 당첨을 보장하지 않아요.</p>
    <section v-if="!detail" class="mt-5 space-y-3 rounded-2xl bg-emerald-950 p-4 text-white tabular-nums">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-black">AI 전략 순위</h3>
        <select v-model="blocks" aria-label="전략 비교 구간" class="min-h-11 rounded-xl bg-emerald-900 px-3 text-xs">
          <option :value="0">전체 기간</option><option :value="2">최근 2구간</option><option :value="4">최근 4구간</option>
        </select>
      </div>
      <p class="text-xs leading-5">{{report.end-comparison[0]!.count+1}}~{{report.end}}회 · 전략당 {{comparison[0]!.count*report.samples}}장 · 25회씩 묶고 마지막은 발표분까지 계산해요.</p>
      <div class="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-xs">
        <b>전략</b><b>일치율</b><b>{{blocks?'랜덤 대비':'당첨 장수'}}</b>
        <button v-for="(r,rank) in comparison" :key="r.id" class="col-span-3 grid min-h-11 grid-cols-subgrid items-center rounded-lg text-left aria-pressed:bg-emerald-800"
          :aria-pressed="index===r.i" @click="index=r.i">
          <span class="pl-1"><b class="mr-2 text-emerald-300">{{rank+1}}</b>{{r.name}}<span class="mt-1 block h-1 rounded bg-white/15"><i class="block h-1 rounded bg-emerald-300" :style="{width:r.mean/6*100+'%'}"></i></span></span>
          <b>{{ rate(r.mean) }}</b><span class="pr-1 text-right text-emerald-200">{{blocks?(r.diff>0?'+':'')+r.diff.toFixed(2)+'%p':r.wins+'장'}}</span>
        </button>
      </div>
      <button class="min-h-10 text-xs font-bold underline" @click="all=!all">{{all?'주요 전략만 보기':'15개 전략 모두 보기'}}</button>
      <p class="text-xs leading-5 text-emerald-100">일치율은 숫자를 맞힌 비율이에요. 당첨 확률과 달라요. 전략을 누르면 아래에서 전체 기간의 등수와 추이를 볼 수 있어요.</p>
    </section>
    <div class="mt-5 grid gap-6 lg:grid-cols-2">
      <div>
        <h3 class="font-bold">번호 일치율</h3>
        <p class="mt-1 mb-2 text-xs leading-5 text-slate-500 dark:text-slate-300">{{ game === 'lotto' ? '본번호 6개 중 맞힌 비율' : '조를 뺀 6자리 중 같은 위치의 숫자가 맞은 비율' }} · 전략을 눌러 상세 결과를 보세요.</p>
        <button v-for="(row, i) in rows" :key="row.id" class="grid min-h-11 w-full grid-cols-[minmax(6rem,1.2fr)_1fr_3.5rem] items-center gap-2 rounded-lg px-2 text-left text-xs sm:text-sm"
          :class="index === i ? 'bg-emerald-50 font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100' : 'hover:bg-slate-100 dark:hover:bg-slate-700'" :aria-pressed="index === i" @click="index = i">
          <span>{{ row.name }}<small class="block">{{report.rounds}}회 · 무작위 대비 {{signed(row.mean-base.mean)}}</small></span>
          <span class="relative h-2 rounded-full bg-slate-100 dark:bg-slate-600">
            <span class="block h-full rounded-full" :class="!i ? 'bg-slate-400' : index === i ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-teal-400 dark:bg-teal-600'" :style="{ width: row.mean / 6 * 100 / scale * 100 + '%' }"></span>
            <span class="absolute -top-1 h-4 border-l border-slate-700 dark:border-white" :style="{ left: base.mean / 6 * 100 / scale * 100 + '%' }"></span>
          </span>
          <span class="text-right tabular-nums">{{ rate(row.mean) }}</span>
        </button>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-300">막대 범위 0~{{ scale }}% · 세로선은 무작위 일치율</p>
      </div>
      <div aria-live="polite" class="min-w-0 rounded-2xl bg-slate-50 p-4 sm:p-5 dark:bg-slate-900">
        <h3 class="font-extrabold">{{ chosen.name }}</h3>
        <p class="mt-2 text-xs leading-5">{{ (game === 'lotto' ? STRATEGIES : PENSION_STRATEGIES)[index]!.description }}</p>
        <p class="mt-2 text-sm">한 장당 평균 <strong class="text-lg tabular-nums">{{ chosen.mean.toFixed(3) }}</strong>개 일치</p>
        <p v-if="index && report.rounds<100" class="text-xs">무작위 대비 {{signed(chosen.delta)}}개</p>
        <p v-else-if="index" class="text-xs leading-5">무작위 대비 {{ signed(chosen.delta) }}개 · {{ chosen.significant ? (chosen.delta > 0 ? '유의한 증가' : '유의한 감소') : '유의한 차이 없음' }}<br />보정 구간 {{ signed(chosen.delta - chosen.margin) }} ~ {{ signed(chosen.delta + chosen.margin) }}개</p>
        <p v-else class="text-xs leading-5">다른 14개 전략의 비교 기준입니다.</p>
        <h4 class="mt-5 text-sm font-bold">25회 단위 평균 일치 개수</h4>
        <label class="mt-2 block text-xs">그래프 비교 전략
          <select v-model="peer" class="my-2 block min-h-11 w-full rounded-lg border px-2 dark:bg-slate-900">
            <option v-for="(r,i) in rows" :value="i" :key="r.id">{{r.name}}</option>
          </select>
        </label>
        <div class="my-2 flex flex-wrap gap-3 text-xs">
          <span class="text-emerald-700 dark:text-emerald-300">━ {{ chosen.name }}</span><span v-if="index!==peer" class="text-slate-500 dark:text-slate-300">┄ {{other.name}}</span>
        </div>
        <div class="flex items-stretch gap-2">
          <div class="flex flex-col justify-between text-[10px] tabular-nums"><span>{{ ceiling.toFixed(2) }}</span><span>0</span></div>
          <div v-if="chosen.trend.length===1" class="flex-1 py-2 text-center text-sm">선택 구간 평균 {{chosen.mean.toFixed(3)}}개 · 비교 {{other.mean.toFixed(3)}}개</div>
          <svg v-else viewBox="0 0 360 104" preserveAspectRatio="none" class="h-32 min-w-0 flex-1" role="img" :aria-label="chosen.name + ' 평균 일치 추이, 아래 표에서 수치 확인'">
            <path d="M0 4H360 M0 52H360 M0 100H360" stroke="currentColor" opacity=".14" />
            <polyline v-if="index!==peer" :points="points(other.trend)" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" />
            <polyline :points="points(chosen.trend)" fill="none" stroke="currentColor" class="text-emerald-600 dark:text-emerald-400" stroke-width="2.5" vector-effect="non-scaling-stroke" />
          </svg>
        </div>
        <div class="ml-7 flex justify-between text-xs"><span>{{ report.start }}회</span><span>{{ report.end }}회</span></div>
        <details class="mt-2 text-xs">
          <summary class="cursor-pointer py-2">구간별 수치 보기</summary>
          <div class="max-h-44 overflow-auto"><table class="w-full text-right leading-6 tabular-nums">
            <thead><tr><th>회차</th><th>선택 전략</th><th>비교 전략</th></tr></thead>
            <tbody><tr v-for="(mean, i) in chosen.trend" :key="i"><td>{{ report.start + i * 25 }}~{{ Math.min(report.end, report.start + i * 25 + 24) }}</td><td>{{ mean.toFixed(3) }}</td><td>{{ other.trend[i]!.toFixed(3) }}</td></tr></tbody>
          </table></div>
        </details>
        <h4 class="mt-3 text-sm font-bold">등수별 당첨 횟수</h4>
        <div class="mt-2 grid grid-cols-4 gap-y-3 text-center">
          <div v-for="i in (game === 'lotto' ? 5 : 8)" :key="i"><span class="block text-xs text-slate-500 dark:text-slate-400">{{ label(i) }}</span><strong class="tabular-nums">{{ chosen.ranks[i] }}회</strong></div>
        </div>
        <p class="mt-3 text-xs leading-5">미당첨 {{ chosen.ranks[0]!.toLocaleString('ko-KR') }}장 · {{ game === 'pension' ? '등수는 조와 오른쪽 끝 연속 일치, 보너스로 판정해요.' : '2등 판정에 보너스 번호를 사용해요.' }}</p>
      </div>
    </div>
    <details class="mt-4 border-t border-slate-200 pt-3 text-xs leading-6 dark:border-slate-700">
      <summary class="cursor-pointer font-bold">백테스트 방법과 한계</summary>
      <p>매번 직전 100회만 사용해 1장씩 독립 생성했습니다. 고정·제외 조건 없이 같은 난수 설정으로 재현할 수 있어요. 마지막 그래프 구간은 25회보다 짧을 수 있어요.</p>
      <p>AI 커스텀은 초기 100회 동안 기본 비율을 쓰고 이후 10회마다 50·100회 성적을 비교해 비율을 한 단계씩 조정합니다. 연금복권은 끝자리 연속 일치 길이를 사용합니다. 직접 조절한 비율과는 결과가 달라요.</p>
      <p>회차별 평균 일치 개수 차이에 양측 정규 근사를 적용하고, 복권별 14개 비교를 보정했습니다(본페로니, 전체 유의수준 5%). 드문 고액 당첨 횟수는 우열 판정에 쓰지 않습니다.</p>
    </details>
  </section>
</template>
