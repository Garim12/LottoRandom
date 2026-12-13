import {STRATEGIES,type StrategyWeights} from './lottoStrategies'
import type {Mix} from './mix'
import type {LottoFilters,PensionFilters} from '../types/lottery'
import type {Preset} from './personal'

export function ratio(weights:StrategyWeights,mix?:Mix){
  const features={ml:'학습',frequency:'출현',gap:'미출현',fibonacci:'수열'}
  const used=Object.entries(mix??weights).filter(([,n])=>n>0)
  const total=used.reduce((a,[,n])=>a+n,0)
  return used.map(([id,n])=>{
    const label=mix?STRATEGIES.find(s=>s.id===id)?.name.replace(/^\d+\. /,''):features[id as keyof typeof features]
    return label+' '+(100*n/total).toFixed(1)+'%'
  }).join(' · ')
}
export function trace(p:Omit<Preset,'name'>,active:Preset|undefined,base:number,fixed:string,excluded:number[],extra:string){
  const same=active&&p.strategy===active.strategy&&p.period===active.period&&
    (p.strategy!=='custom'||ratio(p.weights,p.mix)===ratio(active.weights,active.mix))
  return ['v2.4.0',STRATEGIES.find(s=>s.id===p.strategy)?.name,base+'회 기준',same?active.name+' v'+(active.version??1):'직접 설정',
    p.period?'최근 '+p.period+'회':'전체 이력',p.strategy==='custom'?ratio(p.weights,p.mix):'',
    '고정 '+(fixed||'없음'),'제외 '+(excluded.join(' ')||'없음'),extra].filter(Boolean).join(' / ')
}

export function diagnose(fixed:number[],excluded:number[],filters:LottoFilters|PensionFilters|undefined,pension:boolean,spread=false,lastFixed=false,count=1){
  const issues:string[]=[]
  const pool=Array.from({length:pension?10:45},(_,i)=>i+(pension?0:1))
    .filter(n=>!excluded.includes(n)&&(pension||!fixed.includes(n)))
  if(fixed.some(n=>excluded.includes(n)))issues.push('고정한 숫자가 제외 목록에도 있어요. 한쪽에서 풀어 주세요.')
  const slots=6-fixed.length
  if((!pool.length&&slots)||(!pension&&pool.length<slots))issues.push('남은 숫자가 부족해요. 제외할 숫자를 줄여 주세요.')
  if(!pension){
    let combinations=1
    for(let i=1;i<=slots;i++)combinations=combinations*(pool.length-i+1)/i
    if(combinations<count)issues.push('서로 다른 조합이 '+count+'개 미만이에요. 게임 수나 고정 개수를 줄여 주세요.')
  }
  if(pension&&spread&&(lastFixed||pool.length<5))issues.push('분산 5장은 서로 다른 끝자리 5개가 필요해요. 일 자리 고정이나 제외 조건을 풀어 주세요.')
  if(!filters)return issues
  const countOf=(n:number)=>fixed.filter(d=>d===n).length
  const available=pension?pool.flatMap(n=>Array<number>(Math.max(0,(filters as PensionFilters).maxRepeat-countOf(n))).fill(n)):pool
  if('maxRepeat' in filters&&(fixed.some(n=>countOf(n)>filters.maxRepeat)||available.length<slots))issues.push('같은 숫자 허용 개수를 늘리거나 고정 자리를 줄여 주세요.')
  if('maxConsecutive' in filters&&fixed.some(n=>Array.from({length:filters.maxConsecutive+1},(_,i)=>n+i).every(m=>fixed.includes(m))))issues.push('고정 번호가 연속 제한을 넘어요. 연속 번호 허용 개수를 늘려 주세요.')
  const odd=fixed.filter(n=>n%2).length
  const low=odd+Math.max(0,slots-available.filter(n=>n%2===0).length)
  const high=odd+Math.min(slots,available.filter(n=>n%2).length)
  if(filters.oddCount!==null&&(filters.oddCount<low||filters.oddCount>high))issues.push('현재 가능한 홀수는 '+low+'~'+high+'개예요. 홀짝 제한을 바꿔 주세요.')
  const sum=(ns:number[])=>ns.reduce((a,b)=>a+b,0)
  const min=sum(fixed)+sum(available.slice(0,slots))
  const max=sum(fixed)+sum([...available].reverse().slice(0,slots))
  if(filters.sumMin>filters.sumMax||filters.sumMax<min||filters.sumMin>max)issues.push('합계 범위를 '+min+'~'+max+' 안에서 다시 선택하세요.')
  const bins=(a:number[])=>new Set(a.map(n=>pension?Math.min(2,Math.floor(n/3)):Math.floor((n-1)/10))).size
  if(Math.min(bins(fixed)+slots,bins([...fixed,...available]))<filters.minRanges)issues.push('최소 사용 구간 수를 줄여 주세요.')
  return issues
}
