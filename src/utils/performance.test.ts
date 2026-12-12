import { describe,expect,it } from 'vitest'
import { assess,readBackup,type Purchase } from './ledger'
import { matches,performance,reminder } from './performance'
import { openBook,seal,serialize } from './vault'
const p:Purchase={id:'a'.repeat(32),date:'2026-12-05',game:'lotto',round:1253,code:'061216203241',cost:1000,strategy:'custom'}
const q:Purchase={...p,id:'b'.repeat(32),game:'pension',round:345,code:'4408182'}
describe('purchase indicators',()=>{
  it('separates lotto bonus and main matches',()=>{
    expect(matches(assess({...p,code:'061216182032'})).map(t=>t.tone)).toEqual(['hit','hit','hit','bonus','hit','hit'])
  })
  it('only marks a continuous suffix and the correct group',()=>{
    expect(matches(assess({...q,code:'4400182'})).map(t=>t.tone)).toEqual(['group','plain','plain','plain','hit','hit','hit'])
  })
  it('highlights a bonus win regardless of group',()=>{
    expect(matches(assess({...q,code:'4682465'})).map(t=>t.tone)).toEqual(['plain',...Array(6).fill('bonus')])
  })
  it('leaves pending tickets neutral',()=>{
    const row=assess({...p,round:9999})
    expect(matches(row).every(t=>t.tone==='plain')).toBe(true)
    expect(performance([row])[0]).toMatchObject({pending:1,profit:null,rate:null,recovery:null})
  })
  it('excludes unresolved spending and separates strategies',()=>{
    const data=performance([assess(p),assess({...p,round:9999}),assess({...p,strategy:'random',code:'010203040506'})])
    expect(data.find(s=>s.id==='custom')).toMatchObject({count:1,pending:1,rate:100,cost:1000})
    expect(data.find(s=>s.id==='random')).toMatchObject({rate:0,recovery:0,profit:-1000})
  })
  it('withholds financial comparisons for missing prizes',()=>{
    expect(performance([{...assess(p),prize:null}])[0]).toMatchObject({profit:null,recovery:null,rate:100})
  })
  it('distinguishes estimates from confirmed dates',()=>{
    expect(reminder(assess(p),'2027-12-04')).toEqual({date:'2027-12-05',days:1,estimated:true})
    expect(reminder(assess({...q,claimBy:'2027-12-13'}),'2027-12-13')).toMatchObject({days:0,estimated:false})
    expect(reminder(assess({...p,claimed:true}),'2027-12-04')).toBeNull()
    expect(reminder(assess({...p,round:9999}),'2027-12-04')).toBeNull()
  })
  it('preserves old purchases and encrypted claim status',async()=>{
    const book={purchases:[p,{...q,claimed:true,claimBy:'2027-12-10'}],budgets:{'2026-12':5000}}
    expect(await openBook(await seal(serialize(book),'password!'),'password!')).toEqual(book)
  })
  it('rejects malformed receipt fields',()=>{
    for(const change of [{claimBy:'2026-02-30'},{claimed:'yes'}])
      expect(()=>readBackup(serialize({purchases:[{...p,...change} as Purchase],budgets:{}}))).toThrow()
  })
})
