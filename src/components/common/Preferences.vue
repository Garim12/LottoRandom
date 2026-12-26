<script setup lang="ts">
import {jump,backupState,failed,recoverPersonal} from '../../workspace'
import {weekly,update,weeklyDamaged,recoverWeekly} from '../../weekly'
import {persistDrafts} from '../../drafts'
import Resources from './Resources.vue'
import {deskError,resetDesk} from '../../desk'
import Practice from './Practice.vue'
import BuyCalendar from './BuyCalendar.vue'
import FavoriteChecklist from './FavoriteChecklist.vue'
import HomeEditor from './HomeEditor.vue'
import ListRow from './ListRow.vue'
import PrizeCalculator from './PrizeCalculator.vue'
import RoundDesk from './RoundDesk.vue'
import RoundDetail from './RoundDetail.vue'
import SmartWeek from './SmartWeek.vue'
import StoreMap from './StoreMap.vue'
import {accent,colors} from './palette'
import {dayKST} from '../../utils/ledger'
import {ALargeSmall,Bell,BookOpen,Calculator,CalendarDays,CalendarRange,ChartPie,Download,EyeOff,Fingerprint,FlaskConical,HardDrive,Heart,History,House,LayoutGrid,ListChecks,MapPin,Moon,NotebookPen,Palette,ScanLine,ShieldCheck,TicketCheck} from 'lucide-vue-next'
import Diagnostics from './Diagnostics.vue'
import {simple,large,contrast,haptic,feedback} from '../../display'
import { ref, onUnmounted } from 'vue'
import LocalSettings from './LocalSettings.vue'
import type {LotteryTab,StoredLottery} from '../../types/lottery'
import {budgetEnabled} from './budget'
import { native } from '../../sync'
import { damaged, ticketData, claimData } from '../../book'
import { histories, syncStatus } from '../../utils/histories'
defineProps<{ dark: boolean, favorites: StoredLottery[], recent: number }>()
const emit=defineEmits<{ saveWidget:[item:StoredLottery],theme: [], book: [], guide: [], scan: [], cover: [], register:[item:StoredLottery], desk:[game:LotteryTab], review:[start:string,filter:string], open:['favorites'|'history'] }>()
const tool=defineModel<string>('tool',{required:true})
function show(name:string){tool.value=name;window.scrollTo({top:0,behavior:'instant'})}
function open(tab:typeof jump.value){jump.value=tab;emit('book')}
const now=ref(Date.now())
const timer=setInterval(()=>{now.value=Date.now()},1000)
onUnmounted(()=>clearInterval(timer))
const repeatMessage=ref('')
const reminders={repeatlotto:'로또',repeatpension:'연금복권'}
function moveReminder(key:keyof typeof reminders,delay:number){
  if(!confirm(reminders[key]+' 다시 알림을 지금부터 '+delay+'시간 뒤로 바꿀까요?'))return
  repeatMessage.value=native?.reschedule(key.slice(6),delay)?'예약 시간을 변경했어요.':'변경할 수 없어요. 최신 회차와 미확인 용지를 확인하세요.'
  refresh()
}
const status = ref({ probeDraw:0,probeWin:0,privacy:false, repeatlotto:0,repeatpension:0,conceal:0,channels:0, claims:false,updates:false,draw:false, wins:false, granted:false, version:'', update:'', scheduled:false, locked:false, time:'', style:'green', widgets:[] as {id:number,style:string,size:string,mode?:string,layout?:string}[] })
const changes={
  '2.7.0':'새 화면 디자인과 색 선택, 공식 구매 화면의 번호 표시, 앱 잠금 보강, 입력과 필터 유지 개선',
  '2.6.1':'생성 번호로 구매 준비, 연금복권 조별 선택과 세트, 동행복권 상품 연결, 구매 내역 JSON 대조',
  '2.6.0':'온라인 구매 대조와 예치금 장부, 월 마감, 초안 금고, 난수 비교, 알림 도착 시험',
  '2.5.0':'미수령 대조, 입금 예정표, 초안 유지, 복원 예행연습, AI 실험 노트',
  '2.4.0':'주간 결산, 용지 대조, 전략 실험, 번호 컬렉션, 정정 확인, 실제 입금과 위젯',
  '2.3.0':'저장 보호, 복구 센터, 압축 백업, 통합 보관함, 전략 탭, 간편 비율, 선택 자료 관리',
  '2.2.0':'전략 진단, 복권별 채점, 가중치 이력, 분산 비교, 모의 추첨과 PDF·엑셀 보고서',
  '2.1.0':'갱신 진단, 사전 평가와 이동 검증, 프리셋 이력, 선택 병합, 숫자 대조, 회차별 내 번호와 위젯, 간편 모드 및 접근성',
  '2.0.0':'이달의 내 복권, 전략 조합과 과적합 점검, 히트맵, 중복 최소화, 연간 리포트와 PDF, 연속 인식, 공유 디자인, 위젯 배치와 자동 백업',
  '1.9.0':'장기 안정성, 프리셋 동시 비교, 조합별 분석과 구매 전 검사, 지출 전망, 수령 기한 달력, OCR 신뢰도, 알림 검색과 개별 설정, 위젯 색상, 전체 백업',
  '1.8.0':'전략 순위 및 비교 그래프, 프리셋 백테스트, 역대 당첨 조회, 통합 백업, 복권별 지출, 원근 보정, 알림 및 위젯 보관함, 테마와 오프라인 관리',
  '1.7.0':'전략 프리셋, 번호 선택 이유, 유사도 비교, 예산 알림, 사진 원본 대조와 인식 개선, 구매 일괄 수정·삭제와 실행 취소, 결과 이미지 공유, Android 위젯 뽑기, 홈과 다크 모드 개선, 업데이트 내역',
  '1.6.0':'회차 지정 백테스트, 출현 통계, 영수증 묶음 등록, 구매 검색·수정, 홈 편집과 알림 회차 이동',
  '1.5.0':'실시간 용지 인식, 수령 기한 관리와 위젯 크기 설정',
  '1.4.0':'사진 QR, 판매점 즐겨찾기, 당첨 상세와 세후 계산기',
  '1.3.0':'첫 실행 가이드, 월별 성적, 엑셀 내보내기와 판매점 거리순 보기',
}
const designs = [
  {key:'green',label:'포레스트',color:'bg-[#064e3b] text-white'},
  {key:'paper',label:'크림',color:'bg-amber-50 text-[#022c22]'},
  {key:'night',label:'밤하늘',color:'bg-linear-to-r from-slate-950 to-violet-950 text-amber-200'},
]
function setTime(e: Event) {
  const value = (e.target as HTMLInputElement).value
  if (value) native?.delivery(value)
}
function refresh() {
  if (native) status.value = JSON.parse(native.status())
}
refresh()
window.addEventListener('lucky-status', refresh)
onUnmounted(() => window.removeEventListener('lucky-status', refresh))
function toggle(index:number) {
  native?.selectChannels(status.value.channels^(1<<index),histories.lotto.draws.length,histories.pension.draws.length,ticketData())
  refresh()
}
function widgetText(game:'lotto'|'pension'){
  const d=histories[game].draws.at(-1)!
  return ('numbers' in d?d.numbers.join(' '):d.group+'조 '+d.number)+' + '+d.bonus
}
const color=ref(status.value.style?.startsWith('#')?status.value.style:'#155e75')
const widgetContrast=()=> {
  const [r=0,g=0,b=0]=color.value.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
  return r*.2126+g*.7152+b*.0722>.179?'#000':'#fff'
}
</script>
<template>
  <section v-if="!tool" class="space-y-3">
    <nav class="card py-4!" aria-labelledby="menu-lottery">
      <h2 id="menu-lottery" class="menu">복권</h2>
      <ListRow :icon="ScanLine" label="산 복권 등록하기" @click="$emit('scan')"/>
      <ListRow :icon="NotebookPen" label="구매 계획" @click="open('구매 계획')"/>
      <ListRow :icon="CalendarRange" label="회차별 당첨 결과" @click="show('회차별 당첨 결과')"/>
      <ListRow :icon="TicketCheck" label="회차별 내 번호" @click="show('회차별 내 번호')"/>
      <ListRow :icon="ListChecks" label="저장한 번호 구매 체크" @click="show('저장한 번호 구매 체크')"/>
      <ListRow :icon="MapPin" label="판매점 찾기" @click="show('판매점 찾기')"/>
      <ListRow :icon="Calculator" label="당첨금 세금 계산" @click="show('당첨금 세금 계산')"/>
    </nav>
    <nav class="card py-4!" aria-labelledby="menu-record">
      <h2 id="menu-record" class="menu">기록</h2>
      <ListRow :icon="Heart" label="저장한 번호" :value="favorites.length+'개'" @click="$emit('open','favorites')"/>
      <ListRow :icon="History" label="최근 만든 번호" :value="recent+'개'" @click="$emit('open','history')"/>
      <ListRow :icon="CalendarDays" label="구매 달력과 예산" @click="show('구매 달력과 예산')"/>
      <ListRow :icon="ChartPie" label="주간 결산과 한도" @click="show('주간 결산과 한도')"/>
      <ListRow :icon="ShieldCheck" label="백업과 복원" :note="backupState" @click="open('백업')"/>
    </nav>
    <div class="card py-4!" role="group" aria-labelledby="menu-app">
      <h2 id="menu-app" class="menu">앱 설정</h2>
      <label class="list-row"><span class="grid w-7 place-items-center text-slate-500 dark:text-slate-300"><Moon :size="21" aria-hidden="true"/></span><b class="flex-1">다크 모드</b><input type="checkbox" role="switch" class="switch" :checked="dark" @change="$emit('theme')"/></label>
      <label class="list-row"><span class="grid w-7 place-items-center text-slate-500 dark:text-slate-300"><ALargeSmall :size="22" aria-hidden="true"/></span><b class="flex-1">큰 글씨</b><input v-model="large" type="checkbox" role="switch" class="switch"/></label>
      <ListRow :icon="Palette" label="색과 사용 방식" :value="colors[accent].name" @click="show('색과 사용 방식')"/>
      <ListRow :icon="House" label="홈 화면 편집" @click="show('홈 화면 편집')"/>
      <template v-if="native">
        <ListRow :icon="Bell" label="알림" @click="show('알림')"/>
        <ListRow :icon="LayoutGrid" label="홈 위젯" @click="show('홈 위젯')"/>
        <ListRow :icon="Fingerprint" label="앱 잠금과 화면 보호" :value="status.locked?'켜짐':'꺼짐'" @click="show('앱 잠금과 화면 보호')"/>
      </template>
      <ListRow :icon="EyeOff" label="화면 가리기" @click="$emit('cover')"/>
      <ListRow :icon="HardDrive" label="저장 공간과 진단" @click="show('저장 공간과 진단')"/>
    </div>
    <nav class="card py-4!" aria-labelledby="menu-help">
      <h2 id="menu-help" class="menu">도움말</h2>
      <ListRow :icon="BookOpen" label="사용 가이드 다시 보기" @click="$emit('guide')"/>
      <ListRow :icon="FlaskConical" label="가상 용지로 연습하기" @click="show('가상 용지로 연습하기')"/>
      <ListRow :icon="Download" :label="native?'앱 업데이트':'Android 앱과 업데이트'" @click="show('앱 업데이트')"/>
    </nav>
  </section>
  <section v-else class="tool space-y-3">
    <RoundDetail v-if="tool==='회차별 당첨 결과'" open/>
    <RoundDesk v-else-if="tool==='회차별 내 번호'" :now="now" @open="$emit('desk',$event)"/>
    <FavoriteChecklist v-else-if="tool==='저장한 번호 구매 체크'" open :now="now" :favorites="favorites" @register="$emit('register',$event)"/>
    <StoreMap v-else-if="tool==='판매점 찾기'" open/>
    <PrizeCalculator v-else-if="tool==='당첨금 세금 계산'" open/>
    <SmartWeek v-else-if="tool==='주간 결산과 한도'" :today="dayKST(now)" @review="(start,state)=>$emit('review',start,state)"/>
    <HomeEditor v-else-if="tool==='홈 화면 편집'"/>
    <Practice v-else-if="tool==='가상 용지로 연습하기'" open/>
    <template v-else-if="tool==='구매 달력과 예산'">
      <BuyCalendar :today="dayKST(now)"/>
      <article>
        <label class="list-row"><span class="flex-1"><b>예산 자동 알림</b></span><input type="checkbox" role="switch" class="switch" v-model="budgetEnabled" @change="($event.target as HTMLInputElement).checked && native?.budgetPermission()"/></label>
        <p>달력에서 한 달 예산을 정하면 이번 달 구매액이 80%와 100%에 도달할 때 화면에 알려드려요. Android에서는 권한이 있으면 단계별로 한 번씩 기기 알림도 보내요.</p>
        <p v-if="native && budgetEnabled && !status.granted">기기 설정에서 알림을 허용하세요.</p>
      </article>
    </template>
    <template v-else-if="tool==='색과 사용 방식'">
      <article>
        <h2>앱 색</h2>
        <div class="grid grid-cols-2 gap-2">
          <button v-for="(item,key) in colors" :key="key" class="flex min-h-13 items-center justify-center gap-2 rounded-2xl font-bold text-white" :style="{background:item.color}" :aria-pressed="accent===key" @click="accent=key">{{accent===key?'✓ ':''}}{{item.name}}</button>
        </div>
      </article>
      <article>
        <h2>사용 방식</h2>
        <div class="seg"><button v-for="(name,i) in ['간편 모드','전문가 모드']" :key="name" :aria-pressed="simple===!i" @click="simple=!i">{{name}}</button></div>
        <p>{{simple?'홈에 핵심 정보만 보여 주고 기본 무작위로 만들어요. 자세한 분석은 전문가 모드에서 볼 수 있어요.':'모든 조건과 전략 분석을 쓸 수 있어요.'}}</p>
        <label class="list-row"><span class="flex-1"><b>고대비 표시</b></span><input type="checkbox" role="switch" class="switch" v-model="contrast"/></label>
        <label class="list-row"><span class="flex-1"><b>메뉴 진동</b><small>지원하는 기기에서만 울려요</small></span><input type="checkbox" role="switch" class="switch" v-model="haptic" @change="feedback"/></label>
        <label class="list-row"><span class="flex-1"><b>지난번 조건과 번호 이어서 쓰기</b><small>다음에 열 때 조건과 복권별 최근 번호를 되살려요</small></span><input type="checkbox" role="switch" class="switch" v-model="persistDrafts"/></label>
        <label class="list-row"><span class="flex-1"><b>내 전략 성향 분석</b></span><input type="checkbox" role="switch" class="switch" :checked="weekly.analyze" @change="update({analyze:!weekly.analyze})"/></label>
        <button class="secondary-button" v-if="weekly.pause" @click="update({pause:''})">쉬어가기 해제</button>
      </article>
    </template>
    <template v-else-if="tool==='저장 공간과 진단'">
      <article v-if="deskError||failed||weeklyDamaged">
        <button v-if="deskError" class="secondary-button" @click="resetDesk">손상된 예치금 · 마감 · 실험 원본 보관 후 초기화</button>
        <button v-if="failed" class="secondary-button" @click="recoverPersonal">손상된 목록·실험 노트 원본 보관 후 초기화</button>
        <button v-if="weeklyDamaged" class="secondary-button" @click="recoverWeekly">손상된 주간 기록 원본 보관 후 초기화</button>
      </article>
      <LocalSettings @save="$emit('saveWidget',$event)"/>
      <Resources/>
      <Diagnostics/>
    </template>
    <template v-else-if="tool==='앱 업데이트'">
      <article v-if="native">
        <h2>앱 업데이트 · v{{ status.version }}</h2>
        <label class="flex min-h-12 items-center justify-between font-bold">새 버전 알림
          <input type="checkbox" role="switch" class="switch" :checked="status.updates" @change="native?.releaseAlerts(!status.updates)"/>
        </label>
        <p>알림을 켜면 하루 한 번 새 버전을 확인하고, 새 APK가 공개되면 버전별로 한 번 알려드려요. 설치는 직접 선택해요. Android의 ‘추첨 결과와 당첨’ 알림 채널을 함께 사용해요.</p>
        <p v-if="status.updates && !status.granted">기기 설정에서 앱 알림을 허용하세요.</p>
        <p>GitHub Releases에서 버전을 확인하고 동의하면 APK를 내려받아요. 서명을 확인한 뒤 Android 설치 화면에서 직접 업데이트하세요.</p>
        <button class="secondary-button" @click="native.update()">새 버전 확인</button>
        <p role="status">{{ status.update }}</p>
      </article>
      <article v-else>
      <h2>Android 앱</h2>
      <p>자동 추첨 알림, 백그라운드 갱신과 홈 위젯을 지원해요. 웹에서 구매 기록을 백업한 뒤 앱의 내 복권에서 복원하세요.</p>
      <a class="secondary-button" href="https://github.com/Garim12/LottoRandom/releases/latest" rel="noopener" target="_blank">최신 APK 보기</a>
      </article>
      <article>
        <h2>업데이트 내역</h2>
      <details v-for="(desc,v) in changes" :key="v" :open="v==='2.7.0'">
        <summary class="cursor-pointer py-2 font-bold">v{{v}} {{v==='2.7.0'?'· 현재 버전':''}}</summary>
        <p>{{desc}}</p>
        <a class="inline-block py-2 text-sm underline" :href="'https://github.com/Garim12/LottoRandom/releases/tag/v'+v" target="_blank" rel="noopener">배포 내역 보기</a>
      </details>
      </article>
    </template>
    <template v-else-if="native">
      <article v-if="tool==='앱 잠금과 화면 보호'">
        <button class="list-row" role="switch" :aria-checked="status.locked" @click="native.lock()"><b class="flex-1">생체인증 앱 잠금</b><span class="font-semibold" :class="{point:status.locked}">{{ status.locked ? '켜짐' : '꺼짐' }}</span></button>
        <p>앱을 열거나 다른 앱에서 돌아오면 지문·얼굴 또는 기기 화면 잠금으로 인증해요. 잠금을 켜면 화면 캡처를 제한하고 개인 당첨 알림 내용을 숨겨요.</p>
        <label class="list-row"><span class="flex-1"><b>화면 캡처와 최근 앱 미리보기 보호</b><small>앱 잠금을 쓰는 동안에는 계속 보호해요</small></span><input type="checkbox" role="switch" class="switch" :checked="status.privacy" @change="native.privacy(!status.privacy);refresh()"/></label>
      </article>
      <article v-else-if="tool==='알림'">
        <label>결과 표시
          <select class="w-full min-h-11 border rounded-xl dark:bg-slate-900" :value="status.conceal" @change="native?.conceal(Number(($event.target as HTMLSelectElement).value))">
            <option v-for="(n,i) in ['기본 표시','당첨 여부만','결과 가리기','앱 이름만']" :key="n" :value="i">{{n}}</option>
          </select>
        </label>
        <p>당첨 알림을 허용한 복권은 미확인 용지 수를 기기에 보관해요. 추첨·당첨 알림에서 1시간 또는 하루 뒤에 한 번 더 받을 수 있어요. 앱 잠금 시 상세 내용은 숨겨요.</p>
        <label v-for="(name,field) in ['로또 추첨 결과','연금복권 추첨 결과','로또 당첨','연금복권 당첨']" :key="field" class="flex min-h-12 items-center justify-between font-bold">
          {{ name }}<input type="checkbox" role="switch" class="switch" :checked="!!(status.channels & (1<<field))" @change="toggle(field)" />
        </label>
        <label class="flex min-h-12 items-center justify-between font-bold">당첨금 수령 기한
          <input type="checkbox" :checked="status.claims" role="switch" class="switch" @change="native?.claimAlerts(!status.claims,claimData())"/>
        </label>
        <p>수령 알림은 한국 시간 오전 9시와 갱신 시 확인해요. 30일·7일·하루 전과 당일에 각 구간 한 번씩 알려드려요. 용지의 실제 기한을 입력하기 전에는 추첨일 1년 뒤를 임시로 사용해요. 기한 알림용 미수령 번호·회차·입력일 사본은 알림을 끄면 지워요.</p>
        <fieldset class="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-900">
          <legend class="text-sm font-bold">알림 시각</legend>
          <div class="grid grid-cols-2 gap-2">
            <button class="selector-mode" :class="{'selector-mode-active':!status.time}" :aria-pressed="!status.time" @click="native.delivery('')">확인 즉시</button>
            <button class="selector-mode" :class="{'selector-mode-active':!!status.time}" :aria-pressed="!!status.time" @click="native.delivery(status.time || '09:00')">시간 지정</button>
          </div>
          <label v-if="status.time" class="flex flex-wrap items-center justify-between gap-2 text-sm">기기 현지 시간
            <input class="min-h-11 rounded-xl border px-3" type="time" :value="status.time" required @change="setTime"/>
          </label>
          <p v-if="status.time">새 결과를 확인한 뒤 처음 돌아오는 {{ status.time }}에 모아서 알려드려요. 절전 상태에서는 늦어질 수 있어요.</p>
        </fieldset>
        <p v-if="damaged" role="alert">구매 기록을 복원할 때까지 당첨 알림 검사를 보류해요.</p>
        <p>설정 이후 새로 반영되는 회차부터 알려드려요. 당첨 알림을 켜면 복권 종류·회차·번호를 앱 내부에 추가로 보관하고, 끄면 이 사본을 지워요.</p>
        <template v-for="(name,k) in reminders" :key="k">
          <div v-if="status[k]>Date.now()" class="paper24">
            <b>{{name}} 다시 알림 · {{new Date(status[k]).toLocaleString('ko-KR')}}</b>
            <button v-for="n in [1,24]" :key="n" class="secondary-button" @click="moveReminder(k,n)">{{n}}시간 뒤로 변경</button>
          </div>
        </template>
        <p role="status" v-if="repeatMessage">{{repeatMessage}}</p>
        <p v-if="!status.granted">알림 권한이 꺼져 있어요. Android 앱 설정에서 알림을 허용해 주세요.</p>
        <p>아래 시험은 같은 시스템 알림 채널을 사용해요. 시험 알림을 누르고 돌아오면 직접 확인 시각이 표시돼요.</p>
        <div v-for="k in (['draw','win'] as const)" :key="k">
          <button class="secondary-button" @click="native?.probe(k)">{{k==='draw'?'추첨':'당첨'}} 알림 도착 시험</button>
          <p>마지막 직접 확인 · {{status[k==='draw'?'probeDraw':'probeWin']?new Date(status[k==='draw'?'probeDraw':'probeWin']).toLocaleString('ko-KR'):'기록 없음'}}</p>
        </div>
        <button class="secondary-button" @click="refresh">확인 기록 새로고침</button>
        <button class="secondary-button" @click="native.preview()">테스트 알림 보내기</button>
      </article>
      <article v-else-if="tool==='홈 위젯'">
        <p>위젯의 뽑기를 누르면 해당 복권 무작위 조합을 표시해요. 결과를 누르거나 위젯이 갱신되면 당첨번호로 돌아와요. 저장을 누르면 아래 위젯 번호 보관함에 남아요.</p>
        <p>{{ status.scheduled ? '백그라운드 갱신 예약됨' : '갱신 예약 확인 필요' }} · 절전 상태와 네트워크에 따라 늦어질 수 있어요.</p>
        <p>{{ syncStatus }}</p>
        <p>기본 디자인을 선택하세요. 개별 설정을 한 위젯은 그대로 유지돼요.</p>
        <div class="grid grid-cols-3 gap-2">
          <button v-for="d in designs" :key="d.key" class="rounded-xl p-1 text-xs font-bold aria-pressed:ring-2 aria-pressed:ring-emerald-500" :aria-pressed="d.key===status.style" @click="native.design(d.key)">
            <span class="mb-2 grid h-15 content-center gap-1 rounded-lg px-2" :class="d.color" aria-hidden="true">
              <span class="flex gap-0.5" :class="{'justify-center':d.key==='night'}"><i v-for="n in 6" :key="n" class="size-1.5 rounded-full bg-current"></i></span>
              <i class="block h-1 w-3/4 rounded bg-current opacity-60" :class="{'mx-auto':d.key==='night'}"></i>
            </span>{{ d.label }}
          </button>
        </div>
        <label class="flex items-center justify-between font-bold">사용자 색상<input type="color" v-model="color" class="h-12 w-16"></label>
        <div class="space-y-2 rounded-2xl p-4 text-sm font-bold tabular-nums" :style="{backgroundColor:color,color:widgetContrast()}" aria-label="위젯 색상 미리보기">
          <div v-for="game in (['lotto','pension'] as const)" :key="game" class="flex justify-between gap-1">
            <span>{{game==='lotto'?'로또':'연금복권'}} {{histories[game].draws.length}}회<br>{{widgetText(game)}}</span><span class="self-center">뽑기</span>
          </div>
        </div>
        <button class="secondary-button" @click="native.design(color)">{{status.style===color?'✓ 적용된 기본 색상':'기본 위젯에 색상 적용'}}</button>
        <div v-for="w in status.widgets" :key="w.id" class="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
          위젯 #{{ w.id }}
          <select class="min-h-11 rounded-xl border px-2 dark:bg-slate-900" :aria-label="'위젯 내용 '+w.id" :value="w.mode||'draw'" @change="native?.widgetMode(w.id,($event.target as HTMLSelectElement).value)">
            <option v-for="(label,k) in {papers:'미확인 용지',draw:'당첨번호',next:'추첨 일정',status:'회차와 갱신 시각',mine:'내 복권 장수',wins:'내 당첨 장수',private:'정보 숨김'}" :key="k" :value="k">{{label}}</option>
          </select>
          <p class="w-full text-xs">내 복권·당첨 장수는 해당 당첨 알림이 켜지고 앱 잠금이 꺼져 있을 때만 표시해요. 아래는 기본 번호 배치 예시예요.</p>
          <select class="min-h-11 rounded-xl border px-2 dark:bg-slate-900" :aria-label="'위젯 배치 '+w.id" :value="w.layout||'both'" @change="native?.widgetLayout(w.id,($event.target as HTMLSelectElement).value)">
            <option v-for="(label,k) in {both:'모두 · 왼쪽','both-center':'모두 · 가운데',lotto:'로또만 · 왼쪽','lotto-center':'로또만 · 가운데',pension:'연금만 · 왼쪽','pension-center':'연금만 · 가운데'}" :key="k" :value="k">{{label}}</option>
          </select>
          <div class="w-full rounded-xl bg-slate-900 p-3 text-xs leading-6 text-white" :class="{'text-center':w.layout?.endsWith('-center')}">
            <div v-if="!w.layout?.startsWith('pension')">로또 {{widgetText('lotto')}}</div>
            <div v-if="!w.layout?.startsWith('lotto')">연금 {{widgetText('pension')}}</div>
          </div>
          <select class="min-h-11 rounded-xl border px-2 dark:bg-slate-900" :aria-label="'위젯 디자인 '+w.id" :value="w.style" @change="native?.widgetStyle(w.id,($event.target as HTMLSelectElement).value)">
            <option value="">기본 디자인</option>
            <option v-if="w.style.startsWith('#') && w.style!==color" :value="w.style">{{w.style}}</option>
            <option :value="color">선택 색상 {{color}}</option>
            <option v-for="d in designs" :key="d.key" :value="d.key">{{d.label}}</option>
          </select>
          <select class="min-h-11 rounded-xl border px-2 dark:bg-slate-900" :aria-label="'위젯 크기 '+w.id" :value="w.size" @change="native?.widgetSize(w.id,($event.target as HTMLSelectElement).value)">
            <option value="auto">자동 크기</option><option value="small">작게</option><option value="normal">기본</option><option value="large">크게 · 추첨일</option>
          </select>
        </div>
        <p>홈 화면에서 위젯을 길게 눌러 영역을 늘리거나 줄이세요. 위젯마다 표시 크기와 디자인을 고를 수 있어요. 공간이 좁으면 내용에 맞춰 축소해요.</p>
        <button class="secondary-button mr-2" @click="refresh">위젯 목록 갱신</button>
        <button class="secondary-button mr-2" @click="native.refresh()">지금 확인</button>
        <button class="secondary-button" @click="native.widget()">홈 화면 위젯 추가</button>
      </article>
    </template>
  </section>
</template>
<style scoped>
@reference "../../style.css";
article { @apply space-y-3 rounded-3xl border-0 bg-white p-5 dark:bg-slate-800; }
h2 { @apply text-lg font-black; }
h2.menu { @apply mb-1 text-sm font-semibold text-slate-500 dark:text-slate-300; }
p { @apply text-sm leading-6 text-slate-600 dark:text-slate-300; }
</style>
