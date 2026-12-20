import {shallowRef,ref} from 'vue'
import {preserveOriginal} from './utils/portable'
import {readDesk,type Desk} from './utils/desk'
export const desk=shallowRef(readDesk(null)),deskError=ref(false)
const key='lotto-random:desk26'
let known:string|null=null
function load(){
  try{known=localStorage.getItem(key);desk.value=readDesk(known);deskError.value=false}
  catch{deskError.value=true}
}
load()
window.addEventListener('storage',e=>{if(!e.key||e.key===key)load()})
export function saveDesk(delta:Partial<Desk>){
  try{
    if(deskError.value||localStorage.getItem(key)!==known){load();throw Error()}
    const text=JSON.stringify({...desk.value,...delta}),next=readDesk(text)
    localStorage.setItem(key,text)
    known=text;desk.value=next
    return true
  }catch{alert('저장하지 못했어요. 입력값, 다른 탭, 자료 손상과 저장 공간을 확인하세요.');return false}
}

export function resetDesk(){
  if(!deskError.value||!confirm('손상된 예치금·마감·개인 실험 원본을 따로 보관하고 초기화할까요? 구매 장부는 유지돼요.'))return
  try{
    const raw=localStorage.getItem(key)
    if(raw===null||raw!==known){load();return}
    const name=preserveOriginal(localStorage,key,raw)
    if(localStorage.getItem(key)!==raw)throw Error()
    localStorage.removeItem(key)
    load()
    alert('원본 보관 완료 · '+name)
  }catch{alert('원본 보관에 실패해 초기화를 중단했어요.')}
}
