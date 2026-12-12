<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { ScanLine, ImagePlus } from 'lucide-vue-next'
import { parseQR } from '../../utils/ledger'

const props = defineProps<{ continuous: boolean }>()
const emit = defineEmits<{ scan: [data: ReturnType<typeof parseQR>] }>()
const video = ref<HTMLVideoElement>()
const message = ref('')
const active = ref(false)
let generation = 0
const frameCanvas = document.createElement('canvas')
let timer = 0
let stream: MediaStream | undefined

function stop() {
  generation++
  window.clearTimeout(timer)
  stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
  active.value = false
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
  if (!props.continuous) stop()
  message.value = ''
  try { emit('scan', parseQR(qr.data)) }
  catch { message.value = '지원하는 복권 QR이 아니에요. 용지의 번호를 직접 입력해 주세요.' }
  return !active.value
}
async function camera() {
  stop()
  const id = generation
  active.value = true
  message.value = ''
  try {
    const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 720 }, height: { ideal: 540 } } })
    if (generation !== id) { media.getTracks().forEach(t => t.stop()); return }
    stream = media
    // The Android permission sheet can hide the WebView briefly.
    if (document.hidden) await new Promise(resolve => window.setTimeout(resolve, 500))
    if (generation !== id) return
    if (document.hidden) { stop(); return }
    const el = video.value!
    el.srcObject = stream
    await el.play()
    const frame = async () => {
      if (generation !== id) return
      try {
        if (!await scan(el, el.videoWidth, el.videoHeight, id) && generation === id)
          timer = window.setTimeout(frame, 350)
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
    if (generation === id) message.value = 'QR을 읽지 못했어요. QR 부분만 선명하게 찍은 15MB 이하 사진을 선택해 주세요.'
  }
}
</script>
<template>
  <div class="grid grid-cols-2 gap-2">
    <button type="button" class="secondary-button justify-center" @click="active ? stop() : camera()"><ScanLine :size="18" />{{ active ? '스캔 종료' : 'QR 스캔' }}</button>
    <label class="secondary-button relative cursor-pointer justify-center focus-within:ring"><ImagePlus :size="17" />사진 선택<input type="file" accept="image/*" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="photo" /></label>
    <video v-show="active" ref="video" class="col-span-2 max-h-64 w-full rounded-xl bg-black" playsinline muted></video>
    <p v-if="message" role="alert" class="col-span-2 text-sm text-rose-600 dark:text-rose-300">{{ message }}</p>
  </div>
</template>
