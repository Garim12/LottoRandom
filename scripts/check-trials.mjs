import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {drawTime} from '../src/utils/results.ts'
import {validTrials} from '../src/utils/trial.ts'

const path='src/data/trials.json'
const prior=JSON.parse(execFileSync('git',['show','HEAD:'+path],{encoding:'utf8',maxBuffer:10000000}))
const rows=JSON.parse(readFileSync(path,'utf8'))
if(!Array.isArray(rows)||validTrials(rows).length!==rows.length||
  JSON.stringify(rows.slice(0,prior.length))!==JSON.stringify(prior)){
  throw Error('기존 사전 등록 기록을 변경할 수 없습니다.')
}
for(const row of rows.slice(prior.length)){
  if(Date.now()>=drawTime(row.game,row.round)){
    console.warn('::warning::추첨 시각이 지나 이번 사전 등록을 제외하고 이력을 갱신합니다.')
    process.exit(42)
  }
}
