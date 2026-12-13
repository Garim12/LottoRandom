import {useLocalStorage} from './composables/useLocalStorage'
import {watchEffect,effectScope} from 'vue'
const displayScope=effectScope(true)
if(import.meta.hot)import.meta.hot.dispose(()=>displayScope.stop())
function option(name:string){
  return displayScope.run(()=>useLocalStorage('lotto-random:'+name,false,v=>v===true,true))!
}
export const simple=option('simple'),large=option('large'),contrast=option('contrast'),haptic=option('haptic')
displayScope.run(()=>watchEffect(()=>{
  document.documentElement.classList.toggle('large',large.value)
  document.documentElement.classList.toggle('contrast',contrast.value)
}))
export function feedback(){
  if(haptic.value&&navigator.vibrate)navigator.vibrate(12)
}
