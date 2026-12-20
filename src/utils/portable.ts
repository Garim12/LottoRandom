import {homeSettings} from './studio'
import {readPresets} from './personal'
import {parseLotteryStore} from '../composables/useLotteryStorage'
import type {StoredLottery} from '../types/lottery'

import {plannerData} from './planner'
import {personal} from './workspace'
import {randomId} from './random'
import {readDesk} from './desk'
const keys=['desk26','personal25','weekly','simple','large','contrast','haptic','home-filter','theme','home:v1','home-color','auto:lotto','auto:pension','budget-alerts','shops:v1','presets:lotto','presets:pension']
export type Settings=Record<string,string|null>
// Keep distinct damaged originals, even when a later backup sees the same damage.
export function preserveOriginal(storage:Storage,key:string,raw:string){
  const base=key+':quarantine'
  for(let i=0;i<storage.length;i++){
    const k=storage.key(i)
    if((k===base||k?.startsWith(base+':'))&&storage.getItem(k)===raw)return k
  }
  const name=storage.getItem(base)===null?base:base+':'+randomId()
  storage.setItem(name,raw)
  if(storage.getItem(name)!==raw)throw Error('원본 보관 실패')
  return name
}
export function readableSettings(settings:Settings,onDamage?:(key:string,raw:string)=>void){
  const result={...settings}
  for(const key of ['weekly','personal25','desk26'] as const){
    const raw=settings[key]??null
    if(raw===null)continue
    try{if(key==='weekly')plannerData(raw);else if(key==='desk26')readDesk(raw);else personal(raw)}
    catch{
      onDamage?.('lotto-random:'+key,raw)
      result[key]=null
    }
  }
  return result
}
export type Device={conceal?:number,channels:number,claims:boolean,updates:boolean,time:string,style:string}
export type Extras={settings:Settings,history:StoredLottery[],device?:Device}
const invalid=()=>{throw Error('설정과 프리셋을 확인하세요.')}
export function settingsSnapshot():Settings {
  return Object.fromEntries(keys.map(k=>[k,localStorage.getItem('lotto-random:'+k)]))
}
export function deviceSettings(s:Device):Device{
  const {channels,claims,updates,time,style,conceal}=s
  if(conceal!==undefined&&(!Number.isInteger(conceal)||conceal<0||conceal>3))invalid()
  if(!Number.isInteger(channels)||channels<0||channels>15||typeof updates!=='boolean'||typeof claims!=='boolean'||
    typeof time!=='string'||(time!==''&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))||
    typeof style!=='string'||!/^(green|paper|night|#[a-fA-F0-9]{6})$/.test(style))invalid()
  return {channels,claims,updates,time,style,...(conceal===undefined?{}:{conceal})}
}
export function validateExtras(data:Extras):Extras{
  const {history,device}=data
  const settings:Settings={desk26:null,personal25:null,weekly:null,simple:null,large:null,contrast:null,haptic:null,'home-filter':null,...data.settings}
  if(!settings||Object.keys(settings).length!==keys.length||!Array.isArray(history)||history.length>30||
    parseLotteryStore({version:1,favorites:[],history}).history.length!==history.length)invalid()
  for(const key of keys){
    const raw=settings[key]
    if(raw===null)continue
    if(typeof raw!=='string')throw Error()
    if(key==='desk26'){readDesk(raw);continue}
    if(key==='personal25'){personal(raw);continue}
    if(key==='weekly'){plannerData(raw);continue}
    if(key==='theme'){
      if(!['dark','light'].includes(raw))invalid()
      continue
    }
    const item=JSON.parse(raw)
    if(key.startsWith('presets:')){
      const safe=readPresets(item)
      if(!Array.isArray(item)||item.length!==safe.length||new Set(safe.map(p=>p.name)).size!==safe.length)invalid()
    }else if(key==='home:v1'){
      if(!Array.isArray(item?.order)||!Array.isArray(item.hidden)||
        ![...item.order,...item.hidden].every(k=>typeof k==='string'))invalid()
      settings[key]=JSON.stringify(homeSettings(item))
    }else if(key==='home-filter'){
      if(!['all','lotto','pension'].includes(item))invalid()
    }else if(key==='home-color'){
      if(!['blue','green','plum','rose'].includes(item))invalid()
    }else if(key==='shops:v1'){
      if(!Array.isArray(item)||!item.every(k=>{
        if(typeof k!=='string')return false
        const parts=JSON.parse(k)
        return Array.isArray(parts)&&parts.length===2&&parts.every(p=>typeof p==='string')
      }))invalid()
    }else if(typeof item!=='boolean')invalid()
  }
  return {settings,history,...(device!==undefined?{device:deviceSettings(device)}:{})}
}

// Change only the explicit settings keys. Undo earlier writes if the book cannot be saved.
export function restoreSettings(previous:Settings,next:Settings,commit:()=>void){
  const changed:string[]=[]
  function write(k:string,value:string|null){
    if(value===null)localStorage.removeItem('lotto-random:'+k)
    else localStorage.setItem('lotto-random:'+k,value)
  }
  try{
    for(const k of keys){
      if(previous[k]===next[k])continue
      if(localStorage.getItem('lotto-random:'+k)!==previous[k])throw Error()
      write(k,next[k]!)
      changed.push(k)
    }
    commit()
  }catch(e){
    for(const k of changed.reverse())if(localStorage.getItem('lotto-random:'+k)===next[k])write(k,previous[k]!)
    throw e
  }
}
