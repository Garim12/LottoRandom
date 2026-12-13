import {readFile,writeFile} from 'node:fs/promises'
import {drawTime} from '../src/utils/results.ts'
import {register,validTrials} from '../src/utils/trial.ts'
const read=async path=>JSON.parse(await readFile(path,'utf8'))
const path='src/data/trials.json'
const original=await read(path)
let rows=validTrials(original)
if(rows.length!==original.length)throw Error('기존 사전 평가 기록을 확인하세요.')
const reports=await read('src/data/backtests.json')
const {version}=await read('package.json')
for(const game of ['lotto','pension']){
  const {draws}=await read('src/data/'+game+'-history.json')
  const report=reports[game]
  if(draws.length!==report.end)throw Error('최신 회차와 분석 범위가 다릅니다.')
  const next=register(rows,game,draws,report.weights,version,Date.now())
  if(next!==rows){
    const created=Date.now()
    if(created<drawTime(game,draws.length+1)){
      next.at(-1).created=created
      rows=next
    }
  }
}
if(rows.length!==validTrials(rows).length)throw Error('사전 평가 번호 검증 실패')
if(rows.length!==original.length)await writeFile(path,JSON.stringify(rows)+'\n')
