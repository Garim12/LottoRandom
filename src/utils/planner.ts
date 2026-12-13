import {parseCode} from './ledger'
import {type LotteryTab} from '../types/lottery'
import {plusDays} from './week'
export type Planner={
 smart:boolean,analyze:boolean,hidden:boolean,limit:number,lotto:number,pension:number,pause:string,
 plans:Record<string,string[]>,collections:{id:string,name:string,game:LotteryTab,versions:{code:string,at:string,note:string}[]}[]
}
export const plannerKey='lotto-random:weekly'
const empty=():Planner=>({smart:true,analyze:false,hidden:false,limit:0,lotto:0,pension:0,pause:'',plans:{},collections:[]})
export function plannerData(raw:string|null){
  if(!raw)return empty()
  const v=JSON.parse(raw) as Planner
  const str=(s:string,n:number)=>typeof s==='string'&&s.length<=n
  if(!v||![v.smart,v.analyze,v.hidden].every(b=>typeof b==='boolean')||
    ![v.limit,v.lotto,v.pension].every(n=>Number.isInteger(n)&&n>=0&&n<=100000000)||
    !str(v.pause,10)||v.pause&&plusDays(v.pause,0)!==v.pause||!v.plans||Array.isArray(v.plans)||typeof v.plans!=='object'||
    !Object.entries(v.plans).every(([key,codes])=>/^(lotto|pension)-[1-9]\d{0,3}$/.test(key)&&Array.isArray(codes)&&codes.length<=100&&codes.every(code=>parseCode(key.startsWith('lotto')?'lotto':'pension',code)===code))||
    !Array.isArray(v.collections)||v.collections.length>100||
    !v.collections.every(c=>str(c.name,32)&&str(c.id,64)&&['lotto','pension'].includes(c.game)&&Array.isArray(c.versions)&&c.versions.length&&c.versions.length<=100&&
      c.versions.every(r=>str(r.note,140)&&str(r.at,10)&&plusDays(r.at,0)===r.at&&parseCode(c.game,r.code)===r.code)))throw Error('주간 설정이나 컬렉션을 확인하세요.')
  return v
}
