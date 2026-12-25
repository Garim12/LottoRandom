import { describe,expect,it } from 'vitest'
import { reports,histories,validateSnapshot } from './histories'
import { backtest } from './backtest'
import { sliceReport, validReplay } from './ranges'
import { generateLottoGames,regenerateLottoGame } from './lotto'
import { generatePensionNumber,generatePensionSet,generatePensionSpread,regenerateGroup } from './pension'
import { batchCodes,checklist,diversity,findPurchases,homeSettings,occurrences,panels,revise } from './studio'
import type { Purchase } from './ledger'
import type { StoredLottery } from '../types/lottery'

const p:Purchase={id:'a'.repeat(32),game:'lotto',round:1253,date:'2026-12-05',code:'061216203241',strategy:'custom',cost:1000}
describe('custom strategies and charts',()=>{
  for(const game of ['lotto','pension'] as const) {
    it(game+' reproduces selected draws without re-training on later data',()=>{
      const actual=sliceReport(reports[game],101,153)
      const expected=backtest(histories[game].draws.slice(0,153))
      expect(actual.results).toEqual(expected.results)
    })
    it(game+' partitions partial intervals and a single draw',()=>{
      const source=reports[game]
      const a=sliceReport(source,101,source.end-1)
      const b=sliceReport(source,source.end,source.end)
      b.results.forEach((row,i)=>{
        expect(row.ranks.reduce((x,y)=>x+y,0)).toBe(5)
        expect(row.significant).toBe(false)
        expect(row.margin).toBe(0)
        expect(row.ranks.map((v,j)=>v+a.results[i]!.ranks[j]!)).toEqual(source.results[i]!.ranks)
      })
    })
    it(game+' rejects invalid intervals',()=>{
      for(const [a,b] of [[100,150],[105,104],[101.1,122],[101,9999]] as const)
        expect(()=>sliceReport(reports[game],a,b)).toThrow()
    })
  }
  it('keeps aggregate reports from legacy APK caches',()=>{
    const snapshot=JSON.parse(JSON.stringify({...histories,reports}))
    for(const game of ['lotto','pension']) for(const row of snapshot.reports[game].results) delete row.replay
    expect(validateSnapshot(snapshot).lotto.draws.length).toBe(histories.lotto.draws.length)
  })
  it('rejects incomplete or malformed replay records',()=>{
    expect(validReplay('u00000',1,true)).toBe(true)
    expect(validReplay('v00000',1,true)).toBe(false)
    expect(validReplay('000008',1,true)).toBe(false)
    expect(validReplay('000008',1,false)).toBe(true)
    const snapshot=JSON.parse(JSON.stringify({...histories,reports}))
    delete snapshot.reports.pension.results[0].replay
    expect(()=>validateSnapshot(snapshot)).toThrow()
  })
  it('excludes the bonus, counts gaps in draws and handles zero',()=>{
    const rows=occurrences(histories.lotto.draws.slice(0,5),0)
    expect(rows.reduce((sum,r)=>sum+r.count,0)).toBe(30)
    const one=histories.lotto.draws[0]!
    const stats=occurrences([one],0)
    expect(stats[one.bonus-1]?.gap).toBe(1)
    expect(stats[one.numbers[0]!-1]?.gap).toBe(0)
    const d={...histories.pension.draws[0]!,number:'000123',group:3}
    expect(occurrences([d],0)[0]?.count).toBe(1)
    expect(occurrences([d],6)[2]?.count).toBe(1)
  })
})
describe('saved numbers and purchases',()=>{
  it('only checks the requested round and expands a saved set once',()=>{
    const favorite:StoredLottery={id:'a',type:'pension',createdAt:'',mode:'set',number:'004567'}
    const row={...p,game:'pension',round:345,code:'2004567'} as Purchase
    const list=checklist([favorite,favorite],[row],'pension',345)
    expect(list).toHaveLength(5)
    expect(list.filter(v=>v.done)).toEqual([{code:'2004567',done:true}])
    expect(checklist([favorite],[row],'pension',346).some(v=>v.done)).toBe(false)
  })
  it('finds all five remaining games despite five fixed numbers',()=>{
    const selection={fixed:[1,2,3,4,5],excluded:[]}
    const known=Array.from({length:35},(_,i)=>[...selection.fixed,i+6])
    const games=generateLottoGames(5,selection,false,undefined,undefined,min=>min,known)
    expect(games.map(g=>g[5]).sort()).toEqual([41,42,43,44,45])
    expect(regenerateLottoGame(games,0,selection,true,undefined,undefined,known)).toEqual(games[0])
    expect(()=>generateLottoGames(5,selection,true,undefined,undefined,undefined,[...known,games[0]!])).toThrow('중복 제외')
  })
  it('selects the only remaining group and reports exhausted choices',()=>{
    const blockedCodes=new Set([1,2,3,4].map(g=>String(g)+'000000'))
    const options={fixedDigits:[0,0,0,0,0,0],blockedCodes}
    const remaining={group:5,number:'000000'}
    expect(generatePensionNumber(options)).toEqual(remaining)
    expect(regenerateGroup({...remaining,group:4},options)).toEqual(remaining)
    expect(()=>regenerateGroup(remaining,options)).toThrow('남은 조')
    expect(()=>generatePensionSet(options)).toThrow()
    const spread=generatePensionSpread({...options,fixedDigits:[0,0,0,0,0,null]})
    expect(spread.every(t=>!blockedCodes.has(String(t.group)+t.number))).toBe(true)
  })
  it('counts matching positions and distinct combinations',()=>{
    expect(diversity('lotto',[p.code,'010203040506'])).toMatchObject({max:1,distinct:11,unique:2})
    expect(diversity('lotto',['010203040506']).ends).toBe(6)
    expect(diversity('pension',['1000042','2000042'])).toMatchObject({max:6,ends:1,unique:2})
  })
  it('finds records by round, date, code and strategy',()=>{
    for(const q of ['1253회','2026-12','06 12 16','AI 커스텀'])expect(findPurchases([p],q)).toHaveLength(1)
    expect(findPurchases([p],'not present')).toHaveLength(0)
  })
  it('retains claim metadata only for the same ticket',()=>{
    const old={...p,claimed:true,claimBy:'2027-12-07'}
    expect(revise(old,{...p,id:'x',cost:2000})).toEqual({...old,cost:2000})
    expect(revise(old,{...p,round:1252})).toEqual({...p,round:1252})
  })
  it('validates batch numbers, including leading zeros',()=>{
    expect(batchCodes('pension','1조 001234\n2조 001234')).toEqual(['1001234','2001234'])
    expect(()=>batchCodes('lotto','')).toThrow()
    expect(()=>batchCodes('lotto',Array(6).fill(p.code).join('\n'))).toThrow()
  })
  it('keeps every panel reachable and deduplicates stale settings',()=>{
    const a=homeSettings({order:['calendar','calendar','bad'],hidden:panels})
    expect(a.order[0]).toBe('calendar')
    expect(a.hidden).toEqual(panels)
    expect(a.order).toHaveLength(panels.length)
    expect(homeSettings(null).order).toEqual(panels)
  })
  it('shows three cards until the user arranges the home screen',()=>{
    const fresh=homeSettings(null)
    expect(fresh.order.filter(k=>!fresh.hidden.includes(k))).toEqual(['actions','draws','mine'])
    const mine=homeSettings({order:['tax','draws','actions','mine','desk','check','rounds','stores','calendar'],hidden:['stores']})
    expect(mine.order.slice(0,3)).toEqual(['tax','draws','actions'])
    expect(mine.hidden).toEqual(['stores','week'])
    expect(homeSettings({...mine,hidden:[]}).hidden).toEqual([])
  })
})
