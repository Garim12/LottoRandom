<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import WebUpdate from './components/common/WebUpdate.vue'
import { native } from './sync'
import QuickGuide from './components/common/QuickGuide.vue'
import Dashboard from './components/common/Dashboard.vue'
import Preferences from './components/common/Preferences.vue'
import { results } from './book'
import { breakdown } from './utils/ledger'
import PurchaseBook from './components/common/PurchaseBook.vue'
import { House, Settings, ArrowUpRight, Heart, History, TicketCheck, Dices, ChartNoAxesCombined } from 'lucide-vue-next'
import DrawSummary from './components/common/DrawSummary.vue'
import StrategyReport from './components/common/StrategyReport.vue'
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
import type { LotteryTab, PensionTicket, StoredLottery } from './types/lottery'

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
function page(target: Page, item?: StoredLottery, scan=false) {
  if (bookPanel.value && (target !== 'book' || item) && !bookPanel.value.canLeave()) return
  if (target === 'book' && mode.value === 'book' && !item) return
  drawer.value = null
  purchase.value = item
  quick.value = scan
  mode.value = target
  window.scrollTo({ top: 0, behavior: 'instant' })
}
const comparing = computed(() => mode.value === 'report')
const personal = computed(() => breakdown(results.value.filter(p => p.game === tab.value), 'strategy'))
const tab = ref<LotteryTab>('lotto')
const drawer = ref<'favorites' | 'history' | null>(null)
const pendingClear = ref<'favorites' | 'history' | null>(null)
const lottoRestore = ref<number[] | null>(null)
const pensionRestore = ref<StoredLottery | null>(null)
const storage = useLotteryStorage()
const theme = useTheme()
const toast = useToast()
const drawerItems = computed(() => drawer.value === 'favorites' ? storage.favorites.value : storage.history.value)

function save(item: StoredLottery) {
  const added = storage.save(item)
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
    lottoRestore.value = [...item.numbers]
  } else {
    tab.value = 'pension'
    pensionRestore.value = { ...item }
  }
  drawer.value = null
  toast.show('번호를 불러왔습니다.', 'success')
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function removeFavorite(id: string) {
  storage.removeFavorite(id)
  toast.show('저장한 번호를 삭제했습니다.', 'success')
}
function clearConfirmed() {
  if (pendingClear.value === 'favorites') storage.clearFavorites()
  if (pendingClear.value === 'history') storage.clearHistory()
  pendingClear.value = null
  toast.show('목록을 모두 삭제했습니다.', 'success')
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
      <WebUpdate v-if="!native && production" />
      <Dashboard v-if="mode==='home'" @generate="page('generate')" @scan="page('book', undefined, true)" />
      <Preferences @guide="guide=true" v-if="mode==='settings'" :dark="theme.dark.value" @theme="theme.toggle" @book="page('book')" />
      <PurchaseBook ref="bookPanel" v-if="mode==='book'" :key="purchase?.id" :quick="quick" :game="tab" :entry="purchase" @close="page('home')" />
      <div v-show="mode==='generate' || comparing">
      <div v-if="!comparing" class="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p class="text-xs font-extrabold uppercase tracking-[.18em] text-emerald-700 dark:text-emerald-300">Lucky number studio</p><h1 class="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">가볍게 고르는 오늘의 번호</h1></div>
        <p class="hidden max-w-[18rem] text-right text-xs leading-5 text-slate-500 dark:text-slate-400 sm:block">조건을 골라 나만의 조합을 만들고,<br />마음에 드는 번호를 보관하세요.</p>
      </div>
      <LotteryTabs v-model="tab" class="mb-6 max-w-lg" />
      <DrawSummary v-if="!comparing" :game="tab" @compare="page('report')" @saved="drawer = 'favorites'" />
      <section v-if="comparing" class="mb-5 space-y-3 rounded-3xl bg-white p-5 text-slate-900 dark:bg-slate-800 dark:text-white">
        <h2 class="text-lg font-black">내 전략별 당첨률</h2>
        <p class="text-xs">추첨이 끝난 구매 기록 중 당첨된 비율이에요. 표본이 적을수록 크게 달라질 수 있어요.</p>
        <p v-if="!personal.length" class="text-sm">구매 등록 시 번호 선택 방법을 고르면 그래프가 생겨요.</p>
        <div v-for="s in personal" :key="s.label" class="text-sm">
          <div class="flex flex-wrap justify-between"><strong>{{ s.label }}</strong><span>{{ s.wins }} / {{ s.count-s.pending }}장 · {{ s.count===s.pending ? '결과 대기' : (100*s.wins/(s.count-s.pending)).toFixed(1)+'%' }}</span></div>
          <div class="mt-1 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-600"><div class="h-full bg-emerald-500" :style="{width:100*s.wins/Math.max(1,s.count-s.pending)+'%'}"></div></div>
        </div>
      </section>
      <StrategyReport v-if="comparing" :game="tab" @close="page('generate')" />
      <div v-show="!comparing">
      <section v-if="tab === 'lotto'" id="lotto-panel" role="tabpanel" aria-label="로또 6/45 생성기">
        <LottoGenerator :restore="lottoRestore" @copy="copy" @save="(numbers: number[]) => save(createLottoEntry(numbers))" @remember="(numbers, strategy) => storage.remember({ ...createLottoEntry(numbers), strategy })" @notify="(message: string, tone: 'error' | 'info') => toast.show(message, tone)" />
      </section>
      <section v-else id="pension-panel" role="tabpanel" aria-label="연금복권 720+ 생성기">
        <PensionGenerator :restore="pensionRestore" @copy="copy" @save-single="(ticket: PensionTicket) => save(createPensionEntry(ticket))" @save-set="(number: string) => save(createPensionSetEntry(number))" @save-spread="(tickets: PensionTicket[]) => save(createPensionSpreadEntry(tickets))" @remember-single="(ticket, strategy) => storage.remember({ ...createPensionEntry(ticket), strategy })" @remember-set="(number, strategy) => storage.remember({ ...createPensionSetEntry(number), strategy })" @remember-spread="(tickets, strategy) => storage.remember({ ...createPensionSpreadEntry(tickets), strategy })" @notify="(message: string) => toast.show(message, 'error')" />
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
    <SavedNumbers v-if="drawer" :kind="drawer" :items="drawerItems" @close="drawer = null" @copy="copy" @load="restore" @purchase="item => page('book', item)" @remove="removeFavorite" @clear="pendingClear = drawer" />
    <ConfirmDialog :open="pendingClear !== null" :title="pendingClear === 'favorites' ? '저장한 번호를 모두 삭제할까요?' : '최근 생성 기록을 모두 삭제할까요?'" description="삭제한 목록은 되돌릴 수 없습니다." @confirm="clearConfirmed" @cancel="pendingClear = null" />
    <ToastContainer :toasts="toast.toasts.value" @dismiss="toast.dismiss" />
  </div>
</template>
