<script setup lang="ts">
import {scopeCount} from '../../utils/workspace'
import { computed, ref, watch } from 'vue'
import { ChevronDown, Dices, RefreshCw, SlidersHorizontal } from 'lucide-vue-next'
import LottoGame from './LottoGame.vue'
import LottoNumberSelector from './LottoNumberSelector.vue'
import LottoStrategies from './LottoStrategies.vue'
import { histories } from '../../utils/histories'
import { STRATEGIES, DEFAULT_STRATEGY_WEIGHTS, strategyPlan, summarizeHistory, trainLottoModel, type StrategyId, type StrategyWeights } from '../../utils/lottoStrategies'
import { defaultLottoFilters, formatLotto, generateLottoGames, regenerateLottoGame } from '../../utils/lotto'
import type { StoredLottery, GameCount, LottoSelection } from '../../types/lottery'

import StrategyPresets from '../common/StrategyPresets.vue'
import SelectionReasons from '../common/SelectionReasons.vue'
import {factor,type Reason,type Preset} from '../../utils/personal'
import {choices} from '../../utils/ledger'
import Relax from '../common/Relax.vue'
import {peak} from '../../utils/desk'
const spreadCheck=ref('')
function focusConditions(){
  const el=document.getElementById(window.innerWidth>=1024?'number-selector':'lotto-conditions26')
  el?.scrollIntoView({block:'center'})
  el?.focus({preventScroll:true})
}
import Diversity from '../common/Diversity.vue'
import { entries } from '../../book'
import { nextDraw } from '../../utils/results'
import { lottoCode } from '../../utils/studio'
import type { Strategy } from '../../utils/ledger'
const props = defineProps<{ saved?:StoredLottery[],startup?:boolean,restore: number[] | null }>()
const excludeKnown=ref(true)
function blocked() {
  const round=nextDraw('lotto',Date.now()).round
  if(!excludeKnown.value || selection.value.fixed.length===6) return []
  return [
    ...(props.saved??[]).filter(i=>i.type==='lotto').map(i=>i.numbers),
    ...entries.value.filter(p=>p.game==='lotto'&&p.round===round).map(p=>p.code.match(/../g)!.map(Number)),
  ]
}
const emit = defineEmits<{
  prepare: [codes:string[]]
  copy: [text: string]
  save: [numbers: number[],source?:{strategy:Strategy,trace?:string}]
  remember: [numbers: number[], choice: Strategy,trace?:string]
  notify: [message: string, tone: 'error' | 'info']
}>()
const count = ref<GameCount>(5)
const mode = ref<'random' | 'spread' | 'filtered' | 'strategies'>('random')
const strategy = ref<StrategyId>('random')
import {diverse,type Mix} from '../../utils/mix'
const mix=ref<Mix>()
const optimize=ref(false)
import {trace,diagnose} from '../../utils/generation'
import {simple} from '../../display'
const active=ref<Preset>()
const warnings=computed(()=>diagnose(selection.value.fixed,selection.value.excluded,activeFilters.value,false,false,false,count.value))
function provenance(){
  if(mode.value!=='strategies')return undefined
  return trace({strategy:strategy.value,period:historyWindow.value,weights:customWeights.value,mix:mix.value},active.value,
    histories.lotto.draws.length,selection.value.fixed.join(' '),selection.value.excluded,
    count.value>1&&optimize.value?'겹침 최소화':'')
}
watch(simple,on=>{if(on){mode.value='random';showAnalysis.value=false}})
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
const draws = computed(() => historyWindow.value ? histories.lotto.draws.slice(-historyWindow.value) : histories.lotto.draws)
const historyStats = computed(() => summarizeHistory(draws.value))
const model = computed(() => mode.value === 'strategies' && ['ml', 'custom', 'ensemble'].includes(strategy.value) ? trainLottoModel(draws.value) : null)
const spread = ref(false)
const filters = ref(defaultLottoFilters())
const showAnalysis = ref(false)
const activeFilters = computed(() => mode.value === 'filtered' ? filters.value : undefined)
const useSpread = computed(() => mode.value === 'spread' || (mode.value === 'filtered' && spread.value))
const selection = ref<LottoSelection>({ fixed: [], excluded: [] })
const log=ref<{strategy:Strategy,trace?:string}[]>([])
const games = ref<number[][]>([])
const selectorOpen = ref(false)
const hasConditions = computed(() => selection.value.fixed.length + selection.value.excluded.length > 0)

const reasons=ref<Reason[]>([])
function explain(numbers:number[],rules?:ReturnType<typeof strategyPlan>['rules']):Reason {
  const strategyInfo=STRATEGIES.find(s=>s.id===choice.value)
  const title=choices.find(s=>s.id===choice.value)!.name
  const detail=choice.value==='custom'?mix.value?'내 조합에 설정한 비율대로 전략별 추출 가중치를 섞었어요.':'학습·출현·미출현·수열을 '+Object.values(customWeights.value).join(' / ')+' 비율로 반영했어요.':mode.value==='filtered'?'입력한 합계와 홀짝, 연속 번호 및 구간 조건을 적용했어요.':useSpread.value?'이번 묶음에서 적게 사용한 번호부터 검토했어요.':strategyInfo!.description
  const items=numbers.map(n=>{
    const quota=rules?.quotas?.find(q=>q.numbers.includes(n))
    return factor(String(n),n-1,rules?.weights,selection.value.fixed.includes(n),
      quota?'할당 '+quota.count+'개':useSpread.value?'분산 추출':mode.value==='filtered'||mode.value==='strategies'&&strategy.value!=='random'?'조건 충족':'무작위')
  })
  return {title,detail,items}
}
import {useDraft} from '../../drafts'
useDraft('lotto',{count,mode,strategy,customWeights,selection,filters,historyWindow,excludeKnown,spread,optimize,mix})
if(simple.value)mode.value='random'
watch(() => props.restore, (numbers) => {
  if (!numbers) return
  log.value=[]
  reasons.value=[]
  games.value = [[...numbers]]
  if(!props.startup)count.value = 1
}, { immediate: true })

const choice = computed(() => mode.value === 'strategies' ? strategy.value : mode.value)
function generate() {
  spreadCheck.value=''

  try {
    const plan = mode.value === 'strategies' ? strategyPlan(strategy.value, historyStats.value, model.value, customWeights.value,mix.value) : { filters: activeFilters.value }
    games.value = diverse(()=>generateLottoGames(count.value, selection.value, useSpread.value, plan.filters, plan.rules,undefined,blocked()),lottoCode,'lotto',optimize.value && count.value>1,(first,last)=>{
      if(optimize.value&&count.value>1){
        const score=(v:number[][])=>peak('lotto',v.map(lottoCode),selection.value.fixed)
        spreadCheck.value='고정 제외 최대 겹침 · 첫 묶음 '+score(first)+'개 → 선택 '+score(last)+'개'
      }
    })
    log.value=games.value.map(()=>({strategy:choice.value,trace:provenance()}))
    reasons.value=games.value.map(row=>explain(row,plan.rules))
    document.getElementById('lotto-results26')?.focus()
    games.value.forEach((numbers) => emit('remember', [...numbers], choice.value,provenance()))
  } catch (error) {
    emit('notify', error instanceof Error ? error.message : '번호를 생성하지 못했습니다.', 'error')
  }
}
function regenerate(index: number) {
  if(games.value.length>1&&!confirm((index+1)+'번째 게임만 다시 뽑고 나머지 '+(games.value.length-1)+'게임을 유지할까요?'))return
  spreadCheck.value=''
  try {
    const plan = mode.value === 'strategies' ? strategyPlan(strategy.value, historyStats.value, model.value, customWeights.value,mix.value) : { filters: activeFilters.value }
    const numbers = regenerateLottoGame(games.value, index, selection.value, useSpread.value, plan.filters, plan.rules,blocked())
    games.value[index] = numbers
    log.value[index]={strategy:choice.value,trace:provenance()}
    reasons.value[index]=explain(numbers,plan.rules)
    emit('remember', [...numbers], choice.value,provenance())
  } catch (error) {
    emit('notify', error instanceof Error ? error.message : '번호를 생성하지 못했습니다.', 'error')
  }
}
function copyGame(index: number) {
  const numbers = games.value[index]
  if (numbers) emit('copy', `게임 ${index + 1}: ${formatLotto(numbers)}`)
}
function selectMode(value: typeof mode.value) {
  mode.value = value
  if (value === 'filtered' || value === 'strategies') showAnalysis.value = true
}
</script>

<template>
  <div class="space-y-6">
    <details v-if="!simple" class="paper24"><summary>내 목적에 맞는 전략 찾기</summary>
      <p>여러 게임을 다양하게 만들려면 게임 간 분산, 정한 숫자를 유지하려면 번호 고정, 과거 통계가 궁금할 때는 빈도 균형을 선택하세요. 조건은 직접 확인해 주세요.</p>
      <button class="secondary-button" @click="selectMode('spread')">겹침 줄이기</button>
      <button class="secondary-button" @click="selectMode('random');selectorOpen=true">고정 번호 선택</button>
      <button class="secondary-button" @click="selectMode('strategies');strategy='frequency'">빈도 균형</button>
      <button class="secondary-button" @click="selectMode('strategies');strategy='custom'">여러 기준 혼합</button>
    </details>
    <section class="relative overflow-clip rounded-[30px] bg-emerald-800 px-5 py-7 text-white shadow-xl shadow-emerald-950/15 sm:px-8 sm:py-9">
      <div class="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full border-[42px] border-white/5" aria-hidden="true"></div>
      <div class="pointer-events-none absolute -bottom-28 right-28 size-64 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true"></div>
      <div class="relative">
        <p class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wide text-emerald-100">✦ 오늘의 번호</p>
        <h2 class="mt-5 max-w-lg text-3xl font-black leading-tight tracking-tight sm:text-4xl">나만의 행운 조합을<br />만들어 보세요.</h2>
        <p class="mt-3 max-w-md text-sm leading-6 text-emerald-100/85">숫자를 고르거나, 아무 조건 없이 시작해도 좋아요. 무작위로 고르거나 여러 게임의 번호를 분산할 수 있어요.</p>
        <button type="button" class="fast26" :id="'lotto-fast26'" @click="generate"><Dices :size="19"/> {{count}}게임 바로 생성</button>
          <div class="mt-7 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-emerald-100">몇 게임을 만들까요?</span>
            <span v-if="hasConditions" class="text-[11px] font-semibold text-amber-200">고정 {{ selection.fixed.length }} · 제외 {{ selection.excluded.length }}</span>
          </div>
          <div class="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="생성할 게임 수">
            <button v-for="option in ([1, 3, 5] as const)" :key="option" type="button" class="count-button" :class="count === option ? 'count-button-active' : ''" :aria-pressed="count === option" @click="count = option">{{ option }}게임</button>
          </div>
          <div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" v-if="!simple" aria-label="로또 생성 방식" aria-describedby="lotto-mode-help">
            <button type="button" class="count-button" :class="mode === 'random' ? 'count-button-active' : ''" :aria-pressed="mode === 'random'" @click="selectMode('random')">기본 무작위</button>
            <button type="button" class="count-button" :class="mode === 'spread' ? 'count-button-active' : ''" :aria-pressed="mode === 'spread'" @click="selectMode('spread')">게임 간 분산</button>
            <button type="button" class="count-button" :class="mode === 'filtered' ? 'count-button-active' : ''" :aria-pressed="mode === 'filtered'" @click="selectMode('filtered')">조건 생성</button>
            <button type="button" class="count-button" :class="mode === 'strategies' ? 'count-button-active' : ''" :aria-pressed="mode === 'strategies'" @click="selectMode('strategies')">15가지 전략</button>
          </div>
          <p id="lotto-mode-help" class="mt-3 text-xs leading-5 text-emerald-100" aria-live="polite">{{ mode === 'strategies' ? '통계·수열·로컬 학습 등 15가지 방식으로 조합을 만들어요. 선택 방식마다 다른 번호 선호도나 조건을 적용해요.' : mode === 'filtered' ? '합계·홀짝·연속 번호·구간 조건을 만족하는 조합을 찾아요. 번호 고정·제외도 함께 적용돼요.' : mode === 'spread' ? '고정·제외 조건을 지키며 덜 사용한 번호부터 골라요. 1게임에는 분산 효과가 없고, 조건이 좁으면 번호가 겹칠 수 있어요.' : '조건에 맞는 조합을 무작위로 만들고, 완전히 같은 게임은 제외해요.' }} 당첨 확률을 높이는 기능은 아닙니다.</p>
          <StrategyPresets v-if="mode==='strategies'" game="lotto" :current="{strategy,period:historyWindow,weights:customWeights,mix:strategy==='custom'?mix:undefined}" @apply="applyPreset"/>
          <LottoStrategies :key="editor" v-if="mode === 'strategies'" v-model:strategy="strategy" v-model:window="historyWindow" v-model:mix="mix" v-model:weights="customWeights" :draws="draws" :stats="historyStats" :model="model" />
          <fieldset v-if="mode === 'filtered'" class="mt-4 rounded-2xl border border-white/20 p-4">
            <legend class="px-2 text-sm font-bold">조합 조건</legend>
            <div class="grid grid-cols-2 gap-3">
              <label class="text-xs font-semibold">합계 최소<input v-model.number="filters.sumMin" type="number" min="21" max="255" step="1" required class="condition-input" /></label>
              <label class="text-xs font-semibold">합계 최대<input v-model.number="filters.sumMax" type="number" min="21" max="255" step="1" required class="condition-input" /></label>
              <label class="col-span-2 text-xs font-semibold sm:col-span-1">홀짝 비율<select v-model="filters.oddCount" class="condition-input"><option :value="null">제한 없음</option><option v-for="odd in [0, 1, 2, 3, 4, 5, 6]" :key="odd" :value="odd">홀수 {{ odd }} : 짝수 {{ 6 - odd }}</option></select></label>
              <label class="col-span-2 text-xs font-semibold sm:col-span-1">연속 번호 허용<select v-model="filters.maxConsecutive" class="condition-input"><option :value="6">제한 없음</option><option :value="1">연속 번호 없음</option><option v-for="limit in [2, 3, 4, 5]" :key="limit" :value="limit">{{ limit }}개까지 ({{ limit + 1 }}연속 제외)</option></select></label>
              <label class="col-span-2 text-xs font-semibold">최소 사용 구간<select v-model="filters.minRanges" class="condition-input"><option :value="1">제한 없음</option><option v-for="ranges in [2, 3, 4, 5]" :key="ranges" :value="ranges">{{ ranges }}개 구간 이상</option></select></label>
            </div>
            <p class="mt-2 text-xs leading-5 text-emerald-100">구간: 1–10 / 11–20 / 21–30 / 31–40 / 41–45. 마지막 구간은 숫자가 5개예요.</p>
            <label class="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold"><input v-model="spread" type="checkbox" class="size-4 accent-emerald-500" /> 게임 간 분산 함께 사용</label>
            <div class="mt-2 flex flex-wrap gap-2">
              <button type="button" class="count-button text-xs" @click="filters = { sumMin: 100, sumMax: 175, oddCount: 3, maxConsecutive: 2, minRanges: 3 }">균형 조건 예시</button>
              <button type="button" class="count-button text-xs" @click="filters = defaultLottoFilters(); spread = false">조합 조건 초기화</button>
            </div>
            <p class="mt-2 text-xs leading-5 text-emerald-100">예시는 취향에 따른 설정입니다. 조건 변경은 다음 생성부터 적용되며, 고정·제외 번호는 유지됩니다.</p>
          </fieldset>
          <label v-if="count>1" class="mt-4 flex min-h-11 items-center gap-2 text-xs"><input v-model="optimize" type="checkbox" class="size-5"/>묶음 안의 공통 번호 최소화 · 최대 6묶음 비교</label>
          <label class="mt-4 flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" v-model="excludeKnown" :disabled="selection.fixed.length===6" class="size-5"/>{{selection.fixed.length===6?'6개 직접 고정 시 중복 제외를 적용하지 않아요':'저장한 번호 · 최근 생성 기록 · 이번 회차 구매와 중복 제외'}}</label>
          <aside v-if="warnings.length" role="alert" class="mt-3 space-y-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-950">
            <button class="secondary-button" @click="focusConditions">고정·제외 설정으로 이동</button><p v-for="w in warnings" :key="w">{{w}}</p>
            <button type="button" class="secondary-button" @click="selection={fixed:[],excluded:[]}">고정·제외 풀기</button>
            <button v-if="mode==='filtered'" type="button" class="secondary-button" @click="filters=defaultLottoFilters()">조건 초기화</button>
          </aside>
          <button type="button" class="primary-button mt-4 w-full" @click="generate"><Dices :size="21" aria-hidden="true" /> 번호 생성하기</button>
        </div>
      </div>
    </section>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <div class="min-w-0 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900 dark:text-white" id="lotto-results26" tabindex="-1">생성 결과</h2><p v-if="spreadCheck" class="text-xs">{{spreadCheck}}</p>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">1~45 중 중복 없는 숫자 6개</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="secondary-button" :aria-pressed="showAnalysis" @click="showAnalysis = !showAnalysis">{{ showAnalysis ? '조합 분석 숨기기' : '조합 분석 보기' }}</button>
            <button v-if="games.length" type="button" class="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30" @click="generate"><RefreshCw :size="15" aria-hidden="true" /> 전체 다시 생성</button>
          </div>
        </div>
        <p v-if="showAnalysis" class="px-1 text-xs leading-5 text-slate-600 dark:text-slate-300">현재 번호의 구성을 계산합니다. 합계의 이론 평균은 138이며, 평균에 가깝다고 더 유리하지는 않습니다.<span v-if="games.length"> {{ games.length }}게임에서 서로 다른 번호 {{ new Set(games.flat()).size }}개를 사용했습니다.</span></p>
        <SelectionReasons :rows="reasons"/>
        <button type="button" v-if="games.length" class="cta24" @click="emit('prepare',games.map(lottoCode))">로또 구매 준비 · {{ games.length }}게임</button>
        <Diversity v-if="games.length" game="lotto" :codes="games.map(lottoCode)"/>
        <div v-if="games.length" class="space-y-3" aria-live="polite">
          <LottoGame v-for="(numbers, index) in games" :key="`${index}-${numbers.join('-')}`" :numbers="numbers" :index="index" :analysis="showAnalysis" @regenerate="regenerate(index)" @copy="copyGame(index)" @save="emit('save', [...numbers],log[index])" />
        </div>
        <div v-else class="grid min-h-60 place-items-center rounded-[26px] border border-dashed border-slate-300 bg-white/60 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
          <div>
            <div class="mx-auto flex justify-center gap-1.5" aria-hidden="true"><span v-for="n in 6" :key="n" class="grid size-9 place-items-center rounded-full bg-slate-100 text-sm font-bold text-slate-300 dark:bg-slate-700 dark:text-slate-500">?</span></div>
            <p class="mt-4 text-sm font-bold text-slate-700 dark:text-slate-200">번호가 여기에 나타나요</p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">위의 번호 생성 버튼을 눌러 시작하세요.</p>
          </div>
        </div>
      </div>

      <div class="lg:sticky lg:top-5">
        <Relax game="lotto" :fixed="selection.fixed" :excluded="selection.excluded"/>
        <button id="lotto-conditions26" type="button" class="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-bold text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 lg:hidden" :aria-expanded="selectorOpen" aria-controls="number-selector" @click="selectorOpen = !selectorOpen"><span class="flex items-center gap-2"><SlidersHorizontal :size="18" aria-hidden="true" /> 번호 고정 · 제외</span><ChevronDown :size="18" :class="selectorOpen ? 'rotate-180' : ''" aria-hidden="true" /></button>
        <div id="number-selector" tabindex="-1" :class="selectorOpen ? 'mt-3' : 'hidden lg:block'">
          <p class="text-sm">고정·제외만 반영하면 8,145,060조합 중 {{scopeCount('lotto',selection.fixed,selection.excluded).toLocaleString('ko-KR')}}조합이 남아요.</p>
          <LottoNumberSelector :selection="selection" @change="selection = $event" @error="emit('notify', $event, 'error')" />
        </div>
      </div>
    </div>
  </div>
</template>

