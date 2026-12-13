import {it,expect,vi,afterEach} from 'vitest'
import {useLotteryStorage,createLottoEntry} from '../composables/useLotteryStorage'
import {joinBackup,splitBackup,seal,openBook} from './vault'
afterEach(()=>vi.unstubAllGlobals())
const entry=()=>createLottoEntry([1,2,3,4,5,6])
it('protects original on damage, write failure or stale tab',()=>{
  let raw:string|null='{invalid'
  vi.stubGlobal('localStorage',{getItem:()=>raw,setItem:()=>{throw Error()}})
  const broken=useLotteryStorage()
  expect(broken.save(entry())).toBe(false)
  expect(broken.damaged.value).toBe(true)
  raw=null
  const current=useLotteryStorage()
  expect(current.save(entry())).toBe(false)
  expect(current.favorites.value).toHaveLength(0)
  raw=JSON.stringify({version:1,history:[],favorites:[entry()]})
  expect(current.save(entry())).toBe(false)
  expect(current.favorites.value).toHaveLength(1)
})
it('keeps 200 protected numbers, supports tag and undo',()=>{
  let raw=JSON.stringify({version:1,history:[],favorites:Array.from({length:200},(_,i)=>createLottoEntry([1,2,3,4,5+Math.floor(i/20),25+i%20]))})
  vi.stubGlobal('localStorage',{getItem:()=>raw,setItem:(_:string,v:string)=>{raw=v}})
  const s=useLotteryStorage()
  expect(s.save(entry())).toBe(false)
  expect(s.favorites.value).toHaveLength(200)
  s.manage([s.favorites.value[0]!.id],{tag:'연습',pinned:true})
  s.clearFavorites()
  expect(s.favorites.value.map(i=>i.tag)).toEqual(['연습'])
  s.revert()
  expect(s.favorites.value).toHaveLength(200)
})
it('round trips 5000 long traces, detects missing and mixed parts',async()=>{
  const records=Array.from({length:5000},(_,i)=>({id:i.toString(16).padStart(32,'0'),game:'pension',date:'2026-12-10',strategy:'manual',round:345,code:'4000100',cost:1000,trace:'설정'.repeat(260)}))
  const data=await seal(JSON.stringify({version:1,purchases:records}),'test-only-23')
  expect(JSON.parse(data).version).toBe(3)
  const parts=splitBackup(data,16000).map(p=>new File([p],'part.json'))
  await expect(joinBackup(parts.slice(1))).rejects.toThrow()
  await expect(joinBackup([...parts,parts[0]!])).rejects.toThrow()
  const decoded=await openBook(await joinBackup(parts.reverse()),'test-only-23')
  expect(decoded.purchases).toEqual(records)
},30000)
