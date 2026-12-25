import { describe, expect, it } from 'vitest'
import { countdown, drawTime, drawWhen, lottoResult, nextDraw, pensionResult, pensionTickets } from './results'
import { histories } from './histories'

describe('official prize rules', () => {
  const lotto = { round: 1, date: '2002-12-07', numbers: [1, 2, 3, 4, 5, 6], bonus: 7 }
  it('separates second and third prizes without counting bonus as a main match', () => {
    expect(lottoResult([1, 2, 3, 4, 5, 7], lotto)).toEqual({ matches: 5, rank: 2, bonus: true })
    for (const [hits, rank] of [0, 0, 0, 5, 4, 3, 1].entries()) {
      const numbers = [...lotto.numbers.slice(0, hits), ...[8, 9, 10, 11, 12, 13].slice(hits)]
      expect(lottoResult(numbers, lotto).rank).toBe(rank)
    }
  })
  const actual = { round: 1, date: '2020-05-07', group: 3, number: '001122', bonus: '700022' }
  const grade = (number: string, group = 3) => pensionResult({ group, number }, actual)
  it('grades only the consecutive suffix, preserving zeroes and highest prize', () => {
    expect(grade('001121')).toMatchObject({ matches: 5, suffix: 0, rank: 0 })
    expect(grade('700022')).toMatchObject({ suffix: 2, rank: 8 })
    expect(grade('001122', 4).rank).toBe(2)
    for (let i = 1; i <= 5; i++) expect(grade('9'.repeat(6 - i) + actual.number.slice(-i)).rank).toBe(8 - i)
  })
  it('grades every group and every spread ticket separately', () => {
    const base = { id: 'a', type: 'pension', createdAt: '2020-05-01' } as const
    const set = pensionTickets({ ...base, mode: 'set', number: actual.number })
    expect(set.map(t => pensionResult(t, actual).rank)).toEqual([2, 2, 1, 2, 2])
    const tickets = set.map((t, i) => ({ ...t, number: '00112' + i }))
    expect(pensionTickets({ ...base, mode: 'spread', tickets }).map(t => pensionResult(t, actual).rank)).toEqual([0, 0, 1, 0, 0])
  })
})

describe('KST schedule', () => {
  it('matches every historical date and rolls forward at the scheduled time', () => {
    for (const game of ['lotto', 'pension'] as const) {
      const time = game === 'lotto' ? '20:35' : '19:05'
      for (const draw of histories[game].draws) {
        const ms = Date.parse(draw.date + 'T' + time + ':00+09:00')
        expect(nextDraw(game, ms - 1)).toEqual({ round: draw.round, time: ms })
        expect(nextDraw(game, ms).round).toBe(draw.round + 1)
      }
    }
    expect(countdown(86401000)).toBe('1일 00:00:01')
    expect(countdown(-1)).toBe('00:00:00')
  })
})

it('names the next draw day in Korean time', () => {
  const saturday = drawTime('lotto', 1256)
  const at = (text: string) => drawWhen(saturday, Date.parse(text))
  expect(new Date(saturday).toISOString()).toBe('2026-12-26T11:35:00.000Z')
  expect(at('2026-12-26T00:00:00+09:00')).toBe('오늘 저녁 8시 35분')
  expect(at('2026-12-25T23:59:59+09:00')).toBe('내일 저녁 8시 35분')
  expect(at('2026-12-24T23:59:59+09:00')).toBe('12월 26일 토요일 저녁 8시 35분')
  expect(drawWhen(drawTime('pension', 348), Date.parse('2026-12-31T08:00:00+09:00'))).toBe('오늘 저녁 7시 5분')
})
