import { ref, computed } from 'vue'
import { assess, key, notificationTickets, type Purchase } from './utils/ledger'
import { parseBook, serialize, type Book } from './utils/vault'
import { native } from './sync'

const empty = (): Book => ({ purchases: [], budgets: {} })
const book = ref(empty())
export const damaged = ref(false)
export const entries = computed(() => book.value.purchases)
export const budgets = computed(() => book.value.budgets)
import {histories} from './utils/histories'
const calculated=new Map<string,{input:string,draw:unknown,row:ReturnType<typeof assess>}>()
export const results=computed(()=>{
  const alive=new Set<string>()
  const rows=entries.value.map(p=>{
    alive.add(p.id)
    const draw=histories[p.game].draws[p.round-1]
    const cached=calculated.get(p.id)
    const input=JSON.stringify(p)
    if(cached&&cached.draw===draw&&cached.input===input)return cached.row
    const row=assess(p)
    calculated.set(p.id,{input,draw,row})
    return row
  })
  for(const id of calculated.keys())if(!alive.has(id))calculated.delete(id)
  return rows
})
let original: string | null
export const ticketData = () => notificationTickets(entries.value, damaged.value)
export const claimData=()=>damaged.value?'':JSON.stringify(entries.value.filter(p=>!p.claimed).map(p=>[p.game,p.round,p.code,p.claimBy??'']))
function mirror() {
  native?.claimRows(claimData())
  native?.tickets(ticketData())
}
export const changes=ref<{before?:Purchase,after?:Purchase}[]>([])
function reload() {
  changes.value=[]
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
  if (purchases.length > 5000) throw Error('최대 5,000게임까지 보관할 수 있어요.')
  const next = parseBook(serialize({ purchases, budgets: amounts }))
  const text = serialize(next)
  try {
    if (localStorage.getItem(key) !== original) throw Error()
    if(restore&&damaged.value&&original!==null){
      const base=key+':quarantine'
      const archive=localStorage.getItem(base)===null?base:base+':'+crypto.randomUUID()
      localStorage.setItem(archive,original)
      if(localStorage.getItem(archive)!==original||localStorage.getItem(key)!==original)throw Error()
    }
    localStorage.setItem(key, text)
  } catch { throw Error('다른 창에서 기록이 바뀌었거나 저장 공간이 부족해요. 새로고침 후 확인해 주세요.') }
  if(restore)changes.value=[]
  else {
    const oldRows=new Map(entries.value.map(p=>[p.id,p]))
    const newRows=new Map(next.purchases.map(p=>[p.id,p]))
    const edits=[]
    for(const id of new Set([...oldRows.keys(),...newRows.keys()])){
      const before=oldRows.get(id),after=newRows.get(id)
      if(JSON.stringify(before)!==JSON.stringify(after))edits.push({before,after})
      if(edits.length===50)break
    }
    changes.value=[...edits,...changes.value].slice(0,50)
  }
  original = text
  book.value = next
  damaged.value = false
  mirror()
}
