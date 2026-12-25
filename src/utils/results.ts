import type { PensionTicket, StoredLottery, LotteryTab } from '../types/lottery'
import type { LottoDraw } from './lottoHistory'
import type { PensionDraw } from './pensionHistory'

export function lottoResult(numbers: readonly number[], draw: LottoDraw) {
  const matches = numbers.filter(n => draw.numbers.includes(n)).length
  const bonus = numbers.includes(draw.bonus)
  const rank = matches === 6 ? 1 : matches === 5 ? (bonus ? 2 : 3) : matches >= 3 ? 8 - matches : 0
  return { matches, bonus, rank }
}

export function pensionResult(ticket: PensionTicket, draw: PensionDraw) {
  const matches = [...ticket.number].filter((digit, i) => digit === draw.number[i]).length
  let suffix = 0
  while (suffix < 6 && ticket.number[5 - suffix] === draw.number[5 - suffix]) suffix++
  const group = ticket.group === draw.group
  // Index 8 is the separate bonus prize. Only the highest prize counts per ticket.
  const rank = suffix === 6 ? (group ? 1 : 2) : ticket.number === draw.bonus ? 8 : suffix ? 8 - suffix : 0
  return { matches, group, suffix, rank }
}

export function pensionTickets(item: Extract<StoredLottery, {type: 'pension'}>): PensionTicket[] {
  if (item.mode === 'single') return [item.ticket]
  if (item.mode === 'spread') return item.tickets
  return [1, 2, 3, 4, 5].map(group => ({ group, number: item.number }))
}

const week = 7 * 86400000
// Weekly Korean broadcast times, anchored to the first draw. Actual broadcasts may shift.
const first = {
  lotto: Date.parse('2002-12-07T20:35:00+09:00'),
  pension: Date.parse('2020-05-07T19:05:00+09:00'),
}
export function drawTime(game: LotteryTab, round: number) {
  return first[game] + (round - 1) * week
}
export function nextDraw(game: LotteryTab, now: number) {
  const round = Math.max(1, Math.floor((now - first[game]) / week) + 2)
  return { round, time: drawTime(game, round) }
}

export function drawWhen(time: number, now: number) {
  const kst = 9 * 3600000
  const days = Math.floor((time + kst) / 86400000) - Math.floor((now + kst) / 86400000)
  const at = new Date(time + kst)
  const day = days === 0 ? '오늘' : days === 1 ? '내일' : `${at.getUTCMonth() + 1}월 ${at.getUTCDate()}일 ${'일월화수목금토'[at.getUTCDay()]}요일`
  return `${day} 저녁 ${at.getUTCHours() - 12}시 ${at.getUTCMinutes()}분`
}

export function countdown(ms: number) {
  const sec = Math.max(0, Math.ceil(ms / 1000))
  const clock = [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60]
  return (sec >= 86400 ? Math.floor(sec / 86400) + '일 ' : '') + clock.map(n => String(n).padStart(2, '0')).join(':')
}
