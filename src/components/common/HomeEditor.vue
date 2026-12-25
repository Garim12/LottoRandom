<script setup lang="ts">
import {ArrowUp,ArrowDown} from 'lucide-vue-next'
import {homeSettings,homeLabels,type Panel} from '../../utils/studio'
import {useLocalStorage} from '../../composables/useLocalStorage'
import {simple} from '../../display'
const layout=useLocalStorage('lotto-random:home:v1',homeSettings(null),homeSettings)
function move(i:number,d:number) {
  const order=[...layout.value.order]
  order.splice(i+d,0,...order.splice(i,1))
  layout.value={...layout.value,order}
}
function toggle(key:Panel) {
  const hidden=layout.value.hidden
  layout.value={...layout.value,hidden:hidden.includes(key)?hidden.filter(v=>v!==key):[...hidden,key]}
}
</script>
<template>
  <section class="card">
    <p class="lead">{{simple?'간편 모드의 홈에는 기본 항목 3개가 나와요. 주간 결산은 더할 수 있어요.':'홈에 보여 줄 항목을 고르고 화살표로 순서를 바꾸세요. 이 기기에 바로 저장돼요.'}}</p>
    <div v-for="(key,i) in layout.order" v-show="!simple||key==='week'" :key="key" class="list-row">
      <label class="flex min-h-12 flex-1 items-center gap-3"><input type="checkbox" class="size-5" :checked="!layout.hidden.includes(key)" :disabled="!simple&&layout.hidden.length===layout.order.length-1&&!layout.hidden.includes(key)" @change="toggle(key)"/>{{homeLabels[key]}}</label>
      <button v-if="!simple" class="small-icon-button" :aria-label="homeLabels[key]+' 위로'" :disabled="!i" @click="move(i,-1)"><ArrowUp :size="19"/></button>
      <button v-if="!simple" class="small-icon-button" :aria-label="homeLabels[key]+' 아래로'" :disabled="i===layout.order.length-1" @click="move(i,1)"><ArrowDown :size="19"/></button>
    </div>
    <button v-if="!simple" class="secondary-button mt-3" @click="layout=homeSettings(null)">기본 배치로 되돌리기</button>
  </section>
</template>
