import {exportNative} from '../utils/exportNative'
import { computed } from 'vue'
import { shallowRef, ref, getCurrentScope, onScopeDispose } from 'vue'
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
  if(item.pinned!==undefined&&typeof item.pinned!=='boolean'||item.tag!==undefined&&(typeof item.tag!=='string'||item.tag.length>24))return false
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
  const store=shallowRef(empty()), error=ref(''), damaged=ref(false)
  const undo=shallowRef<LotteryStore>()
  let original:string|null=null
  function reload(){
    undo.value=undefined
    try{
      original=localStorage.getItem(KEY)
      const obj=original===null?empty():JSON.parse(original)
      const valid=parseLotteryStore(obj)
      strictFavorites(obj.favorites)
      if(obj.version!==1||!Array.isArray(obj.history)||obj.history.length!==valid.history.length)throw Error()
      store.value=valid
      damaged.value=false
      error.value=''
    }catch{
      damaged.value=true
      error.value='번호 보관함을 읽지 못해 원본을 보호 중이에요. 보관함에서 원본을 저장하세요.'
    }
  }
  reload()
  if(typeof window!=='undefined'&&getCurrentScope()){
    const sync=(e:StorageEvent)=>{if(!e.key||e.key===KEY)reload()}
    window.addEventListener('storage',sync)
    onScopeDispose(()=>window.removeEventListener('storage',sync))
  }
  function write(next:LotteryStore,allowUndo=false){
    if(damaged.value)return false
    try{
      if(original!==localStorage.getItem(KEY)){
        reload()
        if(!damaged.value)error.value='다른 창의 기록을 반영했어요. 다시 시도해 주세요.'
        return false
      }
      const text=JSON.stringify(next)
      localStorage.setItem(KEY,text)
      if(localStorage.getItem(KEY)!==text)throw Error()
      original=text
      undo.value=allowUndo?store.value:undefined
      store.value=next
      error.value=''
      return true
    }catch{
      error.value='저장 실패 · 저장 공간과 권한을 확인한 후 다시 시도하세요.'
      return false
    }
  }
  async function rescue(){
    if(original===null)return
    if(location.hostname==='appassets.androidplatform.net'){
      const prior=original
      error.value='파일 저장 중…'
      const ok=await exportNative(JSON.stringify({damagedNumbers:original}))
      if(prior===original)error.value=ok?'원본 저장 완료 · 파일을 안전한 곳에 보관하세요.':'저장 취소 또는 실패 · 원본이 유지돼요.'
      return
    }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([original],{type:'application/json'}))
    link.download='numbers-original.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    error.value='원본 저장을 요청했어요. 초기화하려면 저장한 파일부터 확인하세요.'
  }
  function resetDamaged(){
    if(!damaged.value||original===null||!confirm('원본 파일이 안전하게 저장됐나요? 현재 보관함을 초기화할까요?'))return
    damaged.value=false
    if(!write(empty()))reload()
  }
  const favorites=computed(()=>store.value.favorites),history=computed(()=>store.value.history)
  // Returns how many numbers were new. A bundle that does not fit is not saved in part.
  function saveAll(items:StoredLottery[]){
    if(damaged.value)return 0
    error.value=''
    const known=new Set(favorites.value.map(signature))
    const fresh=items.filter(i=>!known.has(signature(i))&&known.add(signature(i)))
    if(!fresh.length)return 0
    const room=200-favorites.value.length
    if(fresh.length>room){
      error.value=room>0?'보관함 빈자리는 '+room+'개인데 새 번호가 '+fresh.length+'개라 저장하지 않았어요. 번호를 정리하거나 나눠서 저장해 주세요.':'보관함이 가득 찼어요. 기존 번호를 직접 정리해 주세요.'
      return 0
    }
    return write({...store.value,favorites:[...fresh,...favorites.value]})?fresh.length:0
  }
  const save=(item:StoredLottery)=>saveAll([item])===1
  function remember(item:StoredLottery){
    const before=original
    const append=()=>write({...store.value,history:[item,...history.value].slice(0,30)})
    if(append())return true
    return !damaged.value&&original!==before&&!history.value.some(h=>h.id===item.id)&&append()
  }
  function manage(ids:string[],patch?:{tag?:string,pinned?:boolean}){
    const selected=new Set(ids)
    const list=favorites.value.flatMap(f=>!selected.has(f.id)?[f]:patch?[{...f,...patch}]:f.pinned?[f]:[])
    return write({...store.value,favorites:list},true)
  }
  return {store,favorites,history,error,damaged,rescue,resetDamaged,reload,undo,save,saveAll,remember,manage,
    revert:()=>undo.value&&write(undo.value),
    clearFavorites:()=>manage(favorites.value.map(f=>f.id)),
    clearHistory:()=>write({...store.value,history:[]},true)}
}
