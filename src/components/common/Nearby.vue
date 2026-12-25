<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPin } from 'lucide-vue-next'
import type { LotteryTab } from '../../types/lottery'
import { native } from "../../sync"
import { useLocalStorage } from "../../composables/useLocalStorage"
import { checkDirectory, search, type Directory, type Point } from '../../utils/shops'
import url from '../../data/stores.json?url'

const props = defineProps<{game:LotteryTab,area:string}>()
const data = shallowRef<Directory>()
const surface = ref<HTMLDivElement>()
const center = ref<Point>([37.5665,126.978])
const origin = ref('서울시청')
const status = ref('')
const loading = ref(false)
const failed = ref(false)
const active = ref(0)
const favorites = useLocalStorage<string[]>('lotto-random:shops:v1',[],v=>
  Array.isArray(v)?v.filter(k=>{
    if(typeof k!=='string') return false
    try {
      const parts=JSON.parse(k)
      return Array.isArray(parts) && parts.length===2 && parts.every(p=>typeof p==='string')
    } catch { return false }
  }):[])
const savedShops=computed(()=>favorites.value.map(key=>({key,label:JSON.parse(key).join(' · ')})))
const only = ref(false)
const focusKey=ref('')
function focusShop(key:string) {
  focusKey.value=key
  only.value=true
  active.value=0
  if(selected.value)select(0)
}
watch(()=>[props.area,props.game,only.value],()=>{focusKey.value=''})
const focused=computed(()=>data.value?.shops.find(s=>focusKey.value && JSON.stringify([s[0],s[1]])===focusKey.value))
const available=computed(()=>new Set(data.value?.shops.map(s=>JSON.stringify([s[0],s[1]]))))
function favorite(key:string) {
  if (focusKey.value===key) focusKey.value=''
  favorites.value=favorites.value.includes(key)?favorites.value.filter(k=>k!==key):[key,...favorites.value]
}
const source = 'https://garim12.github.io/LottoRandom/stores-v1.json'
const freshness=ref('저장된 목록')
let last=0
let timer=0
let disposed=false
async function refresh() {
  if (document.hidden || disposed || !data.value || Date.now()-last<3600000) return
  last=Date.now()
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),12000)
  try {
    const res=await fetch(native?source:import.meta.env.BASE_URL+'stores-v1.json',{cache:'no-cache',signal:controller.signal})
    if (!res.ok) throw Error()
    const text=await res.text()
    if (text.length>3000000) throw Error()
    const next=checkDirectory(JSON.parse(text),data.value)
    if (disposed) return
    if (JSON.stringify(data.value)!==text) data.value=next
    freshness.value='공개 목록 확인 완료'
    try { await (await caches.open('shop-directory-v1')).put(source,new Response(text)) } catch { /* optional offline copy */ }
  } catch { freshness.value='조회 지연 · 저장된 목록 사용' }
  finally { clearTimeout(timeout) }
}
const list = computed(()=>focused.value ? search([focused.value],focused.value[4]&1?'lotto':'pension','',center.value) : search(data.value?.shops??[],props.game,props.area,center.value,only.value?new Set(favorites.value):undefined).slice(0,10))
const selected = computed(()=>list.value[active.value])
const distance = (m:number) => m<1000 ? m+'m' : (m/1000).toFixed(1)+'km'
let map:L.Map | undefined
let markers:L.LayerGroup
let observer: ResizeObserver | undefined
let request = 0
function update() {
  if (!map) return
  markers.clearLayers()
  L.circleMarker(center.value,{radius:6,color:'white',fillColor:'#2563eb',fillOpacity:1}).addTo(markers)
  list.value.forEach((shop,i)=>{
    const marker = L.marker([shop.lat,shop.lng],{title:shop.name,icon:L.divIcon({
      className:'shop-pin'+(favorites.value.includes(shop.key)?' starred':'')+(i===active.value?' chosen':''),html:String(i+1),iconSize:[28,28],
    }),zIndexOffset:i===active.value?1000:0})
    marker.on('click',()=>select(i)).addTo(markers)
  })
}
function select(i:number) {
  active.value = i
  const shop = selected.value
  if (shop) map?.setView([shop.lat,shop.lng],16)
  update()
}
watch(favorites,()=>update())
watch(list,()=>{
  active.value=0
  update()
  if (!map || !selected.value) return
  const points:Point[] = list.value.slice(0,5).map(s=>[s.lat,s.lng])
  if (!focusKey.value && !props.area.trim()) points.push(center.value)
  map.fitBounds(points,{maxZoom:16,padding:[36,36],animate:false})
})
function setCenter(point:Point,label:string) {
  request++
  loading.value=false
  if (point[0]<32.5 || point[0]>39 || point[1]<124 || point[1]>132) {
    status.value='국내 판매점 검색 범위를 벗어났어요. 검색할 동네를 입력해 주세요.'
    map?.setView(center.value,14)
    return
  }
  status.value=''
  origin.value=label
  center.value=point
}
function locate() {
  const id=++request
  loading.value=true
  status.value='위치를 확인하고 있어요.'
  function fail() {
    if (request!==id) return
    loading.value=false
    status.value='위치를 확인하지 못했어요. 주소로 찾거나 지도를 이동해 기준점을 바꿔 주세요.'
  }
  if (!navigator.geolocation) return fail()
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if (request===id) setCenter([coords.latitude,coords.longitude],'내 위치 · 오차 약 '+distance(Math.round(coords.accuracy)))
  },fail,{timeout:30000,maximumAge:0})
}
onMounted(async()=>{
  map=L.map(surface.value!,{attributionControl:false,scrollWheelZoom:false}).setView(center.value,15)
  L.control.attribution({prefix:false}).addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    maxZoom:19,keepBuffer:0,
  }).on('tileerror',()=>{failed.value=true}).addTo(map)
  markers=L.layerGroup().addTo(map)
  observer = new ResizeObserver(()=>map?.invalidateSize())
  observer.observe(surface.value!)
  try {
    const res=await fetch(url)
    if (!res.ok) throw Error()
    let initial=checkDirectory(await res.json())
    try {
      const cached=await (await caches.open('shop-directory-v1')).match(source)
      if (cached) initial=checkDirectory(await cached.json(),initial)
    } catch { /* bundled fallback */ }
    if (disposed) return
    data.value=initial
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    timer=window.setInterval(refresh,3600000)
    void refresh()
  } catch { status.value='판매점 목록을 열지 못했어요. 아래 공식 지도를 이용해 주세요.' }
})
onUnmounted(()=>{
  disposed=true
  clearInterval(timer)
  document.removeEventListener('visibilitychange',refresh)
  window.removeEventListener('online',refresh)
  request++;observer?.disconnect();map?.remove();map=undefined})
function useMap() {
  const p=map!.getCenter()
  setCenter([p.lat,p.lng],'선택한 지도 중심')
}
</script>
<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-2">
      <button class="secondary-button flex-1 justify-center" :disabled="loading" @click="locate"><LocateFixed :size="16"/>내 위치</button>
      <button class="secondary-button flex-1 justify-center" @click="useMap"><MapPin :size="16"/>지도 중심에서 검색</button>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <button class="selector-mode" :class="{'selector-mode-active':!only}" :aria-pressed="!only" @click="only=false">전체 판매점</button>
      <button class="selector-mode" :class="{'selector-mode-active':only}" :aria-pressed="only" @click="only=true">★ 즐겨찾기 {{ favorites.length }}</button>
    </div>
    <details v-if="only && favorites.length" class="text-xs">
      <summary class="cursor-pointer py-3">저장한 판매점 전체 관리</summary>
      <div v-for="shop in savedShops" :key="shop.key" class="flex items-center justify-between gap-2 py-1">
        <button v-if="available.has(shop.key)" class="min-h-11 text-left font-bold underline" @click="focusShop(shop.key)">{{shop.label}} · 지도에서 보기</button>
        <span v-else>{{shop.label}} · 현재 목록에 없음</span>
        <button class="secondary-button shrink-0" @click="favorite(shop.key)">해제</button>
      </div>
    </details>
    <div v-if="focused" class="flex items-center justify-between gap-2 text-xs">
      <span>선택한 즐겨찾기 · {{focused[4]===3?'로또 · 연금복권':focused[4]===1?'로또':'연금복권'}}</span>
      <button class="secondary-button" @click="focusKey=''">목록으로</button>
    </div>
    <p class="text-xs">{{ origin }} 기준 직선거리 · 가까운 10곳까지</p>
    <p v-if="status" role="status" class="text-xs">{{status}}</p>
    <div ref="surface" class="isolate h-64 rounded-xl" aria-label="판매점 지도"></div>
    <p v-if="failed" class="text-xs">배경 지도를 불러오지 못한 부분이 있어요.</p>
    <a v-if="selected" class="block rounded-2xl bg-emerald-600 p-4 text-white" target="_blank" rel="noopener noreferrer"
      :href="'https://www.google.com/maps/search/?api=1&query='+selected.lat+','+selected.lng">
      <b>{{ active+1 }}. {{ selected.name }} · 지도 앱에서 열기 ↗</b>
      <span class="mt-1 block text-xs">{{ selected.address }}</span>
    </a>
    <button v-if="selected" class="secondary-button w-full justify-center" :aria-pressed="favorites.includes(selected.key)" @click="favorite(selected.key)">
      {{ favorites.includes(selected.key)?'★ 즐겨찾기 해제':'☆ 이 판매점 즐겨찾기' }}
    </button>
    <div class="max-h-48 overflow-y-auto">
      <button v-for="(s,i) in list" :key="i" :aria-pressed="i===active" class="flex min-h-12 w-full items-center gap-2 rounded-xl p-2 text-left text-xs aria-pressed:bg-emerald-50 dark:aria-pressed:bg-emerald-950" @click="select(i)">
        <b>{{i+1}}</b><span><b class="block">{{s.name}}</b>{{s.address}}</span><b class="ml-auto">{{distance(s.distance)}}</b>
      </button>
    </div>
    <p v-if="data && !list.length">일치하는 판매점이 없어요. 복권 종류와 검색어를 확인하세요.</p>
    <p v-if="data" class="text-xs">{{freshness}} · 기획예산처 {{data.date}} 목록과 lottodraw.kr 좌표({{data.coordinates.join(" / ")}})가 연결된 {{ data.shops.length.toLocaleString() }}곳만 표시해요. 실제 위치와 판매 여부는 공식 지도에서 확인하세요.</p>
  </div>
</template>
<style>
.shop-pin {background:var(--a600);color:white;text-align:center;font:bold 13px/24px system-ui;border:2px solid white;border-radius:50%;box-shadow:0 2px 5px #0005}
.shop-pin.starred {box-shadow:0 0 0 3px #f59e0b}
.shop-pin.chosen {background:#191f28;outline:3px solid var(--a300)}
</style>
