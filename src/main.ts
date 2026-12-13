import { startSync } from './sync'
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

let warned=false
window.addEventListener('lucky-setting-failed',()=>{
  if(!warned)alert('일부 설정을 저장하지 못했어요. 기기 저장 공간과 권한을 확인하세요.')
  warned=true
})
import {mirrorWeekly} from './weekly'
window.addEventListener('vite:preloadError',e=>{
  e.preventDefault()
  if(document.getElementById('retry-assets'))return
  const b=document.createElement('button')
  b.id='retry-assets'
  b.className='fixed top-3 inset-x-4 z-50 bg-emerald-900 text-white p-4 rounded-xl'
  b.textContent='화면을 불러오지 못했어요. 입력을 저장한 후 여기를 눌러 다시 열어 주세요.'
  b.onclick=()=>location.reload()
  document.body.appendChild(b)
})
startSync()
mirrorWeekly()
createApp(App).mount('#app')

if (import.meta.env.PROD && location.hostname !== 'appassets.androidplatform.net' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(registration => registration.active?.postMessage('check-cache'))
    .catch(() => {})
}
