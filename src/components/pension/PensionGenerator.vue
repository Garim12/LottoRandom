<script setup lang="ts">
import {scopeCount} from '../../utils/workspace'
import { computed, nextTick, ref, watch } from 'vue'
import { ChartNoAxesColumn, Check, Copy, RefreshCw } from 'lucide-vue-next'
import ListRow from '../common/ListRow.vue'
import Sheet from '../common/Sheet.vue'
import PensionTicket from './PensionTicket.vue'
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
const sheet=ref<''|'how'|'detail'|'fixed'|'excluded'>('')
const bind=(name:typeof sheet.value)=>({open:sheet.value===name,'onUpdate:open':(on:boolean)=>{if(!on&&sheet.value===name)sheet.value=''}})
const result=defineModel<boolean>('result',{default:false})
const modes=[['single','1장'],['set','1–5조 세트'],['spread','분산 5장']] as const
const ways=[
  {id:'random',name:'기본 무작위',note:'아무 조건 없이 골라요'},
  {id:'filtered',name:'조건 맞춰 고르기',note:'합계, 홀짝, 같은 숫자 수를 정해요'},
  {id:'strategies',name:'15가지 전략',note:'지난 기록을 참고해 골라요'},
] as const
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
const shown = computed(() => mode.value === 'single' ? ticket.value ? [ticket.value] : [] : mode.value === 'set' ? set.value?.tickets ?? [] : spread.value)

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
  spreadCheck.value=''
  if(!props.startup||!restoredDraft)mode.value=item.mode
  if(!props.startup)result.value=true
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
  return safely(() => {
    const plan=options()
    ticket.value = generatePensionNumber(plan)
    explain([ticket.value],plan)
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function makeSet() {
  return safely(() => {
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
  return safely(() => {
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
  spreadCheck.value=''
  if (!{ single: makeSingle, set: makeSet, spread: makeSpread }[mode.value]()) return
  result.value=true
  void nextTick(()=>{window.scrollTo({top:0,behavior:'instant'});document.getElementById('pension-results26')?.focus({preventScroll:true})})
}
function changeGroup() {
  if (!ticket.value||!confirm('여섯 자리는 그대로 두고 조만 다시 만들까요?')) return
  safely(() => {
    const plan=options()
    ticket.value = regenerateGroup(ticket.value!,plan)
    explain([ticket.value],plan,'group')
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function changeDigits() {
  if (!ticket.value||!confirm('조는 그대로 두고 여섯 자리만 다시 만들까요?')) return
  safely(() => {
    const plan=options()
    ticket.value = { ...ticket.value!, number: generatePensionDigits({...plan,group:ticket.value!.group}) }
    explain([ticket.value],plan,'digits')
    emit('rememberSingle', { ...ticket.value }, choice.value,log.value[mode.value]?.trace)
  })
}
function safely(action: () => void) {
  try { action(); return true }
  catch (error) { emit('notify', error instanceof Error ? error.message : '번호를 생성하지 못했습니다. 브라우저 보안 기능을 확인해 주세요.'); return false }
}
function copyCurrent() {
  emit('copy', shown.value.map(formatPension).join('\n'))
}
function saveCurrent() {
  if (mode.value === 'single' && ticket.value) emit('saveSingle', { ...ticket.value },log.value[mode.value])
  if (mode.value === 'set' && set.value) emit('saveSet', set.value.number,log.value[mode.value])
  if (mode.value === 'spread' && spread.value.length) emit('saveSpread', spread.value.map((ticket) => ({ ...ticket })),log.value[mode.value])
}
</script>

<template>
  <div>
    <div v-show="!result" class="docked">
      <h1 class="screen-title">몇 장<br />만들까요?</h1>
      <div class="seg mt-5" role="group" aria-label="만들 장수">
        <button v-for="[id,name] in modes" :key="id" type="button" :aria-pressed="mode === id" @click="mode = id">{{ name }}</button>
      </div>
      <p class="lead mt-3">{{ mode === 'spread' ? latin?'조와 각 자리에서 같은 숫자가 겹치지 않는 5장이에요.':'끝자리가 서로 다른 5장이에요. 조는 겹칠 수 있어요.' : mode === 'set' ? '같은 여섯 자리로 1조부터 5조까지 만들어요. 당첨되면 여러 장이 함께 맞아요.' : '1–5조와 여섯 자리 번호를 골라요.' }}</p>
      <div class="mt-2">
        <ListRow v-if="!simple" label="고르는 방식" :value="ways.find(w=>w.id===method)!.name" @click="sheet='how'"/>
        <ListRow v-if="method==='filtered'" label="조건" :value="'합계 '+filters.sumMin+'–'+filters.sumMax" @click="sheet='detail'"/>
        <ListRow v-if="method==='strategies'" label="전략" :value="PENSION_STRATEGIES.find(s=>s.id===strategy)!.name.replace(/^\d+\. /,'')" @click="sheet='detail'"/>
        <ListRow label="꼭 넣을 조와 숫자" :value="[mode!=='set'&&selection.group?selection.group+'조':'',selection.fixedDigits.some(n=>n!==null)?selection.fixedDigits.map(n=>n??'·').join(''):''].filter(Boolean).join(' ')||'없음'" @click="sheet='fixed'"/>
        <ListRow label="뺄 숫자" :value="selection.excludedDigits.join(', ')||'없음'" @click="sheet='excluded'"/>
        <label class="list-row"><span class="flex-1"><b>이미 만든 번호 빼기</b><small>{{selection.fixedDigits.every(n=>n!==null)?'여섯 자리를 모두 정해도 이미 쓴 조는 빼요. 같은 번호를 다시 만들려면 꺼 주세요':'저장한 번호, 최근 만든 번호, 이번 회차에 산 번호를 빼요'}}</small></span><input v-model="excludeKnown" type="checkbox" role="switch" class="switch"/></label>
        <label v-if="mode==='spread'&&method==='random'" class="list-row"><span class="flex-1"><b>조와 자리 숫자 모두 다르게</b><small v-if="!canBalance">꼭 넣을 숫자, 뺄 숫자, 이미 만든 번호 빼기를 모두 꺼야 쓸 수 있어요</small></span><input v-model="latin" :disabled="!canBalance" type="checkbox" role="switch" class="switch"/></label>
        <label v-if="mode==='spread'&&!latin" class="list-row"><span class="flex-1"><b>같은 자리 숫자 줄이기</b><small>최대 6묶음을 비교해 겹치는 숫자가 가장 적은 묶음을 골라요</small></span><input v-model="optimize" type="checkbox" role="switch" class="switch"/></label>
        <ListRow v-if="current" label="지난번에 만든 번호" :value="shown.length+'장'" @click="result=true"/>
        <slot/>
      </div>
      <aside v-if="warnings.length" role="alert" class="mt-3 space-y-2 rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
        <p v-for="w in warnings" :key="w">{{w}}</p>
        <button type="button" class="secondary-button" @click="selection=freshSelection()">꼭 넣을 숫자와 뺄 숫자 비우기</button>
        <button v-if="method==='filtered'" type="button" class="secondary-button" @click="filters=defaultPensionFilters()">조건 초기화</button>
      </aside>
      <p class="lead mt-3 rounded-2xl bg-slate-50 px-4 py-3.5 dark:bg-slate-800">어떤 방식으로 골라도 한 장의 당첨 확률은 같아요.</p>
      <div class="dock"><button type="button" class="cta24" @click="generate">{{ mode === 'single' ? '1장' : mode === 'set' ? '5장 세트' : '분산 5장' }} 만들기</button></div>
    </div>

    <div v-if="result && current" class="docked">
      <h1 id="pension-results26" tabindex="-1" class="screen-title outline-none">{{log[mode]?(mode==='single'?'연금복권 1장을':mode==='set'?'1–5조 세트를':'분산 5장을'):'불러온'}}<br />{{log[mode]?'만들었어요':'연금복권 번호예요'}}</h1>
      <p v-if="spreadCheck&&mode==='spread'" class="lead mt-2">{{spreadCheck}}</p>
      <div class="mt-5 space-y-2" aria-live="polite">
        <PensionTicket v-for="(t,i) in shown" :key="t.group+t.number" :ticket="t" :analysis="showAnalysis&&(mode!=='set'||i===0)" />
      </div>
      <div class="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" class="secondary-button" @click="generate"><RefreshCw :size="17" aria-hidden="true" /> 전부 다시 만들기</button>
        <template v-if="mode==='single'">
          <button type="button" class="secondary-button" @click="changeGroup">조만 다시</button>
          <button type="button" class="secondary-button" @click="changeDigits">번호만 다시</button>
        </template>
        <button type="button" class="secondary-button" @click="copyCurrent"><Copy :size="17" aria-hidden="true" /> 복사</button>
        <button type="button" class="secondary-button" :aria-pressed="showAnalysis" @click="showAnalysis = !showAnalysis"><ChartNoAxesColumn :size="17" aria-hidden="true" /> {{ showAnalysis ? '분석 숨기기' : '번호 분석' }}</button>
      </div>
      <div class="mt-5 space-y-3">
        <p v-if="showAnalysis" class="lead">지금 여섯 자리의 구성이에요. 합계의 이론 평균은 27이고 예측 점수가 아니에요.</p>
        <SelectionReasons :rows="reasons[mode]"/>
        <Diversity game="pension" :codes="shown.map(pensionCode)"/>
      </div>
      <div class="dock">
        <button type="button" class="cta24 soft w-2/5!" @click="saveCurrent">저장</button>
        <button type="button" class="cta24" @click="emit('prepare',shown.map(pensionCode))">구매 준비하기</button>
      </div>
    </div>

    <Sheet v-bind="bind('how')" title="어떻게 고를까요?">
      <div class="mt-2" role="group" aria-label="고르는 방식">
        <button v-for="w in ways" :key="w.id" type="button" class="list-row min-h-17" :aria-pressed="method===w.id" @click="method=w.id">
          <span class="flex-1"><b :class="{point:method===w.id}">{{w.name}}</b><small>{{w.note}}</small></span>
          <Check v-if="method===w.id" :size="22" class="point" aria-hidden="true"/>
        </button>
      </div>
      <h3 class="mt-4">목적으로 고르기</h3>
      <p class="lead mt-1">끝자리를 서로 다르게, 같은 번호로 모든 조를, 또는 여러 기준을 섞어서 골라요.</p>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="secondary-button" @click="mode='spread';method='random';sheet=''">끝자리 나누기</button>
        <button type="button" class="secondary-button" @click="mode='set';method='random';sheet=''">모든 조 고르기</button>
        <button type="button" class="secondary-button" @click="method='strategies';strategy='custom';sheet='detail'">여러 기준 섞기</button>
      </div>
      <template #action><button type="button" class="cta24" @click="sheet=method==='random'?'':'detail'">{{method==='filtered'?'조건 정하기':method==='strategies'?'전략 고르기':'확인'}}</button></template>
    </Sheet>
    <Sheet v-bind="bind('detail')" :title="method==='filtered'?'어떤 조건으로 고를까요?':'어떤 전략으로 고를까요?'">
      <template v-if="method==='filtered'">
        <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <label>합계 최소<input v-model.number="filters.sumMin" type="number" min="0" max="54" step="1" required class="mt-1 w-full" /></label>
          <label>합계 최대<input v-model.number="filters.sumMax" type="number" min="0" max="54" step="1" required class="mt-1 w-full" /></label>
          <label class="col-span-2">홀짝 비율<select v-model="filters.oddCount" class="mt-1 w-full"><option :value="null">제한 없음</option><option v-for="odd in [0, 1, 2, 3, 4, 5, 6]" :key="odd" :value="odd">홀수 {{ odd }} : 짝수 {{ 6 - odd }}</option></select></label>
          <label class="col-span-2">같은 숫자<select v-model="filters.maxRepeat" class="mt-1 w-full"><option :value="6">제한 없음</option><option v-for="limit in [1, 2, 3, 4, 5]" :key="limit" :value="limit">최대 {{ limit }}개</option></select></label>
          <label class="col-span-2">최소 사용 구간<select v-model="filters.minRanges" class="mt-1 w-full"><option :value="1">제한 없음</option><option :value="2">2개 구간 이상</option><option :value="3">3개 구간 모두</option></select></label>
        </div>
        <p class="mt-2 text-xs text-slate-500 dark:text-slate-300">조를 뺀 여섯 자리 기준이에요. 구간은 0–2, 3–5, 6–9이고 0은 짝수예요.</p>
        <div class="mt-3 flex flex-wrap gap-2"><button type="button" class="secondary-button" @click="filters = { sumMin: 18, sumMax: 36, oddCount: 3, maxRepeat: 2, minRanges: 3 }">균형 조건 예시</button><button type="button" class="secondary-button" @click="filters = defaultPensionFilters()">조건 초기화</button></div>
      </template>
      <template v-else>
        <StrategyPresets game="pension" :current="{strategy,period:historyWindow,weights:customWeights,mix:strategy==='custom'?mix:undefined}" @apply="applyPreset"/>
        <PensionStrategies :key="editor" v-model:strategy="strategy" v-model:window="historyWindow" v-model:mix="mix" v-model:weights="customWeights" :draws="draws" :stats="stats" :model="model" />
      </template>
    </Sheet>
    <Sheet v-for="kind in (['fixed','excluded'] as const)" :key="kind" v-bind="bind(kind)" :title="kind==='fixed'?'꼭 넣을 조와 숫자를 골라 주세요':'뺄 숫자를 골라 주세요'">
      <template v-if="kind==='fixed'">
        <label class="mt-3 block text-sm">조<select v-model="selection.group" :disabled="mode === 'set'" class="mt-1 w-full"><option :value="null">제한 없음</option><option v-for="n in 5" :key="n" :value="n">{{ n }}조</option></select></label>
        <p v-if="mode === 'set'" class="mt-1 text-xs text-slate-500 dark:text-slate-300">세트는 1조부터 5조까지 모두 만들어요.</p>
        <div class="mt-3 grid grid-cols-3 gap-2 text-sm"><label v-for="(label, position) in PENSION_POSITIONS" :key="label">{{ label }}<select v-model="selection.fixedDigits[position]" class="mt-1 w-full" :aria-label="label+' 고정'"><option :value="null">–</option><option v-for="digit in [0,1,2,3,4,5,6,7,8,9]" :key="digit" :value="digit">{{ digit }}</option></select></label></div>
      </template>
      <template v-else>
        <p class="lead mt-1">여섯 자리 모두에서 빼요.<template v-if="mode==='spread'"> 분산 5장은 끝자리로 쓸 숫자가 5개 이상 남아야 해요.</template></p>
        <div class="mt-3 grid grid-cols-5 gap-2"><button v-for="digit in [0,1,2,3,4,5,6,7,8,9]" :key="digit" type="button" class="number-choice min-h-13" :class="{'number-choice-excluded':selection.excludedDigits.includes(digit)}" :aria-pressed="selection.excludedDigits.includes(digit)" :aria-label="digit+' 빼기'" @click="selection.excludedDigits=selection.excludedDigits.includes(digit)?selection.excludedDigits.filter(n=>n!==digit):[...selection.excludedDigits,digit].sort()">{{ digit }}</button></div>
      </template>
      <button type="button" class="text-button" @click="selection = freshSelection()">꼭 넣을 숫자와 뺄 숫자 모두 지우기</button>
      <p class="text-xs text-slate-500 dark:text-slate-300">{{mode==='set'?'세트':'번호'}} 후보 {{scopeCount('pension',selection.fixedDigits.filter((n):n is number=>n!==null),selection.excludedDigits,mode==='set'||!!selection.group).toLocaleString('ko-KR')}}개가 남아요.</p>
      <Relax game="pension" :fixed="selection.fixedDigits" :excluded="selection.excludedDigits" :group="mode==='set'?1:selection.group" :bundle="mode==='set'"/>
    </Sheet>
  </div>
</template>
