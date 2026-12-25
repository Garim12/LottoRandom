import {it,expect} from 'vitest'
import {deviceSettings} from './portable'
it('keeps Android visibility preferences optional for old backups',()=>{
 const device={channels:15,claims:true,updates:true,time:'',style:'green'}
 expect(deviceSettings(device)).toEqual(device)
 expect(deviceSettings({...device,conceal:3}).conceal).toBe(3)
 expect(()=>deviceSettings({...device,conceal:4})).toThrow()
})
import {monday,plusDays,weekOf,weekTitle,slips,paper,reconcile} from './week'
import {plannerData} from './planner'
import {assess,readBackup} from './ledger'
import {revise} from './studio'
import {seal,openBook} from './vault'
import {comparePicks} from './comparePicks'
import {histories} from './histories'
import {DEFAULT_STRATEGY_WEIGHTS as weights} from './lottoStrategies'
const p={game:'lotto',code:'010203040506',id:'1'.repeat(32),round:1253,date:'2026-12-12',cost:1000,strategy:'manual',slip:'2'.repeat(32)} as const
it('uses Monday in Korea across year boundaries',()=>{
 expect(monday('2027-01-03')).toBe('2026-12-28')
 expect(plusDays(monday(p.date),6)).toBe('2026-12-13')
 expect(weekOf([p,{...p,date:'2026-12-14'}],monday(p.date))).toBe(1000)
})
it('matches planned copies independently of line order',()=>{
 expect(reconcile(['1000000','1000000','2000001'],['2000001','1000000'],'pension').pairs.map(r=>r.exact)).toEqual([true,false,true])
 expect(reconcile(['1000000'],['2000000'],'pension').pairs[0]).toMatchObject({found:'2000000',exact:false})
 expect(reconcile([p.code],['010203040509','102030343537'],'lotto').extra).toEqual(['102030343537'])
})
it('keeps separate papers across games and rounds',()=>{
 expect(slips([assess(p),assess({...p,round:1252}),assess({...p,id:'4'.repeat(32)})]).map(s=>s.length)).toEqual([2,1])
})
it('separates days when correcting a purchase date',()=>{
 expect(slips([assess(p),assess({...p,date:'2026-12-05',id:'4'.repeat(32)})])).toHaveLength(2)
})
it('checks collections and pending codes',()=>{
 const w=plannerData(null)
 w.plans['pension-346']=['1000000']
 expect(plannerData(JSON.stringify(w))).toEqual(w)
 w.plans['lotto-1254']=['000']
 expect(()=>plannerData(JSON.stringify(w))).toThrow()
})
it('preserves actual deposits and location in encrypted backup',async()=>{
 const row={...p,place:'지갑',moves:['등록'],payments:[{day:p.date,amount:5000}],periods:1,expected:5000,seen:'first'}
 const data=JSON.stringify({version:1,purchases:[row]})
 expect(readBackup(data)).toEqual([row])
 expect((await openBook(await seal(data,'weekly-24'),'weekly-24')).purchases).toEqual([row])
 expect(()=>revise(row,{...p,round:1234})).toThrow()
 expect(()=>paper({payments:[{day:'2025-02-30',amount:0}]})).toThrow()
},15000)
for(const g of ['lotto','pension'] as const)it('pairs deterministic comparison streams '+g,()=>{
 const d=comparePicks(histories[g].draws.slice(-100),weights,weights)
 expect(d[0]).toEqual(d[1])
 expect(d[0]!.max).toBeLessThanOrEqual(30)
 expect(d[0]!.first).toHaveLength(5)
})
it('names purchase groups by week, then by month',()=>{
 expect(weekTitle('2026-12-21','2026-12-25')).toBe('이번 주')
 expect(weekTitle('2026-12-20','2026-12-25')).toBe('지난주')
 expect(weekTitle('2026-12-14','2026-12-25')).toBe('지난주')
 expect(weekTitle('2026-12-13','2026-12-25')).toBe('12월')
 expect(weekTitle('2026-12-31','2027-01-01')).toBe('이번 주')
 expect(weekTitle('2026-12-20','2027-01-01')).toBe('2026년 12월')
})
