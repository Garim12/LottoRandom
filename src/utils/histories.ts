import lottoData from '../data/lotto-history.json'
import pensionData from '../data/pension-history.json'
import { validateHistory } from './lottoHistory'
import { validatePensionHistory } from './pensionHistory'

export const histories = { lotto: validateHistory(lottoData), pension: validatePensionHistory(pensionData) }
