import {useLocalStorage} from '../../composables/useLocalStorage'
export const colors={
  green:{name:'포레스트',color:'#047857'},
  blue:{name:'바다',color:'#1d4ed8'},
  plum:{name:'자두',color:'#7e22ce'},
  rose:{name:'장미',color:'#be123c'},
}
type Color=keyof typeof colors
export const accent=useLocalStorage<Color>('lotto-random:home-color','green',v=>typeof v==='string'&&Object.hasOwn(colors,v)?v as Color:'green')
