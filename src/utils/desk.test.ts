import {it,expect} from 'vitest'
import {balance,monthSummary,parseLines,duplicateRows,possibilities,readDesk,peak,shared,type Move} from './desk'
import {revise} from './studio'
import {readBackup,type Purchase} from './ledger'
import {seal,unseal,openBook} from './vault'
import {validateExtras} from './portable'
const p:Purchase={id:'c'.repeat(32),game:'pension',round:346,code:'2012345',cost:1000,strategy:'manual',date:'2026-12-16',online:true,payments:[{day:'2027-01-03',amount:5000}]}
const m:Move={kind:'충전',amount:10000,day:'2026-12-15'}
it('separates funding, offline spend, withdrawals and checkpoints',()=>{
  expect(balance([m,{...m,kind:'잔액 확인',amount:2},{...m,kind:'출금',amount:2000}],[p,{...p,online:false}])).toBe(7000)
  expect(balance([m],[p],m.day)).toBe(10000)
  expect(monthSummary([p],'2026-12')).toEqual({count:1,spent:1000,received:0,due:0})
  expect(monthSummary([p],'').count).toBe(0)
  expect(monthSummary([p],'2027-01').received).toBe(5000)
})
it('checks canonical rows including leading zero and distinct groups',()=>{
  const codes=parseLines('pension','1조 012345\n2조 012345\n1조 012345')
  expect(duplicateRows('pension',346,codes,[p])).toEqual([false,true,true])
  expect(duplicateRows('pension',347,codes,[p])).toEqual([false,false,true])
  expect(shared('pension',codes[0]!,codes[1]!)).toContain('다른 조')
  expect(parseLines('lotto','A. 6 5 4 3 2 1')).toEqual(['010203040506'])
  expect(()=>parseLines('lotto','1 2 3 4 5 6\n1 2 3 3 4 6')).toThrow('2번째')
  expect(()=>parseLines('pension','2조 12345')).toThrow('1번째')
})
it('ignores fixed numbers and fixed positions in the overlap',()=>{
  expect(peak('lotto',['010203040506','010207080910'],[1])).toBe(1)
  expect(peak('pension',['2012345','1012346'],[0,null,2,null,null,null])).toBe(3)
  expect(possibilities('pension',[],[],1)).toBe(1000000)
  expect(possibilities('lotto',[],[])).toBe(8145060)
  expect(possibilities('lotto',[1,2,3,4,5],[6])).toBe(39)
  expect(possibilities('pension',[0,null,null,null,null,null],[1],2)).toBe(59049)
  expect(possibilities('lotto',[4],[4])).toBe(0)
})
it('rejects corrupted storage and preserves purchase source',()=>{
  expect(readBackup(JSON.stringify({version:1,purchases:[p]}))[0]?.online).toBe(true)
  expect(()=>readBackup(JSON.stringify({version:1,purchases:[{...p,online:1}]}))).toThrow()
  const desk=readDesk(null)
  for(const partial of [{moves:[{...m,amount:-1}]},{moves:[{...m,day:'2025-02-29'}]},{closed:{bad:{}}},{marks:[{}]}]){
    expect(()=>readDesk(JSON.stringify({...desk,...partial}))).toThrow()
  }
  expect(readDesk(JSON.stringify({...desk,moves:[m]})).moves[0]).toEqual(m)
  expect(()=>validateExtras({history:[],settings:{desk26:'broken'}})).toThrow()
})
it('seals drafts, rejects incorrect password and tampering',async()=>{
  const input=JSON.stringify({rows:[p],expires:1234})
  const sealed=await seal(input,'only-test-26')
  expect(sealed).not.toContain('2012345')
  expect(await unseal(sealed,'only-test-26')).toEqual(input)
  await expect(unseal(sealed,'wrong-test-26')).rejects.toThrow()
  const broken=JSON.parse(sealed)
  broken.body=(broken.body[0]==='A'?'B':'A')+broken.body.slice(1)
  await expect(unseal(JSON.stringify(broken),'only-test-26')).rejects.toThrow()
})

it('keeps line numbers when pasting empty lines',()=>{
  expect(parseLines('lotto','\n01 02 03 04 05 06\n \n01 02 03 04 05 07')).toHaveLength(2)
  expect(()=>parseLines('lotto','\n01 02 03 04 05 06\n\n1')).toThrow('4번째')
  expect(()=>parseLines('lotto','  ')).toThrow()
})
it('retains the absent key marker for legacy full backups and the source on edits',async()=>{
  const settings=Object.fromEntries(['theme','home:v1','home-color','auto:lotto','auto:pension','budget-alerts','shops:v1','presets:lotto','presets:pension','weekly','personal25','simple','large','contrast','haptic','home-filter'].map(k=>[k,null]))
  const raw=JSON.stringify({version:1,purchases:[p],budgets:{},favorites:[],extras:{settings,history:[]}})
  const result=await openBook(await seal(raw,'sample-only'), 'sample-only')
  expect(result.missingSettings).toContain('desk26')
  expect(result.purchases[0]?.online).toBe(true)
  expect(revise(p,{...p,date:"2026-12-15"}).online).toBe(true)
  await expect(seal(raw,'')).rejects.toThrow()
})

it('excludes damaged settings from preview counts without overwriting the originals',async()=>{
  const {readableSettings}=await import('./portable')
  const prior={desk26:'broken',weekly:'broken',personal25:null}
  const preview=readableSettings(prior)
  expect(preview).toEqual({desk26:null,weekly:null,personal25:null})
  expect(prior).toEqual({desk26:'broken',weekly:'broken',personal25:null})
  const valid=JSON.stringify(readDesk(null))
  expect(readableSettings({desk26:valid}).desk26).toBe(valid)
})
