import { startSync } from './sync'
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

let warned=false
window.addEventListener('lucky-setting-failed',()=>{
  if(!warned)alert('일부 설정을 저장하지 못했어요. 기기 저장 공간과 권한을 확인하세요.')
  warned=true
})
startSync()
createApp(App).mount('#app')

if (import.meta.env.PROD && location.hostname !== 'appassets.androidplatform.net' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(registration => registration.active?.postMessage('check-cache'))
    .catch(() => {})
}
