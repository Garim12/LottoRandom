import { histories, reports, syncStatus, validateSnapshot } from './utils/histories'
const key = 'lotto-random:results-v1'

function apply(text: string) {
  const { lotto, pension, reports: latest } = validateSnapshot(JSON.parse(text))
  if (lotto.retrievedAt === histories.lotto.retrievedAt && pension.retrievedAt === histories.pension.retrievedAt) return
  Object.assign(histories, { lotto, pension })
  Object.assign(reports, latest)
}

// The installed APK contains the complete UI. Only public data can update remotely.
export function startSync() {
  if (location.hostname !== 'appassets.androidplatform.net') return
  try { apply(localStorage.getItem(key) ?? '') } catch { /* bundled snapshot */ }
  let last = 0
  async function refresh() {
    if (document.hidden || Date.now() - last < 60000) return
    last = Date.now()
    try {
      const res = await fetch('https://garim12.github.io/LottoRandom/results-v1.json', {
        cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) throw Error()
      const text = await res.text()
      try { apply(text) } catch {
        syncStatus.value = '데이터 불일치 · 앱 업데이트 확인 필요 · 저장된 이력 사용 중'
        return
      }
      syncStatus.value = '공개 이력 확인 완료'
      try { localStorage.setItem(key, text) } catch { syncStatus.value = '기기 저장 공간 부족 · 이번 실행만 갱신' }
    } catch { syncStatus.value = '연결 확인 필요 · 저장된 이력 사용 중' }
  }
  void refresh()
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', () => { last = 0; void refresh() })
  window.setInterval(refresh, 15 * 60000)
}
