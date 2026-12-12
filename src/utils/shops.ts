import type { LotteryTab } from '../types/lottery'

export type Point = [number,number]
export type Shop = [string,string,number,number,number]
export interface Directory { date:string, shops:Shop[] }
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
export function search(shops:Shop[],game:LotteryTab,query:string,center:Point) {
  const words = query.trim().toLowerCase().split(/\s+/)
  const region = aliases.get(words[0]!) ?? words[0]!.replace(/(광역시|특별시|특별자치시|특별자치도|도)$/,'')
  const prefixes = region==='전남광주' ? ['광주','전남'] : provinces.has(region) ? [region] : []
  if (prefixes.length) words.shift()
  const mask = game==='lotto' ? 1 : 2
  return shops.filter(([name,address,,,flags])=> (flags & mask) &&
    (!prefixes.length || prefixes.some(prefix=>address===prefix || address.startsWith(prefix+' '))) && words.every(word=>
    !word || (name+' '+address).toLowerCase().includes(word)))
    .map(([name,address,lat,lng])=>({name,address,lat,lng,distance:meters(center,[lat,lng])}))
    .sort((a,b)=>a.distance-b.distance)
}
