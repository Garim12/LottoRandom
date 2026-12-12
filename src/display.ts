import {useLocalStorage} from './composables/useLocalStorage'
import {watchEffect} from 'vue'
function option(name:string){
  return useLocalStorage('lotto-random:'+name,false,v=>v===true,true)
}
export const simple=option('simple'),large=option('large'),contrast=option('contrast'),haptic=option('haptic')
watchEffect(()=>{
  document.documentElement.classList.toggle('large',large.value)
  document.documentElement.classList.toggle('contrast',contrast.value)
})
export function feedback(){
  if(haptic.value&&navigator.vibrate)navigator.vibrate(12)
}
