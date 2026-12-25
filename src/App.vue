<script setup lang="ts">
import { defineAsyncComponent,computed, ref, onMounted, onUnmounted, watchEffect } from 'vue'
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
import { House, Menu, Search, TicketCheck, Dices, ChartNoAxesCombined } from 'lucide-vue-next'
import ListRow from './components/common/ListRow.vue'
import {accent} from './components/common/palette'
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
const header = ref<InstanceType<typeof AppHeader>>()
const tool = ref('')
const results = ref({lotto:false,pension:false})
const showing = computed(() => mode.value==='generate' && results.value[tab.value])
function back() {
  if (showing.value) results.value[tab.value] = false
  else if (mode.value==='book' && bookPanel.value?.inner) bookPanel.value.back()
  else if (mode.value==='settings' && tool.value) tool.value = ''
  else if (destination.value) destination.value = undefined
  else return false
  window.scrollTo({ top: 0, behavior: 'instant' })
  return true
}
function androidBack(event: Event) {
  const dialog = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)
  if (guide.value) closeGuide()
  else if (pendingClear.value) pendingClear.value = null
  else if (dialog) dialog.close()
  else if (drawer.value) drawer.value = null
  else if (bookPanel.value) bookPanel.value.back()
  else if (back()) { /* closed the inner screen */ }
  else if (mode.value !== 'home') page('home')
  else return
  event.preventDefault()
}
onMounted(() => window.addEventListener('lucky-back', androidBack))
onUnmounted(() => window.removeEventListener('lucky-back', androidBack))
// The app's keyboard shrinks the page, and the pinned buttons could then cover the field being typed in.
function showField() {
  const field = document.activeElement
  if (field?.matches('input,textarea')) field.scrollIntoView({ block: 'nearest', behavior: 'instant' })
}
onMounted(() => window.addEventListener('resize', showField))
onUnmounted(() => window.removeEventListener('resize', showField))
type Page = 'home'|'generate'|'book'|'report'|'settings'
const mode = ref<Page>('home')
const purchase = ref<StoredLottery>()
const quick = ref(false)
// start is the first day of a week, or 'month' for the current month.
const reviewWeek=ref<{start:string,filter:string,game?:'all'|LotteryTab}>()
const paperVisit=ref(0)
let homeScroll=0
function page(target: Page, item?: StoredLottery, scan=false, papers=false) {
  if (bookPanel.value && (target !== 'book' || item) && !bookPanel.value.canLeave()) return
  if (target === 'book' && mode.value === 'book' && !item && !papers) return
  if(papers)paperVisit.value++
  destination.value=undefined
  tool.value=''
  if(target==='generate')results.value={lotto:false,pension:false}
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
watchEffect(()=>{document.documentElement.dataset.accent=accent.value})
const plain=computed(()=>mode.value==='generate'||mode.value==='book')
// The bars around the page follow --page and --card, and the bottom one follows the menu.
watchEffect(()=>{
  const dark=theme.dark.value
  const top=dark?0x101318:plain.value?0xffffff:0xf2f4f6
  document.querySelector('meta[name=theme-color]')?.setAttribute('content','#'+top.toString(16))
  native?.backdrop(top,!dark?0xffffff:showing.value?0x101318:0x212730,dark)
})
const toast = useToast()
const drawerItems = computed(() => drawer.value === 'favorites' ? storage.favorites.value : storage.history.value)

function saveWidget(item:StoredLottery){
  if(storage.favorites.value.length>=200){toast.show('즐겨찾기 공간을 먼저 비워 주세요.','error');return}
  save(item)
}
function save(item: StoredLottery) {
  const added = storage.save(item)
  if(!added&&storage.error.value){toast.show(storage.error.value,'error');return}
  toast.show(added ? '번호를 저장했어요.' : '이미 저장한 번호예요.', added ? 'success' : 'info')
}
function saveAll(items: StoredLottery[]) {
  const added = storage.saveAll(items)
  if(storage.error.value){toast.show(storage.error.value,'error');return}
  toast.show(!added ? '이미 저장한 번호예요.' : added===items.length ? added+'게임을 저장했어요.' : added+'게임을 저장했어요. 나머지는 이미 저장한 번호예요.', added ? 'success' : 'info')
}
async function copy(text: string) {
  const copied = await copyText(text)
  toast.show(copied ? '번호를 복사했어요.' : '복사하지 못했어요. 브라우저 권한을 확인해 주세요.', copied ? 'success' : 'error')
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
}
function clearConfirmed() {
  const history=pendingClear.value==='history'
  if (!history) storage.clearFavorites()
  if (pendingClear.value === 'history') storage.clearHistory()
  pendingClear.value = null
  if(!storage.error.value)toast.show(history?'최근 만든 번호를 지웠어요.':'보호한 번호를 빼고 모두 지웠어요.', 'success')
}
</script>

<template>
  <div id="top" class="flex min-h-screen flex-col" :class="[showing?'pb-[env(safe-area-inset-bottom)]':'pb-[calc(76px+env(safe-area-inset-bottom))]',{plain}]" :style="{'--nav':showing?'0px':'76px'}">
    <QuickGuide v-if="guide" @close="closeGuide" />
    <div class="mx-auto w-full" :class="comparing?'max-w-4xl':'max-w-2xl'">
      <AppHeader ref="header" :title="destination?'당첨 결과':showing?'':{home:'행운번호',generate:'',book:bookPanel?.inner||'내 복권',report:'',settings:tool||'전체'}[mode]" :back="showing||!!tool||!!destination||mode==='book'&&!!bookPanel?.inner" :saved="mode==='home'||mode==='generate'" :favorites-count="storage.favorites.value.length" @back="back" @open-favorites="drawer = 'favorites'">
        <LotteryTabs v-if="comparing||mode==='generate'&&!showing" :report="comparing" v-model="tab" />
        <template v-if="mode==='book'&&!bookPanel?.inner" #actions><button type="button" class="icon-button" aria-label="구매 내역 검색" @click="bookPanel?.search()"><Search :size="22" aria-hidden="true"/></button></template>
      </AppHeader>
    </div>
    <main class="mx-auto w-full pb-6" :class="[comparing?'max-w-4xl':'max-w-2xl',plain?'px-5':'px-4']">
      <nav v-if="!showing" class="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-700 dark:bg-slate-900" aria-label="주요 기능">
        <div class="mx-auto grid max-w-xl grid-cols-5 px-2 py-1.5">
          <button v-for="link in ([['home','홈',House],['generate','번호',Dices],['book','내 복권',TicketCheck],['report','전략',ChartNoAxesCombined],['settings','전체',Menu]] as const)" :key="link[0]"
            class="flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-semibold text-slate-500 aria-[current=page]:font-bold aria-[current=page]:text-slate-900 dark:text-slate-400 dark:aria-[current=page]:text-white"
            :aria-current="mode===link[0]?'page':undefined" @click="page(link[0])">
            <component :is="link[2]" :size="23" :stroke-width="mode===link[0]?2.6:2" aria-hidden="true" />{{link[1]}}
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
      <div v-if="destination" class="tool"><RoundDetail :key="destination.game+destination.round" :target="destination"/></div>
      <Dashboard v-else-if="mode==='home'" :favorites="storage.favorites.value" @review="(start,filter,game)=>{page('book');reviewWeek={start,filter,game}}" @desk="game=>{tab=game;page('book')}" @book="page('book')" @register="item=>page('book',item)" @generate="game=>{tab=game;page('generate')}" @scan="page('book', undefined, true)" />
      <Preferences v-if="mode==='settings'" v-model:tool="tool" :dark="theme.dark.value" :favorites="storage.favorites.value" :recent="storage.history.value.length" @save-widget="saveWidget" @guide="guide=true" @theme="theme.toggle" @book="page('book')" @scan="page('book', undefined, true)" @register="item=>page('book',item)" @desk="game=>{tab=game;page('book')}" @review="(start,filter)=>{page('book');reviewWeek={start,filter}}" @open="drawer=$event" @cover="header?.cover()" />
      <PurchaseBook :week="reviewWeek" :saved="storage.store.value" @restored="storage.reload" ref="bookPanel" v-if="mode==='book'" :key="purchase?.id??paperVisit" :quick="quick" :game="tab" :entry="purchase" @close="page('home')" />
      <div v-if="comparing" :id="tab+'-analysis'" role="tabpanel" :aria-label="tab==='lotto'?'로또 분석':'연금복권 분석'">
        <div v-if="!simple" class="tabs25 mb-4 grid-cols-4" role="group" aria-label="분석 보기">
          <button v-for="(name,i) in ['요약','순위','실전','상세']" :key="name" :aria-pressed="analysis===i" @click="analysis=i">{{name}}</button>
        </div>
        <PickLab v-if="!simple&&analysis===0" :key="'pick'+tab" :game="tab"/>
        <Evaluation v-if="!simple&&analysis===0" :key="'eval'+tab" :game="tab"/>
        <LiveScores v-if="simple||analysis===2" :key="'live'+tab" :game="tab"/>
        <Performance v-if="!simple && analysis===2" :key="tab" :game="tab" />
        <OccurrenceChart v-if="simple||analysis===3" :game="tab"/>
        <button v-if="simple" class="secondary-button" @click="simple=false">전문가 모드로 전체 분석 보기</button>
        <StrategyReport v-if="!simple && (analysis===1||analysis===3)" :detail="analysis===3" :game="tab" @close="page('generate')" />
      </div>
      <div v-show="mode==='generate'">
        <section v-show="tab === 'lotto'" id="lotto-panel" role="tabpanel" aria-label="로또 번호 만들기">
          <LottoGenerator v-model:result="results.lotto" @prepare="prepare('lotto',$event)" :saved="[...storage.history.value,...storage.favorites.value]" :restore="lottoRestore" :startup="lottoStartup" @copy="copy" @save="items => saveAll(items.map(({numbers,source})=>({...createLottoEntry(numbers),...source})))" @remember="(numbers, strategy, trace) => storage.remember({ ...createLottoEntry(numbers), strategy, trace })" @notify="(message: string, tone: 'error' | 'info') => toast.show(message, tone)"><ListRow label="최근 만든 번호" :value="storage.history.value.length+'개'" @click="drawer='history'"/></LottoGenerator>
        </section>
        <section v-show="tab === 'pension'" id="pension-panel" role="tabpanel" aria-label="연금복권 번호 만들기">
          <PensionGenerator v-model:result="results.pension" @prepare="prepare('pension',$event)" :saved="[...storage.history.value,...storage.favorites.value]" :restore="pensionRestore" :startup="pensionStartup" @copy="copy" @save-single="(ticket,source) => save({...createPensionEntry(ticket),...source})" @save-set="(number,source) => save({...createPensionSetEntry(number),...source})" @save-spread="(tickets,source) => save({...createPensionSpreadEntry(tickets),...source})" @remember-single="(ticket, strategy, trace) => storage.remember({ ...createPensionEntry(ticket), strategy, trace })" @remember-set="(number, strategy, trace) => storage.remember({ ...createPensionSetEntry(number), strategy, trace })" @remember-spread="(tickets, strategy, trace) => storage.remember({ ...createPensionSpreadEntry(tickets), strategy, trace })" @notify="(message: string) => toast.show(message, 'error')"><ListRow label="최근 만든 번호" :value="storage.history.value.length+'개'" @click="drawer='history'"/></PensionGenerator>
        </section>
      </div>
    </main>
    <footer class="mx-auto mt-auto w-full max-w-2xl px-5 pb-6 text-xs leading-5 text-slate-500 dark:text-slate-400">
      <p>번호를 무작위로 만드는 도구예요. 당첨 번호를 예측하거나 당첨을 보장하지 않고, 모든 조합의 당첨 가능성은 같아요. 미성년자는 복권을 살 수 없어요.</p>
    </footer>
    <SavedNumbers v-if="drawer" :kind="drawer" :items="drawerItems" @close="drawer = null" @copy="copy" @load="restore" @purchase="item => page('book', item)" @remove="removeIds" @patch="(ids,p)=>storage.manage(ids,p)" :undo="!!storage.undo.value" :error="storage.error.value" :damaged="storage.damaged.value" @rescue="storage.rescue" @reset="storage.resetDamaged" @undo="storage.revert" @switch="drawer=$event" @clear="pendingClear = drawer" />
    <ConfirmDialog :open="pendingClear !== null" :title="pendingClear === 'favorites' ? '저장한 번호를 모두 삭제할까요?' : '최근 만든 번호를 모두 삭제할까요?'" description="보호한 번호는 남겨요. 다음에 바꾸기 전까지 취소할 수 있어요." @confirm="clearConfirmed" @cancel="pendingClear = null" />
    <ToastContainer :toasts="toast.toasts.value" @dismiss="toast.dismiss" />
  </div>
</template>
