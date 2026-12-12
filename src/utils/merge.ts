import {signature,strictFavorites} from '../composables/useLotteryStorage'
import type {StoredLottery} from '../types/lottery'
import type {Purchase} from './ledger'
import {randomId} from './random'
import {readPresets} from './personal'

export type Resolve='local'|'incoming'|'both'
export function conflicts(local:Purchase[],incoming:Purchase[]){
  const map=new Map(local.map(p=>[p.id,p]))
  return incoming.flatMap(p=>{
    const here=map.get(p.id)
    return here&&JSON.stringify(here)!==JSON.stringify(p)?[{here,p}]:[]
  })
}
export function mergeRows(local:Purchase[],incoming:Purchase[],choices:Map<string,Resolve>){
  const out=new Map(local.map(p=>[p.id,p]))
  for(const p of incoming){
    const here=out.get(p.id)
    if(!here||choices.get(p.id)==='incoming')out.set(p.id,p)
    else if(choices.get(p.id)==='both'&&JSON.stringify(here)!==JSON.stringify(p)){
      const id=randomId()
      const copy={...p,id}
      delete copy.slip
      out.set(id,copy)
    }
  }
  if(out.size>5000)throw Error('구매 기록 한도 5,000게임을 넘어요.')
  return [...out.values()]
}
export function mergeSaved(local:StoredLottery[],incoming:StoredLottery[],history=false,skipped?:string[]){
  const out=[...local],ids=new Set(local.map(p=>p.id)),numbers=new Set(local.map(signature))
  for(const p of incoming){
    const code=signature(p)
    if(history&&ids.has(p.id))continue
    if(!history&&numbers.has(code)){
      const i=out.findIndex(item=>signature(item)===code)
      const here=out[i]!
      let tag=[...new Set([here.tag,p.tag].flatMap(t=>t?.split(' · ')??[]).filter(Boolean))].join(' · ')
      if(tag.length>24){
        skipped?.push(p.tag??'')
        tag=here.tag??''
      }
      out[i]={...here,...(tag?{tag}:{}),...(p.pinned?{pinned:true}:{})}
      continue
    }
    const id=ids.has(p.id)?randomId():p.id
    out.push({...p,id})
    ids.add(id)
    numbers.add(code)
  }
  if(history)return out.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,30)
  if(out.length>200)throw Error('즐겨찾기 한도 200개를 넘어요.')
  return strictFavorites(out)
}
export function mergePresets(current:string|null,other:string|null){
  if(!other)return current
  const existing=readPresets(JSON.parse(current??'[]'))
  const names=new Set(existing.map(p=>p.name))
  const all=existing.concat(readPresets(JSON.parse(other)).filter(p=>!names.has(p.name)))
  if(all.length>20)throw Error('복권별 프리셋 한도 20개를 넘어요.')
  return JSON.stringify(all)
}
