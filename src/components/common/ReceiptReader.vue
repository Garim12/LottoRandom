<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { ScanText } from 'lucide-vue-next'
import { prepare } from '../../utils/photo'
import { parseQR } from '../../utils/ledger'
import { combineReadings, receipt } from '../../utils/receipt'
const props=defineProps<{live:boolean,continuous?:boolean}>()
type Reading=ReturnType<typeof receipt>
const emit = defineEmits<{ photos:[files:File[]], batch:[items:(Reading|null)[]], stop:[], uploading:[value:boolean], read: [data: ReturnType<typeof receipt>], qr:[data:ReturnType<typeof parseQR>] }>()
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
const cross=ref(false)
const auto = ref(true)
const correction = ref('')
const working = ref(false)
const error = ref('')
let canceled = false
let worker: import('tesseract.js').Worker | undefined
let abort:(()=>void)|undefined
function release() {
  abort?.()
  abort=undefined
  void worker?.terminate()
  worker=undefined
}
watch(()=>props.live,live=>{if(!live) release()})
onUnmounted(() => { canceled = true; release() })

async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const files=Array.from(input.files??[])
  const file=files[0]
  input.value = ''
  if (!file || props.live || working.value) return
  if(files.length>10) {error.value='사진은 한 번에 10장까지 선택하세요.';return}
  emit('photos',files)
  emit('uploading',true)
  try {
    if(files.length===1) await read(file,()=>!props.live)
    else {
      const items:(Reading|null)[]=[]
      for(const image of files) {
        if(canceled) return
        progress.value=(items.length+1)+' / '+files.length
        let found:Reading|null=null
        await read(image,()=>!props.live,data=>{found=data})
        items.push(found)
      }
      progress.value=''
      if(!canceled) emit('batch',items)
    }
  }
  finally { emit('uploading',false) }
}
const progress=ref('')
defineExpose({read})
async function read(file:File|HTMLVideoElement,current:()=>boolean,collect?:(data:Reading)=>void) {
  if (working.value || canceled || !current()) return
  correction.value = ''
  working.value = true
  error.value = ''
  let timeout = 0
  let reference:Reading|undefined
  const live=file instanceof HTMLVideoElement
  try {
    if (file instanceof File && file.size > 15000000) throw Error()
    const img = await createImageBitmap(file)
    if (!current() || canceled) {img.close();return}
    let canvas:HTMLCanvasElement
    try {
      if (!live && auto.value) {
        const {default:decode}=await import('jsqr')
        if (canceled || !current()) return
        const original=prepare(img,false).canvas
        const pixels=original.getContext('2d')!.getImageData(0,0,original.width,original.height)
        const qr=decode(pixels.data,pixels.width,pixels.height)
        if (qr) {
          try {
            const parsed=parseQR(qr.data)
            correction.value='용지 QR에서 번호를 읽었어요.'
            reference={...parsed,date:'',quality:'QR 형식 확인'}
            if(!cross.value){
              if(collect)collect(reference)
              else emit('qr',parsed)
              return
            }
          } catch { /* fall through to printed text */ }
        }
      }
      const photo=prepare(img,auto.value)
      canvas=live?photo.canvas:orient(photo.canvas)
      correction.value=photo.perspective?'용지 네 모서리를 찾아 원근과 밝기를 보정했어요.':photo.cropped?'용지 영역과 기울기, 밝기를 보정했어요.':auto.value?'사진 전체의 밝기와 대비를 보정했어요.':'원본 사진을 사용했어요.'
    } finally { img.close() }
    const { createWorker, OEM, PSM } = await import('tesseract.js')
    if (canceled || !current()) return
    const base = import.meta.env.BASE_URL + 'ocr/'
    let fail!: () => void
    const failed = new Promise<never>((_, reject) => {
      fail = () => reject(Error())
      timeout = window.setTimeout(fail,60000)
    })
    abort=fail
    if (!worker) {
      const init = createWorker('kor+eng', OEM.LSTM_ONLY, {
        workerPath: base + 'worker.min.js', workerBlobURL: false,
        langPath: base, corePath: base + 'tesseract-core-lstm.wasm.js', gzip: false, cacheMethod: 'none', errorHandler: ()=>abort?.(),
      })
      try { worker = await Promise.race([init, failed]) }
      catch (e) { void init.then(w => w.terminate()).catch(() => {}); throw e }
    }
    if (canceled || !current()) return
    await Promise.race([worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK }),failed])
    const first=await Promise.race([worker.recognize(canvas),failed])
    if (canceled || !current()) return
    function parse(text:string) {
      try { return receipt(text) } catch { return null }
    }
    let result=parse(first.data.text)
    const scores=[first.data.confidence]
    let conflict=false
    const expected=first.data.text.match(/[자수]\s*동|[1-5]\s*조/g)?.length??0
    if (auto.value && (cross.value || !result || !result.round || expected>result.codes.length || first.data.confidence<75)) {
      correction.value+=' 다른 배치로 다시 읽었어요.'
      await Promise.race([worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT}),failed])
      const second=await Promise.race([worker.recognize(canvas),failed])
      if (canceled || !current()) return
      const again=parse(second.data.text)
      scores.push(second.data.confidence)
      conflict=!!(result&&again&&(result.game!==again.game||result.codes.join()!==again.codes.join()||
        result.round&&again.round&&result.round!==again.round||result.date&&again.date&&result.date!==again.date))
      const before=result
      result=combineReadings(result,again)
      if(conflict&&result&&again&&before&&before.game===again.game)
        result.alternate=result.codes===before.codes?again.codes:before.codes
    }
    if (!current()) return
    if(result){
      const low=Math.min(...scores)<75
      result.quality='OCR 신뢰도 '+scores.map(n=>Math.round(n)+'/100').join(' → ')+
        (low?' · 낮음':'')+(conflict?' · 두 판독 결과가 달라요':'')+
        (expected>result.codes.length?' · 누락 의심':'')+' · 원본 대조 필요'
    }
    if(reference){
      const same=result&&result.game===reference.game&&result.round===reference.round&&result.codes.join()===reference.codes.join()
      reference.quality=same?'QR과 문자 회차·번호 일치':result?'QR 기준 · 문자와 불일치 또는 일부 누락 · 문자 '+(result.round||'미상')+'회':'QR 기준 · 문자 판독 실패'
      if(!same&&result?.game===reference.game)reference.alternate=result.codes
      if(result?.game===reference.game&&result.round===reference.round)reference.date=result.date
      result=reference
    }
    if(live&&result){
      const sample=document.createElement('canvas')
      const scale=Math.min(1,720/Math.max(canvas.width,canvas.height))
      sample.width=Math.round(canvas.width*scale)
      sample.height=Math.round(canvas.height*scale)
      sample.getContext('2d')!.drawImage(canvas,0,0,sample.width,sample.height)
      result.preview=sample.toDataURL('image/jpeg',0.76)
    }
    if (result && collect) collect(result)
    else if (result) emit('read',result)
    else error.value=live?'번호를 찾지 못했어요. 용지를 더 가까이 비춰 주세요.':'번호를 찾지 못했어요. 사진 방향을 바꾸거나 번호 부분을 잘라 다시 선택하세요.'
  } catch {
    release()
    if (current() && !canceled) {
      if(reference){
        reference.quality='QR 기준 · 문자 교차 확인 실패'
        if(collect)collect(reference)
        else emit('read',reference)
        return
      }
      error.value = live?'문자 인식을 시작할 수 없어 촬영을 멈췄어요. 다시 시작하거나 QR 스캔을 이용하세요.':'사진을 읽지 못했어요. 15MB 이하 사진을 선택하거나 번호를 직접 입력하세요.'
      if (live) emit('stop')
    }
  } finally {
    clearTimeout(timeout)
    abort=undefined
    if (!live || !current() || canceled) release()
    working.value = false
  }
}
</script>
<template>
  <div class="space-y-2">
    <template v-if="!continuous">
    <label class="flex min-h-10 items-center gap-2 text-sm"><input v-model="auto" type="checkbox" class="size-5 accent-emerald-700" :disabled="working || live" />QR 우선 인식 · 용지 테두리와 원근 자동 보정</label>
    <label v-if="auto" class="flex min-h-11 items-center gap-2 text-sm"><input v-model="cross" type="checkbox" class="size-5" :disabled="working||live">QR·문자 교차 확인 · 시간이 더 걸려요</label>
    <label class="flex items-center justify-between gap-2">사진 회전
      <select v-model="rotate" :disabled="working || live" class="max-w-44">
        <option v-for="n in [0,90,180,270]" :key="n" :value="n">{{n?'시계 방향 '+n+'°':'원래 방향'}}</option>
      </select>
    </label>
    <label class="secondary-button relative w-full cursor-pointer justify-center focus-within:ring">
      <ScanText :size="18" />{{ working ? '기기에서 읽는 중… '+progress : '영수증 사진 읽기 · 최대 10장' }}
      <input type="file" multiple accept="image/jpeg,image/png,image/webp" :disabled="working || live" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="upload" />
    </label>
    </template>
    <p v-if="!continuous||live||error" class="text-xs leading-5" role="status">{{ correction }} {{ error || '어두운 바닥에 용지 한 장을 펴고 회차와 번호를 함께 찍어 주세요. 잘리면 보정을 끄고 다시 시도하세요.' }}</p>
  </div>
</template>
