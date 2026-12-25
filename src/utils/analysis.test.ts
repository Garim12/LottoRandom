import {afterEach,it,expect,vi} from 'vitest'
import {stability,forecast,profile,inspect} from './analysis'
import {validateExtras,restoreSettings,settingsSnapshot,deviceSettings} from './portable'
import {seal,openBook} from './vault'
import type {Purchase} from './ledger'
const row:Purchase={game:'lotto',round:1200,code:'010203040506',date:'2025-10-10',strategy:'random',id:'1'.repeat(32),cost:1000}
it('compares complete 25-draw blocks only',()=>{
  expect(stability([0,6,5],51)).toEqual({mean:50,n:2,deviation:50,min:0,max:100})
  expect(stability([1,2],49)).toBeNull()
  expect(stability([1,1],50)?.deviation).toBe(0)
})
it('counts digits by position and excludes the pension group',()=>{
  expect(profile('pension','5000001')).toMatchObject({sum:1,odd:1,bins:[6,0,0,0,0],distinct:2})
  expect(profile('lotto','010910193745').bins).toEqual([2,1,1,0,2])
})
it('checks repeated tickets within the same draw, preserving edits',()=>{
  const draft={...row,text:'6 5 4 3 2 1'}
  expect(inspect([draft,draft],[row])).toMatchObject({duplicates:2,count:2,skew:2})
  expect(inspect([draft],[row],row.id).duplicates).toBe(0)
  expect(inspect([{...draft,round:1201}],[row]).duplicates).toBe(0)
  expect(inspect([{...draft,text:'5 5 5 5 5 5',round:0}],[]).issues).toHaveLength(2)
})
it('uses actual month lengths and skips future purchases',()=>{
  const rows=[{...row,date:'2024-02-01'},{...row,date:'2024-02-16'},row]
  expect(forecast(rows,'2024-02-10',2000)).toEqual({estimate:2900,spent:1000,balance:-900})
  expect(forecast(rows,'2024-02-29').estimate).toBe(2000)
  expect(forecast(rows,'2026-10-01').balance).toBeNull()
})
const device={channels:5,claims:false,updates:true,time:'23:55',style:'#202fAc'}
const preset={strategy:'gap',period:100,name:'나의 전략',weights:{ml:4,frequency:1,gap:2,fibonacci:0}}
function storage(){
  const map=new Map<string,string>([['lotto-random:theme','dark'],['lotto-random:presets:lotto',JSON.stringify([preset])]])
  vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v),removeItem:(k:string)=>map.delete(k)})
  return map
}
afterEach(()=>vi.unstubAllGlobals())
it('round-trips encrypted preferences and excludes unapproved keys',async()=>{
  storage()
  const extras=validateExtras({history:[],device,settings:settingsSnapshot()})
  const text=await seal(JSON.stringify({version:1,purchases:[row],favorites:[],extras}),'sample-190')
  expect(text).not.toContain('나의 전략')
  expect((await openBook(text,'sample-190')).extras).toEqual(extras)
  await expect(openBook(text,'wrong-pass')).rejects.toThrow()
})
it('handles the optional dashboard filter on old and new backups',()=>{
  const map=storage()
  map.set('lotto-random:home-filter','"pension"')
  const settings=settingsSnapshot()
  expect(validateExtras({history:[],settings}).settings['home-filter']).toBe('"pension"')
  settings['home-filter']='"other"'
  expect(()=>validateExtras({history:[],settings})).toThrow()
  delete settings['home-filter']
  expect(validateExtras({history:[],settings}).settings['home-filter']).toBeNull()
})
it('normalizes an older home layout without changing the active settings',()=>{
  storage()
  const settings=settingsSnapshot()
  settings['home:v1']=JSON.stringify({order:['tax','draws','actions','check','rounds','stores'],hidden:['tax']})
  const restored=validateExtras({settings,history:[]})
  expect(JSON.parse(restored.settings['home:v1']!)).toEqual({order:['tax','draws','actions','check','rounds','stores','mine','desk','calendar','week'],hidden:['tax','week']})
  expect(settings['home:v1']).not.toContain('calendar')
})
it('offers a partial restore only for valid records and favorites',async()=>{
  const data={version:1,purchases:[row],favorites:[],extras:{history:[],settings:{newer:true}}}
  const text=await seal(JSON.stringify(data),'partial-190')
  expect(await openBook(text,'partial-190')).toEqual({purchases:[row],budgets:{},favorites:[],skippedSettings:true})
  const bad=await seal(JSON.stringify({...data,favorites:[null]}),'partial-190')
  await expect(openBook(bad,'partial-190')).rejects.toThrow()
})
it('rejects damaged and unsupported settings',()=>{
  storage()
  for(const patch of [{theme:'bad'},{'presets:pension':'[{}]'},{'presets:lotto':JSON.stringify([preset,preset])},{unsafe:'true'},{'home:v1':'{}'},{'shops:v1':'[1]'}])
    expect(()=>validateExtras({history:[],settings:Object.assign(settingsSnapshot(),patch)})).toThrow()
  for(const patch of [{style:'#ff'},{channels:16},{time:'25:00'},{claims:'true'}])expect(()=>deviceSettings({...device,...patch} as typeof device)).toThrow()
})
it('restores old settings after storage failure and rejects stale snapshots',()=>{
  const map=storage()
  const before=settingsSnapshot()
  const after={...before,theme:'light','auto:lotto':'true'}
  expect(()=>restoreSettings(before,after,()=>{throw Error('quota')})).toThrow()
  expect(settingsSnapshot()).toEqual(before)
  map.set('lotto-random:auto:lotto','false')
  expect(()=>restoreSettings(before,after,()=>{})).toThrow()
  expect(settingsSnapshot().theme).toBe('dark')
})
