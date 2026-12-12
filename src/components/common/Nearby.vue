<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, MapPin } from 'lucide-vue-next'
import type { LotteryTab } from '../../types/lottery'
import { search, type Directory, type Point } from '../../utils/shops'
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
const list = computed(()=>search(data.value?.shops??[],props.game,props.area,center.value).slice(0,10))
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
      className:'shop-pin'+(i===active.value?' chosen':''),html:String(i+1),iconSize:[28,28],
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
watch(list,()=>{
  active.value=0
  update()
  if (!map || !selected.value) return
  const points:Point[] = list.value.slice(0,5).map(s=>[s.lat,s.lng])
  if (!props.area.trim()) points.push(center.value)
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
    data.value=await res.json()
  } catch { status.value='판매점 목록을 열지 못했어요. 아래 공식 지도를 이용해 주세요.' }
})
onUnmounted(()=>{request++;observer?.disconnect();map?.remove();map=undefined})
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
    <p class="text-xs">{{ origin }} 기준 직선거리 · 가까운 10곳까지</p>
    <p v-if="status" role="status" class="text-xs">{{status}}</p>
    <div ref="surface" class="isolate h-64 rounded-xl" aria-label="판매점 지도"></div>
    <p v-if="failed" class="text-xs">배경 지도를 불러오지 못한 부분이 있어요.</p>
    <a v-if="selected" class="block rounded-xl bg-emerald-900 p-3 text-white" target="_blank" rel="noopener noreferrer"
      :href="'https://www.google.com/maps/search/?api=1&query='+selected.lat+','+selected.lng">
      <b>{{ active+1 }}. {{ selected.name }} · 지도 앱에서 열기 ↗</b>
      <span class="mt-1 block text-xs">{{ selected.address }}</span>
    </a>
    <div class="max-h-48 overflow-y-auto">
      <button v-for="(s,i) in list" :key="i" :aria-pressed="i===active" class="flex min-h-12 w-full items-center gap-2 rounded-xl p-2 text-left text-xs aria-pressed:bg-emerald-50 dark:aria-pressed:bg-emerald-950" @click="select(i)">
        <b>{{i+1}}</b><span><b class="block">{{s.name}}</b>{{s.address}}</span><b class="ml-auto">{{distance(s.distance)}}</b>
      </button>
    </div>
    <p v-if="data && !list.length">일치하는 판매점이 없어요. 검색어를 줄여 보세요.</p>
    <p v-if="data" class="text-xs">기획예산처 {{data.date}} 목록과 lottodraw.kr 좌표가 연결된 {{ data.shops.length.toLocaleString() }}곳만 표시해요. 실제 위치와 판매 여부는 공식 지도에서 확인하세요.</p>
  </div>
</template>
<style>
.shop-pin {background:#065f46;color:white;text-align:center;font:bold 13px/24px system-ui;border:2px solid white;border-radius:50%;box-shadow:0 2px 5px #0005}
.shop-pin.chosen {background:#7c3aed;outline:3px solid #c4b5fd}
</style>
