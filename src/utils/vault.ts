import {validateExtras,type Extras} from './portable'
import {strictFavorites} from '../composables/useLotteryStorage'
import type {StoredLottery} from '../types/lottery'
import { readBackup, type Purchase } from './ledger'

export type Book = { purchases: Purchase[], budgets: Record<string, number> }
export const serialize = (book: Book) => JSON.stringify({ version: 1, purchases: book.purchases, budgets: book.budgets })

export function parseBook(text: string): Book {
  const purchases = readBackup(text)
  const { budgets = {} } = JSON.parse(text)
  if (!budgets || Array.isArray(budgets) || typeof budgets !== 'object' ||
    Object.entries(budgets).some(([key, value]) => !/^\d{4}-(0[1-9]|1[012])$/.test(key) ||
      typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > 100000000))
    throw Error('월 예산을 확인해 주세요.')
  return { purchases, budgets }
}

const encode = (bytes: Uint8Array) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary)
}
const decode = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const utf8 = new TextEncoder()
async function derive(pass: string, salt: Uint8Array<ArrayBuffer>) {
  if (pass.length < 8 || pass.length > 256) throw Error('비밀번호를 8~256자로 입력해 주세요.')
  const base = await crypto.subtle.importKey('raw', utf8.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
export const backupLimit=24000000
async function transform(data:Uint8Array<ArrayBuffer>,compress:boolean){
  const stream=compress?new CompressionStream('gzip'):new DecompressionStream('gzip')
  const reader=new Blob([data]).stream().pipeThrough(stream).getReader()
  const parts:Uint8Array<ArrayBuffer>[]=[]
  let size=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    size+=value.byteLength
    if(size>18000000){await reader.cancel();throw Error('복원 용량 초과')}
    parts.push(new Uint8Array(value))
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer())
}
export function splitBackup(text:string,step=2500000){
  const id=crypto.randomUUID(),count=Math.ceil(text.length/step)
  return Array.from({length:count},(_,index)=>JSON.stringify({id,index,count,part:text.slice(index*step,(index+1)*step)}))
}
export async function joinBackup(files:File[]){
  if(!files.length||files.length>10||files.reduce((n,f)=>n+f.size,0)>backupLimit+4096)throw Error()
  const texts=await Promise.all(files.map(f=>f.text()))
  if(files.length===1&&!JSON.parse(texts[0]!).part)return texts[0]!
  const parts=texts.map(t=>JSON.parse(t)).sort((a,b)=>a.index-b.index)
  if(!parts.every((p,i)=>p.id===parts[0].id&&typeof p.id==='string'&&p.count===parts.length&&p.index===i&&typeof p.part==='string'))throw Error('모든 조각을 함께 선택하세요.')
  return parts.map(p=>p.part).join('')
}
export async function seal(text: string, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const raw=utf8.encode(text)
  if(raw.length>18000000)throw Error('백업 용량 초과')
  const compressed=raw.length>100000&&typeof CompressionStream!=='undefined'&&typeof DecompressionStream!=='undefined'
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derive(pass, salt), compressed?await transform(raw,true):raw)
  return JSON.stringify({ version: compressed?3:2, salt: encode(salt), iv: encode(iv), body: encode(new Uint8Array(body)) })
}
export async function unseal(text:string,pass:string){
  const obj=JSON.parse(text)
  if(![2,3].includes(obj.version))throw Error()
  const salt=decode(obj.salt),iv=decode(obj.iv)
  if(salt.length!==16||iv.length!==12)throw Error()
  const body=await crypto.subtle.decrypt({name:'AES-GCM',iv},await derive(pass,salt),decode(obj.body))
  return new TextDecoder().decode(obj.version===3?await transform(new Uint8Array(body),false):body)
}
export async function openBook(text: string, pass: string):Promise<Book & {favorites?:StoredLottery[],extras?:Extras,missingSettings?:string[],skippedSettings?:boolean}> {
  const obj = JSON.parse(text)
  if (obj.version === 1) return parseBook(text)
  if ((obj.version !== 2 && obj.version !== 3) || ![obj.salt, obj.iv, obj.body].every(v => typeof v === 'string')) throw Error()
  const decoded=await unseal(text,pass)
  const book=parseBook(decoded)
  const data=JSON.parse(decoded)
  if('extras' in data){
    const favorites=strictFavorites(data.favorites)
    try{
      const extras=validateExtras(data.extras)
      const missingSettings=Object.keys(extras.settings).filter(k=>!Object.prototype.hasOwnProperty.call(data.extras.settings,k))
      return {...book,favorites,extras,...(missingSettings.length?{missingSettings}:{})}
    }
    catch{return {...book,favorites,skippedSettings:true}}
  }
  if(!('favorites' in data))return book
  return {...book,favorites:strictFavorites(data.favorites)}
}
