import {expect,it} from 'vitest'
import {readOrders,pensionSet,isSet,official,unbought} from './dhPurchase'

const now=Date.parse('2026-12-20T00:00:00+09:00')
const lotto={구입일자:'20261217',복권명:'로또6/45',회차:'1255',구입매수:'1',
  numbers:[{slot:'A',mode:'반자동',numbers:[45,2,3,4,5,6]}]}
const pension={구입일자:'2026-12-16',복권명:'연금복권720+',회차:'제346회',구입매수:2,
  '선택번호/복권번호':'1조 000001\n2조 000001'}
const read=(...rows:unknown[])=>readOrders(JSON.stringify(rows),now)

it('keeps a six-digit string and requires all five distinct groups for a set',()=>{
  const all=pensionSet('000001')
  expect(all).toEqual(['1000001','2000001','3000001','4000001','5000001'])
  expect(isSet(all.reverse())).toBe(true)
  expect(isSet(all.slice(1))).toBe(false)
  expect(isSet([...all.slice(1),all[1]!])).toBe(false)
  expect(isSet([...all.slice(1),'5000002'])).toBe(false)
  for(const v of ['12345','0000000','1조 123456','12345x'])expect(()=>pensionSet(v)).toThrow()
})
it('uses only the public product landing pages',()=>{
  expect(official.lotto).toBe('https://www.dhlottery.co.kr/lt645/intro')
  expect(official.pension).toBe('https://www.dhlottery.co.kr/pt720/intro')
})
it('reads dhlottery-api output without exposing extraneous fields',()=>{
  expect(read({...lotto,barcode:'not-retained'},pension)).toEqual({orders:[
    {date:'2026-12-17',game:'lotto',round:1255,codes:['020304050645']},
    {date:'2026-12-16',game:'pension',round:346,codes:['1000001','2000001']}
  ],skipped:0})
})
it('rejects ambiguous pension numbers, incorrect quantities and unsupported products',()=>{
  const rows=['000001','1000001','1조 12345','1조 000001\n1조 000001','6조 000001'].map(s=>({...pension,'선택번호/복권번호':s}))
  expect(read(...rows,{...pension,구입매수:5},{...pension,복권명:'기타'})).toEqual({orders:[],skipped:7})
})
it('rejects invalid dates, future rounds and invalid games without dropping the valid order',()=>{
  const result=read(lotto,...['2026-02-29','2026-12-20','bad'].map(d=>({...lotto,구입일자:d})),
    {...lotto,회차:2000},{...lotto,구입매수:'2',numbers:[...lotto.numbers,...lotto.numbers]},
    {...lotto,numbers:[{slot:'C',numbers:[1,2,3,4,5,46]}]})
  expect(result.skipped).toBe(6)
  expect(result.orders).toHaveLength(1)
})
it('keeps the previous Thursday evening available for pension and rejects out-of-period dates',()=>{
  const ok={...pension,구입일자:'20261210','선택번호/복권번호':'1조 000001\n2조 000001\n'}
  expect(read(ok,{...ok,구입일자:'20261209'},{...lotto,구입일자:'20261212'}).skipped).toBe(2)
  expect(read({...lotto,구입일자:'20261213'}).orders).toHaveLength(1)
})
it('rejects excessive or malformed files',()=>{
  for(const v of ['{}','[]','a'.repeat(524289),'[',JSON.stringify(Array(101).fill(lotto))]){
    expect(()=>readOrders(v)).toThrow()
  }
})
it('keeps planned games of one round that are not in the ledger yet, one purchase per game',()=>{
  const plans={'lotto-9':['a','b','a','c'],'lotto-8':['d'],'pension-9':['a']}
  const bought=(game:'lotto'|'pension',round:number,...codes:string[])=>codes.map(code=>({game,round,code}))
  expect(unbought(plans,bought('lotto',9,'a','x'),'lotto',9)).toEqual(['b','a','c'])
  expect(unbought(plans,[...bought('lotto',8,'a'),...bought('pension',9,'b')],'lotto',9)).toEqual(['a','b','a','c'])
  expect(unbought(plans,bought('pension',9,'a','a'),'pension',9)).toEqual([])
  expect(unbought(plans,[],'pension',10)).toEqual([])
})
