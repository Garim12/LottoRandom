import { describe, expect, it } from 'vitest'
import { notificationTickets, latestPurchaseDay, assess, breakdown, dayKST, formatCode, parseCode, parseQR, readBackup, totals, type Purchase } from './ledger'
import { histories, reports, validateSnapshot } from './histories'

const entry: Purchase = { id: 'a'.repeat(32), date: '2026-12-05', round: 1253, code: '061216203241', cost: 1000, game: 'lotto', strategy: 'manual' }
const json = (rows: unknown[]) => JSON.stringify({ version: 1, purchases: rows })

describe('ticket entry', () => {
  it('distinguishes unavailable records from an empty book and mirrors only ticket details', () => {
    expect(notificationTickets([],true)).toBe('')
    expect(notificationTickets([],false)).toBe('[]')
    expect(JSON.parse(notificationTickets([entry],false))).toEqual([['lotto',1253,entry.code]])
  })
  it('decodes game boundaries, blank rows and numeric receipt tails without retaining the raw payload', () => {
    expect(parseQR('http://m.dhlottery.co.kr/qr.do?v=1253q061216203241m010203040506n000000000000123456')).toEqual({
      game: 'lotto', round: 1253, codes: ['061216203241', '010203040506'],
    })
    expect(parseQR('https://qr.dhlottery.co.kr/?v=pd1203454s008182')).toEqual({ game: 'pension', round: 345, codes: ['4008182'] })
  })
  it.each(['https://dhlottery.co.kr.example/?v=1253q061216203241', 'https://qr.dhlottery.co.kr/?v=1253n000000000000',
    'https://qr.dhlottery.co.kr/?v=pd1203456s008182', 'https://qr.dhlottery.co.kr/?v=1253q061216203241q001'])('rejects invalid QR %s', raw => {
    expect(() => parseQR(raw)).toThrow()
  })
  it('normalizes numbers and preserves leading zeros', () => {
    expect(parseCode('lotto', '41, 12 6 32 20 16')).toBe(entry.code)
    expect(formatCode('pension', parseCode('pension', '2조 000010'))).toBe('2조 000010')
    expect(() => parseCode('lotto', '1 01 2 3 4 5')).toThrow()
    expect(() => parseCode('lotto', '1 2 3 4 5 46')).toThrow()
    expect(dayKST(Date.parse('2026-11-30T15:00:00Z'))).toBe('2026-12-01')
  })
  it('validates the entire backup, stripping unrelated fields', () => {
    expect(readBackup(json([{ ...entry, qr: 'secret' }]))).toEqual([entry])
    expect(() => readBackup(json([entry, entry]))).toThrow()
    for (const change of [{ code: '000102030405' }, { strategy: 'bad' }, { cost: -10 }, { date: '2025-02-29' }, { game: 'other' }, { round: 0 }])
      expect(() => readBackup(json([entry, { ...entry, id: 'b'.repeat(32), ...change }]))).toThrow()
  })
  it('keeps past purchases readable after results arrive or the clock changes', () => {
    expect(latestPurchaseDay('lotto', 1254, '2026-12-13')).toBe('2026-12-12')
    expect(latestPurchaseDay('lotto', 1254, '2026-12-11')).toBe('2026-12-11')
    expect(latestPurchaseDay('pension', 346, '2026-12-19')).toBe('2026-12-17')
    const late = { ...entry, id: 'b'.repeat(32), date: '2026-12-06' }
    const future = { ...entry, id: 'c'.repeat(32), date: '2099-12-12' }
    expect(readBackup(json([late, future, entry]))).toEqual([late, future, entry])
    expect(latestPurchaseDay(late.game, late.round, '2026-12-20') < late.date).toBe(true)
  })
  it('calculates historical prize amounts and pending, not-yet-published rounds separately', () => {
    expect(assess(entry)).toMatchObject({ rank: 1, prize: 1681434985 })
    expect(assess({ ...entry, code: '061216182032' })).toMatchObject({ rank: 2, prize: 50380075 })
    expect(assess({ ...entry, round: 1, code: '102329333740' })).toMatchObject({ rank: 1, prize: null })
    const pension = { ...entry, game: 'pension' as const, round: 345 }
    for (const [code, prize] of [['4408182', 1680000000], ['1408182', 120000000], ['1682465', 120000000],
      ['1000182', 50000], ['1000082', 5000], ['1000002', 1000], ['1000000', 0]] as const)
      expect(assess({ ...pension, code }).prize).toBe(prize)
    const rows = [assess({ ...pension, code: '1000082' }), assess({ ...entry, round: 9999, date: '2026-11-27', strategy: 'ensemble' })]
    expect(totals(rows)).toEqual({ cost: 2000, prize: 5000, pending: 1, unknown: 0, wins: 1, count: 2, net: 3000 })
    expect(breakdown(rows, 'year')).toHaveLength(1)
    expect(breakdown(rows, 'month').map(s => s.label)).toEqual(['2026-12', '2026-11'])
    expect(breakdown(rows, 'strategy')).toHaveLength(2)
  })
  it('rejects inconsistent APK updates as a unit', () => {
    const snapshot = { ...histories, reports: { ...reports } }
    expect(validateSnapshot(snapshot).lotto.draws[0]!.round).toBe(1)
    for (const override of [{ end: 10 }, { results: [] }, { weights: { ml: 99 } }])
      expect(() => validateSnapshot({ ...snapshot, reports: { ...reports, lotto: { ...reports.lotto, ...override } } })).toThrow()
  })
})
