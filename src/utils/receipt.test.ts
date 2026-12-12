import { it, expect } from 'vitest'
import { personalStats, receipt, storeMap } from './receipt'
import type { Checked } from './ledger'

it('parses printed lottery rows even if the leading B is read as 8', () => {
  expect(receipt('제 1253 회\n발행 2026-12-01\nA 자동 06 12 16 20 32 41\n8 수 동 01 02 03 04 05 06'))
    .toEqual({ game: 'lotto', round: 1253, date: '2026-12-01', codes:['061216203241','010203040506'] })
})
it('preserves pension zeroes and does not infer a missing date', () => {
  expect(receipt('제345회\n2 조 0 0 3 1 2 3')).toEqual({game:'pension',round:345,date:'',codes:['2003123']})
})
it('rejects ambiguous receipts and duplicate numbers', () => {
  for (const text of ['01 01 02 03 04 05','1조 123456\n01 02 03 04 05 06','01 02 03 04 05 06\n'.repeat(6),'000001 123456']) {
    expect(() => receipt(text)).toThrow()
  }
})
it('uses resolved purchases only for personal recovery rate and wins', () => {
  const base: Checked = { id:'abc', game:'lotto', date:'2026-12-05', strategy:'manual', code:'061216203241', round:1253, rank:5, cost:1000, prize:5000 }
  const stats = personalStats([base,{...base,rank:null,prize:null},{...base,date:'2026-10-01',rank:0,prize:0}])
  expect(stats).toMatchObject({ winRate:50, recovery:250, resolved:2, ranks:[{rank:5,count:1}] })
  expect(stats.trend.map(s => s.month)).toEqual(['2026-10','2026-12'])
  expect(personalStats([{ ...base, prize:null }]).recovery).toBeNull()
  expect(personalStats([]).winRate).toBeNull()
})
it('routes location to the official map and encodes a district as a single query', () => {
  expect(storeMap(' ','lotto')).toBe('https://www.dhlottery.co.kr/prchsplcsrch/home')
  const url = new URL(storeMap('서울역&x=1','pension'))
  expect(url.host).toBe('www.google.com')
  expect(url.searchParams.get('query')).toBe('서울역&x=1 연금복권 판매점')
  expect(url.searchParams.has('x')).toBe(false)
})
