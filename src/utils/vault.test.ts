import { describe, expect, it } from 'vitest'
import { parseBook, openBook, seal, serialize } from './vault'

const purchases = [{ game: 'pension', id: '1'.repeat(32), cost: 1000, date: '2026-12-10', strategy: 'manual', round: 345, code: '4000100' }] as const
const old = JSON.stringify({ version: 1, purchases })
const book = parseBook(old)
const text = serialize({ ...book, budgets: { '2026-12': 5000 } })
describe('purchase backups', () => {
  it('preserves ids, leading zeros and defaults to no budget on v1', async () => {
    expect(await openBook(old,'')).toEqual({ purchases, budgets:{} })
  })
  it('validates budgets as part of the full file', () => {
    for (const budgets of [null, [], { '2026-00': 500 }, { '2026-13': 500 }, { '2026-01': -1 }, { '2026-01': 1.5 }])
      expect(() => parseBook(JSON.stringify({version:1, purchases, budgets}))).toThrow()
  })
  it('encrypts each export differently, rejects wrong passwords and altered data', async () => {
    const password = 'test-비밀번호'
    const data = await seal(text,password)
    expect(data).not.toContain('4000100')
    expect(await seal(text,password)).not.toEqual(data)
    expect(await openBook(data,password)).toEqual(parseBook(text))
    await expect(openBook(data,'incorrect')).rejects.toThrow()
    const altered = JSON.parse(data)
    altered.body = (altered.body[0] === 'A' ? 'B' : 'A') + altered.body.slice(1)
    await expect(openBook(JSON.stringify(altered),password)).rejects.toThrow()
    await expect(seal(text,'123')).rejects.toThrow()
  },15000)
})
