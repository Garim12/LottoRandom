<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { ScanText } from 'lucide-vue-next'
import { receipt } from '../../utils/receipt'
const emit = defineEmits<{ read: [data: ReturnType<typeof receipt>] }>()
const working = ref(false)
const error = ref('')
let canceled = false
let worker: import('tesseract.js').Worker | undefined
onUnmounted(() => { canceled = true; void worker?.terminate() })

async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || working.value) return
  working.value = true
  error.value = ''
  let timeout = 0
  try {
    if (file.size > 15000000) throw Error()
    const img = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    try {
      const scale = Math.min(2, 2200 / Math.max(img.width, img.height))
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = 'white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.filter = 'grayscale(100%) contrast(135%)'
      ctx.drawImage(img, 0,0,canvas.width,canvas.height)
    } finally { img.close() }
    const { createWorker, OEM, PSM } = await import('tesseract.js')
    if (canceled) return
    const base = import.meta.env.BASE_URL + 'ocr/'
    let fail!: () => void
    const failed = new Promise<never>((_, reject) => {
      fail = () => reject(Error())
      timeout = window.setTimeout(fail,60000)
    })
    const init = createWorker('kor+eng', OEM.LSTM_ONLY, {
      workerPath: base + 'worker.min.js', workerBlobURL: false,
      langPath: base, corePath: base + 'tesseract-core-lstm.wasm.js', gzip: false, cacheMethod: 'none', errorHandler: fail,
    })
    try { worker = await Promise.race([init, failed]) }
    catch (e) { void init.then(w => w.terminate()).catch(() => {}); throw e }
    if (canceled) return
    await Promise.race([worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK }),failed])
    const { data } = await Promise.race([worker.recognize(canvas),failed])
    if (!canceled) {
      try { emit('read',receipt(data.text)) }
      catch (err) { error.value = (err as Error).message }
    }
  } catch {
    error.value = '사진을 읽지 못했어요. 15MB 이하 사진을 선택하거나 번호를 직접 입력하세요.'
  } finally {
    clearTimeout(timeout)
    void worker?.terminate()
    worker = undefined
    working.value = false
  }
}
</script>
<template>
  <div class="space-y-2">
    <label class="secondary-button relative w-full cursor-pointer justify-center focus-within:ring">
      <ScanText :size="18" />{{ working ? '기기에서 읽는 중…' : '영수증 사진으로 번호 읽기 · OCR' }}
      <input type="file" accept="image/jpeg,image/png,image/webp" :disabled="working" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="upload" />
    </label>
    <p class="text-xs leading-5" role="status">{{ error || '회차와 번호를 함께 찍어 주세요. 인식한 번호를 확인하고 직접 저장해 주세요.' }}</p>
  </div>
</template>
