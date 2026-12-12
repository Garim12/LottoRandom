import { startSync } from './sync'
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

startSync()
createApp(App).mount('#app')

if (import.meta.env.PROD && location.hostname !== 'appassets.androidplatform.net' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(registration => registration.active?.postMessage('check-cache'))
    .catch(() => {})
}
