import type { LotteryTab } from '../types/lottery'

export type Point = [number,number]
export type Shop = [string,string,number,number,number]
export interface Directory { date:string, coordinates:string[], shops:Shop[] }
const rad = Math.PI / 180
export function meters([a,b]:Point,[x,y]:Point) {
  const h = Math.sin((a-x)*rad/2)**2 + Math.cos(a*rad)*Math.cos(x*rad)*Math.sin((b-y)*rad/2)**2
  return Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,h))))
}
const provinces = new Set('서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' '))
const aliases = new Map(Object.entries({
  전라남도:'전남',전라북도:'전북',충청북도:'충북',충청남도:'충남',경상북도:'경북',경상남도:'경남',
  전남광주특별시:'전남광주',
}))
export function search(shops:Shop[],game:LotteryTab,query:string,center:Point, saved?:Set<string>) {
  const words = query.trim().toLowerCase().split(/\s+/)
  const region = aliases.get(words[0]!) ?? words[0]!.replace(/(광역시|특별시|특별자치시|특별자치도|도)$/,'')
  const prefixes = region==='전남광주' ? ['광주','전남'] : provinces.has(region) ? [region] : []
  if (prefixes.length) words.shift()
  const mask = game==='lotto' ? 1 : 2
  return shops.filter(s=>!saved || saved.has(shopKey(s))).filter(([name,address,,,flags])=> (flags & mask) &&
    (!prefixes.length || prefixes.some(prefix=>address===prefix || address.startsWith(prefix+' '))) && words.every(word=>
    !word || (name+' '+address).toLowerCase().includes(word)))
    .map(([name,address,lat,lng])=>({key:JSON.stringify([name,address]),name,address,lat,lng,distance:meters(center,[lat,lng])}))
    .sort((a,b)=>a.distance-b.distance)
}

export function checkDirectory(data: Directory, prior?: Directory) {
  const validDate=(d:string)=>typeof d==='string' && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d
  if (!data || !validDate(data.date) || !Array.isArray(data.coordinates) || data.coordinates.length!==2 ||
    !data.coordinates.every(validDate) || !Array.isArray(data.shops) || data.shops.length>30000 ||
    (prior && (data.date<prior.date || data.coordinates.some((v,i)=>v<(prior.coordinates?.[i]??'')) ||
    data.shops.length<prior.shops.length*0.9))) throw Error('판매점 기준일 또는 건수 오류')
  const ids=new Set<string>()
  for (const s of data.shops) {
    if (!Array.isArray(s) || s.length!==5 || ![s[0],s[1]].every(t=>typeof t==='string' && t.trim() && t.length<250)
      || !Number.isFinite(s[2]) || !Number.isFinite(s[3]) || s[2]<=33 || s[2]>=39 || s[3]<=124 || s[3]>=132 ||
      ![1,2,3].includes(s[4]) || ids.has(shopKey(s))) throw Error('판매점 항목 오류')
    ids.add(shopKey(s))
  }
  if ([1,2].some(f=>data.shops.filter(s=>s[4]&f).length<5000) ||
    [...provinces].some(p=>data.shops.filter(s=>s[1].startsWith(p+' ')).length < (p==='세종'?10:50))) throw Error('판매점 누락')
  return data
}
export const shopKey=(s:Shop)=>JSON.stringify([s[0],s[1]])
