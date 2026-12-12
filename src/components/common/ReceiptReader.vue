<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { ScanText } from 'lucide-vue-next'
import { prepare } from '../../utils/photo'
import { receipt } from '../../utils/receipt'
const emit = defineEmits<{ read: [data: ReturnType<typeof receipt>] }>()
const auto = ref(true)
const correction = ref('')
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
  correction.value = ''
  working.value = true
  error.value = ''
  let timeout = 0
  try {
    if (file.size > 15000000) throw Error()
    const img = await createImageBitmap(file)
    let canvas:HTMLCanvasElement
    try {
      const photo=prepare(img,auto.value)
      canvas=photo.canvas
      correction.value=photo.cropped?'용지 영역과 기울기, 밝기를 보정했어요.':auto.value?'사진 전체의 밝기와 대비를 보정했어요.':'원본 사진을 사용했어요.'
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
    <label class="flex min-h-10 items-center gap-2 text-sm"><input v-model="auto" type="checkbox" class="size-5 accent-emerald-700" :disabled="working" />용지 자동 인식 · 기울기와 그림자 보정</label>
    <label class="secondary-button relative w-full cursor-pointer justify-center focus-within:ring">
      <ScanText :size="18" />{{ working ? '기기에서 읽는 중…' : '영수증 사진으로 번호 읽기 · OCR' }}
      <input type="file" accept="image/jpeg,image/png,image/webp" :disabled="working" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="upload" />
    </label>
    <p class="text-xs leading-5" role="status">{{ correction }} {{ error || '어두운 바닥에 용지 한 장을 펴고 회차와 번호를 함께 찍어 주세요. 잘리면 보정을 끄고 다시 시도하세요.' }}</p>
  </div>
</template>
