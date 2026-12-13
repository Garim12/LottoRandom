<script setup lang="ts">
import {ref,shallowRef,computed,watch,onUnmounted} from 'vue'
import {entries,latestBook,commit} from '../../book'
import {KEY} from '../../composables/useLotteryStorage'
import {checkpoint,disable} from '../../recovery'
import {openBook,parseBook,joinBackup} from '../../utils/vault'
import {settingsSnapshot,restoreSettings} from '../../utils/portable'
import {conflicts,mergeRows,mergePresets,mergeSaved,type Resolve} from '../../utils/merge'
import {formatCode,type Purchase} from '../../utils/ledger'
const props=defineProps<{password:string,disabled:boolean}>()
const busy=defineModel<boolean>('busy',{required:true})
const source=shallowRef<Awaited<ReturnType<typeof openBook>>>()
const message=ref(''),choices=ref(new Map<string,Resolve>())
const legacy=ref(false),confirmation=ref('')
const options={rows:'구매 기록',budgets:'월 예산 · 겹치는 달은 현재 값 유지',favorites:'즐겨찾기 · 같은 번호 제외',history:'생성 이력 · 합친 뒤 최신 30개',presets:'프리셋 · 같은 이름은 현재 값 유지',settings:'주간 한도·계획·컬렉션·화면·판매점·자동 가중치·예산 알림 설정 덮어쓰기'}
const selected=ref<string[]>(['rows'])
const duplicates=computed(()=>conflicts(entries.value,source.value?.purchases??[]))
const limit=ref(10)
const label=(p:Purchase)=>[p.date,p.round+'회',formatCode(p.game,p.code),p.cost+'원',p.strategy,p.claimed?'수령':'',p.claimBy,p.trace,
  p.seen?'확인 기록 있음':'미확인',p.place&&'위치 '+p.place,p.shop&&'판매점 '+p.shop,p.note&&'메모 '+p.note,
  '입금 '+(p.payments?.length??0)+'건 '+(p.payments??[]).reduce((sum,x)=>sum+x.amount,0).toLocaleString('ko-KR')+'원',
  p.periods&&'예상 '+p.periods+'회 '+p.expected+'원'].filter(Boolean).join(' · ')
let original='',closed=false
onUnmounted(()=>{closed=true})
watch(()=>[props.password,props.disabled],()=>{source.value=undefined;confirmation.value=''})
function snapshot(){
  return JSON.stringify([latestBook(),localStorage.getItem(KEY),settingsSnapshot()])
}
async function read(e:Event){
  const input=e.target as HTMLInputElement,files=Array.from(input.files??[]),file=files[0]
  input.value=''
  if(!file||props.disabled||busy.value)return
  source.value=undefined
  message.value=''
  if(props.password.length<8){message.value='복구본을 위한 비밀번호를 위에 8자 이상 입력하세요.';return}
  busy.value=true
  try{
    original=snapshot()
    const text=await joinBackup(files)
    confirmation.value=''
    legacy.value=JSON.parse(text).version===1
    const data=await openBook(text,props.password)
    if(original!==snapshot())throw Error()
    choices.value.clear()
    limit.value=10
    selected.value=['rows']
    source.value=data
  }catch{message.value='파일, 비밀번호, 현재 장부를 확인해 주세요.'}
  finally{busy.value=false}
}
async function apply(){
  const data=source.value
  if(!data||!selected.value.length||busy.value||props.disabled)return
  if(legacy.value&&(!confirmation.value||confirmation.value!==props.password)){
    message.value='복구본 비밀번호가 일치하지 않아요.'
    return
  }
  if(!confirm('현재 상태를 암호화해 기기에 저장하고 선택한 항목을 병합한 뒤 다시 열까요? 자동 백업이 중단되고 복구본은 최근 3개까지 유지됩니다.'))return
  busy.value=true
  const changed='기록이 바뀌었어요. 파일을 다시 선택하세요.'
  let failure='병합할 기록을 확인하세요.'
  try{
    if(snapshot()!==original)throw Error(changed)
    const has=(k:string)=>selected.value.includes(k)
    const local=parseBook(latestBook())
    const purchases=has('rows')?mergeRows(local.purchases,data.purchases,choices.value):local.purchases
    const budgets=has('budgets')?{...data.budgets,...local.budgets}:local.budgets
    const before=localStorage.getItem(KEY)
    const store=JSON.parse(before??'{"version":1,"history":[],"favorites":[]}')
    if(has('favorites')&&data.favorites)store.favorites=mergeSaved(store.favorites,data.favorites)
    const prior=settingsSnapshot(),next={...prior}
    const extra=data.extras
    if(extra){
      if(has('history'))store.history=mergeSaved(store.history,extra.history,true)
      for(const k of Object.keys(prior)){
        if(data.missingSettings?.includes(k))continue
        if(k.startsWith('presets:')){
          if(has('presets'))next[k]=mergePresets(prior[k]!,extra.settings[k]!)
        }else if(has('settings')&&(k!=='weekly'||extra.settings[k]!=null))next[k]=extra.settings[k]!
      }
    }
    failure='복구본 저장에 실패했어요. 저장 공간과 현재 기록을 확인하세요.'
    await checkpoint(props.password)
    if(closed||snapshot()!==original)throw Error(changed)
    failure='병합에 실패했어요. 저장 공간과 복구본을 확인하세요.'
    restoreSettings(prior,next,()=>{
      const write=has('history')||has('favorites')
      if(write)localStorage.setItem(KEY,JSON.stringify(store))
      try{commit(purchases,budgets)}
      catch(e){
        if(write){
          if(before===null)localStorage.removeItem(KEY)
          else localStorage.setItem(KEY,before)
        }
        throw e
      }
    })
    disable()
    location.reload()
  }catch(e){
    message.value=e instanceof Error&&(e.message===changed||e.message.includes('한도'))?e.message:failure
  }finally{busy.value=false}
}
</script>
<template>
  <details class="lab">
    <summary>백업 선택 병합</summary>
    <p>위 비밀번호로 병합 직전 복구본을 저장해요. Android 기기 설정은 유지해요. 구매 ID가 다르면 같은 번호도 각각 보관해요.</p>
    <input class="w-full py-2" aria-label="병합할 백업" type="file" multiple accept=".json,application/json" :disabled="disabled||busy" @change="read">
    <fieldset v-if="source" :disabled="disabled||busy" class="min-w-0 space-y-2">
      <legend>백업 구매 {{source.purchases.length}}장 · 충돌 {{duplicates.length}}건</legend>
      <label v-if="legacy" class="block">병합 전 복구본 비밀번호 확인
        <input v-model="confirmation" type="password" autocomplete="new-password" maxlength="256" class="block w-full min-h-11 border rounded-xl p-2" />
      </label>
      <p v-if="source.skippedSettings">읽을 수 없는 설정과 생성 이력은 제외했어요.</p>
      <template v-for="(name,k) in options" :key="k">
        <label v-if="k==='rows'||k==='budgets'||(k==='favorites'?source.favorites:source.extras)" class="flex min-h-11 items-center gap-2">
          <input v-model="selected" type="checkbox" class="size-5 shrink-0" :value="k">{{name}}
        </label>
      </template>
      <template v-if="selected.includes('rows')&&duplicates.length">
        <p>같은 ID에서 내용이 다른 기록은 현재 값을 기본으로 유지해요.</p>
        <div v-for="{here,p} in duplicates.slice(0,limit)" :key="p.id" class="border-t py-2 [overflow-wrap:anywhere]">
          <p>현재 · {{label(here)}}</p><p>백업 · {{label(p)}}</p>
          <details v-if="JSON.stringify(here.payments)!==JSON.stringify(p.payments)">
            <summary>입금 내역 차이 보기</summary>
            <p>현재 · {{here.payments?.map(x=>x.day+' '+x.amount+'원').join(' / ')||'없음'}}</p>
            <p>백업 · {{p.payments?.map(x=>x.day+' '+x.amount+'원').join(' / ')||'없음'}}</p>
          </details>
          <select :value="choices.get(p.id)||'local'" :aria-label="p.round+'회 충돌 해결'" @change="choices.set(p.id,($event.target as HTMLSelectElement).value as Resolve)">
            <option value="local">현재 유지</option><option value="incoming">백업 적용</option><option value="both">두 장 모두 보관</option>
          </select>
        </div>
        <button v-if="duplicates.length>limit" class="secondary-button" @click="limit+=20">다음 충돌 더 보기</button>
      </template>
      <button class="secondary-button" :disabled="!selected.length" @click="apply">복구본 저장 후 병합</button>
    </fieldset>
    <p role="status">{{message}}</p>
  </details>
</template>
