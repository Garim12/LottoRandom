<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch,shallowRef,onUnmounted } from 'vue'
import { ArrowDownToLine, Upload, Trash2, X } from 'lucide-vue-next'
import PaperDesk from './PaperDesk.vue'
import {parseLines,duplicateRows} from '../../utils/desk'
import Account from './Account.vue'
import DraftSafe from './DraftSafe.vue'
import Plans from './Plans.vue'
import {warnings as weeklyWarnings,weeklyDamaged} from '../../weekly'
import {settingsSnapshot,restoreSettings,validateExtras,deviceSettings,readableSettings} from '../../utils/portable'
import { KEY,strictFavorites } from '../../composables/useLotteryStorage'
import type { LotteryStore, LotteryTab, StoredLottery } from '../../types/lottery'
import { nextDraw, pensionTickets } from '../../utils/results'
import { histories } from '../../utils/histories'
import { randomId } from '../../utils/random'
import { latestPurchaseDay, choices, totals, breakdown, dayKST, parseCode, parseQR, formatCode, type Purchase, type Strategy } from '../../utils/ledger'
import MatchedNumbers from './MatchedNumbers.vue'
import Claims from './Claims.vue'
import {inspect} from '../../utils/analysis'
import {editMany} from '../../utils/personal'
import {findPurchases,revise,batchCodes} from '../../utils/studio'
import TicketHistory from "./TicketHistory.vue"
import { budgetWarnings } from "../../utils/insights"
import { ticketData,claimData,budgets,commit, damaged, entries, results, latestBook } from '../../book'
import { native } from '../../sync'
import { seal, openBook, backupLimit, splitBackup, joinBackup } from '../../utils/vault'
import MergeBook from './MergeBook.vue'
import DigitCheck from './DigitCheck.vue'
import ZoomPhoto from './ZoomPhoto.vue'
import ReceiptReader from './ReceiptReader.vue'
import Spending from './Spending.vue'
import MonthlyReport from './MonthlyReport.vue'
import PersonalStats from './PersonalStats.vue'
import type { receipt } from '../../utils/receipt'
import QrScanner from './QrScanner.vue'

const props = defineProps<{ week?:{start:string,filter:string,game?:'all'|LotteryTab},saved:LotteryStore,game: LotteryTab, quick: boolean, entry?: StoredLottery }>()
const emit = defineEmits<{ restored:[items:StoredLottery[]],close: [] }>()
const reader=ref<InstanceType<typeof ReceiptReader>>()
const live=ref(false)
const uploading=ref(false)
async function recognize(video:HTMLVideoElement,current:()=>boolean) {
  if(!continuous.value)discardPhotos()
  await reader.value?.read(video,current)
}
const scanner = ref<InstanceType<typeof QrScanner>>()
const continuous = ref(false)
const alternate=ref<string[]>()
type Slip={alternate?:string[],quality?:string,preview?:string,game:LotteryTab,round:number,date:string,text:string,source:string}
const queue=ref<Slip[]>([])
const original=ref<Purchase>()
const query=ref('')
const previews=ref<string[]>([])
const preview=ref('')
const expanded=ref('')
function discardPhotos(){
  previews.value.forEach(url=>URL.revokeObjectURL(url))
  previews.value=[]
  preview.value=''
  alternate.value=undefined
  expanded.value=''
}
function photos(files:File[]){
  discardPhotos()
  previews.value=files.map(file=>URL.createObjectURL(file))
  if(files.length===1)preview.value=previews.value[0]!
}
onUnmounted(discardPhotos)
const selected=ref<string[]>([])
const patchDate=ref(''),patchCost=ref<number|''>(''),patchStrategy=ref<Strategy|''>('')
const undo=shallowRef<{before:Purchase[],after:Purchase[]}>()
const feedback=ref('')
function clearSelection(){
  selected.value=[]
  patchDate.value=''
  patchCost.value=''
  patchStrategy.value=''
}
// Values typed for one selection must not reach the next one.
watch(()=>selected.value.length,n=>{if(!n)clearSelection()},{flush:'sync'})
watch(entries,()=>{clearSelection();undo.value=undefined;feedback.value=''}, {flush:'sync'})
function changeMany(remove:boolean){
  try{
    const before=entries.value
    const ids=new Set(selected.value)
    const next=editMany(before,ids,remove?null:{
      ...(patchDate.value?{date:patchDate.value}:{}),
      ...(patchCost.value!==''?{cost:patchCost.value}:{}),
      ...(patchStrategy.value?{strategy:patchStrategy.value}:{}),
    })
    if(!confirm('선택한 '+ids.size+'장'+(remove?'을 삭제':'의 내용을 수정')+'할까요?'))return
    if(!record(next))return
    undo.value={before,after:entries.value}
    feedback.value=ids.size+'장 '+(remove?'삭제':'수정')+' 완료'
  }catch(e){feedback.value=(e as Error).message}
}
function revert(){
  try{
    if(!undo.value||undo.value.after!==entries.value)return
    if(record(undo.value.before))feedback.value='이전 구매 기록으로 복원했어요.'
  }catch(e){feedback.value=(e as Error).message}
}
function batch(items:(ReturnType<typeof receipt>|null)[]) {
  if(!editing.value || continuous.value || original.value) return
  if(lines.value.trim() && !confirm('입력 중인 번호를 사진 묶음으로 교체할까요?')) {discardPhotos();return}
  lines.value=''
  continuous.value=true
  queue.value=items.map((v,i)=>({
    alternate:v?.alternate,quality:v?.quality,preview:previews.value[i],source:'사진 '+(i+1)+(v?'':' · 인식 실패, 직접 입력하거나 빼세요'),
    game:v?.game??kind.value, round:v?.round??0,
    date:v?.date||'',text:v?.codes.map(code=>formatCode(v.game,code)).join('\n')??'',
  }))
  expanded.value=previews.value[0]??''
  strategy.value='manual'
  message.value='사진 '+items.length+'장 · 회차, 게임 수, 구매일, 번호를 모두 확인하세요. 빈칸은 직접 입력하세요.'
}
function editRow(p:Purchase) {
  if(editing.value || busy.value)return
  const source=entries.value.find(row=>row.id===p.id)
  if(!source)return
  original.value={...source}
  kind.value=p.game
  date.value=p.date
  round.value=p.round
  cost.value=p.cost
  strategy.value=p.strategy
  lines.value=formatCode(p.game,p.code)
  message.value=''
  editing.value=true
  window.scrollTo({top:0})
}
function clearForm() {
  entryCodes.length=0
  discardPhotos()
  original.value=undefined
  lines.value=''
  queue.value=[]
  continuous.value=editing.value=false
  strategy.value='manual'
  cost.value=1000
  date.value=dayKST()
  round.value=suggested()
  untouched=fields()
}
const batching=()=>patchDate.value!==''||patchCost.value!==''||patchStrategy.value!==''
// Closing the form keeps a typed batch edit, so only leaving the book asks about it.
function canLeave(book=true) {
  if (busy.value) return false
  return (!uploading.value && !original.value && !lines.value.trim() && !queue.value.length && fields()===untouched && !(book&&batching())) || confirm('입력 중인 내용을 닫을까요?')
}
function back() {
  if (busy.value || scanner.value?.closeCamera()) return
  if (editing.value) {
    if (!canLeave(false)) return
    clearForm()
    message.value = ''
  } else emit('close')
}
const kind = ref(props.entry?.type ?? props.game)
const date = ref(dayKST())
const round = ref(nextDraw(kind.value, Date.now()).round)
const suggested = () => nextDraw(kind.value, Date.now()).round
const cost = ref(1000)
const strategy = ref<Strategy>(props.entry?.strategy ?? 'manual')
const lines = ref(props.entry ? props.entry.type === 'lotto' ? props.entry.numbers.join(' ') :
  pensionTickets(props.entry).map(t => t.group + '조 ' + t.number).join('\n') : '')
const fields=()=>[kind.value,date.value,round.value,cost.value,strategy.value].join()
let untouched=fields()
const entryCodes=lines.value?lines.value.split('\n').map(line=>parseCode(kind.value,line)):[]
const inspection=computed(()=>inspect(continuous.value?queue.value:[{game:kind.value,round:round.value,date:date.value,text:lines.value}],entries.value,original.value?.id))
const message = ref('')
const editing = ref(Boolean(props.entry || props.quick))
watch(editing,open=>{if(!open)uploading.value=false},{flush:'sync'})
const inner=computed(()=>editing.value?original.value?'구매 기록 수정':'산 복권 등록하기':'')
function switchKind(e:Event){
  const select=e.target as HTMLSelectElement
  if(lines.value.trim()&&!confirm('복권 종류를 바꾸면 입력한 번호가 지워져요. 계속할까요?')){select.value=kind.value;return}
  kind.value=select.value as LotteryTab
  round.value=suggested()
  lines.value=''
}
function register(){
  clearForm()
  editing.value=true
  message.value=''
  window.scrollTo({top:0,behavior:'instant'})
}
const records=ref<HTMLDetailsElement>()
async function search(){
  if(editing.value||busy.value)return
  section.value='용지'
  await nextTick()
  if(!records.value)return
  records.value.open=true
  records.value.querySelector<HTMLInputElement>('input[type=search]')?.focus()
}
defineExpose({ back, canLeave, search, inner })
tick()
const month=computed(()=>today.value.slice(0,7))
const whole=(m:string)=>({start:m+'-01',end:new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).toISOString().slice(0,10)})
// Filters of the ticket list. Kept here so they survive switching tabs and opening the form.
const from=props.week?.start??''
const desk=reactive({
  filter:props.week?.filter??'all',
  game:props.week?.game??'all' as 'all'|LotteryTab,
  ...(from==='month'?whole(month.value):{start:from,end:from&&plusDays(from,6)}),
})
// A list opened for this month moves on together with the sum above it, until its dates are changed.
let follow=from==='month'
watch(month,now=>{if(follow)Object.assign(desk,whole(now))},{flush:'sync'})
watch(()=>[desk.start,desk.end],([start,end])=>{const now=whole(month.value);if(start!==now.start||end!==now.end)follow=false})
// After saving, widen the list only when it would hide the new tickets.
function reveal(rows:Purchase[]){
  if(desk.filter!=='all'||rows.some(p=>desk.game!=='all'&&p.game!==desk.game||!!desk.start&&p.date<desk.start||!!desk.end&&p.date>desk.end))
    Object.assign(desk,{filter:'all',game:'all',start:'',end:''})
}
const spent=computed(()=>totals(results.value.filter(p=>p.date.startsWith(month.value)&&(desk.game==='all'||p.game===desk.game))))
const tabs={'용지':'용지','구매 계획':'계획','당첨금 수령':'수령','결산':'결산','백업':'백업'} as const
const by = ref<'month' | 'year' | 'strategy'>('month')
const filter = ref<LotteryTab | 'all'>('all')
const sorted = computed(() => [...results.value].sort((a, b) => b.date.localeCompare(a.date)))
const checked = computed(() => sorted.value.filter(p => filter.value === 'all' || p.game === filter.value))
const summary = computed(() => totals(checked.value))
const stats = computed(() => breakdown(checked.value, by.value))
const peak=computed(()=>Math.max(1,...stats.value.map(s=>Math.abs(s.net))))
const limit = ref(15)
const found=computed(()=>findPurchases(sorted.value,query.value))
watch(query,clearSelection)
watch(query,()=>limit.value=15)
const money = (n: number) => n.toLocaleString('ko-KR') + '원'
function issues(i:number){
  const prefix=continuous.value && queue.value.length>1?(i+1)+'번째 용지 · ':''
  return inspection.value.issues.filter(t=>t.startsWith(prefix)).map(t=>t.slice(prefix.length))
}
function atCapacity(){
  if(queue.value.length<50)return false
  scanner.value?.closeCamera()
  message.value='한 번에 용지 50개까지 담을 수 있어요.'
  return true
}
function readPhoto(data: ReturnType<typeof receipt>) {
  if (!editing.value) return
  if(continuous.value){
    if(atCapacity())return
    const text=data.codes.map(c=>formatCode(data.game,c)).join('\n')
    if(!text){message.value='읽을 수 있는 번호가 없어요. 다시 시도하세요.';return}
    if(queue.value.some(s=>s.game===data.game&&s.round===data.round&&s.text===text)){
      scanner.value?.closeCamera()
      message.value='이미 담은 번호예요. 용지를 바꾼 뒤 다시 인식하세요.'
      return
    }
    queue.value.push({preview:data.preview,alternate:data.alternate,game:data.game,round:data.round,date:data.date,text,quality:data.quality,source:'실시간 인식'})
    const paused=scanner.value?.closeCamera()
    message.value=queue.value.length===50?'용지 50개를 모두 담았어요.':paused?'한 장을 담았어요. 용지를 바꾼 뒤 실시간 용지 인식을 다시 누르세요.':'번호를 담았어요. 저장 전 각 줄을 대조하세요.'
    return
  }
  scanner.value?.closeCamera()
  if (lines.value.trim() && !confirm('입력 중인 내용을 인식한 번호로 교체할까요?')) {discardPhotos();return}
  kind.value = data.game
  round.value = data.round
  date.value = data.date || (data.quality?.startsWith("QR")?latestPurchaseDay(data.game,data.round):"")
  strategy.value = 'manual'
  alternate.value=data.alternate
  if(data.preview)preview.value=data.preview
  lines.value = data.codes.map(c => formatCode(data.game,c)).join('\n')
  message.value = (data.quality??'')+' · 사진에서 ' + data.codes.length + '장을 읽었어요. 누락된 줄이 없는지 장수와 번호를 확인하고 회차·날짜·금액을 맞춰 주세요.'
}
function scan(data: ReturnType<typeof parseQR>) {
  if (continuous.value) {
    if(atCapacity())return
    if (data.round > nextDraw(data.game, Date.now()).round) { message.value = '회차가 올바르지 않아요.'; return }
    if (queue.value.some(t => t.game === data.game && t.round === data.round && t.text===data.codes.map(c=>formatCode(data.game,c)).join('\n'))) {
      message.value = live.value?'이미 담은 번호예요. 다음 용지를 보여 주세요.':'이미 담은 번호예요. 다음 용지는 다시 스캔하세요.'
      return
    }
    queue.value.push({ game:data.game,round:data.round,source:'QR',text:data.codes.map(c=>formatCode(data.game,c)).join('\n'),date: latestPurchaseDay(data.game, data.round) })
    if(queue.value.length===50){scanner.value?.closeCamera();message.value='용지 50개를 모두 담았어요.';return}
    message.value = live.value?'QR을 담았어요. 다음 용지를 보여 주세요.':'QR을 담았어요. 다음 용지는 다시 스캔하세요.'
    return
  }
  scanner.value?.closeCamera()
  if (lines.value.trim() && !confirm('입력 중인 번호를 스캔한 번호로 바꿀까요?')) {discardPhotos();return}
  kind.value = data.game
  round.value = data.round
  date.value = latestPurchaseDay(data.game, data.round)
  strategy.value = 'manual'
  lines.value = data.codes.map(c => formatCode(data.game, c)).join('\n')
  message.value = '회차와 번호를 확인하고 구매일을 맞춰 주세요. 이전 회차는 추첨일로 채웠어요.'
}
function record(after:Purchase[]) {
  const weeklyOver=weeklyWarnings(entries.value,after)
  if(weeklyOver.length&&!confirm(weeklyOver.join(' · ')+' · 실제 지출을 기록할까요?'))return false
  const warnings=budgetWarnings(entries.value,after,budgets.value)
  if (warnings.length) {
    const text=warnings.map(w=>w.month+' 예산 '+money(w.limit)+' · 저장 후 '+money(w.over)+' 초과').join('\n')
    if (!confirm(text+'\n지출을 확인하고 구매 기록을 저장할까요?')) return false
  }
  commit(after)
  return true
}
function add() {
  try {
    if (uploading.value) return
    scanner.value?.closeCamera()
    if (continuous.value) {
      if (!queue.value.length) throw Error('QR 또는 번호를 먼저 담아 주세요.')
      const rows = queue.value.flatMap(({ game, round, text, date }) => {
        if(!Number.isInteger(round)||round<1||round>nextDraw(game,Date.now()).round) throw Error('각 용지의 회차를 확인하세요.')
        const codes=batchCodes(game,text)
        if (!date || date > latestPurchaseDay(game, round)) throw Error('구매일을 확인해 주세요.')
        const slip=randomId()
        return codes.map(code => ({ slip,id: randomId(), game, round, code, date, cost: cost.value, strategy: strategy.value }))
      })
      const seen = new Set(entries.value.map(t => [t.game,t.round,t.code].join()))
      for(const t of rows) {
        const key=[t.game,t.round,t.code].join()
        if(seen.has(key)) {
          const existing=new Set(entries.value.map(p=>[p.game,p.round,p.code].join()))
          const overlaps=rows.filter(p=>{
            const k=[p.game,p.round,p.code].join()
            if(existing.has(k))return true
            existing.add(k)
            return false
          })
          if(!confirm('중복 후보 '+overlaps.length+'건\n'+overlaps.map(p=>p.round+'회 '+formatCode(p.game,p.code)).join('\n')+'\n별도 구매분인지 확인한 뒤 전체 저장할까요?'))return
          break
        }
        seen.add(key)
      }
      if (!record([...rows, ...entries.value])) return
      filter.value = 'all'
      reveal(rows)
      message.value = slips(rows).length+'장 '+rows.length + '게임을 한 번에 저장했어요.'
      clearForm()
      query.value=''
      return
    }
    const codes = parseLines(kind.value,lines.value)
    if (codes.length > 5) throw Error('한 번에 최대 5장씩 등록해 주세요.')
    if (round.value > suggested()) throw Error('구매 회차를 다시 확인해 주세요.')
    if ((new Set(codes).size!==codes.length || codes.some(code => entries.value.some(p => p.id!==original.value?.id && p.game === kind.value && p.round === round.value && p.code === code)))
      && !confirm('중복 후보\n'+codes.filter((_,i)=>duplicateRows(kind.value,round.value,codes,entries.value.filter(p=>p.id!==original.value?.id))[i]).map(c=>formatCode(kind.value,c)).join('\n')+'\n별도 구매로 기록할까요?')) return
    const slip=original.value?.slip??randomId()
    const rows = codes.map(code => ({ slip,id: randomId(), game: kind.value, date: date.value, round: round.value,
      code, strategy: strategy.value, cost: cost.value, ...(props.entry?.trace&&props.entry.type===kind.value&&props.entry.strategy===strategy.value&&!original.value&&entryCodes.includes(code)?{trace:props.entry.trace}:{}) }))
    const latest = latestPurchaseDay(kind.value, round.value)
    if (date.value > latest) throw Error('구매일은 ' + latest + '까지 선택할 수 있어요.')
    if(original.value) {
      if(rows.length!==1) throw Error('수정할 번호 한 장만 입력하세요.')
      const old=original.value
      const current=entries.value.find(p=>p.id===old.id)
      if(!current || Object.keys(current).concat(Object.keys(old)).some(k=>current[k as keyof Purchase]!==old[k as keyof Purchase])) throw Error('다른 창에서 바뀐 기록이에요. 닫고 다시 확인하세요.')
      const changed=revise(current,rows[0]!)
      const moved=current.game!==changed.game||current.round!==changed.round||current.code!==changed.code
      const typed=drafts.get(draftKey(current))?.amount
      if(moved&&(current.claimed||current.claimBy||current.schedule?.length||current.expected||current.periods||typed)&&!confirm('복권 종류, 회차 또는 번호를 바꾸면 이 기록의 수령 표시, 지급 예정 정보와 입력 중인 입금액이 지워져요. 계속할까요?'))return
      if(!record(entries.value.map(p=>p.id===old.id?changed:p)))return
      if(moved)drafts.delete(draftKey(current))
      message.value='구매 기록을 수정했어요.'
    } else {
      if(!record([...rows,...entries.value]))return
      reveal(rows)
      message.value='1장 '+codes.length+'게임을 구매 기록에 저장했어요.'
    }
    clearForm()
    query.value=''
    filter.value=kind.value
  } catch (e) { message.value = (e as Error).message }
}
function remove(id: string) {
  if (!confirm('이 구매 기록을 삭제할까요?')) return
  try { commit(entries.value.filter(p => p.id !== id)); message.value = '한 장을 삭제했어요.' }
  catch (e) { message.value = (e as Error).message }
}
function correctDate(p: Purchase, event: Event) {
  const input = event.target as HTMLInputElement
  const date = input.value
  try {
    if (!date || date > latestPurchaseDay(p.game, p.round)) throw Error('구매일을 확인해 주세요.')
    if (!record(entries.value.map(e => e.id === p.id ? { ...e, date } : e))) { input.value=p.date; return }
    message.value = '구매일을 수정했어요.'
  } catch (e) { input.value = p.date; message.value = (e as Error).message }
}
import {section,jump,backupState,hasDraft,focusId,today,tick,drafts,draftKey,failed as personalDamaged} from '../../workspace'
import {interrupted,acknowledge,consent,exclusive,transaction,transfer,checkReceipt,totalsText} from '../../transfer'
import {counts} from '../../utils/workspace'
import {slips,plusDays} from '../../utils/week'
import CashBook from './CashBook.vue'
import {safeSettings,checkpoint,automatic,copies,progress,refreshCopies,enable,disable,recover,removeCopy} from '../../recovery'
void refreshCopies()
checkReceipt(entries.value)
if(props.week||props.entry||props.quick)section.value='용지'
else if(jump.value)section.value=jump.value
jump.value=''
function goTo(id:string){focusId.value=id;section.value='용지';window.scrollTo(0,0)}
async function fromCopy(time:number){
  try{await restore(await recover(time))}
  catch{progress.value='복구본을 읽을 수 없어요.'}
}
const password = ref('')
const confirmation=ref('')
const restoreConfirmation=ref(''),needsConfirmation=ref(false)
watch(password,()=>{confirmation.value='';restoreConfirmation.value=''})
function switchBackup(){
  if(automatic.value){disable();return}
  if(password.value!==confirmation.value){progress.value='자동 백업 비밀번호가 일치하지 않아요. 다시 입력하세요.';return}
  enable(password.value)
  if(automatic.value){password.value='';confirmation.value=''}
}
const busy = ref(false)
const notice = ref('')
import {exportNative} from '../../utils/exportNative'
const savedParts=ref<number[]>([])
const parts=shallowRef<string[]>([])
async function exportPart(i:number){
  if(busy.value)return
  const part=parts.value[i]!
  if(native){
    busy.value=true
    const ok=await exportNative(part)
    busy.value=false
    if(ok)savedParts.value.push(i)
    else notice.value='조각 저장 취소 또는 실패 · 다시 저장하세요.'
  }
  else saveFile(part,'-part-'+(i+1))
}
async function download(full=false,split=false) {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  try {
    let favorites:StoredLottery[]|undefined
    try {
      const stored=localStorage.getItem(KEY)
      const items=strictFavorites(stored===null?[]:JSON.parse(stored).favorites)
      if(JSON.stringify(items)!==JSON.stringify(props.saved.favorites))throw Error()
      favorites=items
    } catch {
      if(full){notice.value='전체 백업을 만들 수 없어요. 즐겨찾기를 확인하거나 기본 백업을 선택하세요.';return}
      if(!confirm('즐겨찾기를 확인할 수 없거나 다른 창에서 변경됐어요. 즐겨찾기를 제외하고 구매 기록과 월 예산만 백업할까요?'))return
      notice.value='이 백업에는 구매 기록과 월 예산만 포함해요.'
    }
    const extras=full?validateExtras({settings:safeSettings(),history:props.saved.history,
      device:native?deviceSettings(JSON.parse(native.status())):undefined}):undefined
    const json=await seal(JSON.stringify({...JSON.parse(latestBook()),favorites,extras}),password.value)
    if(json.length>backupLimit){notice.value='백업 용량 24MB를 넘었어요.';return}
    savedParts.value=[]
    parts.value=split?splitBackup(json):[]
    password.value = ''
    if(split){notice.value=parts.value.length+'개 조각을 각각 저장하고 복원할 때 함께 선택하세요.';return}
    if (native){
      if(!await exportNative(json))notice.value='저장 취소 또는 실패 · 다시 저장하세요.'
    }
    else saveFile(json)
  } catch(e) { notice.value = e instanceof Error&&e.message.includes('용량')?'암호화 전 백업 용량 18MB를 넘었어요.':'백업 실패 · 비밀번호 8자 이상과 저장된 기록을 확인해 주세요.' }
  finally { busy.value = false }
}
function saveFile(json: string,suffix='') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = 'lucky-' + dayKST() + suffix + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
async function rehearse(e:Event) {
  const input=e.target as HTMLInputElement
  const files=Array.from(input.files??[])
  input.value=''
  if(!files.length||busy.value)return
  busy.value=true
  try{
    const b=await openBook(await joinBackup(files),password.value)
    const slips=new Set(b.purchases.map(p=>[p.game,p.date,p.round,p.slip||p.id].join('|')))
    const payments=b.purchases.reduce((s,p)=>s+(p.payments?.length??0),0)
    notice.value='복구 시험 · 장부 변경 없음 · '+slips.size+'장 '+b.purchases.length+'게임 · 수령 '+payments+'건 · 지급 일정 '+b.purchases.reduce((s,p)=>s+(p.schedule?.length??0),0)+'건 · '+(b.skippedSettings?'설정 손상 확인 필요':b.extras?'전체 설정 검증 완료':'기본 백업')
  }catch{notice.value='복구 시험 실패 · 암호와 파일 구성을 확인하세요. 현재 자료는 그대로예요.'}
  finally{busy.value=false}
}
async function restore(e: Event|File) {await exclusive(()=>replaceBook(e))}
async function replaceBook(e:Event|File){
  if(hasDraft()&&!confirm('전체 복원 후 다시 열면 임시 입력이 사라질 수 있어요. 계속할까요?'))return
  const input=e instanceof File?null:e.target as HTMLInputElement
  const files=e instanceof File?[e]:Array.from(input?.files??[])
  const file=files[0]
  if(input)input.value=''
  if (!file || busy.value || editing.value) return
  busy.value = true
  const start = entries.value
  try {
    const previous=localStorage.getItem(KEY)
    if(previous!==null){
      try{
        const store=JSON.parse(previous)
        strictFavorites(store.favorites)
        if(store.version!==1||!Array.isArray(store.history)||store.history.length!==props.saved.history.length)throw Error()
      }catch{notice.value='저장한 번호에서 손상된 보관함의 원본을 저장하고 초기화한 뒤 복원하세요.';return}
    }
    const prior=settingsSnapshot()
    const text=await joinBackup(files)
    const book = await openBook(text, password.value)
    needsConfirmation.value=JSON.parse(text).version===1&&!damaged.value&&!!(start.length||previous||Object.keys(budgets.value).length)
    if(needsConfirmation.value&&(password.value.length<8||password.value!==restoreConfirmation.value)){
      notice.value='이전 형식 파일이에요. 복구본 비밀번호를 8자 이상 두 번 일치하게 입력하고 파일을 다시 선택하세요.'
      return
    }
    if (start!==entries.value || previous!==localStorage.getItem(KEY))throw Error()
    const favorites=book.favorites
    const extra=book.extras
    if(extra&&book.missingSettings?.includes('weekly')&&!weeklyDamaged.value)extra.settings.weekly=prior.weekly??null
    if(extra&&book.missingSettings?.includes('personal25')&&!personalDamaged.value)extra.settings.personal25=prior.personal25??null
    if(extra&&readableSettings(prior).desk26!==prior.desk26){
      notice.value='전체 메뉴의 저장 공간과 진단에서 손상된 예치금 자료를 따로 보관한 후 다시 시도하세요.'
      return
    }
    if(extra&&book.missingSettings?.includes('desk26'))extra.settings.desk26=prior.desk26??null
    const destination=extra?.settings??prior
    const summary=totalsText(book.purchases,readableSettings(destination),{history:extra?.history??props.saved.history,favorites:favorites??props.saved.favorites})
    const device=native&&extra?.device
    const info=book.skippedSettings?'생성 이력과 설정은 읽을 수 없어 기존 값을 유지해요. 즐겨찾기는 '+favorites!.length+'개로 교체해요. 장부와 즐겨찾기만 복원할까요?':extra?(book.missingSettings?.includes('desk26')?'기존 예치금·마감·개인 실험은 유지해요. ':'예치금·마감·개인 실험을 교체해요. ')+'즐겨찾기, 최근 생성 이력, 주간 설정·계획·컬렉션, 프리셋, 판매점, 화면 및 예산 알림 설정도 교체하고 앱을 다시 열어요.'+
      (device?' Android 추첨·당첨·수령·업데이트 알림과 기본 위젯 설정도 바뀝니다.':''):favorites?'즐겨찾기도 '+favorites.length+'개로 교체합니다.':'기존 즐겨찾기는 유지합니다.'
    const ids=new Set(book.purchases.map(p=>p.id))
    const existing=new Map(start.map(p=>[p.id,JSON.stringify(p)]))
    const added=book.purchases.filter(p=>!existing.has(p.id)).length
    const removed=start.filter(p=>!ids.has(p.id)).length
    const changed=book.purchases.filter(p=>existing.has(p.id)&&existing.get(p.id)!==JSON.stringify(p)).length
    const preview='현재 '+counts(start)+'\n복원 후 '+summary+' · 기기별 권한과 개별 위젯 배치는 대조에서 제외'+'\n구매 '+start.length+' → '+ids.size+'게임 · 추가 '+added+' · 변경 '+changed+' · 삭제 '+removed+'\n'
    if(!confirm(preview+'기존 장부를 백업 파일의 구매 '+book.purchases.length+'게임과 월 예산으로 교체할까요? '+info+' 이 작업은 취소할 수 없어요.'))return
    if(start!==entries.value || previous!==localStorage.getItem(KEY))throw Error()
    if(extra&&JSON.stringify(prior)!==JSON.stringify(settingsSnapshot()))throw Error()
    const state=consent()
    if(!state)return
    if(!damaged.value&&(start.length||previous||Object.keys(budgets.value).length||extra)){
      const before=latestBook()
      try{await checkpoint(password.value)}
      catch{
        if(extra)safeSettings()
        if(!confirm('설정이나 기기 저장소 문제로 복구본을 만들 수 없어요. 교체하면 현재 기록을 되돌릴 수 없습니다. 별도 백업이 있고 복구본 없이 계속할까요?'))return
      }
      if(before!==latestBook()||start!==entries.value||previous!==localStorage.getItem(KEY)||JSON.stringify(prior)!==JSON.stringify(settingsSnapshot()))throw Error()
    }
    if(damaged.value&&extra)safeSettings()
    const history=extra?.history??props.saved.history
    transaction(summary,state,()=>{
    if(favorites){
      const stored=previous===null?{version:1,history:[],favorites:[]}:JSON.parse(previous)
      if(stored.version!==1||JSON.stringify(stored.favorites)!==JSON.stringify(props.saved.favorites)||JSON.stringify(stored.history)!==JSON.stringify(props.saved.history))throw Error()
      localStorage.setItem(KEY,JSON.stringify({...props.saved,favorites,history}))
    }
    try {
      const save=()=>commit(book.purchases,book.budgets,true)
      if(extra)restoreSettings(prior,extra.settings,save)
      else save()
    }
    catch(error){
      if(favorites&&localStorage.getItem(KEY)===JSON.stringify({...props.saved,favorites,history})){
        if(previous===null)localStorage.removeItem(KEY)
        else localStorage.setItem(KEY,previous)
      }
      throw error
    }
    })
    if(automatic.value)disable()
    if(!extra)checkReceipt(entries.value)
    needsConfirmation.value=false
    if(extra){
      password.value=''
      if(device&&native){
        try{
          if(device.conceal!==undefined)native.conceal(Math.max(device.conceal,JSON.parse(native.status()).conceal??0))
          native.restoreOptions(device.channels,histories.lotto.draws.length,histories.pension.draws.length,
            ticketData(),device.time,device.claims,claimData(),device.updates,device.style)
        }catch{alert('장부를 복원했어요. Android 알림과 위젯 설정은 직접 확인해 주세요.')}
      }
      location.reload()
      return
    }
    if(favorites)emit('restored',favorites)
    password.value = ''
    filter.value = 'all'
    notice.value = book.skippedSettings?'장부와 즐겨찾기만 복원했어요. 생성 이력과 설정은 유지했어요.':favorites?'구매 기록과 월 예산, 즐겨찾기를 복원했어요.':'구매 기록과 월 예산을 복원했어요.'
  } catch { notice.value = '복원 실패 · 모든 분할 파일, 비밀번호, 저장 공간과 다른 창의 변경을 확인하세요.' }
  finally { busy.value = false }
}
</script>

<template>
  <section class="docked space-y-4" aria-label="내 복권">
    <div v-if="!editing&&!damaged" class="pt-1">
      <p class="lead">{{Number(month.slice(5))}}월{{desk.game==='all'?'':desk.game==='lotto'?' 로또':' 연금복권'}}에 쓴 돈</p>
      <p class="text-[2rem] leading-tight font-black tabular-nums">{{money(spent.cost)}}</p>
      <p class="lead mt-1">{{spent.wins?spent.prize?'당첨금 '+money(spent.prize)+'이 나왔어요':'당첨된 복권이 '+spent.wins+'게임 있어요':spent.pending?spent.pending+'게임이 추첨을 기다려요':spent.count?'이번 달에는 당첨이 없어요':'이번 달에 산 복권이 없어요'}}</p>
    </div>
    <p v-if="transfer" class="card" role="status">{{transfer}}</p>
    <p v-if="weeklyDamaged" role="alert">손상된 주간 설정은 별도 보관 후 백업에서 제외해요. 전체 메뉴의 저장 공간과 진단에서 원본 보관 후 초기화할 수 있어요.</p>
    <p v-if="hasDraft()" role="status">저장 전 초안이 있어요. 종료 전 백업 탭에서 24시간 암호화 보관할 수 있어요.</p>
    <div v-if="!editing" class="tabs25"><button v-for="(short,n) in tabs" :key="n" :disabled="busy" :aria-label="n" :aria-pressed="section===n" @click="section=n">{{short}}</button></div>
    <p v-if="damaged" role="alert">기록을 읽을 수 없어요. 백업 복원 전 손상된 원본을 이 기기에 별도 보관해요.</p>
    <template v-if="!editing&&!busy&&!damaged">
      <CashBook v-if="section==='당첨금 수령'" :saved="saved" @open="goTo"/>
      <PaperDesk v-if="section==='용지'" :desk="desk" :selected="selected"/>
      <Plans :record="record" v-if="section==='구매 계획'" :saved="saved"/>
      <Account v-if="section==='결산'||section==='구매 계획'" :record="record"/>
    </template>
    <form v-if="editing" class="space-y-4" @submit.prevent="add">
      <template v-if="!original">
      <label class="list-row"><span class="flex-1"><b>여러 장 이어서 담기</b><small>{{queue.length?queue.length+'장 담았어요':'QR이나 번호를 연속으로 읽어요'}}</small></span><input v-model="continuous" :disabled="uploading || !!lines.trim() || !!queue.length" type="checkbox" role="switch" class="switch" @change="message = ''" /></label>
      <QrScanner v-show="!uploading" ref="scanner" :recognize="recognize" @live="live=$event" :continuous="continuous" @scan="data=>{if(!continuous)discardPhotos();scan(data)}" />
      <ReceiptReader @photos="photos" @batch="batch" ref="reader" @stop="scanner?.closeCamera()" @uploading="uploading=$event" :live="live" :continuous="continuous" @read="readPhoto" @qr="scan" />
      </template>
      <p v-if="!original" class="text-sm">QR에서 구매일을 읽지 못하면 임시 날짜를 표시해요. 월별 지출에 반영되니 실제 구매일과 맞는지 확인해 주세요.</p>
      <p v-if="message" role="status" class="text-sm font-semibold">{{ message }}</p>
      <template v-if="continuous">
        <p class="text-xs">한 번에 용지 50개까지 담아요. 같은 회차·번호 묶음은 한 번만 담아요. 구매일과 공통 금액을 확인하세요.</p>
        <div v-for="(t, i) in queue" :key="i" class="border-t pt-2 text-sm">
          <button class="float-right icon-button" type="button" aria-label="묶음 빼기" @click="queue.splice(i,1)"><X /></button>
          <b>{{t.source}}</b><p class="text-xs font-bold text-amber-800 dark:text-amber-300">{{t.quality}}</p>
          <div v-if="t.preview" class="my-2">
            <button type="button" class="secondary-button" :aria-expanded="expanded===t.preview" @click="expanded=expanded===t.preview?'':t.preview">{{expanded===t.preview?'원본 닫기':'원본과 대조'}}</button>
            <ZoomPhoto v-if="expanded===t.preview" :src="t.preview" :alt="t.source+' 원본'"/>
          </div>
          <div class="clear-both grid grid-cols-2 gap-2">
            <label>복권 종류<select v-model="t.game"><option value="lotto">로또</option><option value="pension">연금복권</option></select></label>
            <label>회차<input :class="{problem:issues(i).includes('회차 확인')}" v-model.number="t.round" type="number" min="1" :max="nextDraw(t.game,Date.now()).round" required/></label>
          </div>
          <p v-for="issue in issues(i)" :key="issue" class="rounded bg-amber-100 px-2 py-1 text-xs font-bold text-amber-950">{{issue}}</p>
          <label>구매 번호<textarea :class="{problem:issues(i).some(s=>s.includes('줄')||s.includes('최대'))}" v-model="t.text" required rows="2" maxlength="180"/></label>
          <DigitCheck v-if="t.preview" v-model:text="t.text" :game="t.game" :alternate="t.alternate"/>
          <label>구매일<input :class="{problem:issues(i).includes('구매일 확인')}" type="date" v-model="t.date" required :max="t.round>0&&t.round<10000?latestPurchaseDay(t.game,t.round):dayKST()" /></label>
        </div>
      </template>
      <template v-else>
      <div class="grid grid-cols-2 gap-2">
        <label>복권 종류<select :value="kind" @change="switchKind"><option value="lotto">로또 6/45</option><option value="pension">연금복권 720+</option></select></label>
        <label>구매 회차<input :class="{problem:issues(0).includes('회차 확인')}" v-model.number="round" type="number" required min="1" :max="suggested()" /></label>
      </div>
      <details v-if="preview" open>
        <summary class="cursor-pointer text-sm font-bold">원본과 대조 · 번호를 확인하고 수정하세요</summary>
        <ZoomPhoto :src="preview" alt="구매 용지 원본"/>
      </details>
      <DigitCheck v-if="preview&&lines" :game="kind" v-model:text="lines" :alternate="alternate"/>
      <label class="block">구매 번호 · 한 줄에 한 장씩 최대 5장
        <textarea :class="{problem:lines.trim()&&issues(0).some(s=>s.includes('줄')||s.includes('최대'))}" v-model="lines" required rows="2" maxlength="180" :placeholder="kind === 'lotto' ? '예) 1 7 12 23 31 45' : '예) 2조 001234'"></textarea>
      </label>
      <div class="grid grid-cols-2 gap-2">
        <label>구매일<input :class="{problem:issues(0).includes('구매일 확인')}" v-model="date" type="date" required :max="dayKST()" /></label>
      </div>
      </template>
      <div>
        <label>한 장 금액(원)<input v-model.number="cost" type="number" required min="1" max="1000000" /></label>
      </div>
      <aside v-if="continuous?queue.length:lines.trim()" class="space-y-1 rounded-2xl bg-slate-100 p-3 text-sm dark:bg-slate-900" aria-live="polite">
        <b>구매 전 검사 · 유효 번호 {{inspection.count}}장</b>
        <p>같은 회차 중복 {{inspection.duplicates}}장 · 편중 {{inspection.skew}}장</p>
        <ul class="max-h-32 overflow-auto text-xs leading-5 text-amber-800 dark:text-amber-300"><li v-for="issue in inspection.issues" :key="issue">{{issue}}</li></ul>
        <p class="text-xs leading-5">홀짝이나 상·하 구간이 한쪽에 몰리거나 끝자리가 3종 이하인 경우 표시해요. 편중은 당첨 확률과 무관해요.</p>
      </aside>
      <label class="block">번호 선택 방법<select v-model="strategy"><option v-for="s in choices" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <p class="text-xs leading-5">사진과 QR 원문은 저장하거나 전송하지 않아요. 실제 용지와 입력 내용을 확인해 주세요.</p>
      <div class="dock">
        <button type="button" class="cta24 soft w-2/5!" @click="back">취소</button>
        <button :disabled="uploading" class="cta24">{{original?'수정 저장':'저장하기'}}</button>
      </div>
    </form>
    <p v-if="!editing && message" role="status" class="text-sm font-semibold">{{ message }}</p>
    <template v-if="!editing&&section==='결산'">
    <div class="card">
      <div class="flex items-center justify-between gap-2">
        <span class="lead">{{ summary.pending || summary.unknown ? '잠정 순손익' : '순손익' }}</span>
        <select v-model="filter" aria-label="복권 필터"><option value="all">전체 복권</option><option value="lotto">로또</option><option value="pension">연금복권</option></select>
      </div>
      <p class="mb-4 text-3xl font-black tabular-nums">{{ money(summary.net) }}</p>
      <div class="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-300">
        <p>구매 {{slips(checked).length}}장 {{ summary.count }}게임<strong class="mt-1 block text-base text-slate-900 dark:text-white">{{ money(summary.cost) }}</strong></p>
        <p>당첨 {{ summary.wins }}게임<strong class="point mt-1 block text-base">{{ money(summary.prize) }}</strong></p>
      </div>
      <p v-if="summary.pending || summary.unknown" class="mt-3 text-xs">결과 대기 {{ summary.pending }}게임 · 금액 미확인 {{ summary.unknown }}게임도 구매액에 포함했어요.</p>
    </div>
    <Claims :rows="checked" />
    <Spending :rows="entries"/>
    <MonthlyReport :rows="checked" />
    <PersonalStats :rows="checked" />
    <div class="card">
      <div class="seg">
        <button v-for="(title, id) in {month:'월별', year:'연도별', strategy:'전략별'}" :key="id" :aria-pressed="by === id" @click="by = id">{{ title }}</button>
      </div>
      <div v-if="by!=='strategy' && stats.length" class="mt-4 space-y-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900">
        <div class="flex justify-between"><b>{{by==='month'?'월별':'연도별'}} 순손익</b><span>손실 ← 0 → 이익</span></div>
        <div class="max-h-72 overflow-y-auto">
          <div v-for="s in stats" :key="s.label" class="py-1.5">
            <div class="mb-1 flex justify-between"><span>{{s.label}}</span><strong>{{s.pending||s.unknown?'잠정 ':''}}{{s.net>0?'+':''}}{{money(s.net)}}</strong></div>
            <div class="relative h-3 rounded bg-slate-200 dark:bg-slate-700">
              <i class="absolute left-1/2 h-full border-l border-slate-500"></i>
              <span v-if="s.net" class="absolute h-full min-w-px rounded-sm" :class="s.net>0?'left-1/2 bg-green-600':'right-1/2 bg-rose-500'" :style="{width:50*Math.abs(s.net)/peak+'%'}"></span>
            </div>
          </div>
        </div>
      </div>
      <p v-if="!stats.length" class="py-6 text-center text-sm">구매한 복권을 등록하면 이곳에 성적이 표시돼요.</p>
      <div v-for="s in stats" :key="s.label" class="mt-4 text-xs">
        <div class="flex flex-wrap items-baseline justify-between gap-1"><b class="text-sm">{{ s.label }}</b><strong>{{ s.pending || s.unknown ? '잠정 ' : '' }}순손익 {{ money(s.net) }}</strong></div>
        <div class="my-2 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-600" role="img" :aria-label="'당첨 ' + s.wins + '장, 대기 ' + s.pending + '장'"><span class="bg-green-600" :style="{ width: 100 * s.wins / s.count + '%' }"></span><span class="bg-amber-400" :style="{ width: 100 * s.pending / s.count + '%' }"></span></div>
        <p>구매 {{ s.count }}게임 {{ money(s.cost) }} · 당첨 {{ s.wins }}게임 {{ money(s.prize) }} · 대기 {{ s.pending }}게임<span v-if="s.unknown"> · 금액 미확인 {{ s.unknown }}게임</span></p>
      </div>
      <p class="mt-4 text-xs leading-5 text-slate-600 dark:text-slate-300">구매일 기준 · 초록은 당첨, 노랑은 대기예요. 순손익은 세전 당첨금에서 구매액을 뺀 값이에요. 연금은 전체 지급 기간의 합계로 계산해요. 실제 지급액은 동행복권에서 확인하세요.</p>
    </div>
    </template>
    <details v-if="section==='용지'&&!editing" ref="records" class="card">
      <summary>게임별 기록 <small class="font-normal text-slate-500 dark:text-slate-300">검색, 수정, 삭제</small></summary>
      <p class="mt-1 text-xs">결과 기준 · 로또 {{ histories.lotto.draws.length }}회 / 연금 {{ histories.pension.draws.length }}회</p>
      <p class="my-2 text-xs leading-5">초록은 로또 본번호 또는 연금 끝자리 연속 일치, 보라는 조 일치, 노랑은 보너스예요. 당첨 등수는 아래 판정을 확인하세요.</p>
      <input v-model="query" type="search" aria-label="구매 내역 검색" class="my-2 min-h-11 w-full rounded-xl border px-3 text-sm" placeholder="회차, 번호, 구매일 또는 전략 검색"/>
      <p v-if="query" role="status" class="text-xs">검색 결과 {{found.length}}게임 · 위 통계는 검색 전 기준이에요.</p>
      <div v-if="!editing&&!busy" class="batch-form my-2 space-y-2 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong>선택 {{selected.length}}게임</strong>
          <button v-if="found.length" class="secondary-button" @click="selected.length===found.length?clearSelection():selected=found.map(p=>p.id)">{{selected.length===found.length?'선택 해제':'검색 결과 전체 선택 ('+found.length+')'}}</button>
        </div>
        <template v-if="selected.length">
          <p class="text-xs">비워 둔 항목은 그대로 유지해요. 다음 변경이나 화면 이동 전까지 실행 취소할 수 있어요.</p>
          <div class="grid grid-cols-2 gap-2">
            <label>구매일<input v-model="patchDate" aria-label="일괄 구매일" type="date" :max="dayKST()"/></label>
            <label>장당 금액<input v-model.number="patchCost" aria-label="일괄 금액" type="number" min="1" max="1000000"/></label>
          </div>
          <select v-model="patchStrategy" aria-label="일괄 전략"><option value="">전략 유지</option><option v-for="s in choices" :key="s.id" :value="s.id">{{s.name}}</option></select>
          <div class="flex justify-between"><button class="secondary-button" @click="changeMany(false)">일괄 수정</button><button class="font-bold text-rose-700 dark:text-rose-300" @click="changeMany(true)">선택 삭제</button></div>
        </template>
        <p role="status">{{feedback}}</p>
        <button v-if="undo" class="secondary-button" @click="revert">실행 취소</button>
      </div>
      <article v-for="p in found.slice(0, limit)" :key="p.id" class="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs dark:border-slate-700">
        <div class="space-y-1">
          <label v-if="!editing&&!busy" class="flex min-h-10 items-center gap-2 font-bold"><input v-model="selected" type="checkbox" class="size-5" :value="p.id"/>이 기록 선택</label>
          <p>{{ p.date }} · {{ p.game === 'lotto' ? '로또' : '연금' }} {{ p.round }}회 · {{ money(p.cost) }}</p>
          <MatchedNumbers :item="p"/>
          <label v-if="p.date > latestPurchaseDay(p.game, p.round)" class="block text-amber-700 dark:text-amber-300">구매일 수정 필요
            <input type="date" :value="p.date" :max="latestPurchaseDay(p.game, p.round)" @change="correctDate(p, $event)" />
          </label>
          <details v-if="p.trace||p.strategy==='custom'"><summary>생성 당시 설정</summary>{{p.trace||'세부 설정 기록 없음'}}</details>
          <TicketHistory :item="p" :rows="sorted" />
          <p>{{ choices.find(c => c.id === p.strategy)?.name }}</p>
          <p class="font-bold" :class="{point:p.rank}">{{ p.rank === null ? '결과 대기' : p.rank === 0 ? '미당첨' : (p.rank === 8 ? '보너스' : p.rank + '등') + ' · ' + (p.prize === null ? '금액 미확인' : money(p.prize)) }}</p>
        </div>
        <div class="shrink-0"><button class="icon-button text-sm" :disabled="editing||busy" @click="editRow(p)">수정</button>
        <button :disabled="editing||busy" class="icon-button" aria-label="구매 기록 삭제" @click="remove(p.id)"><Trash2 :size="17" /></button></div>
      </article>
      <button v-if="found.length > limit" class="secondary-button mt-4" @click="limit += 15">더 보기</button>
    </details>
    <template v-if="section==='용지'&&!editing">
      <p class="text-xs text-slate-500 dark:text-slate-300">{{backupState}}</p>
      <div class="dock"><button :disabled="busy" class="cta24" @click="register">산 복권 등록하기</button></div>
    </template>
    <template v-if="section==='백업'&&!editing"><div class="card space-y-3">
    <p>{{backupState}}</p><p>{{counts(entries)}}</p>
    <button v-if="interrupted" type="button" class="secondary-button" :disabled="busy" @click="acknowledge">복구본 확인 후 중단 경고 지우기</button>
    <h2 class="font-extrabold">구매 기록 · 월 예산 · 즐겨찾기 통합 백업</h2>
    <p v-if="personalDamaged" role="alert">손상된 목록·실험 노트는 기기에 별도 보관하고 백업에서 제외해요. 전체 메뉴의 저장 공간과 진단에서 원본 보관 후 초기화할 수 있어요.</p>
    <p v-if="weeklyDamaged" role="alert">손상된 주간 원본은 이 기기에 남아요. 전체 백업에는 정상 항목만 포함돼요.</p>
    <label class="block text-sm">백업·복원 비밀번호
      <input v-model="password" :disabled="busy" autocomplete="off" class="mt-2 min-h-11 w-full rounded-xl border p-2" type="password" maxlength="256" placeholder="8자 이상 입력" />
    </label>
    <p class="text-xs leading-5">비밀번호를 잊으면 복원할 수 없어요. 이전 일반 JSON으로 기존 기록을 교체할 때는 복구본 비밀번호를 확인해요.</p>
    <label v-if="needsConfirmation" class="block text-sm">복원 전 복구본 비밀번호 확인
      <input v-model="restoreConfirmation" type="password" autocomplete="new-password" maxlength="256" :disabled="busy" class="block w-full min-h-11 border rounded-xl p-2" />
    </label>
    <div class="flex flex-wrap gap-2">
      <button class="secondary-button" :disabled="busy || damaged" @click="download()"><ArrowDownToLine :size="16" />암호화 백업</button>
      <button class="secondary-button" :disabled="busy||damaged" @click="download(true)">전체 암호화 백업</button>
      <button class="secondary-button" :disabled="busy||damaged" @click="download(true,true)">전체 분할 백업</button>
      <button v-for="(_,i) in parts" :key="i" class="secondary-button" :disabled="busy" @click="exportPart(i)">{{savedParts.includes(i)?'✓ ':''}}조각 {{i+1}} / {{parts.length}} 저장</button>
      <label class="secondary-button relative cursor-pointer focus-within:ring">복구 시험 · 읽기 전용<input type="file" multiple :disabled="busy||editing" accept=".json,application/json" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="rehearse"/></label>
      <label class="secondary-button relative cursor-pointer focus-within:ring"><Upload :size="16" />복원<input type="file" multiple :disabled="busy || editing" accept=".json,application/json" class="absolute inset-0 w-full cursor-pointer opacity-0" @change="restore" /></label>
    </div>
    <section class="my-3 space-y-2 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-900">
      <h3 class="font-bold">복구 센터 · 자동 백업과 복구</h3><p class="text-xs">복원 전 장부 변경 건수를 확인하세요. 현재 자료는 입력한 비밀번호로 복구본을 만들어요. 기존 장부가 손상되면 복구본이 생성되지 않아요. 큰 파일은 지원 기기에서 압축해요.</p>
      <p class="text-xs leading-5">위 비밀번호로 전체 백업을 만들고 앱 화면이 열려 있는 동안 15초마다 변경을 확인해요. 새로 열 때 다시 켜 주세요. 비밀번호는 파일에 저장하지 않아요. 이 기기의 최신 3개만 남으며 앱 삭제나 저장소 초기화에 대비해 파일도 따로 보관하세요.</p>
      <label v-if="!automatic" class="block text-sm">자동 백업 비밀번호 확인
        <input v-model="confirmation" type="password" autocomplete="new-password" maxlength="256" :disabled="busy||damaged" class="mt-2 min-h-11 w-full rounded-xl border p-2"/>
      </label>
      <button class="secondary-button" :disabled="busy||(!automatic&&damaged)" @click="switchBackup">{{automatic?'자동 백업 끄기':'자동 백업 켜기'}}</button>
      <p role="status" class="text-xs">{{progress}}</p>
      <div v-for="time in copies" :key="time" class="flex flex-wrap items-center gap-2 text-xs">
        <time class="mr-auto">{{new Date(time).toLocaleString('ko-KR')}}.{{String(time%1000).padStart(3,'0')}}</time>
        <button class="secondary-button" :disabled="editing||busy" @click="fromCopy(time)">이 시점 복원</button>
        <button class="min-h-11" :disabled="busy" @click="removeCopy(time)">삭제</button>
      </div>
    </section>
    <DraftSafe/>
    <MergeBook v-model:busy="busy" :password="password" :disabled="editing||damaged"/>
    <p role="status" class="text-sm">{{ busy ? '처리 중…' : editing ? '구매 등록을 마친 뒤 복원할 수 있어요.' : notice }}</p>
    </div>
    <p class="text-xs leading-5">이 기기의 앱 또는 브라우저에만 저장해요. 앱 삭제나 데이터 초기화 전에는 JSON으로 백업하세요. 기본 백업은 장부와 예산, 번호 즐겨찾기를 담아요. 예치금 이동·마감·개인 실험은 전체 백업으로 복원하세요. 전체 백업에는 최근 생성 이력, 전략 프리셋, 화면 설정, 판매점 즐겨찾기와 예산 알림도 포함해요. Android 간에는 알림 설정과 기본 위젯 디자인도 복원해요. 기기 권한, 앱 잠금, 개별 위젯과 보관함, 오프라인 자료는 기기에 남아요.</p></template>
  </section>
</template>

<style scoped>
@reference "../../style.css";
form label:not(.list-row), .batch-form label { @apply min-w-0 text-sm; }
.problem {outline:2px solid #d97706;outline-offset:2px}
form input:not([type=file],[type=checkbox],[type=range]), form textarea, form select, .batch-form select, .batch-form input { @apply mt-1 block w-full min-w-0; }
</style>
