import { computed } from 'vue'
import { useLocalStorage } from './useLocalStorage'
import { randomId } from '../utils/random'
import type { LotteryStore, PensionTicket, StoredLottery } from '../types/lottery'

export const KEY = 'lotto-random:v1'
const empty = (): LotteryStore => ({ version: 1, favorites: [], history: [] })

function validTicket(value: unknown): value is PensionTicket {
  if (!value || typeof value !== 'object') return false
  const ticket = value as Record<string, unknown>
  return Number.isInteger(ticket.group) && Number(ticket.group) >= 1 && Number(ticket.group) <= 5 &&
    typeof ticket.number === 'string' && /^\d{6}$/.test(ticket.number)
}

function validEntry(value: unknown): value is StoredLottery {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  if(item.trace!==undefined&&(typeof item.trace!=='string'||item.trace.length>600))return false
  if (typeof item.id !== 'string' || typeof item.createdAt !== 'string') return false
  if (item.type === 'lotto') {
    const numbers = item.numbers
    return Array.isArray(numbers) && numbers.length === 6 && new Set(numbers).size === 6 &&
      numbers.every((number) => Number.isInteger(number) && number >= 1 && number <= 45) &&
      numbers.every((number, index) => index === 0 || number > numbers[index - 1])
  }
  if (item.type === 'pension') {
    if (item.mode === 'set') return typeof item.number === 'string' && /^\d{6}$/.test(item.number)
    if (item.mode === 'single') return validTicket(item.ticket)
    if (item.mode === 'spread') {
      return Array.isArray(item.tickets) && item.tickets.length === 5 && item.tickets.every(validTicket) &&
        new Set(item.tickets.map((ticket) => ticket.number.slice(-1))).size === 5
    }
  }
  return false
}

export function parseLotteryStore(value: unknown): LotteryStore {
  if (!value || typeof value !== 'object') return empty()
  const store = value as Record<string, unknown>
  if (store.version !== 1 || !Array.isArray(store.favorites) || !Array.isArray(store.history)) return empty()
  return {
    version: 1,
    favorites: store.favorites.filter(validEntry).slice(0, 200),
    history: store.history.filter(validEntry).slice(0, 30),
  }
}

export const createLottoEntry = (numbers: number[]): StoredLottery => ({
  id: randomId(), type: 'lotto', createdAt: new Date().toISOString(), numbers: [...numbers],
})
export const createPensionEntry = (ticket: PensionTicket): StoredLottery => ({
  id: randomId(), type: 'pension', mode: 'single', createdAt: new Date().toISOString(),
  ticket: { ...ticket },
})
export const createPensionSetEntry = (number: string): StoredLottery => ({
  id: randomId(), type: 'pension', mode: 'set', createdAt: new Date().toISOString(), number,
})
export const createPensionSpreadEntry = (tickets: PensionTicket[]): StoredLottery => ({
  id: randomId(), type: 'pension', mode: 'spread', createdAt: new Date().toISOString(),
  tickets: tickets.map((ticket) => ({ ...ticket })),
})

export function signature(item: StoredLottery): string {
  if (item.type === 'lotto') return `lotto:${item.numbers.join('-')}`
  if (item.mode === 'spread') return `spread:${item.tickets.map((ticket) => `${ticket.group}:${ticket.number}`).sort().join('|')}`
  return item.mode === 'set' ? `set:${item.number}` : `single:${item.ticket.group}:${item.ticket.number}`
}

export function strictFavorites(value:unknown): StoredLottery[]{
  if(!Array.isArray(value)||value.length>200||!value.every(validEntry)||
    new Set(value.map(i=>i.id)).size!==value.length||new Set(value.map(signature)).size!==value.length)
    throw Error('즐겨찾기 형식이 올바르지 않아요.')
  return value
}
export function useLotteryStorage() {
  const store = useLocalStorage(KEY, empty(), parseLotteryStore, true)
  const favorites = computed(() => store.value.favorites)
  const history = computed(() => store.value.history)

  function save(item: StoredLottery): boolean {
    if (store.value.favorites.some((current) => signature(current) === signature(item))) return false
    store.value.favorites.unshift(item)
    store.value.favorites.splice(200)
    return true
  }
  function remember(item: StoredLottery): void {
    store.value.history.unshift(item)
    store.value.history.splice(30)
  }
  function removeFavorite(id: string): void {
    store.value.favorites = store.value.favorites.filter((item) => item.id !== id)
  }
  function clearFavorites(): void { store.value.favorites = [] }
  function clearHistory(): void { store.value.history = [] }
  return { store, favorites, history, save, remember, removeFavorite, clearFavorites, clearHistory }
}
