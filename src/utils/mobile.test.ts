import { it,expect } from 'vitest'
import { favoriteRounds } from './favorite'
import { monthlyReport, workbookRows, workbook } from './report'
import { paper } from './photo'
import { search, meters, type Shop } from './shops'
import { drawTime } from './results'
import type { Checked } from './ledger'
import { histories, reports, validateSnapshot } from './histories'

const ticket:Checked={game:'pension',id:'1',code:'3001234',round:345,strategy:'manual',cost:1000,date:'2026-01-01',rank:7,prize:1000}
it('compares the previous calendar month across years, excluding pending draws from rates',()=>{
  const result=monthlyReport([ticket,{...ticket,rank:null,prize:null},{...ticket,date:'2025-12-31'}],'2026-01')
  expect(result).toMatchObject({cost:2000,change:1000,winRate:100,resolved:1,pending:1,wins:1,recovery:100})
  expect(monthlyReport([ticket],'2026-01').change).toBeNull()
})
it('keeps zeroes and separates pending and unknown prizes in Excel',()=>{
  const rows=workbookRows([ticket,{...ticket,rank:null,prize:null},{...ticket,rank:8,prize:null}])
  expect(rows[0]?.[3]).toBe('3조 001234')
  expect(rows[1]?.slice(-3)).toEqual(['결과 대기',null,null])
  expect(rows[2]?.slice(-3)).toEqual(['보너스','금액 미확인',null])
})
it('produces a binary xlsx workbook',async()=>{
  const data=await (await workbook([ticket])).arrayBuffer()
  expect([...new Uint8Array(data,0,4)]).toEqual([80,75,3,4])
})
it('compares every lotto round after saving and never includes previous ones',()=>{
  const id='1',createdAt=new Date(drawTime('lotto',1251)).toISOString()
  const out=favoriteRounds({id,type:'lotto',createdAt,numbers:[6,12,16,20,32,41]})
  expect(out.at(-1)?.round).toBe(1252)
  expect(out.find(r=>r.round===1253)?.wins).toEqual([1])
  expect(out.length).toBe(histories.lotto.draws.length-1251)
  expect(favoriteRounds({id,type:'lotto',createdAt:'2099-01-01',numbers:[1,2,3,4,5,6]})).toEqual([])
})
it('evaluates all pension groups and bonus combinations',()=>{
  const createdAt=new Date(drawTime('pension',344)).toISOString()
  const item={id:'1',type:'pension' as const,mode:'set' as const,createdAt}
  expect(favoriteRounds({...item,number:'408182'}).at(-1)?.wins).toEqual([2,2,2,1,2])
  expect(favoriteRounds({...item,number:'682465'}).at(-1)?.wins).toEqual([8,8,8,8,8])
})
it('estimates the paper rotation and ignores blank shots',()=>{
  const image = new Uint8Array(100*160)
  expect(paper(image,100,160)).toBeNull()
  for(let y=20;y<140;y++) {
    const start=100*y+12+Math.floor(y/10)
    image.fill(230,start,start+60)
  }
  const crop=paper(image,100,160)!
  expect(crop.angle).toBeCloseTo(0.1,2)
  expect(crop.width).toBeCloseTo(63,0)
  expect(crop.x).toBeCloseTo(49,0)
})
it('filters by game and all terms then sorts by straight-line distance',()=>{
  const shops:Shop[]=[['CU','서울 종로',37.02,127,1],['동행','서울',37.01,127,2],['CU 2','서울',37,127,3]]
  expect(search(shops,'lotto','서울 cu',[37,127]).map(s=>s.name)).toEqual(['CU 2','CU'])
  expect(search(shops,'pension','종로',[37,127])).toEqual([])
  expect(meters([37,127],[37.01,127])).toBe(1112)
})

it('uses a province prefix instead of incidental store or street matches',()=>{
  const shops:Shop[]=[['부산방향','경기 안성시',37,127,3],['동행','부산 중구',35.1,129,3],['B','광주 동구',35,127,3]]
  expect(search(shops,'pension','부산',[37,127]).map(s=>s.name)).toEqual(['동행'])
  expect(search(shops,'lotto','부산광역시 중구',[37,127])).toHaveLength(1)
  expect(search(shops,'lotto','광주',[37,127])).toHaveLength(1)
  expect(search(shops,'lotto','전남',[37,127])).toHaveLength(0)
})

it('rejects older timestamps and shorter draw histories on refresh',()=>{
  const lotto=histories.lotto,pension=histories.pension
  const snapshot={lotto,pension,reports}
  expect(()=>validateSnapshot(snapshot)).not.toThrow()
  expect(()=>validateSnapshot({...snapshot,lotto:{...lotto,retrievedAt:'2020-01-01'}})).toThrow()
  // Match report dimensions to the older snapshot so only the round guard rejects it.
  const prior = structuredClone(reports.pension)
  prior.end--
  prior.rounds--
  for (const result of prior.results) {
    result.trend=result.trend.slice(0,Math.ceil(prior.rounds/25))
    result.ranks[0]=result.ranks[0]!-prior.samples
  }
  expect(()=>validateSnapshot({...snapshot,reports:{...reports,pension:prior},
    pension:{...pension,draws:pension.draws.slice(0,-1)}})).toThrow()
})

it('recognizes full and combined province spellings',()=>{
  const shops:Shop[]=[['A','전남 여수시',34,127,3],['B','광주 동구',35,127,3],['C','경북 경주시',36,129,1]]
  expect(search(shops,'lotto','전라남도 여수',[35,127]).map(s=>s.name)).toEqual(['A'])
  expect(search(shops,'pension','전남광주',[35,127])).toHaveLength(2)
  expect(search(shops,'lotto','경상북도',[35,127]).map(s=>s.name)).toEqual(['C'])
})
