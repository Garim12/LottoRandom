<script setup lang="ts">
import {ref,shallowRef,watch,onUnmounted} from 'vue'
import type {LotteryTab} from '../../types/lottery'
import {readOrders,type Order} from '../../utils/dhPurchase'
import {formatCode} from '../../utils/ledger'
import {label} from '../../utils/week'

const props=defineProps<{game:LotteryTab,round:number,pickOrder:(order:Order)=>boolean}>()
const orders=shallowRef<Order[]>([])
const status=ref('')
let token=0
function clear(){
  token++
  orders.value=[]
  status.value=''
}
watch([()=>props.game,()=>props.round],clear)
onUnmounted(clear)
async function load(event:Event){
  const input=event.target as HTMLInputElement
  const file=input.files?.[0]
  input.value=''
  if(!file)return
  clear()
  const current=token
  if(file.size>524288){status.value='512KB 이하의 파일을 선택하세요.';return}
  status.value='기기에서 확인 중…'
  try {
    const text=await file.text()
    if(current!==token)return
    const result=readOrders(text)
    orders.value=result.orders
    status.value='대조 가능 '+orders.value.length+'건 · 제외 '+result.skipped+'건'
      +(result.skipped?' · 다른 상품, 번호·날짜가 불명확하거나 매수가 맞지 않는 항목은 제외했어요.':'')
  }catch{
    if(current===token)status.value='파일을 읽지 못했어요. 구매 내역 JSON 1~100건인지 확인하세요.'
  }
}
function pick(item:Order){
  if(props.pickOrder(item))clear()
}
</script>
<template>
  <details @toggle="!($event.target as HTMLDetailsElement).open&&clear()">
    <summary>구매 내역 JSON 불러오기</summary>
    <p>dhlottery-api의 구매 내역 JSON을 기기에서만 읽어요. 연금복권은 조와 여섯 자리가 명확한 내역만 지원해요.</p>
    <label class="secondary-button relative cursor-pointer focus-within:ring">구매 내역 파일 선택
      <input class="absolute inset-0 cursor-pointer opacity-0" aria-label="구매 내역 JSON" type="file" accept=".json,application/json" @change="load"/>
    </label>
    <p role="status">{{status}}</p>
    <button v-if="status" class="secondary-button" @click="clear">불러온 목록 비우기</button>
    <article v-for="(o,i) in orders" :key="i" class="border-t py-2">
      <b>{{label(o.game)}} {{o.round}}회 · {{o.date}} · {{o.codes.length}}게임</b>
      <p>{{o.codes.map(c=>formatCode(o.game,c)).join(' / ')}}</p>
      <button class="secondary-button" @click="pick(o)">이 내역 대조하기</button>
    </article>
  </details>
</template>
