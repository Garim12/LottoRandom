import {ref} from 'vue'
import {latestBook} from './book'
import {KEY,strictFavorites} from './composables/useLotteryStorage'
import {native} from './sync'
import {deviceSettings,settingsSnapshot,validateExtras} from './utils/portable'
import {seal,backupLimit} from './utils/vault'

export const copies=ref<number[]>([])
export const automatic=ref(false)
export const progress=ref('')
let session=0
let timer=0

async function transact<T>(mode:IDBTransactionMode,run:(s:IDBObjectStore)=>IDBRequest<T>){
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('lucky-recovery',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('copies',{keyPath:'time'})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  try{
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('copies',mode)
      tx.onabort=()=>reject(tx.error)
      const request=run(tx.objectStore('copies'))
      tx.oncomplete=()=>resolve(request.result)
    })
  }finally{db.close()}
}

export async function refreshCopies(){
  try{
    const keys=await transact('readonly',s=>s.getAllKeys())
    copies.value=keys.map(Number).reverse()
  }catch{progress.value='이 기기의 복구 저장소를 열 수 없어요.'}
}

export async function recover(time:number){
  const copy=await transact('readonly',s=>s.get(time))
  return new File([copy.json],'recovery.json',{type:'application/json'})
}
export function disable(){
  session++
  automatic.value=false
  clearTimeout(timer)
  progress.value='자동 백업을 껐어요.'
}
export async function removeCopy(time:number){
  if(!confirm('선택한 복구본을 삭제할까요?'))return
  try{
    await transact('readwrite',s=>s.delete(time))
    await refreshCopies()
  }catch{progress.value='복구본 삭제에 실패했어요.'}
}
import {plannerData} from './utils/planner'
export function safeSettings(){
 const settings=settingsSnapshot()
 try{plannerData(settings.weekly??null)}catch{
  const raw=settings.weekly!
  const name='lotto-random:weekly:quarantine'
  if(localStorage.getItem(name)!==raw){
    const k=localStorage.getItem(name)===null?name:name+':'+Date.now()
    localStorage.setItem(k,raw)
    if(localStorage.getItem(k)!==raw)throw Error()
  }
  settings.weekly=null
 }
 return settings
}
function snapshot(){
  const stored=JSON.parse(localStorage.getItem(KEY)??'{"version":1,"history":[],"favorites":[]}')
  if(stored.version!==1)throw Error()
  const favorites=strictFavorites(stored.favorites)
  const extras=validateExtras({settings:safeSettings(),history:stored.history,
    device:native?deviceSettings(JSON.parse(native.status())):undefined})
  return JSON.stringify({...JSON.parse(latestBook()),favorites,extras})
}

async function storeCopy(json:string,id:number){
  if(json.length>backupLimit)throw Error()
  await transact('readwrite',store=>{
    const keys=store.getAllKeys()
    keys.onsuccess=()=>{
      if(id!==session){store.transaction.abort();return}
      const times=keys.result.map(Number)
      store.add({time:Math.max(Date.now(),(times.at(-1)??0)+1),json})
      for(const t of times.slice(0,Math.max(0,times.length-2)))store.delete(t)
    }
    return keys
  })
}
export async function checkpoint(pass:string){
  if(pass.length<8||pass.length>256)throw Error()
  const id=session
  const json=await seal(snapshot(),pass)
  await storeCopy(json,id)
  await refreshCopies()
}

export function enable(pass:string){
  if(pass.length<8||pass.length>256){progress.value='비밀번호를 8~256자로 입력하세요.';return}
  const id=++session
  automatic.value=true
  progress.value='첫 복구본 준비 중…'
  let previous=''
  async function check(){
    if(id!==session)return
    try{
      if(document.hidden)return
      const text=snapshot()
      if(previous===text)return
      const json=await seal(text,pass)
      if(id!==session)return
      await storeCopy(json,id)
      if(id!==session)return
      previous=text
      progress.value='변경 사항을 암호화해 저장했어요.'
      await refreshCopies()
    }catch{
      if(id!==session)return
      disable()
      progress.value='자동 백업 중단 · 저장 공간과 기록을 확인하세요.'
    }finally{
      if(id===session)timer=window.setTimeout(check,15000)
    }
  }
  void check()
}
window.addEventListener('pagehide',disable)
