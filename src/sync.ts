import { histories, reports, syncStatus, validateSnapshot } from './utils/histories'

interface Android {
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
  exportPdf(data:string):void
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

function apply(text: string) {
  const { lotto, pension, reports: latest } = validateSnapshot(JSON.parse(text))
  Object.assign(histories, { lotto, pension })
  Object.assign(reports, latest)
}
export const offlineKey='lotto-random:offline-v1'
export async function saveOffline(){
  const res=await fetch(import.meta.env.BASE_URL+'results-v1.json',{cache:'no-cache'})
  if(!res.ok)throw Error()
  const text=await res.text()
  apply(text)
  localStorage.setItem(offlineKey,text)
}
function syncWeb() {
  try{const stored=localStorage.getItem(offlineKey);if(stored)apply(stored)}catch{/* bundled history remains available */}
  let last=0
  async function refresh() {
    if (document.hidden || Date.now()-last<60000) return
    last=Date.now()
    try {
      const response=await fetch(import.meta.env.BASE_URL+'results-v1.json',{cache:'no-cache'})
      if (!response.ok) return
      const text=await response.text()
      apply(text)
      if(localStorage.getItem(offlineKey)!==null)localStorage.setItem(offlineKey,text)
    } catch { /* keep the most recent validated snapshot while offline */ }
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
