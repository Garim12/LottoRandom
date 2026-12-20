<script setup lang="ts">
function quickGenerate(){
 document.getElementById(tab.value+'-fast26')?.click()
}
import { defineAsyncComponent,computed, ref, onMounted, onUnmounted } from 'vue'
import {jump,activePlan} from './workspace'
import {weekly,update as updatePlan} from './weekly'
import {nextDraw} from './utils/results'
import {label as gameLabel} from './utils/week'
function prepare(game:LotteryTab,codes:string[]){
  const round=nextDraw(game,Date.now()).round
  const key=game+'-'+round
  const before=weekly.value.plans[key]??[]
  const remaining=before.slice()
  const additions=codes.filter(code=>{
    const index=remaining.indexOf(code)
    if(index<0)return true
    remaining.splice(index,1)
    return false
  })
  if(before.length+additions.length>100){
    toast.show('회차별 계획은 100게임까지 저장할 수 있어요. 기존 계획을 확인하세요.','error')
    return
  }
  if(additions.length){
    if(!confirm(gameLabel(game)+' '+round+'회 계획에 '+additions.length+'게임을 추가할까요? 기존 계획은 유지되며 실제 구매는 동행복권에서 진행해요.'))return
    if(!updatePlan({plans:{...weekly.value.plans,[key]:[...additions,...before]}}))return
  }
  activePlan.game=game
  activePlan.rounds[game]=round
  jump.value='구매 계획'
  page('book')
  void nextTick(()=>document.getElementById('purchase-ready')?.focus())
}
import PickLab from './components/common/PickLab.vue'
import WebUpdate from './components/common/WebUpdate.vue'
import { native } from './sync'
import QuickGuide from './components/common/QuickGuide.vue'
import BudgetAlert from './components/common/BudgetAlert.vue'
import Dashboard from './components/common/Dashboard.vue'
const Preferences=defineAsyncComponent(()=>import('./components/common/Preferences.vue'))
import OccurrenceChart from './components/common/OccurrenceChart.vue'
import RoundDetail from './components/common/RoundDetail.vue'
import Performance from './components/common/Performance.vue'
import PurchaseBook from './components/common/PurchaseBook.vue'
import { House, Settings, ArrowUpRight, Heart, History, TicketCheck, Dices, ChartNoAxesCombined } from 'lucide-vue-next'
import DrawSummary from './components/common/DrawSummary.vue'
const Evaluation=defineAsyncComponent(()=>import('./components/common/Evaluation.vue'))
const LiveScores=defineAsyncComponent(()=>import('./components/common/LiveScores.vue'))
const StrategyReport=defineAsyncComponent(()=>import('./components/common/StrategyReport.vue'))
import AppHeader from './components/common/AppHeader.vue'
import ConfirmDialog from './components/common/ConfirmDialog.vue'
import LotteryTabs from './components/common/LotteryTabs.vue'
import SavedNumbers from './components/common/SavedNumbers.vue'
import ToastContainer from './components/common/ToastContainer.vue'
import LottoGenerator from './components/lotto/LottoGenerator.vue'
import PensionGenerator from './components/pension/PensionGenerator.vue'
import { useLotteryStorage, createLottoEntry, createPensionEntry, createPensionSetEntry, createPensionSpreadEntry } from './composables/useLotteryStorage'
import { useTheme } from './composables/useTheme'
import { useToast } from './composables/useToast'
import { copyText } from './utils/clipboard'
import {nextTick,watch} from 'vue'
import {persistDrafts} from './drafts'
import {simple,feedback} from './display'
import type { LotteryTab, StoredLottery } from './types/lottery'

const destination=ref<{game:LotteryTab,round:number}>()
const pendingDraw=ref<typeof destination.value>()
function openNotification() {
  const target=native?.takeDraw?.()
  if(target==='papers'){
    if(bookPanel.value&&!bookPanel.value.canLeave())return
    guide.value=false
    jump.value='용지'
    page('book',undefined,false,true)
    return
  }
  if(!target || !/^(lotto|pension):[1-9]\d{0,3}$/.test(target)) return
  const parts=target.split(':')
  pendingDraw.value={game:parts[0] as LotteryTab,round:Number(parts[1])}
  showPendingDraw()
}
function showPendingDraw() {
  if(!pendingDraw.value) return
  page('home')
  if(mode.value!=='home') return
  guide.value=false
  destination.value=pendingDraw.value
  pendingDraw.value=undefined
}
onMounted(()=>{ window.addEventListener('lucky-status',openNotification);openNotification() })
onUnmounted(()=>window.removeEventListener('lucky-status',openNotification))
const production=import.meta.env.PROD
const guideKey = 'lotto-random:guide:v1'
const guide = ref(false)
try { guide.value = !localStorage.getItem(guideKey) } catch { /* available in settings */ }
function closeGuide() {
  guide.value = false
  try { localStorage.setItem(guideKey,'done') } catch { /* storage unavailable */ }
}
const bookPanel = ref<InstanceType<typeof PurchaseBook>>()
function androidBack(event: Event) {
  if (guide.value) closeGuide()
  else if (pendingClear.value) pendingClear.value = null
  else if (drawer.value) drawer.value = null
  else if (bookPanel.value) bookPanel.value.back()
  else if (destination.value) destination.value=undefined
  else if (mode.value !== 'home') page('home')
  else return
  event.preventDefault()
}
onMounted(() => window.addEventListener('lucky-back', androidBack))
onUnmounted(() => window.removeEventListener('lucky-back', androidBack))
type Page = 'home'|'generate'|'book'|'report'|'settings'
const mode = ref<Page>('home')
const purchase = ref<StoredLottery>()
const quick = ref(false)
const reviewWeek=ref<{start:string,filter:string}>()
const paperVisit=ref(0)
let homeScroll=0
function page(target: Page, item?: StoredLottery, scan=false, papers=false) {
  if (bookPanel.value && (target !== 'book' || item) && !bookPanel.value.canLeave()) return
  if (target === 'book' && mode.value === 'book' && !item && !papers) return
  if(papers)paperVisit.value++
  destination.value=undefined
  reviewWeek.value=undefined
  drawer.value = null
  purchase.value = item
  quick.value = scan
  feedback()
  if(mode.value==='home')homeScroll=window.scrollY
  mode.value = target
  if(target==='home')void nextTick(()=>window.scrollTo({top:homeScroll,behavior:'instant'}))
  window.scrollTo({ top: 0, behavior: 'instant' })
}
const analysis=ref(0)
const comparing = computed(() => mode.value === 'report')
const tab = ref<LotteryTab>('lotto')
const scroll={lotto:0,pension:0}
watch(tab,async (next,old)=>{
  if(mode.value!=='generate')return
  scroll[old]=window.scrollY
  await nextTick()
  window.scrollTo({top:scroll[next],behavior:'instant'})
})
onMounted(()=>{
  if(!persistDrafts.value)return
  const last=storage.history.value
  const lotto=last.find(i=>i.type==='lotto')
  if(lotto?.type==='lotto')lottoRestore.value=lotto.numbers
  pensionRestore.value=last.find(i=>i.type==='pension')??null
})
const drawer = ref<'favorites' | 'history' | null>(null)
const pendingClear = ref<'favorites' | 'history' | null>(null)
const lottoStartup=ref(true),pensionStartup=ref(true)
const lottoRestore = ref<number[] | null>(null)
const pensionRestore = ref<StoredLottery | null>(null)
const storage = useLotteryStorage()
function removeIds(ids:string[]){
  if(ids.length>1&&!confirm('선택한 번호 중 보호되지 않은 번호를 삭제할까요?'))return
  storage.manage(ids)
}
const theme = useTheme()
const toast = useToast()
const drawerItems = computed(() => drawer.value === 'favorites' ? storage.favorites.value : storage.history.value)

function saveWidget(item:StoredLottery){
  if(storage.favorites.value.length>=200){toast.show('즐겨찾기 공간을 먼저 비워 주세요.','error');return}
  save(item)
}
function save(item: StoredLottery) {
  const added = storage.save(item)
  if(!added&&storage.error.value){toast.show(storage.error.value,'error');return}
  toast.show(added ? '번호를 저장했습니다.' : '이미 저장한 번호입니다.', added ? 'success' : 'info')
}
async function copy(text: string) {
  const copied = await copyText(text)
  toast.show(copied ? '번호를 복사했습니다.' : '복사하지 못했습니다. 브라우저 권한을 확인해 주세요.', copied ? 'success' : 'error')
}
function restore(item: StoredLottery) {
  page('generate')
  if (mode.value !== 'generate') return
  if (item.type === 'lotto') {
    tab.value = 'lotto'
    lottoStartup.value=false
    lottoRestore.value = [...item.numbers]
  } else {
    tab.value = 'pension'
    pensionStartup.value=false
    pensionRestore.value = { ...item }
  }
  drawer.value = null
  toast.show('번호를 불러왔습니다.', 'success')
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function clearConfirmed() {
  const history=pendingClear.value==='history'
  if (!history) storage.clearFavorites()
  if (pendingClear.value === 'history') storage.clearHistory()
  pendingClear.value = null
  if(!storage.error.value)toast.show(history?'최근 생성 기록을 삭제했습니다.':'보호된 번호를 제외하고 삭제했습니다.', 'success')
}
</script>

<template>
  <div id="top" class="min-h-screen pb-[calc(76px+env(safe-area-inset-bottom))]">
    <QuickGuide v-if="guide" @close="closeGuide" />
    <AppHeader :dark="theme.dark.value" :favorites-count="storage.favorites.value.length" :history-count="storage.history.value.length" @toggle-theme="theme.toggle" @open-favorites="drawer = 'favorites'" @open-history="drawer = 'history'" />
    <main class="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-8">
      <nav class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_25px_#00000006] dark:border-slate-700 dark:bg-slate-900" aria-label="주요 기능">
        <div class="mx-auto grid max-w-xl grid-cols-5 py-1">
          <button v-for="link in ([['home','홈',House],['generate','번호 생성',Dices],['book','내 복권',TicketCheck],['report','전략',ChartNoAxesCombined],['settings','설정',Settings]] as const)" :key="link[0]"
            class="flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-bold text-slate-500 aria-[current=page]:text-emerald-800 dark:text-slate-400 dark:aria-[current=page]:text-emerald-300"
            :aria-label="link[1]" :aria-current="mode===link[0]?'page':undefined" @click="page(link[0])">
            <span class="rounded-full px-4 py-1" :class="{'bg-emerald-100 dark:bg-emerald-900':mode===link[0]}"><component :is="link[2]" :size="20" /></span>{{link[1]}}
          </button>
        </div>
      </nav>
      <BudgetAlert/>
      <p v-if="storage.error.value" class="lab mb-3" role="alert">{{storage.error.value}}</p>
      <button v-if="storage.undo.value&&!drawer" class="secondary-button mb-2" @click="storage.revert">보관함 변경 취소</button>
      <div v-if="pendingDraw" class="mb-3 flex gap-2">
        <button class="secondary-button flex-1 justify-center" @click="showPendingDraw">
          알림 열기 · {{pendingDraw.game==='lotto'?'로또':'연금복권'}} {{pendingDraw.round}}회
        </button>
        <button class="secondary-button" aria-label="대기 알림 닫기" @click="pendingDraw=undefined">닫기</button>
      </div>
      <WebUpdate v-if="!native && production" />
      <div v-if="destination" class="mx-auto max-w-lg text-slate-900 dark:text-white">
        <button class="secondary-button" @click="destination=undefined">홈으로</button>
        <RoundDetail :key="destination.game+destination.round" :target="destination"/>
      </div>
      <Dashboard @favorites="drawer='favorites'" @review="(start,filter)=>{page('book');reviewWeek={start,filter}}" @desk="game=>{tab=game;page('book')}" @book="page('book')" v-else-if="mode==='home'" :favorites="storage.favorites.value" @register="item=>page('book',item)" @generate="page('generate')" @scan="page('book', undefined, true)" />
      <Preferences @save-widget="saveWidget" @guide="guide=true" v-if="mode==='settings'" :dark="theme.dark.value" @theme="theme.toggle" @book="page('book')" />
      <PurchaseBook :week="reviewWeek" :saved="storage.store.value" @restored="storage.reload" ref="bookPanel" v-if="mode==='book'" :key="purchase?.id??paperVisit" :quick="quick" :game="tab" :entry="purchase" @close="page('home')" />
      <div v-show="mode==='generate' || comparing">
      <div v-if="!comparing" class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p class="text-xs font-extrabold uppercase tracking-[.18em] text-emerald-700 dark:text-emerald-300">Lucky number studio</p><h1 class="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">가볍게 고르는 오늘의 번호</h1></div>
        <p class="hidden max-w-[18rem] text-right text-xs leading-5 text-slate-500 dark:text-slate-400 sm:block">조건을 골라 나만의 조합을 만들고,<br />마음에 드는 번호를 보관하세요.</p>
      </div>
      <LotteryTabs :report="comparing" v-model="tab" class="mb-6 max-w-lg" />
      <button v-if="!comparing" class="cta24 mb-4 w-full" @click="quickGenerate">현재 설정으로 {{tab==='lotto'?'로또':'연금복권'}} 바로 생성</button>
      <DrawSummary v-if="!comparing" :game="tab" @compare="page('report')" @saved="drawer = 'favorites'" />
      <div v-if="comparing" :id="tab+'-analysis'" role="tabpanel" :aria-label="tab==='lotto'?'로또 분석':'연금복권 분석'">
      <div v-if="!simple" class="grid grid-cols-4 mb-4 gap-1" role="group" aria-label="분석 보기">
        <button v-for="(name,i) in ['요약','순위','실전','상세']" :key="name" class="selector-mode" :class="{'selector-mode-active':analysis===i}" :aria-pressed="analysis===i" @click="analysis=i">{{name}}</button>
      </div>
      <PickLab v-if="!simple&&analysis===0" :key="'pick'+tab" :game="tab"/>
      <Evaluation v-if="comparing&&!simple&&analysis===0" :key="'eval'+tab" :game="tab"/>
      <LiveScores v-if="comparing&&(simple||analysis===2)" :key="'live'+tab" :game="tab"/>
      <Performance v-if="comparing && !simple && analysis===2" :key="tab" :game="tab" />
      <OccurrenceChart v-if="comparing&&(simple||analysis===3)" :game="tab"/>
      <button v-if="comparing&&simple" class="secondary-button" @click="simple=false">전문가 모드로 전체 분석 보기</button>
      <StrategyReport v-if="comparing && !simple && (analysis===1||analysis===3)" :detail="analysis===3" :game="tab" @close="page('generate')" />
      </div>
      <div v-show="!comparing">
      <section v-show="tab === 'lotto'" id="lotto-panel" role="tabpanel" aria-label="로또 6/45 생성기">
        <LottoGenerator @prepare="prepare('lotto',$event)" :saved="[...storage.history.value,...storage.favorites.value]" :restore="lottoRestore" :startup="lottoStartup" @copy="copy" @save="(numbers,source) => save({...createLottoEntry(numbers),...source})" @remember="(numbers, strategy, trace) => storage.remember({ ...createLottoEntry(numbers), strategy, trace })" @notify="(message: string, tone: 'error' | 'info') => toast.show(message, tone)" />
      </section>
      <section v-show="tab === 'pension'" id="pension-panel" role="tabpanel" aria-label="연금복권 720+ 생성기">
        <PensionGenerator @prepare="prepare('pension',$event)" :saved="[...storage.history.value,...storage.favorites.value]" :restore="pensionRestore" :startup="pensionStartup" @copy="copy" @save-single="(ticket,source) => save({...createPensionEntry(ticket),...source})" @save-set="(number,source) => save({...createPensionSetEntry(number),...source})" @save-spread="(tickets,source) => save({...createPensionSpreadEntry(tickets),...source})" @remember-single="(ticket, strategy, trace) => storage.remember({ ...createPensionEntry(ticket), strategy, trace })" @remember-set="(number, strategy, trace) => storage.remember({ ...createPensionSetEntry(number), strategy, trace })" @remember-spread="(tickets, strategy, trace) => storage.remember({ ...createPensionSpreadEntry(tickets), strategy, trace })" @notify="(message: string) => toast.show(message, 'error')" />
      </section>
      <section class="mt-9 grid gap-3 sm:grid-cols-2" aria-label="내 번호 보관함">
        <button type="button" class="group flex items-center justify-between rounded-[22px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-800" @click="drawer = 'favorites'"><span class="flex items-center gap-3"><span class="grid size-11 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-300"><Heart :size="20" aria-hidden="true" /></span><span><strong class="block text-sm font-extrabold text-slate-900 dark:text-white">저장한 번호</strong><small class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">마음에 드는 조합 {{ storage.favorites.value.length }}개</small></span></span><ArrowUpRight :size="18" class="text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" /></button>
        <button type="button" class="group flex items-center justify-between rounded-[22px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-800" @click="drawer = 'history'"><span class="flex items-center gap-3"><span class="grid size-11 place-items-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-950/30 dark:text-sky-300"><History :size="20" aria-hidden="true" /></span><span><strong class="block text-sm font-extrabold text-slate-900 dark:text-white">최근 생성 기록</strong><small class="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">최근 번호 {{ storage.history.value.length }}개</small></span></span><ArrowUpRight :size="18" class="text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" /></button>
      </section>
      </div>
      </div>
    </main>
    <footer class="border-t border-slate-200/80 bg-white/60 px-4 py-7 dark:border-slate-800 dark:bg-slate-900/50">
      <div class="mx-auto max-w-6xl text-xs leading-6 text-slate-500 dark:text-slate-400"><p class="font-semibold text-slate-700 dark:text-slate-300">책임 있는 이용 안내</p><p>본 사이트는 무작위 번호 생성 도구입니다. 당첨 번호를 예측하거나 당첨을 보장하지 않습니다. 모든 번호 조합의 당첨 가능성은 동일합니다.</p><p>복권 구매는 관련 법령의 연령 제한을 따릅니다. 미성년자는 복권을 구매할 수 없습니다.</p></div>
    </footer>
    <SavedNumbers v-if="drawer" :kind="drawer" :items="drawerItems" @close="drawer = null" @copy="copy" @load="restore" @purchase="item => page('book', item)" @remove="removeIds" @patch="(ids,p)=>storage.manage(ids,p)" :undo="!!storage.undo.value" :error="storage.error.value" :damaged="storage.damaged.value" @rescue="storage.rescue" @reset="storage.resetDamaged" @undo="storage.revert" @switch="drawer=$event" @clear="pendingClear = drawer" />
    <ConfirmDialog :open="pendingClear !== null" :title="pendingClear === 'favorites' ? '저장한 번호를 모두 삭제할까요?' : '최근 생성 기록을 모두 삭제할까요?'" description="보호 번호는 남겨요. 다음 변경 전까지 취소할 수 있어요." @confirm="clearConfirmed" @cancel="pendingClear = null" />
    <ToastContainer :toasts="toast.toasts.value" @dismiss="toast.dismiss" />
  </div>
</template>
