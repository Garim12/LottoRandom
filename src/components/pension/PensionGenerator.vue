<script setup lang="ts">
import {scopeCount} from '../../utils/workspace'
import { computed, ref, watch } from 'vue'
import { Copy, Dices, Heart, RefreshCw } from 'lucide-vue-next'
import PensionTicket from './PensionTicket.vue'
import PensionSet from './PensionSet.vue'
import PensionStrategies from './PensionStrategies.vue'
import { defaultPensionFilters, PENSION_POSITIONS, formatPension, generatePensionDigits, generatePensionNumber, generatePensionSet, generatePensionSpread, regenerateGroup } from '../../utils/pension'
import { PENSION_STRATEGIES, pensionStrategyPlan, summarizePensionHistory, trainPensionModel } from '../../utils/pensionStrategies'
import { DEFAULT_STRATEGY_WEIGHTS, type StrategyId, type StrategyWeights } from '../../utils/lottoStrategies'
import { histories } from '../../utils/histories'
import type { PensionOptions, PensionSet as PensionSetType, PensionTicket as PensionTicketType, StoredLottery } from '../../types/lottery'

import StrategyPresets from '../common/StrategyPresets.vue'
import SelectionReasons from '../common/SelectionReasons.vue'
import {factor,type Reason,type Preset} from '../../utils/personal'
import {choices} from '../../utils/ledger'
import Relax from '../common/Relax.vue'
import {peak} from '../../utils/desk'
const spreadCheck=ref('')
function focusConditions(){
  const el=document.getElementById('pension-conditions26')
  el?.scrollIntoView({block:'center'})
  el?.focus({preventScroll:true})
}
import Diversity from '../common/Diversity.vue'
import { entries } from '../../book'
import { nextDraw } from '../../utils/results'
import { savedCodes,pensionCode } from '../../utils/studio'
import type { Strategy } from '../../utils/ledger'
const props = defineProps<{ saved?:StoredLottery[],startup?:boolean,restore: StoredLottery | null }>()
const excludeKnown=ref(true)
function blocked() {
  const round=nextDraw('pension',Date.now()).round
  return new Set(excludeKnown.value?[
    ...(props.saved??[]).filter(i=>i.type==='pension').flatMap(savedCodes),
    ...entries.value.filter(p=>p.game==='pension'&&p.round===round).map(p=>p.code),
  ]:[])
}
const emit = defineEmits<{
  prepare: [codes:string[]]
  copy: [text: string]
  saveSingle: [ticket: PensionTicketType,source?:{strategy:Strategy,trace?:string}]
  saveSet: [number: string,source?:{strategy:Strategy,trace?:string}]
  saveSpread: [tickets: PensionTicketType[],source?:{strategy:Strategy,trace?:string}]
  rememberSingle: [ticket: PensionTicketType, choice: Strategy,trace?:string]
  rememberSet: [number: string, choice: Strategy,trace?:string]
  rememberSpread: [tickets: PensionTicketType[], choice: Strategy,trace?:string]
  notify: [message: string]
}>()
const mode = ref<'single' | 'set' | 'spread'>('single')
const method = ref<'random' | 'filtered' | 'strategies'>('random')
const filters = ref(defaultPensionFilters())
const strategy = ref<StrategyId>('random')
import {diverse,type Mix} from '../../utils/mix'
const mix=ref<Mix>()
import {latinBatch} from '../../utils/coverage'
const latin=ref(false)
const optimize=ref(false)
import {trace,diagnose} from '../../utils/generation'
import {simple} from '../../display'
const active=ref<Preset>()
const warnings=computed(()=>diagnose(selection.value.fixedDigits.filter((n):n is number=>n!==null),selection.value.excludedDigits,method.value==='filtered'?filters.value:undefined,true,mode.value==='spread',selection.value.fixedDigits[5]!=null))
function provenance(){
  if(method.value!=='strategies')return undefined
  return trace({strategy:strategy.value,period:historyWindow.value,weights:customWeights.value,mix:mix.value},active.value,
    histories.pension.draws.length,(mode.value!=='set'&&selection.value.group?selection.value.group+'조 ':'')+selection.value.fixedDigits.map(n=>n??'·').join(''),selection.value.excludedDigits,
    mode.value==='spread'&&optimize.value?'겹침 최소화':'')
}
watch(simple,on=>{if(on){method.value='random';showAnalysis.value=false}})
const editor=ref(0)
function applyPreset(p:Preset){
  active.value=p
  editor.value++
  mix.value=p.mix?{...p.mix}:undefined
  strategy.value=p.strategy
  historyWindow.value=p.period
  customWeights.value={...p.weights}
}
const historyWindow = ref(100)
const customWeights = ref<StrategyWeights>({ ...DEFAULT_STRATEGY_WEIGHTS })
const draws = computed(() => historyWindow.value ? histories.pension.draws.slice(-historyWindow.value) : histories.pension.draws)
const stats = computed(() => summarizePensionHistory(draws.value))
const model = computed(() => method.value === 'strategies' && ['ml', 'custom', 'ensemble'].includes(strategy.value) ? trainPensionModel(draws.value) : null)
const freshSelection = () => ({ group: null as number | null, fixedDigits: Array<number | null>(6).fill(null), excludedDigits: [] as number[] })
const selection = ref(freshSelection())
const showAnalysis = ref(false)
watch(method, (value) => { if (value !== 'random') showAnalysis.value = true })

function options(): PensionOptions {
  const plan = method.value === 'strategies' ? pensionStrategyPlan(strategy.value, stats.value, model.value, customWeights.value,mix.value) :
    method.value === 'filtered' ? { filters: filters.value } : {}
  return { ...plan, ...selection.value, blockedCodes:blocked(), group: mode.value === 'set' ? null : selection.value.group }
}
const ticket = ref<PensionTicketType | null>(null)
const set = ref<PensionSetType | null>(null)
const spread = ref<PensionTicketType[]>([])
const current = computed(() => mode.value === 'single' ? ticket.value !== null : mode.value === 'set' ? set.value !== null : spread.value.length === 5)
const modeLabel = computed(() => ({ single: '낱장 번호', set: '5개조 세트', spread: '분산 5장' })[mode.value])

const log=ref<Partial<Record<typeof mode.value,{strategy:Strategy,trace?:string}>>>({})
const reasons=ref<Record<typeof mode.value,Reason[]>>({single:[],set:[],spread:[]})
function explain(rows:PensionTicketType[],plan:PensionOptions,part=''){
  const title=choices.find(c=>c.id===choice.value)!.name
  const detail=mode.value==='spread'&&latin.value&&canBalance.value?'조와 자릿수마다 중복 없이 다섯 숫자를 선택했어요.':choice.value==='custom'?mix.value?'내 조합에 설정한 비율대로 전략별 추출 가중치를 섞었어요.':'학습·출현·미출현·수열을 '+Object.values(customWeights.value).join(' / ')+' 비율로 반영했어요.':method.value==='strategies'?PENSION_STRATEGIES.find(s=>s.id===strategy.value)!.description:
    method.value==='filtered'?'설정한 자리별 조건과 숫자 구성을 적용했어요.':'각 자리의 허용 숫자에서 무작위로 뽑았어요.'
  log.value[mode.value]={strategy:choice.value,trace:part?undefined:provenance()}
  reasons.value[mode.value]=rows.map(t=>({
    title,detail:detail+(mode.value==='spread'?' 끝자리가 모두 달라요.':mode.value==='set'?' 모든 조가 같은 번호를 사용해요.':''),
    items:[factor(t.group+'조',t.group-1,plan.groupWeights,mode.value==='set'||!!plan.group||part==='digits'),
      ...[...t.number].map((d,i)=>factor((i+1)+'번째 · '+d,+d,plan.digitWeights?.[i],part==='group'||plan.fixedDigits?.[i]!=null,method.value==='random'||choice.value==='random'?'무작위':'조건 충족'))]
  }))
}
import {useDraft} from '../../drafts'
const restoredDraft=useDraft('pension',{mode,method,strategy,customWeights,selection,filters,historyWindow,excludeKnown,latin,optimize,mix})
if(simple.value)method.value='random'
watch(() => props.restore, (item) => {
  if (!item || item.type !== 'pension') return
  if(!props.startup||!restoredDraft)mode.value=item.mode
  delete log.value[item.mode]
  reasons.value[item.mode]=[]
  if (item.mode === 'single') {
    ticket.value = { ...item.ticket }
  } else if (item.mode === 'set') {
    set.value = { number: item.number, tickets: Array.from({ length: 5 }, (_, index) => ({ group: index + 1, number: item.number })) }
  } else {
    spread.value = item.tickets.map((ticket) => ({ ...ticket }))
  }
}, { immediate: true })

function makeSingle() {
  safely(() => {
    const plan=options()
    ticket.value = generatePensionNumber(plan)
    explain([ticket.value],plan)
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function makeSet() {
  safely(() => {
    const plan=options()
    set.value = generatePensionSet(plan)
    explain(set.value.tickets,plan)
    emit('rememberSet', set.value.number, choice.value,log.value[mode.value]?.trace)
  })
}
const canBalance=computed(()=>method.value==='random'&&selection.value.group===null&&
  selection.value.fixedDigits.every(d=>d===null)&&!selection.value.excludedDigits.length&&!excludeKnown.value)
watch(canBalance,ok=>{if(!ok)latin.value=false})
function makeSpread() {
  spreadCheck.value=''
  safely(() => {
    const plan=options()
    if(latin.value&&canBalance.value){
      spread.value=latinBatch()
      explain(spread.value,plan)
      log.value.spread={strategy:'spread',trace:'v2.4.0 / 5개 조와 각 자리 숫자 중복 없이 분산'}
      emit('rememberSpread',spread.value.map(t=>({...t})),'spread',log.value.spread.trace)
      return
    }
    spread.value = diverse(()=>generatePensionSpread(plan),pensionCode,'pension',optimize.value,(first,last)=>{
      const score=(v:PensionTicketType[])=>peak('pension',v.map(pensionCode),selection.value.fixedDigits)
      spreadCheck.value=optimize.value?'고정 제외 최대 겹침 · 첫 묶음 '+score(first)+'자리 → 선택 '+score(last)+'자리':''
    })
    explain(spread.value,plan)
    emit('rememberSpread', spread.value.map((ticket) => ({ ...ticket })), choice.value,log.value[mode.value]?.trace)
  })
}
const choice = computed(() => method.value === 'strategies' ? strategy.value : method.value === 'random' && mode.value === 'spread' ? 'spread' : method.value)
function generate() {
  document.getElementById('pension-results26')?.focus()
  spreadCheck.value=''

  if (mode.value === 'single') makeSingle()
  else if (mode.value === 'set') makeSet()
  else makeSpread()
}
function changeGroup() {
  if(!confirm('여섯 자리는 유지하고 조만 다시 뽑을까요?'))return
  if (!ticket.value) return
  safely(() => {
    const plan=options()
    ticket.value = regenerateGroup(ticket.value!,plan)
    explain([ticket.value],plan,'group')
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function changeDigits() {
  if(!confirm('조는 유지하고 여섯 자리 번호만 다시 뽑을까요?'))return
  if (!ticket.value) return
  safely(() => {
    const plan=options()
    ticket.value = { ...ticket.value!, number: generatePensionDigits({...plan,group:ticket.value!.group}) }
    explain([ticket.value],plan,'digits')
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function changeSetDigits() {
  if (!set.value) return
  makeSet()
}
function safely(action: () => void) {
  try { action() }
  catch (error) { emit('notify', error instanceof Error ? error.message : '번호를 생성하지 못했습니다. 브라우저 보안 기능을 확인해 주세요.') }
}
function copyCurrent() {
  if (mode.value === 'single' && ticket.value) emit('copy', formatPension(ticket.value))
  if (mode.value === 'set' && set.value) emit('copy', set.value.tickets.map(formatPension).join('\n'))
  if (mode.value === 'spread' && spread.value.length) emit('copy', spread.value.map(formatPension).join('\n'))
}
function saveCurrent() {
  if (mode.value === 'single' && ticket.value) emit('saveSingle', { ...ticket.value },log.value[mode.value])
  if (mode.value === 'set' && set.value) emit('saveSet', set.value.number,log.value[mode.value])
  if (mode.value === 'spread' && spread.value.length) emit('saveSpread', spread.value.map((ticket) => ({ ...ticket })),log.value[mode.value])
}
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-start">
    <div class="min-w-0 space-y-6">
      <details v-if="!simple" class="paper24"><summary>내 목적에 맞는 전략 찾기</summary>
        <p>끝자리를 다르게 만들 때는 분산, 같은 여섯 자리로 모든 조를 선택할 때는 세트, 여러 기준을 섞을 때는 AI 커스텀을 선택하세요.</p>
        <button class="secondary-button" @click="mode='spread';method='random'">끝자리 분산</button>
        <button class="secondary-button" @click="mode='set';method='random'">모든 조 선택</button>
        <button class="secondary-button" @click="method='strategies';strategy='custom'">여러 기준 혼합</button>
      </details>
      <section class="relative overflow-clip rounded-[30px] bg-violet-800 px-5 py-7 text-white shadow-xl shadow-violet-950/15 sm:px-8 sm:py-9">
        <div class="pointer-events-none absolute -right-10 -top-16 size-60 rounded-full border-[40px] border-white/5" aria-hidden="true"></div>
        <div class="relative">
          <p class="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-violet-100">✦ 연금복권 720+</p>
          <h2 class="mt-5 text-3xl font-black leading-tight tracking-tight sm:text-4xl">한 장도, 다섯 장도<br />손쉽게 만들어 보세요.</h2>
          <p class="mt-3 max-w-md text-sm leading-6 text-violet-100/85">조와 여섯 자리 번호를 무작위로 생성합니다. 앞자리 0도 그대로 보여드려요.</p>
<button type="button" class="fast26" :id="'pension-fast26'" @click="generate"><Dices :size="19"/> {{modeLabel}} 바로 생성</button>
                    <div class="mt-7 rounded-2xl bg-white/10 p-3.5 sm:p-5">
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label="연금복권 생성 방식" aria-describedby="pension-mode-help">
              <button type="button" class="count-button" :class="mode === 'single' ? 'count-button-active' : ''" :aria-pressed="mode === 'single'" @click="mode = 'single'">낱장 번호</button>
              <button type="button" class="count-button" :class="mode === 'set' ? 'count-button-active' : ''" :aria-pressed="mode === 'set'" @click="mode = 'set'">5개조 세트</button>
              <button type="button" class="count-button" :class="mode === 'spread' ? 'count-button-active' : ''" :aria-pressed="mode === 'spread'" @click="mode = 'spread'">분산 5장</button>
            </div>
            <p id="pension-mode-help" class="mt-3 text-xs leading-5 text-violet-100" aria-live="polite">{{ mode === 'spread' ? latin?'조와 각 위치에서 같은 숫자가 겹치지 않게 5장을 만들어요. 당첨 확률은 같아요.':'끝자리가 서로 다른 5장을 만들어요. 조는 중복될 수 있어요. 당첨 결과를 분산하는 방식이며, 같은 장수의 1등 확률이나 기대 당첨금을 높이지 않아요.' : mode === 'set' ? '같은 6자리 번호를 1~5조로 만들어요. 당첨 시 여러 장이 함께 맞는 구성이에요.' : '1~5조와 000000~999999 사이의 번호를 무작위로 만들어요.' }}</p>
            <div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" v-if="!simple" aria-label="연금복권 번호 선택 방식">
              <button v-for="item in ([['random', '기본 무작위'], ['filtered', '조건 생성'], ['strategies', '15가지 전략']] as const)" :key="item[0]" type="button" class="count-button" :class="method === item[0] ? 'count-button-active' : ''" :aria-pressed="method === item[0]" @click="method = item[0]">{{ item[1] }}</button>
            </div>
            <fieldset v-if="method === 'filtered'" class="mt-4 rounded-2xl border border-white/20 p-4">
              <legend class="px-2 text-sm font-bold">연금복권 조합 조건</legend>
              <div class="grid grid-cols-2 gap-3">
                <label class="text-xs font-semibold">합계 최소<input v-model.number="filters.sumMin" type="number" min="0" max="54" step="1" required class="condition-input bg-violet-950" /></label>
                <label class="text-xs font-semibold">합계 최대<input v-model.number="filters.sumMax" type="number" min="0" max="54" step="1" required class="condition-input bg-violet-950" /></label>
                <label class="col-span-2 text-xs font-semibold">홀짝 비율<select v-model="filters.oddCount" class="condition-input bg-violet-950"><option :value="null">제한 없음</option><option v-for="odd in [0, 1, 2, 3, 4, 5, 6]" :key="odd" :value="odd">홀수 {{ odd }} : 짝수 {{ 6 - odd }}</option></select></label>
                <label class="col-span-2 text-xs font-semibold">같은 숫자 허용<select v-model="filters.maxRepeat" class="condition-input bg-violet-950"><option :value="6">제한 없음</option><option v-for="limit in [1, 2, 3, 4, 5]" :key="limit" :value="limit">최대 {{ limit }}개</option></select></label>
                <label class="col-span-2 text-xs font-semibold">최소 사용 구간<select v-model="filters.minRanges" class="condition-input bg-violet-950"><option :value="1">제한 없음</option><option :value="2">2개 구간 이상</option><option :value="3">3개 구간 모두</option></select></label>
              </div>
              <p class="mt-2 text-xs leading-5 text-violet-100">조를 제외한 6자리 기준 · 구간 0–2 / 3–5 / 6–9 · 0은 짝수입니다.</p>
              <div class="mt-3 flex flex-wrap gap-2"><button type="button" class="count-button text-xs" @click="filters = { sumMin: 18, sumMax: 36, oddCount: 3, maxRepeat: 2, minRanges: 3 }">균형 조건 예시</button><button type="button" class="count-button text-xs" @click="filters = defaultPensionFilters()">조합 조건 초기화</button></div>
            </fieldset>
            <StrategyPresets v-if="method==='strategies'" game="pension" :current="{strategy,period:historyWindow,weights:customWeights,mix:strategy==='custom'?mix:undefined}" @apply="applyPreset"/>
          <PensionStrategies :key="editor" v-if="method === 'strategies'" v-model:strategy="strategy" v-model:window="historyWindow" v-model:mix="mix" v-model:weights="customWeights" :draws="draws" :stats="stats" :model="model" />
            <p class="mt-3 text-xs leading-5 text-violet-100">전략·조건은 다음 생성과 재생성부터 적용됩니다. 부분 재생성은 선택한 부분만 바꿉니다. 당첨 확률을 높이는 기능은 아닙니다.</p>
            <label v-if="mode==='spread'&&method==='random'" class="mt-4 flex min-h-11 items-center gap-2 text-xs"><input v-model="latin" :disabled="!canBalance" type="checkbox" class="size-5 shrink-0"/>조와 여섯 자리 모두 중복 없이 분산{{canBalance?'':' · 고정·제외와 중복 제외를 풀어 주세요'}}</label>
            <label v-if="mode==='spread'&&!latin" class="mt-4 flex min-h-11 items-center gap-2 text-xs"><input v-model="optimize" type="checkbox" class="size-5"/>묶음 안의 같은 자리 숫자 최소화 · 최대 6묶음 비교</label>
          <label class="mt-4 flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" v-model="excludeKnown" class="size-5"/>저장한 번호 · 최근 생성 기록 · 이번 회차 구매와 중복 제외</label>
            <p v-if="excludeKnown && selection.fixedDigits.every(n=>n!==null)" class="mt-1 text-xs">여섯 자리를 모두 고정해도 이미 사용한 조는 제외돼요. 같은 번호와 조를 다시 만들려면 중복 제외를 꺼 주세요.</p>
            <aside v-if="warnings.length" role="alert" class="mt-3 space-y-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-950">
            <button class="secondary-button" @click="focusConditions">고정·제외 설정으로 이동</button><p v-for="w in warnings" :key="w">{{w}}</p>
            <button type="button" class="secondary-button" @click="selection=freshSelection()">고정·제외 풀기</button>
            <button v-if="method==='filtered'" type="button" class="secondary-button" @click="filters=defaultPensionFilters()">조건 초기화</button>
          </aside>
          <button type="button" class="primary-button mt-4 w-full bg-white text-violet-800 hover:bg-violet-50" @click="generate"><Dices :size="21" aria-hidden="true" /> {{ modeLabel }} 생성</button>
          </div>
        </div>
      </section>
      <section class="space-y-4" aria-live="polite">
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900 dark:text-white" id="pension-results26" tabindex="-1">생성 결과</h2><p v-if="spreadCheck" class="text-xs">{{spreadCheck}}</p>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{{ mode === 'single' ? '1~5조 · 6자리 번호' : mode === 'set' ? '같은 번호로 1~5조 전체' : '끝자리 중복 없는 5장 · 조 선택 설정 적용' }}</p>
          </div>
          <button type="button" class="secondary-button" :aria-pressed="showAnalysis" @click="showAnalysis = !showAnalysis">{{ showAnalysis ? '조합 분석 숨기기' : '조합 분석 보기' }}</button>
        </div>
        <p v-if="showAnalysis" class="px-1 text-xs leading-5 text-slate-500 dark:text-slate-400">현재 6자리 번호의 구성을 계산합니다. 합계의 이론 평균은 27이며 예측 점수가 아닙니다. 세트는 같은 번호의 분석을 한 번 표시합니다.</p>
        <div v-if="current" class="space-y-4">
          <SelectionReasons :rows="reasons[mode]"/>
          <button type="button" class="cta24" @click="emit('prepare',(mode==='single'?[ticket!]:mode==='set'?set!.tickets:spread).map(pensionCode))">연금복권 구매 준비 · {{modeLabel}}</button>
          <Diversity game="pension" :codes="(mode==='single'?[ticket!]:mode==='set'?set!.tickets:spread).map(pensionCode)"/>
          <PensionTicket v-if="mode === 'single' && ticket" :ticket="ticket" :analysis="showAnalysis" />
          <PensionSet v-if="mode === 'set' && set" :set="set" :analysis="showAnalysis" />
          <div v-if="mode === 'spread'" class="space-y-2" aria-label="끝자리가 서로 다른 분산 5장">
            <PensionTicket v-for="ticket in spread" :key="ticket.number" :ticket="ticket" compact :analysis="showAnalysis" />
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="secondary-button" @click="copyCurrent"><Copy :size="16" aria-hidden="true" /> 복사</button>
            <button type="button" class="secondary-button" @click="saveCurrent"><Heart :size="16" aria-hidden="true" /> 저장</button>
          </div>
        </div>
        <div v-else class="grid min-h-52 place-items-center rounded-[26px] border border-dashed border-slate-300 bg-white/60 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
          <div><p class="text-3xl font-black tracking-[.2em] text-slate-300 dark:text-slate-600">······</p><p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">번호가 여기에 나타나요</p></div>
        </div>
      </section>
    </div>
    <aside class="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/80 lg:sticky lg:top-5">
      <fieldset class="mb-6 text-xs text-slate-700 dark:text-slate-200">
        <legend id="pension-conditions26" tabindex="-1" class="mb-3 text-sm font-extrabold">조·자리 고정 및 숫자 제외</legend>
        <p class="text-sm">고정·제외만 반영한 {{mode==='set'?'세트':'개별 번호'}} 후보 {{scopeCount('pension',selection.fixedDigits.filter((n):n is number=>n!==null),selection.excludedDigits,mode==='set'||!!selection.group).toLocaleString('ko-KR')}}개</p>
        <Relax game="pension" :fixed="selection.fixedDigits" :excluded="selection.excludedDigits" :group="mode==='set'?1:selection.group" :bundle="mode==='set'"/>
        <label class="block">고정 조<select v-model="selection.group" :disabled="mode === 'set'" class="condition-input bg-violet-950"><option :value="null">제한 없음</option><option v-for="n in 5" :key="n" :value="n">{{ n }}조</option></select></label>
        <p v-if="mode === 'set'" class="mt-2 leading-5">세트는 조 고정 설정과 관계없이 1~5조를 모두 만듭니다.</p>
        <div class="mt-3 grid grid-cols-2 gap-2"><label v-for="(label, position) in PENSION_POSITIONS" :key="label">{{ label }} 고정<select v-model="selection.fixedDigits[position]" class="condition-input bg-violet-950"><option :value="null">제한 없음</option><option v-for="digit in [0,1,2,3,4,5,6,7,8,9]" :key="digit" :value="digit">{{ digit }}</option></select></label></div>
        <fieldset class="mt-4"><legend class="mb-2 font-semibold">모든 자리에서 제외할 숫자</legend><div class="grid grid-cols-5 gap-1"><label v-for="digit in [0,1,2,3,4,5,6,7,8,9]" :key="digit" class="flex min-h-10 items-center justify-center gap-1"><input v-model="selection.excludedDigits" type="checkbox" :value="digit" :aria-label="`${digit} 제외`" class="accent-violet-600" />{{ digit }}</label></div></fieldset>
        <button type="button" class="secondary-button mt-3" @click="selection = freshSelection()">고정·제외 초기화</button>
        <p class="mt-2 leading-5 text-slate-500 dark:text-slate-400">고정·제외는 모든 전략에 적용됩니다. 분산 5장은 조건에 맞는 끝자리가 5개 이상 필요합니다.</p>
      </fieldset>
      <h3 class="text-sm font-extrabold text-slate-900 dark:text-white">{{ mode === 'single' ? '부분 재생성' : '번호 재생성' }}</h3>
      <p class="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{{ mode === 'single' ? '마음에 드는 부분은 그대로 두고 바꿔보세요.' : mode === 'set' ? '같은 번호의 1~5조 세트를 다시 만들어요.' : '끝자리가 겹치지 않도록 5장을 함께 다시 만들어요.' }}</p>
      <div v-if="mode === 'single'" class="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
        <button type="button" class="secondary-button justify-center" :disabled="!ticket" @click="changeGroup"><RefreshCw :size="16" aria-hidden="true" /> 조만 다시 생성</button>
        <button type="button" class="secondary-button justify-center" :disabled="!ticket" @click="changeDigits"><RefreshCw :size="16" aria-hidden="true" /> 번호만 다시 생성</button>
        <button type="button" class="secondary-button justify-center" :disabled="!ticket" @click="makeSingle"><RefreshCw :size="16" aria-hidden="true" /> 전체 다시 생성</button>
      </div>
      <button v-else-if="mode === 'set'" type="button" class="secondary-button mt-4 w-full justify-center" :disabled="!set" @click="changeSetDigits"><RefreshCw :size="16" aria-hidden="true" /> 세트 번호 다시 생성</button>
      <button v-else type="button" class="secondary-button mt-4 w-full justify-center" :disabled="!current" @click="makeSpread"><RefreshCw :size="16" aria-hidden="true" /> 분산 5장 다시 생성</button>
    </aside>
  </div>
</template>

