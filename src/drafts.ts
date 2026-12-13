import {watch,type Ref} from 'vue'
import {useLocalStorage} from './composables/useLocalStorage'
import {readPresets} from './utils/personal'
export const persistDrafts=useLocalStorage('lotto-random:resume',false,x=>x===true,true)
export function useDraft(game:string,fields:Record<string,Ref>){
  let restored=false
  const key='lotto-random:draft:'+game
  try{
    const data=JSON.parse(localStorage.getItem(key)??'null')
    if(data&&persistDrafts.value){
      const preset=readPresets([{name:'draft',period:data.historyWindow,strategy:data.strategy,weights:data.customWeights,mix:data.strategy==='custom'?data.mix:undefined}])
      const lottery=game==='lotto'
      const sel=data.selection
      const values=lottery?[...sel.fixed,...sel.excluded]:[...sel.fixedDigits.filter((n:unknown)=>n!==null),...sel.excludedDigits]
      if(preset.length&&values.every(n=>Number.isInteger(n)&&n>=(lottery?1:0)&&n<=(lottery?45:9))&&
        (lottery?sel.fixed.length<=6&&Array.isArray(sel.excluded)&&[1,3,5].includes(data.count)&&['random','spread','filtered','strategies'].includes(data.mode):
          sel.fixedDigits.length===6&&Array.isArray(sel.excludedDigits)&&[null,1,2,3,4,5].includes(sel.group)&&['single','set','spread'].includes(data.mode)&&['random','filtered','strategies'].includes(data.method))&&
        Object.keys(fields.filters!.value).every(k=>Number.isFinite(data.filters[k])||data.filters[k]===null)){
        for(const [k,r] of Object.entries(fields))if(typeof r.value!=='boolean'||typeof data[k]==='boolean')r.value=data[k]
        restored=true
      }
    }
  }catch{/* ignore incompatible drafts */}
  watch([persistDrafts,...Object.values(fields)],()=>{
    try{
      if(!persistDrafts.value)localStorage.removeItem(key)
      else localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(fields).map(([k,r])=>[k,r.value]))))
    }catch{persistDrafts.value=false}
  },{deep:true})
  return restored
}
