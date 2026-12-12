<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { native } from '../../sync'
import { damaged, ticketData } from '../../book'
import { histories, syncStatus } from '../../utils/histories'
defineProps<{ dark: boolean }>()
defineEmits<{ theme: [], book: [] }>()
const status = ref({ draw:false, wins:false, granted:false, version:'', update:'', scheduled:false })
function refresh() {
  if (native) status.value = JSON.parse(native.status())
}
refresh()
window.addEventListener('lucky-status', refresh)
onUnmounted(() => window.removeEventListener('lucky-status', refresh))
function toggle(field: 'draw'|'wins') {
  const s = status.value
  s[field] = !s[field]
  native?.alerts(s.draw,s.wins,histories.lotto.draws.length,histories.pension.draws.length,ticketData())
  refresh()
}
</script>
<template>
  <section class="mx-auto max-w-xl space-y-4 text-slate-900 dark:text-white">
    <h1 class="text-2xl font-black">설정</h1>
    <article>
      <button class="flex min-h-11 w-full items-center justify-between font-bold" role="switch" :aria-checked="dark" @click="$emit('theme')">다크 모드<span>{{ dark ? '켜짐' : '꺼짐' }}</span></button>
      <button class="secondary-button" @click="$emit('book')">내 복권 · 암호화 백업과 복원</button>
    </article>
    <template v-if="native">
      <article>
        <h2>추첨 알림</h2>
        <label v-for="(name,field) in {draw:'새 추첨 결과',wins:'내 구매 번호 당첨'}" :key="field" class="flex min-h-12 items-center justify-between font-bold">
          {{ name }}<input type="checkbox" class="size-6 accent-emerald-700" :checked="status[field]" @change="toggle(field)" />
        </label>
        <p v-if="damaged" role="alert">구매 기록을 복원할 때까지 당첨 알림 검사를 보류해요.</p>
        <p>설정 이후 새로 반영되는 회차부터 알려드려요. 당첨 알림을 켜면 복권 종류·회차·번호를 앱 내부에 추가로 보관하고, 끄면 이 사본을 지워요.</p>
        <p v-if="!status.granted">알림 권한이 꺼져 있어요. Android 앱 설정에서 알림을 허용해 주세요.</p>
        <button class="secondary-button" @click="native.preview()">테스트 알림 보내기</button>
      </article>
      <article>
        <h2>당첨 이력과 위젯</h2>
        <p>{{ status.scheduled ? '백그라운드 갱신 예약됨' : '갱신 예약 확인 필요' }} · 절전 상태와 네트워크에 따라 늦어질 수 있어요.</p>
        <p>{{ syncStatus }}</p>
        <button class="secondary-button mr-2" @click="native.refresh()">지금 확인</button>
        <button class="secondary-button" @click="native.widget()">홈 화면 위젯 추가</button>
      </article>
      <article>
        <h2>앱 업데이트 · v{{ status.version }}</h2>
        <p>GitHub Releases에서 버전을 확인하고 동의하면 APK를 내려받아요. 서명을 확인한 뒤 Android 설치 화면에서 직접 업데이트하세요.</p>
        <button class="secondary-button" @click="native.update()">새 버전 확인</button>
        <p role="status">{{ status.update }}</p>
      </article>
    </template>
    <article v-else>
      <h2>Android 앱</h2>
      <p>자동 추첨 알림, 백그라운드 갱신과 홈 위젯을 지원해요. 웹에서 구매 기록을 백업한 뒤 앱의 내 복권에서 복원하세요.</p>
      <a class="secondary-button" href="https://github.com/Garim12/LottoRandom/releases/latest" rel="noopener" target="_blank">최신 APK 보기</a>
    </article>
  </section>
</template>
<style scoped>
@reference "../../style.css";
article { @apply space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800; }
h2 { @apply text-lg font-black; }
p { @apply text-sm leading-6 text-slate-600 dark:text-slate-300; }
</style>
