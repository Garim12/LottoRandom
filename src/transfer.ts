import {ref} from 'vue'
import {counts} from './utils/workspace'
import type {Purchase} from './utils/ledger'
import {plannerData} from './utils/planner'
import {KEY} from './composables/useLotteryStorage'
import {randomId} from './utils/random'
import {settingsSnapshot,readableSettings,type Settings} from './utils/portable'
const marker='lotto-random:restore-active'
const receipt='lotto-random:restore-check'
export const transfer=ref('')
export const interrupted=ref<string|null>(null)
export async function acknowledge(){
 await exclusive(async()=>{
  const id=interrupted.value
  if(!id||!confirm('다른 창에서 진행 중인 복원이 없고 복구본과 장부를 확인했나요? 경고만 지워요.'))return
  if(localStorage.getItem(marker)!==id){transfer.value='복원 상태가 변경됐어요. 내 복권을 다시 열어 주세요.';return}
  localStorage.removeItem(marker)
  interrupted.value=null
  transfer.value=''
 })
}
export function resultText(rows:Purchase[],weekly:string|null){
 return counts(rows)+' · 컬렉션 '+plannerData(weekly).collections.length+'개'
}
export function totalsText(rows:Purchase[],settings:Settings,store:{history:unknown[],favorites:unknown[]}){
 const used=Object.values(settings).filter(v=>v!==null).length
 return resultText(rows,settings.weekly??null)+' · 생성 '+store.history.length+'건 · 즐겨찾기 '+store.favorites.length+'건 · 설정 '+used+'개'
}
export function checkReceipt(rows:Purchase[]){
 try{
  const old=interrupted.value
  interrupted.value=localStorage.getItem(marker)
  if(old&&!interrupted.value)transfer.value=''
  if(interrupted.value){transfer.value='복원이 중단되었을 수 있어요. 백업 탭에서 교체 전 복구본을 확인하세요.';return}
  const prev=sessionStorage.getItem(receipt)
  if(!prev)return
  try{
  const now=totalsText(rows,readableSettings(settingsSnapshot()),JSON.parse(localStorage.getItem(KEY)??'{"history":[],"favorites":[]}'))
  transfer.value=(prev===now?'이전 대조 일치 · ':'이전 대조 불일치 · 예상 '+prev+' / 현재 ')+now
  }finally{sessionStorage.removeItem(receipt)}
 }catch{transfer.value='이전 대조 정보를 확인할 수 없어요.'}
}
export function consent(){
 const previous=localStorage.getItem(marker)
 if(previous!==null&&!confirm('이전 복원 작업이 진행 중이거나 중단됐어요. 다른 창을 닫고 복구본을 확인한 경우에만 계속하세요.'))return
 return {previous}
}
export function transaction(expected:string,state:{previous:string|null},apply:()=>void){
 const id=JSON.stringify({id:randomId(),time:Date.now(),version:1})
 if(localStorage.getItem(marker)!==state.previous)throw Error()
 localStorage.setItem(marker,id)
 try{
   if(localStorage.getItem(marker)!==id)throw Error()
   apply()
 }catch(e){transfer.value='복원 실패 · 변경 전 복구본과 현재 기록을 확인하세요.';throw e}
 finally{if(localStorage.getItem(marker)===id)localStorage.removeItem(marker)}
 try{sessionStorage.setItem(receipt,expected)}catch{transfer.value='대조표를 저장하지 못했어요.'}
}
export async function exclusive(action:()=>Promise<void>){
 if(navigator.locks)await navigator.locks.request('lucky-restore',{ifAvailable:true},async lock=>{
  if(!lock){alert('다른 창에서 복원 중이에요.');return}
  await action()
 })
 else await action()
}
