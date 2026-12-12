import type { StoredLottery } from '../types/lottery'
import { histories } from './histories'
import { lottoResult, nextDraw, pensionResult, pensionTickets } from './results'

export function favoriteRounds(item: StoredLottery) {
  const time = Date.parse(item.createdAt)
  const draws = histories[item.type].draws
  const first = Number.isFinite(time) ? nextDraw(item.type,time).round : draws.length
  const tickets = item.type === 'pension' ? pensionTickets(item) : []
  return draws.slice(first-1).reverse().map(draw => {
    const ranks = 'numbers' in draw
      ? item.type === 'lotto' ? [lottoResult(item.numbers,draw).rank] : []
      : tickets.map(ticket => pensionResult(ticket,draw).rank)
    return { round:draw.round, date:draw.date, wins:ranks.filter(Boolean) }
  })
}
