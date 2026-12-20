<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Copy, Heart, History, RotateCcw, Trash2, X } from 'lucide-vue-next'
import type { StoredLottery } from '../../types/lottery'
import TicketResult from './TicketResult.vue'
import { formatLotto } from '../../utils/lotto'
import { formatPension } from '../../utils/pension'

const props = defineProps<{ kind: 'favorites' | 'history'; items: StoredLottery[],undo:boolean,error:string,damaged:boolean }>()
const emit = defineEmits<{
  close: []
  copy: [text: string]
  purchase: [item: StoredLottery]
  load: [item: StoredLottery]
  remove: [ids: string[]]
  patch:[ids:string[],patch:{pinned?:boolean,tag?:string}]
  undo:[]
  switch:[kind:'favorites'|'history']
  rescue:[]
  reset:[]
  clear: []
}>()
const kindFilter=ref('all'),group=ref(''),priorTop=ref(0)
function clearSearch(){
  query.value='';kindFilter.value='all';group.value=''
  nextTick(()=>{if(viewport.value)viewport.value.scrollTop=priorTop.value})
}
const selected=ref<string[]>([]),query=ref(''),tag=ref(''),page=ref(0)
const filtered=computed(()=>props.items.filter(i=>(kindFilter.value==='all'||i.type===kindFilter.value)&&(!group.value||kindFilter.value!=='pension'||(i.type==='pension'&&(i.mode==='set'||(i.mode==='single'?i.ticket.group===+group.value:i.tickets.some(t=>t.group===+group.value)))))&&(labelFor(i)+textFor(i)+(i.tag??'')).replace(/\s/g,'').includes(query.value.replace(/\s/g,''))))
const visible=computed(()=>filtered.value.slice(page.value*20,(page.value+1)*20))
const viewport=ref<HTMLElement>()
watch([query,kindFilter,group,()=>props.kind,()=>props.items],()=>{page.value=0;selected.value=[]})
watch(page,()=>viewport.value?.scrollTo(0,0))
const title = computed(() => props.kind === 'favorites' ? '저장한 번호' : '최근 생성 기록')
const closeButton = ref<HTMLButtonElement | null>(null)
watch(() => props.kind, async () => { await nextTick(); closeButton.value?.focus() }, { immediate: true })

function textFor(item: StoredLottery): string {
  if (item.type === 'lotto') return formatLotto(item.numbers)
  if (item.mode === 'single') return formatPension(item.ticket)
  if (item.mode === 'spread') return item.tickets.map(formatPension).join('\n')
  return Array.from({ length: 5 }, (_, index) => `${index + 1}조 ${item.number}`).join('\n')
}
function labelFor(item: StoredLottery): string {
  if (item.type === 'pension' && item.mode === 'spread') return '연금복권 분산 5장'
  return item.type === 'lotto' ? '로또 6/45' : item.mode === 'single' ? '연금복권 낱장' : '연금복권 5개조 세트'
}
function dateFor(item: StoredLottery): string {
  const date = new Date(item.createdAt)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-5" @click.self="emit('close')" @keydown.esc="emit('close')">
      <section role="dialog" aria-modal="true" :aria-label="title" class="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-[28px] bg-white shadow-2xl dark:bg-slate-900 sm:rounded-[28px]">
        <div class="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div class="flex items-center gap-3">
            <span class="grid size-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"><Heart v-if="kind === 'favorites'" :size="20" aria-hidden="true" /><History v-else :size="20" aria-hidden="true" /></span>
            <div><h2 class="text-lg font-extrabold text-slate-900 dark:text-white">{{ title }}</h2><p class="text-xs text-slate-500 dark:text-slate-400">{{ items.length }}개 번호</p></div>
          </div>
          <button ref="closeButton" type="button" class="icon-button" aria-label="목록 닫기" @click="emit('close')"><X :size="20" aria-hidden="true" /></button>
        </div>
        <div class="px-4 pt-2 flex gap-2 flex-wrap text-sm text-slate-900 dark:text-white">
          <input @focus="!query&&(priorTop=viewport?.scrollTop??0)" v-model="query" aria-label="번호 또는 태그 검색" class="w-24 flex-1 min-h-11 px-2 rounded-lg border bg-transparent" placeholder="번호 · 태그 검색"/>
          <button class="secondary-button" @click="emit('switch',kind==='history'?'favorites':'history')">{{kind==='history'?'즐겨찾기':'최근 이력'}}</button>
          <p v-if="error" role="alert" class="w-full">{{error}}</p>
          <button v-if="damaged" class="secondary-button" @click="emit('rescue')">원본 저장</button>
          <button v-if="damaged&&error.startsWith('원본 저장')" @click="emit('reset')" class="secondary-button">초기화</button>
          <button v-if="undo" class="secondary-button" @click="emit('undo')">변경 취소</button>
          <template v-if="selected.length">
            <input v-model="tag" class="w-24 min-h-11 border rounded-lg bg-transparent px-2" maxlength="24" aria-label="태그" placeholder="태그"/>
            <button @click="emit('patch',selected,{tag:tag.trim()})" class="secondary-button">태그 적용</button>
            <button @click="emit('patch',selected,{pinned:true})" class="secondary-button">보호</button>
            <button @click="emit('patch',selected,{pinned:false})" class="secondary-button">보호 해제</button>
            <button @click="emit('remove',selected)" class="secondary-button">선택 삭제 {{selected.length}}</button>
          </template>
          <select v-model="kindFilter" class="min-h-11 bg-transparent" aria-label="보관함 복권"><option value="all">전체</option><option value="lotto">로또</option><option value="pension">연금</option></select>
          <select v-if="kindFilter==='pension'" v-model="group" aria-label="보관함 조" class="min-h-11 bg-transparent"><option value="">전체 조</option><option v-for="n in 5" :key="n" :value="String(n)">{{n}}조</option></select>
          <button class="secondary-button" v-if="query||kindFilter!=='all'" @click="clearSearch">검색 해제</button>
          <p v-if="query||kindFilter!=='all'" role="status">검색 결과 {{filtered.length}}개</p>
        </div>
        <div ref="viewport" class="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div v-if="!items.length" class="grid min-h-56 place-items-center text-center"><div><Heart :size="31" class="mx-auto text-slate-300 dark:text-slate-600" aria-hidden="true" /><p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">{{ kind === 'favorites' ? '아직 저장한 번호가 없어요' : '아직 생성 기록이 없어요' }}</p><p class="mt-1 text-xs text-slate-500 dark:text-slate-400">번호를 생성하면 여기에서 다시 볼 수 있어요.</p></div></div>
          <article v-for="item in visible" :key="item.id" class="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
            <div class="flex items-start justify-between gap-2"><span class="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">{{ labelFor(item) }}</span><time class="text-[11px] text-slate-500 dark:text-slate-400" :datetime="item.createdAt">{{ dateFor(item) }}</time></div>
            <label v-if="kind==='favorites'" class="flex items-center min-h-11 gap-2 text-sm break-all dark:text-white"><input type="checkbox" v-model="selected" :value="item.id"/>선택 {{item.pinned?'· 보호 중':''}} {{item.tag}}</label>
            <TicketResult v-if="kind === 'favorites'" :item="item" />
            <p v-else class="mt-2 whitespace-pre-line break-words text-sm font-bold leading-7 text-slate-900 dark:text-white">{{ textFor(item) }}</p>
            <details v-if="item.trace" class="my-2 break-words text-xs leading-relaxed"><summary class="cursor-pointer py-2 font-bold">생성 당시 설정</summary>{{item.trace}}</details>
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="secondary-button" @click="emit('purchase', item)">구매 등록</button>
              <button type="button" class="secondary-button" @click="emit('load', item)"><RotateCcw :size="15" aria-hidden="true" /> 불러오기</button>
              <button type="button" class="secondary-button" @click="emit('copy', textFor(item))"><Copy :size="15" aria-hidden="true" /> 복사</button>
              <button v-if="kind === 'favorites'" type="button" class="secondary-button text-rose-600 dark:text-rose-300" :aria-label="`${labelFor(item)} 저장 번호 삭제`" :disabled="item.pinned" @click="emit('remove', [item.id])"><Trash2 :size="15" aria-hidden="true" /> 삭제</button>
            </div>
          </article>
          <div v-if="filtered.length>20" class="flex justify-between items-center dark:text-white">
            <button :disabled="!page" class="secondary-button" @click="page--">이전</button>
            {{page+1}} / {{Math.ceil(filtered.length/20)}}
            <button :disabled="(page+1)*20>=filtered.length" class="secondary-button" @click="page++">다음</button>
          </div>
        </div>
        <div v-if="items.length" class="shrink-0 border-t border-slate-100 p-4 dark:border-slate-800 sm:px-6"><button type="button" class="secondary-button w-full justify-center text-rose-600 dark:text-rose-300" @click="emit('clear')"><Trash2 :size="16" aria-hidden="true" /> {{ title }} 전체 삭제</button></div>
      </section>
    </div>
  </Teleport>
</template>
