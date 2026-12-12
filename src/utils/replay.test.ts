import {it,expect,describe} from 'vitest'
import {histories,reports,validateSnapshot} from './histories'
import {pastWins,replay,spending} from './replay'
import {sliceReport} from './ranges'
import {openBook,seal} from './vault'
import {strictFavorites} from '../composables/useLotteryStorage'
import type {Purchase} from './ledger'
import {corners,projection} from './photo'

const preset={name:'test',strategy:'gap' as const,period:100,weights:{ml:4,frequency:2,gap:2,fibonacci:0}}
const row:Purchase={game:'pension',round:345,code:'4408182',id:'d'.repeat(32),strategy:'random',cost:1000,date:'2026-12-01'}
describe('preset evaluation',()=>{
  for(const game of ['lotto','pension'] as const){
    const draws=histories[game].draws
    it(game+' uses identical replay streams for an identical strategy',()=>{
      const r=replay({draws,preset,start:101,end:120})
      const expected=sliceReport(reports[game],101,120).results.find(r=>r.id===preset.strategy)!
      expect(r.mean).toBe(expected.mean)
      expect(r.ranks).toEqual(expected.ranks)
      expect(r.count).toBe(100)
    })
    it(game+' excludes later draws and supports custom weights',()=>{
      const options={draws,preset:{...preset,strategy:'custom' as const,period:0},start:150,end:151}
      const result=replay(options)
      expect(result).toEqual(replay({...options,draws:draws.slice(0,151)}))
      expect(result.ranks.reduce((a,b)=>a+b,0)).toBe(10)
    })
    it(game+' rejects out of range rounds',()=>{
      for(const [start,end] of [[100,101],[120,110],[101,9999]] as const)
        expect(()=>replay({draws,preset,start,end})).toThrow()
    })
  }
  it('checks historic winning combinations and preserves pension leading zeros',()=>{
    expect(pastWins(histories.lotto.draws,'061216203241')).toContainEqual({round:1253,rank:1,date:'2026-12-05'})
    const one={round:1,date:'2026-12-01',group:1,number:'000001',bonus:'002012'}
    for(const [code,rank] of [['1000001',1],['2000001',2],['1002012',8]] as const)expect(pastWins([one],code)[0]?.rank).toBe(rank)
  })
  it('groups amounts by game and purchase date',()=>{
    const rows=[row,{...row,date:'2026-11-30',game:'lotto' as const,cost:3000}]
    expect(spending(rows,false)).toHaveLength(2)
    expect(spending(rows,true)).toEqual([{label:'2026',lotto:3000,pension:1000}])
  })
})
it('rejects offline copies that would roll back a bundled draw',()=>{
  for(const game of ['lotto','pension'] as const){
    const history=histories[game]
    const end=history.draws.length-1
    const snapshot={...histories,[game]:{...history,draws:history.draws.slice(0,end)},
      reports:{...reports,[game]:sliceReport(reports[game],101,end)}}
    expect(()=>validateSnapshot(snapshot)).toThrow()
  }
})
describe('integrated archive',()=>{
  const favorite={type:'pension',mode:'single',id:'sample',createdAt:'2026-12-01',ticket:{group:1,number:'000002'}}
  const data={version:1,purchases:[row],budgets:{'2026-12':3000},favorites:[favorite]}
  it('preserves purchases, limits and saved numbers in a single envelope',async()=>{
    const text=await seal(JSON.stringify(data),'test-pass')
    expect(text).not.toContain('000002')
    const restored=await openBook(text,'test-pass')
    expect(restored).toEqual({purchases:data.purchases,budgets:data.budgets,favorites:data.favorites})
  })
  it('rejects malformed and duplicate favorites rather than dropping them',()=>{
    for(const items of [null,[favorite,favorite],[{}],[{...favorite,ticket:null}],Array(201).fill(favorite)])expect(()=>strictFavorites(items)).toThrow()
  })
  it('does not replace favorites from legacy plaintext',async()=>{
    expect((await openBook(JSON.stringify(data),'')).favorites).toBeUndefined()
  })
})
describe('paper outline',()=>{
  it('finds a trapezoid and maps all four corners',()=>{
    const image=new Uint8Array(200*200)
    for(let y=15;y<185;y++)for(let x=45-Math.floor(y/10);x<150+Math.floor(y/10);x++)image[y*200+x]=240
    const quad=corners(image,200,200)!
    expect(quad).toHaveLength(4)
    const map=projection(quad)
    for(const [i,u,v] of [[0,0,0],[1,1,0],[2,1,1],[3,0,1]] as const){
      expect(map(u,v).x).toBeCloseTo(quad[i].x)
      expect(map(u,v).y).toBeCloseTo(quad[i].y)
    }
    expect(map(.5,.5).x).toBeCloseTo(97,0)
  })
  it('rejects flat and clipped images',()=>{
    const image=new Uint8Array(10000)
    expect(corners(image,100,100)).toBeNull()
    for(let y=20;y<75;y++)for(let x=0;x<80;x++)image[y*100+x]=255
    expect(corners(image,100,100)).toBeNull()
  })
})
