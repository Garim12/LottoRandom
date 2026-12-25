import {validTrials} from './utils/trial'
import { keepDiagnostics, trials, histories, reports, syncStatus, validateSnapshot } from './utils/histories'

interface Android {
  probe(kind:string):void
  official(game:string,lotto:string,pension:string):void
  privacy(on:boolean):void
  backdrop(top:number,bottom:number,dark:boolean):void
  pendingPapers(data:string):void
  reschedule(game:string,delay:number):boolean
  conceal(mode:number):void
  archive(picks:boolean):string
  clearArchive(picks:boolean):void
  clearSharedImages():void
  shareImage(data:string):void
  budgetAlert(month:string,level:number):void
  budgetPermission():void
  takeDraw():string
  claimRows(data:string):void
  claimAlerts(on:boolean,data:string):void
  widgetSize(id:number,size:string):void
  exportStrategy(data:string,pdf:boolean):void
  exportPdf(data:string):void
  widgetMode(id:number,mode:string):void
  widgetLayout(id:number,layout:string):void
  exportExcel(data: string): void
  widgetStyle(id:number, style:string): void
  exportJson(text: string): void
  snapshot(): string
  refresh(): void
  tickets(text: string): void
  status(): string
  restoreOptions(mask:number,lotto:number,pension:number,tickets:string,time:string,claims:boolean,data:string,updates:boolean,style:string):void
  selectChannels(mask:number,lotto:number,pension:number,tickets:string):void
  alerts(draw: boolean, wins: boolean, lotto: number, pension: number, tickets: string): void
  lock(): void
  delivery(time: string): void
  design(name: string): void
  widget(): void
  releaseAlerts(enabled:boolean):void
  update(): void
  preview(): void
}
export const native = location.hostname === 'appassets.androidplatform.net'
  ? (window as Window & { Lucky?: Android }).Lucky : undefined

import {ref} from 'vue'
export const corrections=ref<{game:string,round:number,before:string,after:string,at:number}[]>([])
const correctionKey='lotto-random:corrections25'
try{
 const old=JSON.parse(localStorage.getItem(correctionKey)??'[]')
 if(Array.isArray(old))corrections.value=old.filter(r=>r&&['lotto','pension'].includes(r.game)&&Number.isInteger(r.round)&&typeof r.before==='string'&&typeof r.after==='string'&&Number.isFinite(r.at)).slice(0,20)
}catch{}
let applied:string|undefined
function apply(text: string) {
  if(text===applied)return
  const data=JSON.parse(text)
  const { lotto, pension, reports: latest } = validateSnapshot(data)
  const registered=validTrials(data.trials)
  if(registered.length>=trials.value.length && registered.length===data.trials?.length &&
    trials.value.every((r,i)=>JSON.stringify(registered[i])===JSON.stringify(r)))trials.value=registered
  const nextReports={
    lotto:keepDiagnostics('lotto',latest.lotto,lotto.draws),
    pension:keepDiagnostics('pension',latest.pension,pension.draws)
  }
  for(const game of ['lotto','pension'] as const){
    const before=histories[game].draws
    const after=game==='lotto'?lotto.draws:pension.draws
    const changed=before.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(after[i]))
    if(changed.length)corrections.value=[...changed.slice(-10).map(r=>({game,round:r.round,before:JSON.stringify(r),after:JSON.stringify(after[r.round-1]),at:Date.now()})),...corrections.value].slice(0,20)
  }
  corrections.value=corrections.value.filter((r,i,rows)=>rows.findIndex(t=>t.game===r.game&&t.round===r.round&&t.before===r.before&&t.after===r.after)===i)
  try{localStorage.setItem(correctionKey,JSON.stringify(corrections.value))}catch{}
  Object.assign(histories, { lotto, pension })
  Object.assign(reports,nextReports)
  applied=text
}
export const offlineKey='lotto-random:offline-v1'
export async function saveOffline(){
  const res=await fetch(import.meta.env.BASE_URL+'results-v1.json',{cache:'no-cache'})
  if(!res.ok)throw Error()
  const text=await res.text()
  apply(text)
  localStorage.setItem(offlineKey,text)
}
import {reactive} from 'vue'
const logKey='lotto-random:sync-log'
export const webLog=reactive({attempt:0,success:0,latest:[] as number[],reason:'저장된 이력 사용 중',events:[] as string[]})
try{
  const l=JSON.parse(localStorage.getItem(logKey)??'null')
  if(Array.isArray(l?.events)&&Array.isArray(l?.latest))Object.assign(webLog,l)
}catch{}
let inflight:Promise<void>|undefined
async function fetchLatest(){
  webLog.attempt=Date.now()
  try{
    const response=await fetch(import.meta.env.BASE_URL+'results-v1.json',{cache:'no-cache'})
    if(!response.ok)throw Error('HTTP '+response.status)
    const text=await response.text()
    apply(text)
    webLog.success=Date.now()
    webLog.latest=[histories.lotto.draws.length,histories.pension.draws.length]
    webLog.reason='당첨 이력 및 전략 보고서 확인 완료'
    try{if(localStorage.getItem(offlineKey)!==null)localStorage.setItem(offlineKey,text)}
    catch{webLog.reason+=' · 오프라인 사본 저장 실패'}
  }catch(e){
    webLog.reason=!navigator.onLine?'오프라인 · 저장된 이력 사용':e instanceof TypeError?'네트워크 확인 필요':e instanceof Error&&e.message.startsWith('HTTP')?e.message:'응답 형식 또는 이력 검증 실패'
  }
  webLog.events=[new Date().toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+webLog.reason,...webLog.events].slice(0,10)
  try{localStorage.setItem(logKey,JSON.stringify(webLog))}catch{}
}
export async function checkNow(){
  if(native){native.refresh();return}
  inflight??=fetchLatest().finally(()=>{inflight=undefined})
  await inflight
}
function syncWeb() {
  try{const stored=localStorage.getItem(offlineKey);if(stored)apply(stored)}catch{/* bundled history remains available */}
  let last=0
  async function refresh() {
    if (document.hidden || Date.now()-last<60000) return
    last=Date.now()
    await checkNow()
  }
  void refresh()
  window.addEventListener('online',refresh)
  document.addEventListener('visibilitychange',refresh)
  window.setInterval(refresh,15*60000)
}
export function startSync() {
  if (!native) { if (import.meta.env.PROD) syncWeb(); return }
  try { apply(localStorage.getItem('lotto-random:results-v1') ?? '') } catch { /* v1 fallback */ }
  function load() {
    try {
      const text = native!.snapshot()
      if (text) {
        const cached = JSON.parse(text)
        // After an APK upgrade the bundled data can be ahead of the old Android cache.
        const stale = (['lotto','pension'] as const).some(game =>
          cached[game].draws.length < histories[game].draws.length ||
          Date.parse(cached[game].retrievedAt) < Date.parse(histories[game].retrievedAt))
        if (!stale) apply(text)
      }
      syncStatus.value = JSON.parse(native!.status()).sync
    } catch { syncStatus.value = '데이터 불일치 · 앱 업데이트 확인 필요' }
  }
  load()
  window.addEventListener('lucky-sync', load)
  function refresh() { if (!document.hidden) native!.refresh() }
  refresh()
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)
  window.setInterval(refresh, 15 * 60000)
}
