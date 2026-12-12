import { describe,expect,it } from 'vitest'
import { assess,type Purchase } from './ledger'
import { budgetWarnings,payout,pensionPayout,ticketHistory,windowMean } from './insights'
import { checkDirectory,search,shopKey,type Directory,type Shop } from './shops'
import { combineReadings, receipt } from './receipt'
import raw from '../data/stores.json'

const p:Purchase={id:'a',date:'2026-12-05',game:'lotto',round:1253,code:'061216203241',cost:1000,strategy:'manual'}
const q:Purchase={...p,id:'b',date:'2026-11-30'}
describe('purchase details',()=>{
  it('separates pending, same ticket purchases and other codes',()=>{
    const a=assess(p), b=assess({...q,round:9999})
    const details=ticketHistory(a,[a,b,assess({...q,code:'061216203242'})])
    expect(details.summary).toMatchObject({cost:2000,pending:1,wins:1,count:2})
    expect(details.reason).toContain('6개 일치')
    expect(details.bought[0]).toBe(b)
    expect(ticketHistory(b,[b]).estimate).toBeNull()
  })
  it('explains pension bonus',()=>{
    const b=assess({...p,game:'pension',round:345,code:'2682465'})
    expect(ticketHistory(b,[b]).reason).toContain('보너스')
    expect(ticketHistory(b,[b]).estimate?.monthly).toBe(780000)
  })
  it('checks each month only for a spending increase',()=>{
    const limits={'2026-12':1000,'2026-11':500}
    expect(budgetWarnings([],[p],limits)).toEqual([])
    expect(budgetWarnings([p],[p,p,q],limits).map(v=>v.over)).toEqual([1000,500])
    expect(budgetWarnings([p,p,q],[q,p],limits)).toEqual([])
    expect(budgetWarnings([],[p],{})).toEqual([])
  })
  it('uses the exemption and progressive rates for one game',()=>{
    expect(payout(2000000).tax).toBe(0)
    expect(payout(2000001).tax).toBe(439780)
    expect(payout(300001000).tax).toBe(66000000)
    expect(payout(1000000000).net).toBe(703000330)
    expect(()=>payout(-1)).toThrow()
    expect(()=>payout(0.1)).toThrow()
  })
  it('uses installments for pension prizes',()=>{
    expect(pensionPayout(1)).toMatchObject({months:240,monthly:5460000})
    expect(pensionPayout(2).monthly).toBe(780000)
    expect(pensionPayout(3).tax).toBe(0)
  })
  it('weights the last partial block by its number of draws',()=>{
    expect(windowMean([0,1,2],51,2)).toEqual({count:26,mean:27/26})
  })
  it('keeps metadata from compatible readings without mixing games or rounds',()=>{
    const first=receipt('제1253회\n발행 2026.12.05\nA 자동 0612 16 20 3241')
    const more=receipt('01 02 03 04 05 06\n06 12 16 20 32 41')
    expect(combineReadings(first,more)).toEqual({...more,round:1253,date:'2026-12-05'})
    expect(combineReadings(first,{...more,round:1252})?.date).toBe('')
    expect(combineReadings(first,receipt('4조 408182'))).toBe(first)
    expect(combineReadings(receipt('제345회\n4조 408182'),more)).toBe(more)
    expect(combineReadings(null,more)).toBe(more)
  })
  it('recovers joined digits on labelled lines only',()=>{
    expect(receipt('제1253회\nA 자동 0612 16 20 3241').codes).toEqual([p.code])
    expect(()=>receipt('061216203241')).toThrow()
    expect(()=>receipt('수동 061216203232')).toThrow()
  })
})
describe('sale locations',()=>{
  const data=raw as Directory
  it('rejects incomplete, stale and duplicate data',()=>{
    expect(checkDirectory(data,data)).toBe(data)
    expect(()=>checkDirectory({...data,date:'2026-02-30'})).toThrow()
    expect(()=>checkDirectory({...data,coordinates:['2020-01-01','2020-01-01']},data)).toThrow()
    expect(()=>checkDirectory({...data,shops:data.shops.slice(0,5000)},data)).toThrow()
    expect(()=>checkDirectory({...data,shops:[...data.shops,data.shops[0]!]})).toThrow()
  })
  it('retains favorites across coordinate changes and filters by game',()=>{
    const shop:Shop=['A','서울 중구',37.55,127,1]
    const keys=new Set([shopKey(shop)])
    shop[2]=37.56
    expect(search([shop],'lotto','서울',[37,127],keys)).toHaveLength(1)
    expect(search([shop],'pension','',[37,127],keys)).toHaveLength(0)
  })
})
