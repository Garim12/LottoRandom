import {expect,it,describe} from 'vitest'
import {keepDiagnostics,histories,reports,validateSnapshot} from './histories'
import {historical,prospect,diagnoseScores,checkLab} from './diagnosis'
import {paired,holm,distance} from './evidence'
import {register} from './trial'
import {drawTime} from './results'
import {latinBatch} from './coverage'
import {stream,backtest} from './backtest'
import {tune} from './calibration'
import {DEFAULT_STRATEGY_WEIGHTS as basic} from './lottoStrategies'

it('상관계수가 가장 높은 전략의 거리가 멀어도 두 기준을 만족하는 다른 전략을 찾는다',()=>{
  const rows=historical('lotto',reports.lotto).slice(0,3)
  rows[0]!.counts=[10,20,30,40]
  rows[1]!.counts=[1,17,33,49]
  rows[2]!.counts=[11,19,31,39]
  const result=diagnoseScores(rows)
  expect(result[0]!.similar).toBe(true)
  expect(result[0]!.nearest.tv).toBeCloseTo(.02)
})

it('모든 조와 자리별 5개 숫자가 각각 달라요',()=>{
  for(let i=0;i<100;i++){
    const set=latinBatch(stream(i))
    expect(new Set(set.map(t=>t.group)).size).toBe(5)
    for(let j=0;j<6;j++)expect(new Set(set.map(t=>t.number[j])).size).toBe(5)
    expect(set.every(t=>/^[0-9]{6}$/.test(t.number))).toBe(true)
  }
})
it('Holm 보정의 순서와 단조성, 경계 조건',()=>{
  expect(holm([.05,.01,.03,.9])).toEqual([.1,.04,.09,.9])
  expect(holm([.7,.8])).toEqual([1,1])
  expect(paired(Array(500).fill(.1)).ready).toBe(false)
  expect(paired([1,2,3]).ready).toBe(false)
  const pairs=Array.from({length:100},(_,i)=>i%2?1:-1)
  expect(paired(pairs).p).toBeCloseTo(1)
  expect(paired(pairs.map(x=>x+.2)).p).toBeCloseTo(.0466,3)
  expect(paired(pairs.map(x=>x+.2)).margin).toBeCloseTo(2.915/Math.sqrt(99))
})
it('숫자 분포 비교 시 균등 분포를 중복으로 단정하지 않는다',()=>{
  expect(distance([1,1],[1,1])).toEqual({rho:0,tv:0})
  expect(distance([1,2,3],[3,6,9]).rho).toBeCloseTo(1)
  expect(distance([0,5],[5,0]).tv).toBe(1)
})
it('비율 조정은 100회 이후 10회 단위로 한 칸씩 이동한다',()=>{
  const options=[basic,{ml:2,frequency:5,gap:1,fibonacci:0}]
  const scores=Array.from({length:100},()=>[1,2])
  expect(tune(scores.slice(1),basic,options)).toBeUndefined()
  expect(tune([...scores,[1,2]],basic,options)).toBeUndefined()
  const step=tune(scores,basic,options)!
  expect(step.weights).toEqual({ml:3,frequency:3,gap:2,fibonacci:0})
  expect(tune(scores.map(()=>[0,0]),step.weights,options)?.weights).toEqual(basic)
  expect(tune(scores.map((r,i)=>i<50?[5,0]:r),basic,options)).toBeUndefined()
})
describe('두 복권 호환성',()=>{
  for(const game of ['lotto','pension'] as const){
    const report=reports[game]
    it(game+' 전체 회차 집계와 버전별 사전 평가의 일치',()=>{
      expect(checkLab(report,game)).toBe(true)
      const past=historical(game,report)
      const rows=diagnoseScores(past)
      expect(rows).toHaveLength(15)
      rows.forEach((r,i)=>{
        expect(r.ranks).toEqual(report.results[i]!.ranks)
        expect(r.size).toBe(report.rounds*5)
        expect(r.positions).toBeCloseTo(report.results[i]!.mean)
        expect(r.coverage).toBeLessThanOrEqual(30)
        if(game==='pension')expect(r.ends.reduce((a,b)=>a+b,0)/r.size).toBeCloseTo(r.mean)
      })
      const draws=histories[game].draws
      const trial=register([],game,draws.slice(0,100),basic,'fixture',drawTime(game,101)-1000)
      expect(prospect(game,trial,draws.slice(0,100))).toEqual([])
      const one=prospect(game,trial,draws)
      expect(one.map(r=>r.scores[0])).toEqual(past.map(r=>r.scores[0]))
      expect(diagnoseScores(one)[1]!.status).toBe('자료 수집 중')
    })
    it(game+' 위변조된 상세 자료를 거부하고 구버전도 읽는다',()=>{
      const bad=structuredClone(report)
      bad.lab.rows[0]!.counts[0]=-1
      expect(checkLab(bad,game)).toBe(false)
      expect(()=>validateSnapshot({...histories,reports:{...reports,[game]:bad}})).toThrow()
      const old={...report,lab:undefined}
      expect(()=>validateSnapshot({...histories,reports:{...reports,[game]:old}})).not.toThrow()
      expect(historical(game,old)).toEqual([])
      const legacy=old as unknown as typeof report
      const draws=histories[game].draws
      expect(keepDiagnostics(game,legacy,draws)).toBe(report)
      expect(keepDiagnostics(game,{...legacy,end:legacy.end+1},draws).lab).toBeUndefined()
      const edited=structuredClone(draws)
      const last=edited.at(-1)!
      if('number' in last)last.number=last.number==='999999'?'000000':'999999'
      else last.bonus+=1
      expect(keepDiagnostics(game,legacy,edited)).toBe(legacy)
    })
  }
})
it('끝자리 0개와 3개를 구분하고 조와 보너스를 따로 집계한다',()=>{
  const draws=histories.pension.draws.slice(0,101)
  const list=register([],'pension',draws.slice(0,100),basic,'fixture',drawTime('pension',101)-1)
  draws[100]={...draws[100]!,group:4,number:'408182',bonus:'000000'}
  list[0]!.codes.random=['4408189','2999182','1000000','4408182','2408182']
  const r=prospect('pension',list,draws)[0]!
  expect(r.ends).toBe('03066')
  expect(r.groups).toBe(2)
  expect(r.scores).toEqual([3])
  expect(r.ranks[8]).toBe(1)
})
it('평가 종료 이후의 데이터로 이전 가중치 이력을 바꾸지 않는다',()=>{
  const past=histories.pension.draws.slice(0,215)
  const first=backtest(past)
  const changed=backtest(past.map(d=>d.round>210?{...d,number:'999999'}:d))
  expect(first.lab.changes).toEqual(changed.lab.changes)
  expect(first.lab.rows.map(r=>r.ends.slice(0,550))).toEqual(changed.lab.rows.map(r=>r.ends.slice(0,550)))
})
