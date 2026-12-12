<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Heart, ScanLine, ChartColumn, ArrowRight } from 'lucide-vue-next'
defineEmits<{ close: [] }>()
const panel = ref<HTMLDialogElement>()
const step = ref(0)
const pages = [
  { icon:Heart, title:'마음에 드는 번호를 보관해요', text:'번호 생성에서 로또나 연금복권을 선택하세요. 하트를 누르면 저장한 뒤 매 회차 결과를 비교할 수 있어요.', label:'저장한 번호' },
  { icon:ScanLine, title:'구매한 복권은 따로 등록해요', text:'홈에서 QR이나 사진을 읽거나 번호를 직접 입력하세요. 용지와 회차, 날짜, 번호를 대조한 뒤 저장하세요.', label:'QR · 사진 등록' },
  { icon:ChartColumn, title:'한 달 성적을 살펴보세요', text:'내 복권에서 월별 지출과 당첨 결과를 확인하세요. 기록은 이 기기에 저장돼요. 기기를 바꾸기 전 암호화 백업을 만들어 두세요.', label:'내 복권' },
]
onMounted(() => panel.value?.showModal())
</script>
<template>
  <dialog ref="panel" aria-labelledby="guide-title" class="m-auto w-[min(92%,400px)] rounded-3xl bg-white text-slate-900 backdrop:bg-slate-950/60 dark:bg-slate-800 dark:text-white" @cancel.prevent="$emit('close')">
    <div class="flex items-center justify-between px-6 py-3 text-sm font-bold">
      행운번호 사용법 · {{ step+1 }} / 3
      <button class="min-h-11 text-slate-500 dark:text-slate-300" @click="$emit('close')">닫기</button>
    </div>
    <section v-for="(p,i) in pages" v-show="step===i" :key="i" class="px-6" aria-live="polite">
      <div class="grid h-36 place-content-center justify-items-center gap-3 rounded-2xl bg-emerald-950 text-sm font-bold text-emerald-100">
        <component :is="p.icon" :size="44" />{{ p.label }}
      </div>
      <h2 :id="step===i?'guide-title':undefined" class="mt-5 text-xl font-black">{{ p.title }}</h2>
      <p class="mt-2 min-h-20 text-sm leading-6">{{ p.text }}</p>
    </section>
    <div class="flex gap-3 p-6">
      <button v-if="step" class="secondary-button px-5" @click="step--">이전</button>
      <button class="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 font-bold text-white" @click="step===2?$emit('close'):step++">{{ step===2?'시작하기':'다음' }}<ArrowRight :size="18"/></button>
    </div>
  </dialog>
</template>
