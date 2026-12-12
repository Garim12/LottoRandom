import {useLocalStorage} from '../../composables/useLocalStorage'
export const budgetEnabled=useLocalStorage('lotto-random:budget-alerts',false,v=>v===true)
