import {computed,shallowRef,watch} from 'vue'
import {plannerData,plannerKey,type Planner} from './utils/planner'
import {monday,weekOf,games,label,slips} from './utils/week'
import {dayKST,type Checked,type Purchase} from './utils/ledger'
import {histories} from './utils/histories'
import {damaged,results} from './book'
import {native} from './sync'
export const weekly=shallowRef(plannerData(null))
let original:string|null=null
export const weeklyDamaged=shallowRef(false)
function load(){
  try{
    const value=localStorage.getItem(plannerKey)
    weekly.value=plannerData(value)
    original=value;weeklyDamaged.value=false
  }catch{weekly.value=plannerData(null);original=null;weeklyDamaged.value=true}
}
if(typeof window!=='undefined'){
  load()
  window.addEventListener('storage',e=>{if(!e.key||e.key===plannerKey)load()})
}
export function recoverWeekly(){
  if(!weeklyDamaged.value||!confirm('읽을 수 없는 주간 설정과 계획·컬렉션의 원본을 이 기기에 별도 보관하고 주간 설정을 초기화할까요? 구매 장부는 유지해요.'))return
  try{
    const raw=localStorage.getItem(plannerKey)
    try{plannerData(raw);load();return}catch{}
    const rescue=plannerKey+':recovery:'+Date.now()
    localStorage.setItem(rescue,raw!)
    if(localStorage.getItem(rescue)!==raw||localStorage.getItem(plannerKey)!==raw)throw Error()
    localStorage.removeItem(plannerKey)
    load()
    alert('원본을 이 기기에 보관했어요. 보관 키 '+rescue)
  }catch{alert('원본을 보관할 수 없어 초기화를 중단했어요. 저장 공간을 확인하세요.')}
}
export function update(patch:Partial<Planner>){
  if(weeklyDamaged.value){alert('전체 메뉴의 저장 공간과 진단에서 주간 기록을 먼저 복구하세요.');return false}
  try{
    const text=JSON.stringify({...weekly.value,...patch})
    const next=plannerData(text)
    if(localStorage.getItem(plannerKey)!==original){load();throw Error()}
    localStorage.setItem(plannerKey,text)
    if(localStorage.getItem(plannerKey)!==text)throw Error()
    weekly.value=next;original=text
    return true
  }catch{alert('입력값, 다른 창의 변경 또는 저장 공간을 확인하세요. 변경을 저장하지 못했어요.');return false}
}
export function warnings(before:Purchase[],after:Purchase[]){
  const start=monday(dayKST())
  return (['limit',...games] as const).flatMap(k=>{
    const g=k==='limit'?undefined:k
    const n=weekOf(after,start,g)
    return weekly.value[k]&&n>weekly.value[k]&&n>weekOf(before,start,g)?[(g?label(g):'전체')+' 주간 한도 초과']:[]
  })
}
export function stamp(p:Checked){
  const d=histories[p.game].draws[p.round-1]
  return JSON.stringify([p.game,p.round,p.code,d&&'numbers' in d?[d.numbers,d.bonus]:d&&[d.group,d.number,d.bonus],p.rank,p.prize])
}
export const isChecked=(p:Checked)=>p.rank!==null&&p.seen===stamp(p)
export const papers=computed(()=>slips(results.value))
export function mirrorWeekly(){
  if(!native?.pendingPapers)return
  function sync(){
    if(!native?.pendingPapers)return
    const counts=new Map<string,number>()
    if(!damaged.value)for(const sheet of papers.value){
      const p=sheet[0]!
      const k=p.game+'-'+p.round
      if(p.rank===null||!sheet.every(isChecked))counts.set(k,(counts.get(k)??0)+1)
    }
    native!.pendingPapers(damaged.value?'':JSON.stringify(Object.fromEntries(counts)))
  }
  watch([papers,damaged],sync,{immediate:true})
  window.addEventListener('lucky-status',sync)
}
