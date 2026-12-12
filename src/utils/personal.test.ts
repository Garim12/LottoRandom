import {describe,it,expect} from 'vitest'
import {readPresets,budgetLevel,editMany,similarities,factor} from './personal'
import {receipt} from './receipt'
import type {Purchase} from './ledger'
import {parseBook,serialize} from './vault'

const row:Purchase={id:'a'.repeat(32),game:'lotto',round:1253,date:'2026-12-05',code:'061216203241',cost:1000,strategy:'custom',claimed:true}
const other:Purchase={...row,id:'b'.repeat(32),claimed:false}
const preset={strategy:'custom',period:300,name:'빈도',weights:{ml:1.5,frequency:2,gap:3,fibonacci:0}}
describe('personal settings and receipts',()=>{
  it('keeps custom presets across serialization',()=>{
    expect(readPresets(JSON.parse(JSON.stringify([preset])))).toEqual([preset])
    expect(readPresets(Array(30).fill(preset))).toHaveLength(20)
  })
  it('ignores malformed presets',()=>{
    expect(readPresets([{...preset,period:-1},{...preset,weights:{ml:5}},null,{...preset,strategy:'x'}, {...preset,name:''}])).toEqual([])
  })
  it('compares every pair once by common number',()=>{
    const pairs=similarities('lotto',['010203040506','010203040508','070809101112'])
    expect(pairs).toHaveLength(3)
    expect(pairs[0]).toMatchObject({count:5,i:1,j:2})
  })
  it('counts positions separately from group',()=>{
    expect(similarities('pension',['1000000','2000000','1000001']).map(r=>[r.count,r.sameGroup])).toEqual([[6,false],[5,true],[5,false]])
  })
  it('distinguishes imposed and weighted selections',()=>{
    expect(factor('1',0,[1,2])).toMatchObject({strength:50})
    expect(factor('1',0,[1,2],true)).toMatchObject({strength:0,note:'직접 고정'})
  })
  it('repairs glyphs within labelled OCR rows',()=>{
    expect(receipt('A 자동 O6 I2 16 2O 32 4l').codes).toEqual(['061216203241'])
    expect(receipt('1 조 OI 23 45').codes).toEqual(['1012345'])
    expect(()=>receipt('I I I I I I')).toThrow()
  })
  it('retains repeated plays and checks ambiguous OCR rows',()=>{
    expect(receipt('A 자동 01 O2 03 04 O5 O6\nB 자동 01 02 03 04 05 06').codes).toHaveLength(2)
    expect(()=>receipt('A 자동 01 O1 03 04 O5 O6')).toThrow()
  })
})
describe('batch operations',()=>{
  it('preserves unrelated purchases and claim data',()=>{
    const before=[row,other]
    const changed=editMany(before,new Set([row.id]),{cost:2000,strategy:'random'})
    expect(changed[1]).toBe(other)
    expect(changed[0]).toEqual({...row,cost:2000,strategy:'random'})
    expect(row.cost).toBe(1000)
    expect(parseBook(serialize({purchases:changed,budgets:{}})).purchases[0]?.claimed).toBe(true)
  })
  it('deletes just the selected rows',()=>{
    expect(editMany([row,other],new Set([other.id]),null)).toEqual([row])
  })
  it('rejects missing selections, invalid dates and invalid amounts',()=>{
    expect(()=>editMany([row],new Set([other.id]),null)).toThrow()
    for(const change of [{},{date:'2026-12-06'},{cost:0},{cost:1.5},{cost:1000001}])
      expect(()=>editMany([row],new Set([row.id]),change)).toThrow()
  })
  it('covers exact budget thresholds',()=>{
    expect([799,800,999,1000,1001].map(n=>budgetLevel(n,1000))).toEqual([0,80,80,100,100])
    expect(budgetLevel(1500,0)).toBe(0)
  })
})
