import {useLocalStorage} from '../../composables/useLocalStorage'
export const colors={
  blue:{name:'바다',color:'#1f6ae3'},
  green:{name:'포레스트',color:'#047857'},
  plum:{name:'자두',color:'#7e22ce'},
  rose:{name:'장미',color:'#be123c'},
}
type Color=keyof typeof colors
export const parseAccent=(value:unknown):Color=>typeof value==='string'&&Object.hasOwn(colors,value)?value as Color:'blue'
export const accent=useLocalStorage<Color>('lotto-random:home-color','blue',parseAccent)
