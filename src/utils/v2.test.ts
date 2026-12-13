import {it,expect} from 'vitest'
import {histories,reports} from './histories'
import {holdout,sliceReport} from './ranges'
import {combine,diverse,overlap,validMix} from './mix'
import {readPresets} from './personal'
import {replay} from './replay'
import {pagePdf} from './pdf'
import {monthlyReport} from './report'
import {assess} from './ledger'

const preset={strategy:'custom' as const,period:100,name:'결합',mix:{ml:4,random:1,gap:3},weights:{ml:4,frequency:2,gap:2,fibonacci:0}}
for(const game of ['lotto','pension'] as const){
  it(game+' scores all alternatives on a disjoint later third',()=>{
    const source=sliceReport(reports[game],111,260)
    const result=holdout(source)!
    expect(result.cut).toBe(210)
    expect(result.scores).toHaveLength(14)
    const test=sliceReport(reports[game],211,260)
    for(const row of result.scores)expect(row.late).toBe(test.results.find(t=>t.id===row.id)!.delta)
    expect(holdout(sliceReport(source,111,259))).toBeNull()
  })
  it(game+' replays a saved mix with no future draws',()=>{
    const draws=histories[game].draws
    const options={draws,preset,start:101,end:106}
    expect(replay(options)).toEqual(replay({...options,draws:draws.slice(0,106)}))
    expect(replay(options).count).toBe(30)
  })
}
it('normalizes each strategy separately',()=>{
  expect(combine({random:1,ml:3},2,k=>k==='ml'?[10,30]:undefined)).toEqual([1.25,2.75])
  expect(readPresets([preset,{...preset,mix:{random:0}},{...preset,mix:{ml:1,wrong:5}}])).toEqual([preset])
  expect(validMix({ml:1.5})).toBe(false)
  expect(()=>combine({},2,()=>undefined)).toThrow()
})
it('minimizes common values and retains a good set after a failed retry',()=>{
  const a=['010203040506','010203040507'],b=['010203040506','101112131415']
  const list=[a,b]
  expect(diverse(()=>list.shift()!,v=>v,'lotto',true)).toEqual(b)
  let n=0
  expect(diverse(()=>{if(n++)throw Error();return a},v=>v,'lotto',true)).toEqual(a)
  expect(overlap('pension',['1000000','2111111'])).toBe(0)
  expect(overlap('pension',['1000000','2000000'])).toBeGreaterThan(0)
})
it('compares the preceding calendar year and month separately',()=>{
  const row=assess({game:'lotto',round:1253,code:'061216203241',cost:1000,strategy:'manual',date:'2026-01-02',id:'a'.repeat(32)})
  const rows=[row,{...row,date:'2025-12-01',cost:500},{...row,date:'2026-06-01'}]
  expect(monthlyReport(rows,'2026')).toMatchObject({cost:2000,change:1500,count:2})
  expect(monthlyReport(rows,'2026-01').change).toBe(500)
})
it('writes PDF byte references even with binary content',async()=>{
  const blob=pagePdf(new Uint8Array([255,216,0,255,217]),1,1)
  const data=new TextDecoder('latin1').decode(await blob.arrayBuffer())
  expect(data.indexOf('xref')).toEqual(Number(data.split('startxref\n')[1]!.split('\n')[0]))
  const offsets=[...data.matchAll(/(\d{10}) 00000 n/g)]
  expect(offsets.length).toBe(5)
  offsets.forEach(([_,n],i)=>expect(data.slice(Number(n))).toMatch(new RegExp('^'+(i+1)+' 0 obj')))
})
