import {it,expect,describe} from 'vitest'
import {histories,reports} from './histories'
import {grade,register,repeated,validTrials,windows} from './trial'
import {drawTime} from './results'
import {tokens,alignTokens} from './receipt'
import {mergeRows,mergePresets,mergeSaved,conflicts} from './merge'
import {trace,diagnose,ratio} from './generation'
import {readPresets,editMany} from './personal'
import {validateExtras,restoreSettings} from './portable'
import {vi} from 'vitest'
import type {Purchase} from './ledger'

describe('사전 평가',()=>{
  for(const game of ['lotto','pension'] as const){
    it(game+' 추첨 전 한 번만 등록하고 발표 이후 15개 전략을 채점한다',()=>{
      const draws=histories[game].draws
      const past=draws.slice(0,100) as typeof draws
      const time=drawTime(game,101)
      const weights=reports[game].weights
      expect(register([],game,past,weights,'test',time)).toEqual([])
      expect(register([],game,past,weights,'test',drawTime(game,100)-1)).toEqual([])
      const rows=register([],game,past,weights,'test',time-500)
      expect(validTrials(rows)).toHaveLength(1)
      expect(validTrials([...rows,...rows])).toHaveLength(1)
      expect(validTrials([{...rows[0],created:time},{...rows[0],codes:{}},{...rows[0],weights:null}])).toEqual([])
      expect(register(rows,game,past,weights,'new',time-100)).toBe(rows)
      expect(grade(rows,past).every(r=>r.count===0)).toBe(true)
      const results=grade(rows,draws)
      expect(results).toHaveLength(15)
      for(const r of results){
        expect(r.count).toBe(5)
        expect(r.ranks[0]!+r.wins).toBe(5)
        expect(r.mean).toBeGreaterThanOrEqual(0)
      }
    })
    it(game+' 200번 반복 범위가 이론 평균을 포함한다',()=>{
      const r=repeated(game,100,203)
      const mu=game==='lotto'?36/45:0.6
      expect(r.low).toBeLessThan(mu)
      expect(r.high).toBeGreaterThan(mu)
    })
  }
  it('학습 구간과 미래 구간을 분리한다',()=>{
    const a=Array(100).fill(5).concat(Array(25).fill(0))
    expect(windows(a,Array(125).fill(5),101)).toEqual([{from:201,to:225,prior:0,delta:-1}])
    expect(windows(a.slice(1),a,101)).toEqual([])
  })
})
const weights={ml:4,frequency:2,gap:2,fibonacci:0}
const preset={name:'A',strategy:'custom' as const,period:100,weights}
const p:Purchase={id:'1'.repeat(32),date:'2026-12-05',game:'lotto',round:1253,cost:1000,code:'061216203241',strategy:'custom',trace:'A v1'}
it('이전 버전의 설정만 적용하고 생성 기준을 남긴다',()=>{
  const current={...preset,previous:[preset],version:2}
  expect(readPresets([current])).toHaveLength(1)
  expect(readPresets([{...current,previous:[current]}])).toHaveLength(0)
  expect(ratio(weights)).toContain('학습 50.0%')
  expect(trace(preset,current,1253,'1',[2],'')).toContain('A v2')
  expect(trace({...preset,period:300},current,1253,'',[],'')).toContain('직접 설정')
  expect(editMany([p],new Set([p.id]),{strategy:'manual'})[0]?.trace).toBeUndefined()
})
it('고정·제외와 홀짝, 연속, 구간, 최대 반복 충돌을 안내한다',()=>{
  const base={sumMin:1,sumMax:2,oddCount:0,minRanges:4}
  const notes=diagnose([1,2,3,4,5,6],[1],{...base,maxConsecutive:2},false,false,false,3)
  for(const s of ['제외','홀수','연속','합계','구간','조합'])expect(notes.join()).toContain(s)
  expect(diagnose([0,0],[],{...base,maxRepeat:1},true,true,true).join()).toContain('같은 숫자')
  expect(diagnose([],[],undefined,false)).toEqual([])
})
it('OCR 두 자리 비교, 연금 조와 앞자리 0 보존',()=>{
  expect(alignTokens('lotto',tokens('lotto','3 13 20 25 30 40'),tokens('lotto','3 20 25 30 31 40'))).toEqual(['03','31','20','25','30','40'])
  expect(alignTokens('pension',['3','0','1'],['3','1','0'])).toEqual(['3','1','0'])
  expect(tokens('pension','2조 001234').join('')).toBe('2001234')
  expect(tokens('lotto','1 2 3 4 5 6')).toEqual(['01','02','03','04','05','06'])
  expect(tokens('lotto','1 1 3 4 5 6')).toEqual([])
})
it('동일 구매의 충돌을 선택하고 다른 ID는 보존한다',()=>{
  const incoming=[{...p,cost:2000},{...p,id:'2'.repeat(32)}]
  expect(conflicts([p],incoming)).toHaveLength(1)
  expect(mergeRows([p],incoming,new Map()).map(p=>p.cost)).toEqual([1000,1000])
  expect(mergeRows([p],incoming,new Map([[p.id,'incoming']]))[0]?.cost).toBe(2000)
  const all=mergeRows([p],incoming,new Map([[p.id,'both']]))
  expect(new Set(all.map(r=>r.id)).size).toBe(3)
  expect(mergeRows([p],[p],new Map())).toEqual([p])
})
it('5천 장 상한을 넘기면 원본을 유지한다',()=>{
  const local=Array.from({length:5000},(_,i)=>({...p,id:i.toString(16).padStart(32,'0')}))
  expect(()=>mergeRows(local,[p],new Map())).toThrow('5,000')
  expect(local.length).toBe(5000)
})
it('같은 이름과 즐겨찾기 중복을 건너뛴다',()=>{
  expect(mergePresets(JSON.stringify([preset]),JSON.stringify([{...preset,period:300}]))).toBe(JSON.stringify([preset]))
  const f={type:'lotto' as const,createdAt:'2026-10-01',id:'one',numbers:[1,2,3,4,5,6]}
  expect(mergeSaved([f],[{...f,id:'two'}])).toEqual([f])
  expect(mergeSaved([f],[{...f,id:'two'}],true)).toHaveLength(2)
})
it('구버전 설정을 읽고 쓰기 실패 시 되돌린다',()=>{
  const settings=Object.fromEntries(['theme','home:v1','home-color','auto:lotto','auto:pension','budget-alerts','shops:v1','presets:lotto','presets:pension'].map(k=>[k,null]))
  const prior=validateExtras({settings,history:[]}).settings
  expect(prior.simple).toBeNull()
  const map=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v),removeItem:(k:string)=>map.delete(k)})
  try{
    expect(()=>restoreSettings(prior,{...prior,large:'true',simple:'true'},()=>{throw Error('full')})).toThrow('full')
    expect(map.size).toBe(0)
  }finally{vi.unstubAllGlobals()}
})
