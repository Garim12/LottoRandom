import {computed,ref,reactive,shallowRef} from 'vue'
import {personal,type Personal} from './utils/workspace'

import {preserveOriginal} from './utils/portable'
import {automatic,copies} from './recovery'
import {cleanDraft} from './utils/draftSafe'
import {dayKST} from './utils/ledger'
try{cleanDraft()}catch{/* Keep unreadable storage untouched. */}
const key='lotto-random:personal25'
export const saved=shallowRef(personal(null))
export const failed=ref(false)
let before:string|null=null
function load(){
 try{
   before=localStorage.getItem(key)
   saved.value=personal(before)
   failed.value=false
 }catch{saved.value=personal(null);failed.value=true}
}
load()
window.addEventListener('storage',e=>{if(!e.key||e.key===key)load()})
export function recoverPersonal(){
 if(!failed.value||!confirm('읽을 수 없는 목록·실험 노트·점검 제외 기록을 이 기기에 별도 보관하고 초기화할까요? 장부는 그대로 유지됩니다.'))return
 try{
   const raw=localStorage.getItem(key)
   if(raw===null||raw!==before){load();return}
   const archive=preserveOriginal(localStorage,key,raw)
   if(localStorage.getItem(key)!==raw)throw Error()
   localStorage.removeItem(key)
   load()
   alert('원본을 보관했어요. 보관 키 '+archive)
 }catch{alert('원본을 보관할 수 없어 초기화를 중단했어요. 저장 공간과 다른 창을 확인하세요.')}
}
export function patch(delta:Partial<Personal>){
 try{
   if(failed.value||before!==localStorage.getItem(key)){load();throw Error()}
   const text=JSON.stringify({...saved.value,...delta})
   const next=personal(text)
   localStorage.setItem(key,text)
   before=text;saved.value=next
   return true
 }catch{alert('변경을 저장하지 못했어요. 다른 창, 저장 공간과 항목 수를 확인하세요.');return false}
}
export const backupState=computed(()=> (automatic.value?'자동 백업 켜짐':'자동 백업 꺼짐')+' · '+(copies.value[0]?'최근 사본 '+new Date(copies.value[0]).toLocaleString('ko-KR'):'저장된 복구본 없음'))
export const weekOffset=ref(0)
// Today in Korea. It keeps up with midnight while a screen stays open.
export const today=ref(dayKST())
export const tick=()=>{today.value=dayKST()}
setInterval(tick,30000)
document.addEventListener('visibilitychange',tick)
export const section=ref('용지')
export const jump=ref('')
export const preset=ref<number>()
export const focusId=ref('')
export const activePlan=reactive({game:'lotto' as 'lotto'|'pension',rounds:{lotto:0,pension:0}})
export const draftKey=(p:{id:string,game:string,round:number,code:string})=>JSON.stringify([p.id,p.game,p.round,p.code])
export const drafts=reactive(new Map<string,{day:string,amount?:number}>())
export const memoDrafts=reactive(new Map<string,{raw:string,name:string,memo:string,target:string}>())
export function plan(key:string){
 if(!memoDrafts.has(key))memoDrafts.set(key,{raw:'',name:'',memo:'',target:''})
 return memoDrafts.get(key)!
}
export function hasDraft(){
 return [...drafts.values()].some(d=>!!d.amount)||[...memoDrafts.values()].some(d=>d.raw||d.name||d.memo)
}
window.addEventListener('beforeunload',e=>{if(hasDraft()){e.preventDefault();e.returnValue=true}})
