import {shuffle,randomInt} from './random.ts'

// Each column is sampled without replacement across five rows.
export function latinBatch(draw=randomInt){
  const digits=Array.from({length:10},(_,i)=>i)
  const columns=Array.from({length:6},()=>shuffle(digits,draw))
  return shuffle([1,2,3,4,5],draw).map((group,i)=>({
    group,number:columns.map(column=>column[i]).join('')
  }))
}
