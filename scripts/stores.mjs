import { readFile,writeFile,rename } from 'node:fs/promises'
import { officialStores } from './store-source.mjs'
import { checkDirectory } from '../src/utils/shops.ts'
const target = 'src/data/stores.json'
const previous = JSON.parse(await readFile(target,'utf8'))
const { date,sales,winners,others } = await officialStores()
const points = new Map(), listings = new Map()
const key = (name,region,district) => [name.replace(/\s/g,'').toLowerCase(),region,region==='세종'?'':district].join('|')
function add(name,id,district,lat,lng,regions) {
  const k = key(name,regions[id],district)
  if (lat>33 && lat<39 && lng>124 && lng<132) points.set(k,points.has(k) ? null : [lat,lng])
}
for (const [lat,lng,,,name,id,district,closed] of winners.rows) {
  if (!closed) add(name,id,district,lat,lng,winners.sido)
}
for (const [lat,lng,name,id,district] of others.rows) add(name,id,district,lat,lng,others.sido)
for (const row of sales) {
  const name = row.판매점명.trim(), address = row.도로명주소.trim()
  const [region,district] = address.split(/\s+/)
  const province = region==='전남광주' ? (district.endsWith('구')?'광주':'전남') : region
  const k = key(name,province,district)
  if (!listings.has(k)) listings.set(k,new Map())
  const matches = listings.get(k)
  const building = address.match(/^.*?(?:로|길) +\d+(?:-\d+)?(?= |,|$)/)?.[0] ?? address
  matches.set(building,[name,address.replace(/^전남광주 /,province+" "),(matches.get(building)?.[2]??0) | Number(row.판매점종류)])
}
const shops=[]
for (const [k,matches] of listings) {
  const position = points.get(k)
  if (matches.size!==1 || !position) continue
  const [name,address,flags] = [...matches.values()][0]
  if ([1,2,3].includes(flags)) shops.push([name,address,...position,flags])
}
const directory = {date,coordinates:[winners.updated,others.updated],shops}
checkDirectory(directory,previous)
const json=JSON.stringify(directory)
if (json!==JSON.stringify(previous)) {
  await writeFile(target+'.tmp',json)
  await rename(target+'.tmp',target)
}
console.log('판매점 검증 완료',date,directory.coordinates,shops.length)
