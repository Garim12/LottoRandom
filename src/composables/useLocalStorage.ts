import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'

export function useLocalStorage<T>(key: string, fallback: T, parse: (value: unknown) => T, syncTabs = false): Ref<T> {
  let initial = fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw !== null) initial = parse(JSON.parse(raw) as unknown)
  } catch {
    // Storage can be blocked or contain malformed JSON. Keep the app usable.
  }
  const state = ref(initial) as Ref<T>
  let reading = false
  if (syncTabs && typeof window !== 'undefined' && getCurrentScope()) {
    function update(event: StorageEvent) {
      if (event.key !== null && event.key !== key) return
      try {
        const raw = localStorage.getItem(key)
        reading = true
        state.value = raw === null ? parse(null) : parse(JSON.parse(raw))
      } catch {
        // Leave the last readable value in memory.
      } finally { reading = false }
    }
    window.addEventListener('storage', update)
    onScopeDispose(() => window.removeEventListener('storage', update))
  }
  watch(state, (value) => {
    if (reading) return
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      if(typeof window!=='undefined')window.dispatchEvent(new Event('lucky-setting-failed'))
    }
  }, { deep: true, flush: 'sync' })
  return state
}
