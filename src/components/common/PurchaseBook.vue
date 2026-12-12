<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDownToLine, Upload, Trash2, TicketCheck, Plus, X } from 'lucide-vue-next'
import type { LotteryTab, StoredLottery } from '../../types/lottery'
import { nextDraw, pensionTickets } from '../../utils/results'
import { histories } from '../../utils/histories'
import { randomId } from '../../utils/random'
import { latestPurchaseDay, assess, choices, totals, breakdown, dayKST, key, parseCode, parseQR, formatCode, readBackup, type Purchase, type Strategy } from '../../utils/ledger'
import QrScanner from './QrScanner.vue'

const props = defineProps<{ game: LotteryTab, entry?: StoredLottery }>()
const emit = defineEmits<{ close: [] }>()
const scanner = ref<InstanceType<typeof QrScanner>>()
function back() {
  if (scanner.value?.closeCamera()) return
  if (editing.value) {
    if (lines.value.trim() && !confirm('입력 중인 내용을 닫을까요?')) return
    editing.value = false
    lines.value = ''
    strategy.value = 'manual'
    message.value = ''
  } else emit('close')
}
defineExpose({ back })
const kind = ref(props.entry?.type ?? props.game)
const date = ref(dayKST())
const round = ref(nextDraw(kind.value, Date.now()).round)
const suggested = () => nextDraw(kind.value, Date.now()).round
const cost = ref(1000)
const strategy = ref<Strategy>(props.entry?.strategy ?? 'manual')
const lines = ref(props.entry ? props.entry.type === 'lotto' ? props.entry.numbers.join(' ') :
  pensionTickets(props.entry).map(t => t.group + '조 ' + t.number).join('\n') : '')
const message = ref('')
const editing = ref(Boolean(props.entry))
const by = ref<'month' | 'year' | 'strategy'>('month')
const filter = ref<LotteryTab | 'all'>('all')
const entries = ref<Purchase[]>([])
let original: string | null
let damaged = false
try {
  original = localStorage.getItem(key)
  if (original !== null) entries.value = readBackup(original)
} catch {
  damaged = true
  message.value = '기존 기록을 읽지 못해 저장을 중지했어요. 백업을 확인해 주세요.'
}
const checked = computed(() => entries.value.filter(p => filter.value === 'all' || p.game === filter.value).map(assess)
  .sort((a, b) => b.date.localeCompare(a.date)))
const summary = computed(() => totals(checked.value))
const stats = computed(() => breakdown(checked.value, by.value))
const limit = ref(15)
const money = (n: number) => n.toLocaleString('ko-KR') + '원'
const backup = (purchases: Purchase[]) => JSON.stringify({ version: 1, purchases })
function commit(purchases: Purchase[], restore = false) {
  if (damaged && !restore) throw Error('기존 구매 기록을 읽을 수 없어요. 백업 파일로 복원해 주세요.')
  if (purchases.length > 5000) throw Error('최대 5,000장까지 보관할 수 있어요.')
  const validated = readBackup(backup(purchases))
  try {
    if (localStorage.getItem(key) !== original) throw Error()
    const json = backup(validated)
    localStorage.setItem(key, json)
    original = json
    damaged = false
    entries.value = validated
  } catch { throw Error('다른 창에서 기록이 바뀌었거나 저장 공간이 부족해요. 새로고침 후 확인해 주세요.') }
}
function scan(data: ReturnType<typeof parseQR>) {
  if (lines.value.trim() && !confirm('입력 중인 번호를 스캔한 번호로 바꿀까요?')) return
  kind.value = data.game
  round.value = data.round
  date.value = latestPurchaseDay(data.game, data.round)
  strategy.value = 'manual'
  lines.value = data.codes.map(c => formatCode(data.game, c)).join('\n')
  message.value = '회차와 번호를 확인하고 구매일을 맞춰 주세요. 이전 회차는 추첨일로 채웠어요.'
}
function add() {
  try {
    const codes = lines.value.trim().split(/\n+/).map(s => parseCode(kind.value, s))
    if (codes.length > 5) throw Error('한 번에 최대 5장씩 등록해 주세요.')
    if (round.value > suggested()) throw Error('구매 회차를 다시 확인해 주세요.')
    if (codes.some(code => entries.value.some(p => p.game === kind.value && p.round === round.value && p.code === code))
      && !confirm('같은 회차와 번호가 이미 있어요. 추가 구매로 기록할까요?')) return
    const rows = codes.map(code => ({ id: randomId(), game: kind.value, date: date.value, round: round.value,
      code, strategy: strategy.value, cost: cost.value }))
    const latest = latestPurchaseDay(kind.value, round.value)
    if (date.value > latest) throw Error('구매일은 ' + latest + '까지 선택할 수 있어요.')
    commit([...rows, ...entries.value])
    lines.value = ''
    strategy.value = 'manual'
    editing.value = false
    filter.value = kind.value
    message.value = codes.length + '장을 구매 기록에 저장했어요.'
  } catch (e) { message.value = (e as Error).message }
}
function remove(id: string) {
  if (!confirm('이 구매 기록을 삭제할까요?')) return
  try { commit(entries.value.filter(p => p.id !== id)); message.value = '한 장을 삭제했어요.' }
  catch (e) { message.value = (e as Error).message }
}
function correctDate(p: Purchase, event: Event) {
  const input = event.target as HTMLInputElement
  const date = input.value
  try {
    if (!date || date > latestPurchaseDay(p.game, p.round)) throw Error('구매일을 확인해 주세요.')
    commit(entries.value.map(e => e.id === p.id ? { ...e, date } : e))
    message.value = '구매일을 수정했어요.'
  } catch (e) { input.value = p.date; message.value = (e as Error).message }
}
function download() {
  let json: string
  try { json = localStorage.getItem(key) ?? backup([]) }
  catch { message.value = '저장소에 접근할 수 없어 백업하지 못했어요.'; return }
  const android = (window as Window & { Lucky?: { exportJson: (json: string) => void } }).Lucky
  if (android) return android.exportJson(json)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = 'lucky-' + dayKST() + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
async function restore(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    if (file.size > 3000000) throw Error()
    const rows = readBackup(await file.text())
    if (!confirm('기존 구매 기록 전체를 파일의 ' + rows.length + '장으로 교체할까요? 이전 기록은 되돌릴 수 없어요.')) return
    commit(rows, true)
    filter.value = 'all'
    message.value = '구매 기록을 복원했어요.'
  } catch { message.value = '복원하지 못했어요. 백업 파일 형식과 저장 공간, 다른 창의 변경을 확인해 주세요.' }
}
</script>

<template>
  <section class="mx-auto max-w-2xl space-y-4 pb-6 text-slate-900 dark:text-white" aria-labelledby="book-title">
    <div class="flex items-center justify-between">
      <h1 id="book-title" class="flex items-center gap-2 text-2xl font-black"><TicketCheck class="text-emerald-600" />내 복권</h1>
      <button class="icon-button" aria-label="구매 기록 닫기" @click="emit('close')"><X /></button>
    </div>
    <button v-if="!editing" class="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 font-bold text-white" @click="editing = true; message = ''"><Plus :size="19" />구매 등록 · QR 스캔</button>
    <form v-else class="book-card space-y-3" @submit.prevent="add">
      <QrScanner ref="scanner" @scan="scan" />
      <div class="grid grid-cols-2 gap-2">
        <label>복권 종류<select v-model="kind" @change="round = suggested(); lines = ''"><option value="lotto">로또 6/45</option><option value="pension">연금복권 720+</option></select></label>
        <label>구매 회차<input v-model.number="round" type="number" required min="1" :max="suggested()" /></label>
      </div>
      <label class="block">구매 번호 · 한 줄에 한 장씩 최대 5장
        <textarea v-model="lines" required rows="2" maxlength="180" :placeholder="kind === 'lotto' ? '예) 1 7 12 23 31 45' : '예) 2조 001234'"></textarea>
      </label>
      <div class="grid grid-cols-2 gap-2">
        <label>구매일<input v-model="date" type="date" required :max="dayKST()" /></label>
        <label>한 장 금액(원)<input v-model.number="cost" type="number" required min="1" max="1000000" /></label>
      </div>
      <label class="block">번호 선택 방법<select v-model="strategy"><option v-for="s in choices" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <p class="text-xs leading-5">사진과 QR 원문은 저장하거나 전송하지 않아요. 실제 용지와 입력 내용을 확인해 주세요.</p>
      <div class="flex gap-2">
        <button type="button" class="secondary-button" @click="editing = false; lines = ''; strategy = 'manual'; message = ''">취소</button>
        <button class="min-h-12 flex-1 rounded-xl bg-emerald-700 font-bold text-white">구매 기록 저장</button>
      </div>
    </form>
    <p v-if="message" role="status" class="text-sm font-semibold">{{ message }}</p>
    <div class="rounded-3xl bg-emerald-950 p-5 text-white">
      <div class="flex items-center justify-between text-sm font-bold">
        <span>{{ summary.pending || summary.unknown ? '잠정 순손익' : '순손익' }}</span>
        <select v-model="filter" class="min-h-10 rounded-lg bg-emerald-900 px-3" aria-label="복권 필터"><option value="all">전체 복권</option><option value="lotto">로또</option><option value="pension">연금복권</option></select>
      </div>
      <p class="mb-4 text-3xl font-black tracking-tight tabular-nums">{{ money(summary.net) }}</p>
      <div class="grid grid-cols-2 border-t border-white/20 pt-3 text-xs text-emerald-100">
        <p>구매 {{ summary.count }}장<strong class="mt-1 block text-base text-white">{{ money(summary.cost) }}</strong></p>
        <p>당첨 {{ summary.wins }}장<strong class="mt-1 block text-base text-emerald-300">{{ money(summary.prize) }}</strong></p>
      </div>
      <p v-if="summary.pending || summary.unknown" class="mt-3 text-xs">결과 대기 {{ summary.pending }}장 · 금액 미확인 {{ summary.unknown }}장도 구매액에 포함했어요.</p>
    </div>
    <div class="book-card">
      <div class="grid grid-cols-3 gap-1">
        <button v-for="(title, id) in {month:'월별', year:'연도별', strategy:'전략별'}" :key="id" class="selector-mode" :class="{ 'selector-mode-active': by === id }" :aria-pressed="by === id" @click="by = id">{{ title }}</button>
      </div>
      <p v-if="!stats.length" class="py-6 text-center text-sm">구매한 복권을 등록하면 이곳에 성적이 표시돼요.</p>
      <div v-for="s in stats" :key="s.label" class="mt-4 text-xs">
        <div class="flex flex-wrap items-baseline justify-between gap-1"><b class="text-sm">{{ s.label }}</b><strong>{{ s.pending || s.unknown ? '잠정 ' : '' }}순손익 {{ money(s.net) }}</strong></div>
        <div class="my-2 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-600" role="img" :aria-label="'당첨 ' + s.wins + '장, 대기 ' + s.pending + '장'"><span class="bg-emerald-500" :style="{ width: 100 * s.wins / s.count + '%' }"></span><span class="bg-amber-400" :style="{ width: 100 * s.pending / s.count + '%' }"></span></div>
        <p>구매 {{ s.count }}장 {{ money(s.cost) }} · 당첨 {{ s.wins }}장 {{ money(s.prize) }} · 대기 {{ s.pending }}장<span v-if="s.unknown"> · 금액 미확인 {{ s.unknown }}장</span></p>
      </div>
      <p class="mt-4 text-xs leading-5 text-slate-600 dark:text-slate-300">구매일 기준 · 초록은 당첨, 노랑은 대기예요. 순손익은 세전 당첨금에서 구매액을 뺀 값이에요. 연금은 전체 지급 기간의 합계로 계산해요. 실제 지급액은 동행복권에서 확인하세요.</p>
    </div>
    <div class="book-card">
      <h2 class="font-extrabold">구매 내역</h2>
      <p class="mt-1 text-xs">결과 기준 · 로또 {{ histories.lotto.draws.length }}회 / 연금 {{ histories.pension.draws.length }}회</p>
      <article v-for="p in checked.slice(0, limit)" :key="p.id" class="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-700">
        <div class="space-y-1">
          <p>{{ p.date }} · {{ p.game === 'lotto' ? '로또' : '연금' }} {{ p.round }}회 · {{ money(p.cost) }}</p>
          <strong class="block text-base tabular-nums">{{ formatCode(p.game, p.code) }}</strong>
          <label v-if="p.date > latestPurchaseDay(p.game, p.round)" class="block text-amber-700 dark:text-amber-300">구매일 수정 필요
            <input type="date" :value="p.date" :max="latestPurchaseDay(p.game, p.round)" @change="correctDate(p, $event)" />
          </label>
          <p>{{ choices.find(c => c.id === p.strategy)?.name }}</p>
          <p class="font-bold text-emerald-700 dark:text-emerald-300">{{ p.rank === null ? '결과 대기' : p.rank === 0 ? '미당첨' : (p.rank === 8 ? '보너스' : p.rank + '등') + ' · ' + (p.prize === null ? '금액 미확인' : money(p.prize)) }}</p>
        </div>
        <button class="icon-button" aria-label="구매 기록 삭제" @click="remove(p.id)"><Trash2 :size="17" /></button>
      </article>
      <button v-if="checked.length > limit" class="secondary-button mt-4" @click="limit += 15">더 보기</button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button class="secondary-button" @click="download"><ArrowDownToLine :size="16" />전체 구매 기록 백업</button>
      <label class="secondary-button relative cursor-pointer focus-within:ring"><Upload :size="16" />복원<input type="file" accept=".json,application/json" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="restore" /></label>
    </div>
    <p class="text-xs leading-5">이 기기의 앱 또는 브라우저에만 저장해요. 앱 삭제나 데이터 초기화 전에는 JSON으로 백업하세요. 백업에는 구매 번호와 금액이 포함돼요.</p>
  </section>
</template>

<style scoped>
@reference "../../style.css";
.book-card { @apply rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-700 dark:bg-slate-800; }
form label { @apply min-w-0 text-xs font-semibold; }
form input:not([type=file]), form textarea, form select { @apply mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-2 text-base font-medium dark:border-slate-600 dark:bg-slate-900; }
</style>
