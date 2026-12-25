<script setup lang="ts">
import {scopeCount} from '../../utils/workspace'
import { computed, nextTick, ref, watch } from 'vue'
import { ChartNoAxesColumn, Check, Copy, Heart, RefreshCw } from 'lucide-vue-next'
import ListRow from '../common/ListRow.vue'
import Sheet from '../common/Sheet.vue'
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
const sheet=ref<''|'how'|'detail'|'fixed'|'excluded'|'game'>('')
const picked=ref(0)
const bind=(name:typeof sheet.value)=>({open:sheet.value===name,'onUpdate:open':(on:boolean)=>{if(!on&&sheet.value===name)sheet.value=''}})
const result=defineModel<boolean>('result',{default:false})
const ways=[
  {id:'random',name:'기본 무작위',note:'아무 조건 없이 골라요'},
  {id:'spread',name:'게임끼리 덜 겹치게',note:'같은 번호가 덜 나오게 나눠요. 1게임에는 효과가 없어요'},
  {id:'filtered',name:'조건 맞춰 고르기',note:'합계, 홀짝, 연속 번호를 정해요'},
  {id:'strategies',name:'15가지 전략',note:'지난 기록을 참고해 골라요'},
] as const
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
  save: [items: {numbers: number[],source?:{strategy:Strategy,trace?:string}}[]]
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
  spreadCheck.value=''
  log.value=[]
  reasons.value=[]
  games.value = [[...numbers]]
  if(!props.startup){count.value = 1;result.value=true}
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
    result.value=true
    void nextTick(()=>{window.scrollTo({top:0,behavior:'instant'});document.getElementById('lotto-results26')?.focus({preventScroll:true})})
    games.value.forEach((numbers) => emit('remember', [...numbers], choice.value,provenance()))
  } catch (error) {
    emit('notify', error instanceof Error ? error.message : '번호를 생성하지 못했습니다.', 'error')
  }
}
function regenerate(index: number) {
  if(games.value.length>1&&!confirm(letter(index)+' 게임만 다시 만들고 나머지 '+(games.value.length-1)+'게임은 그대로 둘까요?'))return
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
function run(action:'again'|'save'|'copy') {
  const index=picked.value,numbers=games.value[index]
  sheet.value=''
  if(!numbers)return
  if(action==='again')regenerate(index)
  else if(action==='save')emit('save',[{numbers:[...numbers],source:log.value[index]}])
  else emit('copy', `게임 ${index + 1}: ${formatLotto(numbers)}`)
}
function selectMode(value: typeof mode.value) {
  mode.value = value
  if (value === 'filtered' || value === 'strategies') showAnalysis.value = true
}
const letter=(i:number)=>String.fromCharCode(65+i)
</script>

<template>
  <div>
    <div v-show="!result" class="docked">
      <h1 class="screen-title">몇 게임<br />만들까요?</h1>
      <div class="seg mt-5" role="group" aria-label="만들 게임 수">
        <button v-for="option in ([1, 3, 5] as const)" :key="option" type="button" :aria-pressed="count === option" @click="count = option">{{ option }}게임</button>
      </div>
      <div class="mt-3">
        <ListRow v-if="!simple" label="고르는 방식" :value="ways.find(w=>w.id===mode)!.name" @click="sheet='how'"/>
        <ListRow v-if="mode==='filtered'" label="조건" :value="'합계 '+filters.sumMin+'–'+filters.sumMax" @click="sheet='detail'"/>
        <ListRow v-if="mode==='strategies'" label="전략" :value="STRATEGIES.find(s=>s.id===strategy)!.name.replace(/^\d+\. /,'')" @click="sheet='detail'"/>
        <ListRow label="꼭 넣을 번호" :value="selection.fixed.join(', ')||'없음'" @click="sheet='fixed'"/>
        <ListRow label="뺄 번호" :value="selection.excluded.length>6?selection.excluded.length+'개':selection.excluded.join(', ')||'없음'" @click="sheet='excluded'"/>
        <label class="list-row"><span class="flex-1"><b>이미 만든 번호 빼기</b><small>{{selection.fixed.length===6?'6개를 모두 직접 고르면 적용하지 않아요':'저장한 번호, 최근 만든 번호, 이번 회차에 산 번호를 빼요'}}</small></span><input v-model="excludeKnown" type="checkbox" role="switch" class="switch" :disabled="selection.fixed.length===6"/></label>
        <label v-if="count>1" class="list-row"><span class="flex-1"><b>공통 번호 줄이기</b><small>최대 6묶음을 비교해 겹치는 번호가 가장 적은 묶음을 골라요</small></span><input v-model="optimize" type="checkbox" role="switch" class="switch"/></label>
        <ListRow v-if="games.length" label="지난번에 만든 번호" :value="games.length+'게임'" @click="result=true"/>
        <slot/>
      </div>
      <aside v-if="warnings.length" role="alert" class="mt-3 space-y-2 rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
        <p v-for="w in warnings" :key="w">{{w}}</p>
        <button type="button" class="secondary-button" @click="selection={fixed:[],excluded:[]}">꼭 넣을 번호와 뺄 번호 비우기</button>
        <button v-if="mode==='filtered'" type="button" class="secondary-button" @click="filters=defaultLottoFilters()">조건 초기화</button>
      </aside>
      <p class="lead mt-3 rounded-2xl bg-slate-50 px-4 py-3.5 dark:bg-slate-800">어떤 방식으로 골라도 당첨 확률은 같아요.</p>
      <div class="dock"><button type="button" class="cta24" @click="generate">{{ count }}게임 만들기</button></div>
    </div>

    <div v-if="result && games.length" class="docked">
      <h1 id="lotto-results26" tabindex="-1" class="screen-title outline-none">{{log.length?'로또 '+games.length+'게임을':'불러온'}}<br />{{log.length?'만들었어요':'로또 번호예요'}}</h1>
      <p v-if="spreadCheck" class="lead mt-2">{{spreadCheck}}</p>
      <div class="mt-4" aria-live="polite">
        <LottoGame v-for="(numbers, index) in games" :key="`${index}-${numbers.join('-')}`" :numbers="numbers" :index="index" :analysis="showAnalysis" @more="picked=index;sheet='game'" />
      </div>
      <div class="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" class="secondary-button" @click="generate"><RefreshCw :size="17" aria-hidden="true" /> 전부 다시 만들기</button>
        <button type="button" class="secondary-button" :aria-pressed="showAnalysis" @click="showAnalysis = !showAnalysis"><ChartNoAxesColumn :size="17" aria-hidden="true" /> {{ showAnalysis ? '분석 숨기기' : '번호 분석' }}</button>
      </div>
      <div class="mt-5 space-y-3">
        <p v-if="showAnalysis" class="lead">지금 번호의 구성이에요. 합계의 이론 평균은 138이고, 평균에 가까워도 더 유리하지 않아요. {{ games.length }}게임에서 서로 다른 번호 {{ new Set(games.flat()).size }}개를 썼어요.</p>
        <SelectionReasons :rows="reasons"/>
        <Diversity game="lotto" :codes="games.map(lottoCode)"/>
      </div>
      <div class="dock">
        <button type="button" class="cta24 soft w-2/5!" @click="emit('save',games.map((numbers,i)=>({numbers:[...numbers],source:log[i]})))">저장</button>
        <button type="button" class="cta24" @click="emit('prepare',games.map(lottoCode))">구매 준비하기</button>
      </div>
    </div>

    <Sheet v-bind="bind('how')" title="어떻게 고를까요?">
      <div class="mt-2" role="group" aria-label="고르는 방식">
        <button v-for="w in ways" :key="w.id" type="button" class="list-row min-h-17" :aria-pressed="mode===w.id" @click="selectMode(w.id)">
          <span class="flex-1"><b :class="{point:mode===w.id}">{{w.name}}</b><small>{{w.note}}</small></span>
          <Check v-if="mode===w.id" :size="22" class="point" aria-hidden="true"/>
        </button>
      </div>
      <h3 class="mt-4">목적으로 고르기</h3>
      <p class="lead mt-1">지난 통계가 궁금하거나, 여러 기준을 섞거나, 정해 둔 번호를 넣고 싶을 때 골라요.</p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="secondary-button" @click="selectMode('strategies');strategy='frequency';sheet='detail'">지난 통계로 고르기</button>
        <button type="button" class="secondary-button" @click="selectMode('strategies');strategy='custom';sheet='detail'">여러 기준 섞기</button>
        <button type="button" class="secondary-button" @click="selectMode('random');sheet='fixed'">정한 번호 넣기</button>
      </div>
      <template #action><button type="button" class="cta24" @click="sheet=mode==='filtered'||mode==='strategies'?'detail':''">{{mode==='filtered'?'조건 정하기':mode==='strategies'?'전략 고르기':'확인'}}</button></template>
    </Sheet>
    <Sheet v-bind="bind('detail')" :title="mode==='filtered'?'어떤 조건으로 고를까요?':'어떤 전략으로 고를까요?'">
      <template v-if="mode==='filtered'">
        <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <label>합계 최소<input v-model.number="filters.sumMin" type="number" min="21" max="255" step="1" required class="mt-1 w-full" /></label>
          <label>합계 최대<input v-model.number="filters.sumMax" type="number" min="21" max="255" step="1" required class="mt-1 w-full" /></label>
          <label class="col-span-2">홀짝 비율<select v-model="filters.oddCount" class="mt-1 w-full"><option :value="null">제한 없음</option><option v-for="odd in [0, 1, 2, 3, 4, 5, 6]" :key="odd" :value="odd">홀수 {{ odd }} : 짝수 {{ 6 - odd }}</option></select></label>
          <label class="col-span-2">연속 번호<select v-model="filters.maxConsecutive" class="mt-1 w-full"><option :value="6">제한 없음</option><option :value="1">연속 번호 없음</option><option v-for="limit in [2, 3, 4, 5]" :key="limit" :value="limit">{{ limit }}개까지 ({{ limit + 1 }}연속 제외)</option></select></label>
          <label class="col-span-2">최소 사용 구간<select v-model="filters.minRanges" class="mt-1 w-full"><option :value="1">제한 없음</option><option v-for="ranges in [2, 3, 4, 5]" :key="ranges" :value="ranges">{{ ranges }}개 구간 이상</option></select></label>
        </div>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-300">구간은 1–10, 11–20, 21–30, 31–40, 41–45예요. 마지막 구간은 숫자가 5개예요.</p>
        <label class="list-row"><span class="flex-1"><b>게임끼리도 덜 겹치게</b></span><input v-model="spread" type="checkbox" role="switch" class="switch" /></label>
        <div class="mt-1 flex flex-wrap gap-2">
          <button type="button" class="secondary-button" @click="filters = { sumMin: 100, sumMax: 175, oddCount: 3, maxConsecutive: 2, minRanges: 3 }">균형 조건 예시</button>
          <button type="button" class="secondary-button" @click="filters = defaultLottoFilters(); spread = false">조건 초기화</button>
        </div>
        <p class="mt-3 text-xs text-slate-500 dark:text-slate-300">예시는 취향에 따른 설정이에요. 다음에 만들 때부터 적용하고, 꼭 넣을 번호와 뺄 번호는 그대로 둬요.</p>
      </template>
      <template v-else>
        <StrategyPresets game="lotto" :current="{strategy,period:historyWindow,weights:customWeights,mix:strategy==='custom'?mix:undefined}" @apply="applyPreset"/>
        <LottoStrategies :key="editor" v-model:strategy="strategy" v-model:window="historyWindow" v-model:mix="mix" v-model:weights="customWeights" :draws="draws" :stats="historyStats" :model="model" />
      </template>
    </Sheet>
    <Sheet v-for="kind in (['fixed','excluded'] as const)" :key="kind" v-bind="bind(kind)" :title="kind==='fixed'?'꼭 넣을 번호를 골라 주세요':'뺄 번호를 골라 주세요'">
      <LottoNumberSelector :mode="kind" :selection="selection" @change="selection = $event" />
      <button v-if="selection.fixed.length&&selection.excluded.length" type="button" class="text-button mt-2" @click="selection={fixed:[],excluded:[]}">꼭 넣을 번호와 뺄 번호 모두 지우기</button>
      <p class="mt-4 text-xs text-slate-500 dark:text-slate-300">8,145,060조합 중 {{scopeCount('lotto',selection.fixed,selection.excluded).toLocaleString('ko-KR')}}조합이 남아요.</p>
      <Relax game="lotto" :fixed="selection.fixed" :excluded="selection.excluded"/>
    </Sheet>
    <Sheet v-bind="bind('game')" :title="letter(picked)+' 게임'">
      <p class="lead">{{games[picked]?.join(', ')}}</p>
      <button type="button" class="list-row mt-2" @click="run('again')"><RefreshCw :size="21" aria-hidden="true"/><b>이 게임만 다시 만들기</b></button>
      <button type="button" class="list-row" @click="run('save')"><Heart :size="21" aria-hidden="true"/><b>저장하기</b></button>
      <button type="button" class="list-row" @click="run('copy')"><Copy :size="21" aria-hidden="true"/><b>복사하기</b></button>
      <template #action><button type="button" class="cta24 soft" @click="sheet=''">닫기</button></template>
    </Sheet>
  </div>
</template>
