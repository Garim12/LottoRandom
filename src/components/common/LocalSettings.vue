<script setup lang="ts">
import {computed,ref,onUnmounted,onMounted} from 'vue'
import {native,saveOffline,offlineKey} from '../../sync'
import {histories} from '../../utils/histories'
import {parseCode} from '../../utils/ledger'
import type {StoredLottery} from '../../types/lottery'
import {createLottoEntry,createPensionEntry} from '../../composables/useLotteryStorage'
import {accent,colors} from './palette'
const emit=defineEmits<{save:[item:StoredLottery]}>()
type Row={time:number,type:string,text:string}
const picks=ref(false),rows=ref<Row[]>([]),message=ref(''),bytes=ref(0),busy=ref(false)
const query=ref(''),category=ref('')
const categories:Record<string,string>={paperlotto:'로또 다시 알림',paperpension:'연금 다시 알림',drawlotto:'로또 추첨',drawpension:'연금 추첨',winslotto:'로또 당첨',winspension:'연금 당첨',budget:'예산',claim:'수령 기한',release:'업데이트',test:'테스트'}
const matching=computed(()=>rows.value.filter(r=>(!category.value||r.type===category.value)&&
  (r.text+' '+(categories[r.type]??'')).replace(/\s/g,'').includes(query.value.replace(/\s/g,''))))
function read(){
  try{
    rows.value=JSON.parse(native?.archive?.(picks.value)??'[]')
    bytes.value=new Blob([native?native.snapshot():localStorage.getItem(offlineKey)??'']).size
  }catch{message.value='기기 저장소를 확인할 수 없어요.'}
}
function toggle(value:boolean){picks.value=value;query.value='';category.value='';read()}
function clear(){
  if(!confirm((picks.value?'위젯 번호':'알림 내역')+'를 모두 지울까요? 즐겨찾기는 유지돼요.'))return
  native?.clearArchive(picks.value)
  read()
}
function save(r:Row){
  try {
    if(r.type==='lotto')emit('save',createLottoEntry(parseCode('lotto',r.text).match(/../g)!.map(Number)))
    else {
      const code=parseCode('pension',r.text)
      emit('save',createPensionEntry({group:Number(code[0]),number:code.slice(1)}))
    }
  }catch{message.value='번호를 다시 확인하세요.'}
}
async function refresh(){
  if(native){native.refresh();message.value='갱신을 요청했어요. 당첨 이력에서 결과를 확인하세요.';return}
  busy.value=true
  try{
    await saveOffline()
    message.value='검증한 이력을 이 기기에 저장했어요.'
  }catch{message.value='저장하지 못했어요. 연결 상태나 기기 공간을 확인하세요.'}
  finally{read();busy.value=false}
}
function cleanup(){
  if(!confirm(native?'공유용 임시 PNG를 지울까요? 진행 중인 공유가 끝난 뒤 삭제하세요.':'직접 저장한 이력 사본을 지울까요? 다음 시작 시 내장 이력으로 열립니다.'))return
  try{
    if(native)native.clearSharedImages()
    else localStorage.removeItem(offlineKey)
    message.value=native?'공유용 이미지 정리를 요청했어요.':'이력 사본을 삭제했어요.'
    read()
  }catch{message.value='저장소 정리를 완료하지 못했어요.'}
}
onMounted(()=>{read();window.addEventListener('lucky-status',read);window.addEventListener('lucky-sync',read)})
onUnmounted(()=>{window.removeEventListener('lucky-status',read);window.removeEventListener('lucky-sync',read)})
</script>
<template>
  <section class="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-700 dark:bg-slate-800">
    <h2 class="text-lg font-black">홈 화면 색상</h2>
    <div class="grid grid-cols-2 gap-2">
      <button v-for="(item,key) in colors" :key="key" class="flex min-h-12 items-center justify-center gap-2 rounded-xl font-bold text-white aria-pressed:ring-2 aria-pressed:ring-slate-400 aria-pressed:ring-offset-2" :style="{background:item.color}" :aria-pressed="accent===key" @click="accent=key">{{accent===key?'✓ ':''}}{{item.name}}</button>
    </div>
    <template v-if="native">
      <h2 class="pt-2 text-lg font-black">기기 보관함</h2>
      <div class="grid grid-cols-2 gap-1"><button class="selector-mode" :class="{'selector-mode-active':!picks}" @click="toggle(false)">알림 내역</button><button class="selector-mode" :class="{'selector-mode-active':picks}" @click="toggle(true)">위젯 번호</button></div>
      <p class="text-xs">{{picks?'위젯에서 저장한 번호를 즐겨찾기에 추가할 수 있어요.':'이 버전부터 발송한 앱 알림을 기록해요.'}} 최근 100건만 보관해요.</p>
      <div v-if="!picks" class="flex flex-wrap gap-2">
        <input v-model="query" type="search" placeholder="알림 검색" aria-label="알림 검색" class="min-h-11 w-32 flex-1 rounded-xl border px-3">
        <select v-model="category" aria-label="알림 종류" class="min-h-11 rounded-xl border px-2 dark:bg-slate-900"><option value="">모든 알림</option><option v-for="(label,key) in categories" :key="key" :value="key">{{label}}</option></select>
      </div>
      <p v-if="rows.length&&!matching.length" role="status">검색 결과가 없어요.</p>
      <div class="max-h-80 overflow-auto">
        <p v-if="!rows.length">보관한 항목이 없어요.</p>
        <div v-for="(r,i) in matching" :key="i" class="space-y-1 border-t border-slate-300/50 py-3">
          <small>{{new Date(r.time).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}} · 한국 시간</small>
          <p class="font-bold">{{picks?r.type==='lotto'?'로또 · ':'연금복권 · ':''}}{{r.text}}</p>
          <button v-if="picks" class="secondary-button" @click="save(r)">즐겨찾기 추가</button>
        </div>
      </div>
      <button v-if="rows.length" class="secondary-button" @click="clear">{{picks?'위젯 번호':'알림 내역'}} 비우기</button>
    </template>
    <h2 class="pt-2 text-lg font-black">오프라인 데이터</h2>
    <p>로또 {{histories.lotto.draws.length}}회 · 연금복권 {{histories.pension.draws.length}}회</p>
    <p class="text-xs">내장 자료 외에 저장한 당첨 이력과 분석 자료 {{(bytes/1024).toFixed(1)}} KB</p>
    <p class="text-xs leading-5">{{native?'앱의 이력은 자동 갱신돼요. 공유할 때 만든 임시 이미지만 정리할 수 있어요.':'웹앱이 오프라인에서 열리면 이력 사본을 우선 확인해요. 브라우저가 저장 공간을 정리하면 사본이 사라질 수 있어요.'}} 구매 기록과 즐겨찾기는 유지해요.</p>
    <div class="flex flex-wrap gap-2">
      <button class="secondary-button" :disabled="busy" @click="refresh">{{native?'이력 갱신 요청':'최신 이력 저장'}}</button>
      <button class="secondary-button" :disabled="busy||(!native&&!bytes)" @click="cleanup">{{native?'공유 이미지 정리':'이력 사본 삭제'}}</button>
    </div>
    <p role="status">{{message}}</p>
  </section>
</template>
