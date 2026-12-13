import {it,expect} from 'vitest'
import {checks,monthly,counts,scopeCount,difference,personal} from './workspace'
import {reconcile,paper} from './week'
import {assess,readBackup,type Purchase} from './ledger'
import {mergeSaved} from './merge'
import {openBook,seal} from './vault'
import {preserveOriginal,readableSettings} from './portable'
it('preserves each distinct damaged original once across recurring backups',()=>{
 const data=new Map<string,string>()
 const storage={get length(){return data.size},key:(i:number)=>[...data.keys()][i]??null,
  getItem:(key:string)=>data.get(key)??null,setItem:(key:string,v:string)=>data.set(key,v)} as unknown as Storage
 const keep=(key:string,raw:string)=>preserveOriginal(storage,key,raw)
 const input={weekly:'old',personal25:'bad',theme:'dark'}
 expect(readableSettings(input,keep)).toEqual({weekly:null,personal25:null,theme:'dark'})
 for(let i=0;i<4;i++)readableSettings({...input,weekly:'new'},keep)
 expect([...data.values()].sort()).toEqual(['bad','new','old'])
 expect(input.weekly).toBe('old')
 expect(()=>readableSettings(input,()=>{throw Error('full')})).toThrow('full')
})
const p:Purchase={game:'lotto',round:1253,code:'061216203241',strategy:'manual',cost:1000,date:'2026-12-05',id:'1'.repeat(32),slip:'3'.repeat(32)}
const t={day:'2027-01-01',amount:5000}
it('keeps future reminders outside cash totals',()=>{
 const r={...p,schedule:[t],payments:[t]}
 expect(monthly([r],'2026-12')).toMatchObject({cost:1000,income:0})
 expect(monthly([r],'2027-01')).toMatchObject({cost:0,income:5000})
 expect(monthly([{...p,schedule:[t]}],'2027-01').items).toEqual([])
})
it('explains same ID conflicts and distinguishes count units',()=>{
 expect(difference(p,{...p,payments:[t]})[0]).toContain('5,000')
 expect(counts([p,{...p,id:'2'.repeat(32)}])).toContain('1장 2게임')
})
it('checks schedule boundaries',()=>{
 expect(()=>paper({schedule:[{...t,day:'2026-02-30'}]})).toThrow()
 expect(()=>paper({schedule:[{...t,amount:-1}]})).toThrow()
})
it('preserves source and due dates through encrypted transfer',async()=>{
 const purchases=[{...p,schedule:[t],origin:'구매 계획 1253회'}]
 const s=JSON.stringify({version:1,purchases})
 expect(readBackup(s)).toEqual(purchases)
 expect((await openBook(await seal(s,'pass-test'),'pass-test')).purchases).toEqual(purchases)
})
it('lists duplicates, corrected purchases, unrecorded prizes and mismatches',()=>{
 const r=assess({...p,claimed:true,seen:'old',expected:5000,periods:1})
 const rows=[r,{...r,id:'2'.repeat(32)}]
 expect(checks(rows,()=>false)).toHaveLength(8)
 expect(checks([r],()=>true)).toHaveLength(2)
})
it('does not inflate lotto and pension candidate counts',()=>{
 expect(scopeCount('lotto',[],[])).toBe(8145060)
 expect(scopeCount('lotto',[1,2,3,4,5],[6])).toBe(39)
 expect(scopeCount('pension',[1,1,1],[9],true)).toBe(729)
 expect(scopeCount('pension',[],[])).toBe(5000000)
 expect(scopeCount('pension',[2],[2])).toBe(0)
})
it('preserves exact matches and maximizes the remaining total',()=>{
 const a='010203040506',b='010203040708',x='010203040507',y='010203050609'
 for(const order of [[a,b],[b,a]]){
  const out=reconcile(order,[x,y],'lotto')
  expect(out.pairs.find(r=>r.want===a)?.found).toBe(y)
  expect(out.pairs.find(r=>r.want===b)?.found).toBe(x)
 }
 expect(reconcile([a,b],[a],'lotto').pairs[0]?.exact).toBe(true)
 expect(reconcile([a],[],'lotto').pairs[0]?.found).toBe('')
})
it('combines tags and retains protection',()=>{
 const f={type:'lotto' as const,createdAt:'2026-10-01',id:'one',numbers:[1,2,3,4,5,6],tag:'처음'}
 const next={...f,id:'two',pinned:true,tag:'시험'}
 expect(mergeSaved([f],[next])).toEqual([{...f,pinned:true,tag:'처음 · 시험'}])
 const skipped:string[]=[]
 expect(mergeSaved([f],[{...next,tag:'x'.repeat(24)}],false,skipped)).toEqual([{...f,pinned:true}])
 expect(skipped).toEqual(['x'.repeat(24)])
 expect(mergeSaved(mergeSaved([f],[next]),[next])).toEqual(mergeSaved([f],[next]))
})
it('keeps ignored balance issues stable after a partial payment',()=>{
 const item=assess({...p,expected:10000,periods:2})
 const prior=checks([item],()=>true)[0]!
 const after=checks([{...item,payments:[t]}],()=>true)[0]!
 expect(prior.reason).not.toEqual(after.reason)
 expect(prior.id).toEqual(after.id)
})
it('validates saved list settings and experiment notes',()=>{
 const initial=personal(null)
 expect(personal(JSON.stringify(initial))).toEqual(initial)
 expect(()=>personal(JSON.stringify({...initial,lists:[{name:'one',game:'other'}]}))).toThrow()
 expect(()=>personal(JSON.stringify({...initial,experiments:[{}]}))).toThrow()
})