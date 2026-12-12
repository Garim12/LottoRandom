import { ref, computed } from 'vue'
import { assess, key, notificationTickets, type Purchase } from './utils/ledger'
import { parseBook, serialize, type Book } from './utils/vault'
import { native } from './sync'

const empty = (): Book => ({ purchases: [], budgets: {} })
const book = ref(empty())
export const damaged = ref(false)
export const entries = computed(() => book.value.purchases)
export const budgets = computed(() => book.value.budgets)
export const results = computed(() => entries.value.map(assess))
let original: string | null
export const ticketData = () => notificationTickets(entries.value, damaged.value)
export const claimData=()=>damaged.value?'':JSON.stringify(entries.value.filter(p=>!p.claimed).map(p=>[p.game,p.round,p.code,p.claimBy??'']))
function mirror() {
  native?.claimRows(claimData())
  native?.tickets(ticketData())
}
function reload() {
  try {
    original = localStorage.getItem(key)
    book.value = original === null ? empty() : parseBook(original)
    damaged.value = false
  } catch {
    damaged.value = true
    book.value = empty()
  }
  mirror()
}
reload()
window.addEventListener('storage', e => { if (!e.key || e.key === key) reload() })

export function latestBook() {
  return serialize(parseBook(localStorage.getItem(key) ?? serialize(empty())))
}
export function commit(purchases: Purchase[], amounts = budgets.value, restore = false) {
  if (damaged.value && !restore) throw Error('기존 구매 기록을 읽을 수 없어요. 백업 파일로 복원해 주세요.')
  if (purchases.length > 5000) throw Error('최대 5,000장까지 보관할 수 있어요.')
  const next = parseBook(serialize({ purchases, budgets: amounts }))
  const text = serialize(next)
  try {
    if (localStorage.getItem(key) !== original) throw Error()
    localStorage.setItem(key, text)
  } catch { throw Error('다른 창에서 기록이 바뀌었거나 저장 공간이 부족해요. 새로고침 후 확인해 주세요.') }
  original = text
  book.value = next
  damaged.value = false
  mirror()
}
