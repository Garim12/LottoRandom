<script setup lang="ts">
import { onUnmounted, ref,watch } from 'vue'
import { ScanLine, ImagePlus } from 'lucide-vue-next'
import { parseQR } from '../../utils/ledger'

const props = defineProps<{ continuous:boolean, recognize?:(video:HTMLVideoElement,current:()=>boolean)=>Promise<void> }>()
const emit = defineEmits<{ live:[value:boolean],scan: [data: ReturnType<typeof parseQR>] }>()
const video = ref<HTMLVideoElement>()
const message = ref('')
const active = ref(false)
const reading=ref(false)
const live=ref(false)
let generation = 0
watch(()=>props.continuous,()=>stop())
const frameCanvas = document.createElement('canvas')
let timer = 0
let stream: MediaStream | undefined

function stop() {
  message.value=''
  generation++
  window.clearTimeout(timer)
  stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
  active.value = false
  reading.value=live.value=false
  emit('live',false)
}
defineExpose({ closeCamera() {
  if (!active.value) return false
  stop()
  return true
} })
onUnmounted(stop)
function visibility() { if (document.hidden && active.value && stream) stop() }
document.addEventListener('visibilitychange', visibility)
onUnmounted(() => document.removeEventListener('visibilitychange', visibility))

async function scan(source: ImageBitmap | HTMLVideoElement, width: number, height: number, id: number) {
  const { default: decode } = await import('jsqr')
  if (generation !== id || !width || !height) return false
  const canvas = active.value ? frameCanvas : document.createElement('canvas')
  const ratio = Math.min(1, (active.value ? 720 : 2000) / Math.max(width, height))
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio)
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const qr = decode(data.data, canvas.width, canvas.height)
  if (!qr) return false
  let dataRow:ReturnType<typeof parseQR>
  try { dataRow=parseQR(qr.data) }
  catch {
    message.value = live.value?'지원하지 않는 QR이라 인쇄된 번호를 확인해요.':'지원하는 복권 QR이 아니에요. 용지의 번호를 직접 입력해 주세요.'
    return false
  }
  if (!props.continuous || live.value) stop()
  message.value = ''
  emit('scan', dataRow)
  return true
}
async function camera(printed=false) {
  stop()
  const id = generation
  active.value = true
  live.value=printed
  emit('live',true)
  message.value = ''
  try {
    const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: printed ? 1920 : 720 }, height: { ideal: printed ? 1080 : 540 } } })
    if (generation !== id) { media.getTracks().forEach(t => t.stop()); return }
    stream = media
    // The Android permission sheet can hide the WebView briefly.
    if (document.hidden) await new Promise(resolve => window.setTimeout(resolve, 500))
    if (generation !== id) return
    if (document.hidden) { stop(); return }
    const el = video.value!
    el.srcObject = stream
    await el.play()
    let nextRead=Date.now()+1100
    const frame = async () => {
      if (generation !== id) return
      try {
        const found=await scan(el,el.videoWidth,el.videoHeight,id)
        if(generation!==id)return
        if(!found && printed && props.recognize && Date.now()>=nextRead && el.videoWidth) {
          reading.value=true
          await props.recognize(el,()=>generation===id && !document.hidden)
          if(generation!==id) return
          reading.value=false
          nextRead=Date.now()+1600
        }
        if (generation===id) timer=window.setTimeout(frame,350)
      } catch { fail() }
    }
    function fail() {
      if (generation === id) { stop(); message.value = '카메라를 열 수 없어요. 사진을 선택하거나 직접 입력해 주세요.' }
    }
    await frame()
  } catch {
    if (generation === id) { stop(); message.value = '카메라 권한을 확인하거나 사진을 선택해 주세요.' }
  }
}
async function photo(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  stop()
  const id = generation
  message.value = ''
  try {
    if (file.size > 15000000) throw Error()
    const bitmap = await createImageBitmap(file)
    try { if (!await scan(bitmap, bitmap.width, bitmap.height, id)) throw Error() }
    finally { bitmap.close() }
  } catch {
    if (generation === id && !message.value) message.value = 'QR을 읽지 못했어요. QR 부분만 선명하게 찍은 15MB 이하 사진을 선택해 주세요.'
  }
}
</script>
<template>
  <div class="grid grid-cols-2 gap-2">
    <button type="button" class="secondary-button justify-center" @click="active ? stop() : camera()"><ScanLine :size="18" />{{ active ? '스캔 종료' : 'QR 스캔' }}</button>
    <label class="secondary-button relative cursor-pointer justify-center focus-within:ring"><ImagePlus :size="17" />사진 선택<input type="file" accept="image/*" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="photo" /></label>
    <button v-if="!active" type="button" class="col-span-2 min-h-12 rounded-2xl bg-emerald-600 font-bold text-white" @click="camera(true)">실시간 용지 인식 · QR과 번호</button>
    <p v-if="live" class="col-span-2 text-sm" role="status">{{reading?'기기에서 번호를 읽고 있어요…':'용지 한 장의 번호와 회차가 보이게 비춰주세요. 자동으로 다시 읽어요.'}}</p>
    <video v-show="active" ref="video" class="col-span-2 max-h-64 w-full rounded-xl bg-black" playsinline muted></video>
    <p v-if="message" role="alert" class="col-span-2 text-sm text-rose-600 dark:text-rose-300">{{ message }}</p>
  </div>
</template>
