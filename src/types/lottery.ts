export type LotteryTab = 'lotto' | 'pension'
export type GameCount = 1 | 3 | 5

export interface LottoSelection {
  fixed: number[]
  excluded: number[]
}

export interface LottoFilters {
  sumMin: number
  sumMax: number
  oddCount: number | null
  maxConsecutive: number
  minRanges: number
}

export interface LottoRules {
  weights?: readonly number[]
  quotas?: { numbers: number[]; count: number }[]
}

export interface PensionTicket {
  group: number
  number: string
}

export interface PensionFilters {
  sumMin: number
  sumMax: number
  oddCount: number | null
  maxRepeat: number
  minRanges: number
}

export interface PensionOptions {
  blockedCodes?: ReadonlySet<string>
  group?: number | null
  fixedDigits?: (number | null)[]
  excludedDigits?: number[]
  filters?: PensionFilters
  digitWeights?: number[][]
  groupWeights?: number[]
  rangeCounts?: number[]
  uniqueCount?: number
  fibonacciCount?: number
}

export interface PensionSet {
  number: string
  tickets: PensionTicket[]
}

export type StoredLottery = { pinned?:boolean; tag?:string; trace?:string; strategy?: import('../utils/ledger').Strategy } & (
  | { id: string; type: 'lotto'; createdAt: string; numbers: number[] }
  | { id: string; type: 'pension'; createdAt: string; mode: 'single'; ticket: PensionTicket }
  | { id: string; type: 'pension'; createdAt: string; mode: 'set'; number: string }
  | { id: string; type: 'pension'; createdAt: string; mode: 'spread'; tickets: PensionTicket[] }
)

export interface LotteryStore {
  version: 1
  favorites: StoredLottery[]
  history: StoredLottery[]
}
