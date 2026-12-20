<script setup lang="ts">
import {onUnmounted,ref} from 'vue'
import {histories,reports} from '../../utils/histories'
import {native,webLog,checkNow} from '../../sync'
import {damaged} from '../../book'
import {nextDraw} from '../../utils/results'
const info=ref<{attempt?:number,success?:number,widgetAt?:number,posted?:number,scheduled?:boolean,granted?:boolean,channels?:number,sync?:string,reason?:string,latest?:number[],events?:string[],time?:string}>({})
const online=ref(navigator.onLine),now=ref(Date.now())
function load(){
  online.value=navigator.onLine
  now.value=Date.now()
  if(native)try{info.value=JSON.parse(native.status())}catch{info.value={}}
}
const stamp=(n?:number)=>n?new Date(n).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'기록 없음'
load()
const tick=window.setInterval(()=>{now.value=Date.now()},60000)
onUnmounted(()=>window.clearInterval(tick))
const events=['online','offline','lucky-sync','lucky-status']
events.forEach(e=>window.addEventListener(e,load))
onUnmounted(()=>events.forEach(e=>window.removeEventListener(e,load)))
const includeChannels=ref(false)
function diagnostic(){
  load()
  const text=JSON.stringify({version:'2.6.0',platform:native?'android':'web',online:online.value,
    rounds:[histories.lotto.draws.length,histories.pension.draws.length],
    state:damaged.value?'BOOK_UNREADABLE':!online.value?'OFFLINE':(['lotto','pension'] as const).some(g=>histories[g].draws.length+1<nextDraw(g,now.value).round)?'WAIT_DRAW':'OK',
    ...(native&&includeChannels.value?{channels:(info.value.channels??0)&15,granted:!!info.value.granted}:{})},null,2)
  if(native){native.exportJson(text);return}
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url;link.download='LottoRandom-diagnostics.json';link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const busy=ref(false)
async function check(){
  busy.value=true
  try{await checkNow();load()}finally{busy.value=false}
}
</script>
<template>
  <details class="lab" @toggle="load">
    <summary>갱신·알림 진단 센터</summary>
    <p role="status">{{online?'네트워크 연결 감지':'오프라인'}} · {{native?'Android':'웹'}} · 한국 시간</p>
    <table><thead><tr><th>복권</th><th>기기</th><th>전략</th><th>서버 확인</th></tr></thead>
      <tbody><tr v-for="(game,i) in (['lotto','pension'] as const)" :key="game">
        <td>{{i?'연금':'로또'}}</td><td>{{histories[game].draws.length}}회</td><td>{{reports[game].end}}회</td>
        <td>{{(native?info.latest?.[i]:webLog.latest[i])?(native?info.latest?.[i]:webLog.latest[i])+'회':'—'}}<span v-if="histories[game].draws.length+1<nextDraw(game,now).round"> · 반영 대기</span></td>
      </tr></tbody>
    </table>
    <p>최근 시도 {{stamp(native?info.attempt:webLog.attempt)}}<br>최근 성공 {{stamp(native?info.success:webLog.success)}}</p>
    <p>{{native?info.reason||info.sync:webLog.reason}}</p>
    <template v-if="native">
      <p>백그라운드 {{info.scheduled?'예약됨':'예약 확인 필요'}} · 알림 {{info.granted?'허용':'권한 또는 채널 확인'}} · {{info.time||'즉시'}}</p>
      <p v-for="(label,i) in ['로또 추첨','연금 추첨','로또 당첨','연금 당첨']" :key="label" class="flex justify-between">{{label}} <b>{{(info.channels??0)&(1<<i)?i>1&&damaged?'장부 확인 필요':'켜짐':'꺼짐'}}</b></p>
      <p>추첨·당첨 알림 게시 {{stamp(info.posted)}}<br>위젯 갱신 요청 {{stamp(info.widgetAt)}}</p>
      <p>절전 상태에 따라 늦어질 수 있어요. 게시 시각으로 화면 표시나 열람 여부를 확인할 수 없어요.</p>
    </template>
    <p v-else>웹은 화면이 열려 있을 때 확인해요. 백그라운드 알림과 위젯은 Android 앱에서 사용할 수 있어요.</p>
    <button class="secondary-button" :disabled="busy" @click="check">{{busy?'확인 중…':'지금 이력 확인'}}</button>
    <p>진단 파일에 버전·환경·연결 상태·회차·오류 코드만 담아요. 번호와 장부는 제외해요.</p>
    <label v-if="native"><input type="checkbox" v-model="includeChannels"/> 알림 권한과 채널 상태도 포함</label>
    <button class="secondary-button" @click="diagnostic">진단 파일 저장</button>
    <details><summary>최근 처리 기록</summary>
      <p v-for="(e,i) in (native?info.events:webLog.events)" :key="i">{{e}}</p>
      <a href="https://github.com/Garim12/LottoRandom/actions" class="underline" target="_blank" rel="noopener">예약 실행과 점검 보류 확인 ↗</a>
    </details>
  </details>
</template>
