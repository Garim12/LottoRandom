<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { ScanText } from 'lucide-vue-next'
import { prepare } from '../../utils/photo'
import { parseQR } from '../../utils/ledger'
import { combineReadings, receipt } from '../../utils/receipt'
const emit = defineEmits<{ read: [data: ReturnType<typeof receipt>], qr:[data:ReturnType<typeof parseQR>] }>()
const rotate=ref(0)
function orient(input:HTMLCanvasElement) {
  if (!rotate.value) return input
  const out=document.createElement('canvas')
  const landscape=rotate.value!==180
  out.width=landscape?input.height:input.width
  out.height=landscape?input.width:input.height
  const ctx=out.getContext('2d')!
  ctx.translate(out.width/2,out.height/2)
  ctx.rotate(Math.PI*rotate.value/180)
  ctx.drawImage(input,-input.width/2,-input.height/2)
  return out
}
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
      if (auto.value) {
        const {default:decode}=await import('jsqr')
        if (canceled) return
        const original=prepare(img,false).canvas
        const pixels=original.getContext('2d')!.getImageData(0,0,original.width,original.height)
        const qr=decode(pixels.data,pixels.width,pixels.height)
        if (qr) {
          try {
            const parsed=parseQR(qr.data)
            correction.value='용지 QR에서 번호를 읽었어요.'
            emit('qr',parsed)
            return
          } catch { /* fall through to printed text */ }
        }
      }
      const photo=prepare(img,auto.value)
      canvas=orient(photo.canvas)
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
    const first=await Promise.race([worker.recognize(canvas),failed])
    if (canceled) return
    function parse(text:string) {
      try { return receipt(text) } catch { return null }
    }
    let result=parse(first.data.text)
    const expected=first.data.text.match(/[자수]\s*동|[1-5]\s*조/g)?.length??0
    if (auto.value && (!result || !result.round || expected>result.codes.length || first.data.confidence<75)) {
      correction.value+=' 다른 배치로 다시 읽었어요.'
      await Promise.race([worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT}),failed])
      const second=await Promise.race([worker.recognize(canvas),failed])
      if (canceled) return
      result=combineReadings(result,parse(second.data.text))
    }
    if (result) emit('read',result)
    else error.value='번호를 찾지 못했어요. 사진 방향을 바꾸거나 번호 부분을 잘라 다시 선택하세요.'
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
    <label class="flex min-h-10 items-center gap-2 text-sm"><input v-model="auto" type="checkbox" class="size-5 accent-emerald-700" :disabled="working" />QR 우선 인식 · 기울기와 그림자 보정</label>
    <label class="flex items-center justify-between gap-2">사진 회전
      <select v-model="rotate" :disabled="working" class="max-w-44">
        <option v-for="n in [0,90,180,270]" :key="n" :value="n">{{n?'시계 방향 '+n+'°':'원래 방향'}}</option>
      </select>
    </label>
    <label class="secondary-button relative w-full cursor-pointer justify-center focus-within:ring">
      <ScanText :size="18" />{{ working ? '기기에서 읽는 중…' : '영수증 사진으로 번호 읽기 · OCR' }}
      <input type="file" accept="image/jpeg,image/png,image/webp" :disabled="working" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="upload" />
    </label>
    <p class="text-xs leading-5" role="status">{{ correction }} {{ error || '어두운 바닥에 용지 한 장을 펴고 회차와 번호를 함께 찍어 주세요. 잘리면 보정을 끄고 다시 시도하세요.' }}</p>
  </div>
</template>
