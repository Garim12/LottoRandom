<script setup lang="ts">
import {ref,onMounted} from 'vue'
import {native} from '../../sync'
const used=ref(''),status=ref(''),busy=ref(false)
import {openBook,seal} from '../../utils/vault'
import {histories} from '../../utils/histories'
const name='lucky-resources-v23'
const test=ref('')
async function probe(){
 const report=['내장 이력 · 로또 '+histories.lotto.draws.length+'회 / 연금 '+histories.pension.draws.length+'회']
 const key='lucky-test-'+Date.now()
 try{localStorage.setItem(key,'1');report.push(localStorage.getItem(key)==='1'?'저장 가능':'저장 실패');localStorage.removeItem(key)}catch{report.push('저장 불가')}
 try{
   const result=await openBook(await seal('{"version":1,"purchases":[]}',key),key)
   if(!result.purchases.length)report.push('시험 장부 암호화·복원 성공')
 }catch{report.push('암호화·복원 확인 필요')}
 try{
   const paths=['eng.traineddata','kor.traineddata','tesseract-core-lstm.wasm.js','worker.min.js']
   const all=await Promise.all(paths.map(f=>native?fetch(import.meta.env.BASE_URL+'ocr/'+f):caches.match(import.meta.env.BASE_URL+'ocr/'+f)))
   report.push(all.every(r=>r?.ok)?'사진 인식 자료 4개 준비됨':'사진 인식 자료 다운로드 필요')
   if(!native)report.push(navigator.serviceWorker?.controller&&await caches.match(import.meta.env.BASE_URL+'index.html')?'앱 시작 화면 저장됨':'온라인에서 새로고침 필요')
 }catch{report.push('오프라인 자료 확인 필요')}
 test.value=report.join(' · ')
}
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
<button class="secondary-button" @click="probe">오프라인 준비 점검</button><p role="status">{{test}}</p><p>{{used}}</p><p v-if="native">앱에는 사진 인식 자료가 포함돼요.</p>
<template v-else><p>사진 인식과 지도는 사용 시 내려받아요. 사진 인식 자료는 약 11.4 MB예요.</p>
<button class="secondary-button" :disabled="busy" @click="manage(false)">사진 인식 미리 받기</button>
<button class="secondary-button" :disabled="busy" @click="manage(true)">사진·지도 캐시 비우기</button>
<p role="status">{{status}}</p></template></details></template>
