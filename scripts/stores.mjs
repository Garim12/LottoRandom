// Release-time import only. Pass the government CSV converted to JSON, followed by
// store-map-data.json and store-map-all.json from lottodraw.kr (see README).
import { readFile,writeFile } from 'node:fs/promises'
const [sales,winners,others] = await Promise.all(process.argv.slice(2).map(async path=>JSON.parse(await readFile(path,'utf8'))))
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
const counts = [1,2].map(flag=>shops.filter(s=>s[4]&flag).length)
const provinces = '서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ')
if (Math.min(...counts)<5000 || provinces.some(p=>shops.filter(s=>s[1].startsWith(p+' ')).length < (p==='세종'?10:50))) throw Error('판매점 누락')
await writeFile('src/data/stores.json',JSON.stringify({date:'2026-08-20',shops}))
console.log(shops.length,counts)
