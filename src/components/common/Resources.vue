<script setup lang="ts">
import {ref,onMounted} from 'vue'
import {native} from '../../sync'
const used=ref(''),status=ref(''),busy=ref(false)
const name='lucky-resources-v23'
async function read(){
  try{
    const e=await navigator.storage.estimate()
    used.value='사이트 사용량 '+((e.usage??0)/1e6).toFixed(1)+' MB'
  }catch{used.value='저장 공간 정보 없음'}
}
onMounted(read)
async function manage(clear:boolean){
  busy.value=true
  try{
    if(clear){await caches.delete(name);status.value='선택 자료를 지웠어요.'}
    else{
      const cache=await caches.open(name)
      const files=['eng.traineddata','kor.traineddata','tesseract-core-lstm.wasm.js','worker.min.js']
      for(const [i,f] of files.entries()){
        status.value='사진 인식 자료 저장 중 '+(i+1)+' / 4'
        await cache.add(import.meta.env.BASE_URL+'ocr/'+f)
      }
      status.value='오프라인 사진 인식 자료를 저장했어요.'
    }
    await read()
  }catch{status.value='연결과 기기 공간을 확인하고 다시 시도하세요.'}
  finally{busy.value=false}
}
</script>
<template><details class="lab"><summary>저장 공간 · 선택 자료</summary>
<p>{{used}}</p><p v-if="native">앱에는 사진 인식 자료가 포함돼요.</p>
<template v-else><p>사진 인식과 지도는 사용 시 내려받아요. 사진 인식 자료는 약 11.4 MB예요.</p>
<button class="secondary-button" :disabled="busy" @click="manage(false)">사진 인식 미리 받기</button>
<button class="secondary-button" :disabled="busy" @click="manage(true)">사진·지도 캐시 비우기</button>
<p role="status">{{status}}</p></template></details></template>
