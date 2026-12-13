<script setup lang="ts">
import {computed,ref,shallowRef,onUnmounted,watch} from 'vue'
import {FileDown,FileSpreadsheet,ChartNoAxesCombined} from 'lucide-vue-next'
import type {LotteryTab} from '../../types/lottery'
import {histories,reports,trials} from '../../utils/histories'
import {diagnoseScores,prospect,historical,type Summary} from '../../utils/diagnosis'
import {ratio} from '../../utils/generation'
import {native} from '../../sync'
import {evaluationPdf,sheet} from '../../utils/exportEvaluation'
const props=defineProps<{game:LotteryTab}>()
const pension=computed(()=>props.game==='pension')
const report=computed(()=>reports[props.game])
const draws=computed(()=>histories[props.game].draws)
const all=computed(()=>trials.value.filter(t=>t.game===props.game).sort((a,b)=>b.round-a.round))
const complete=computed(()=>all.value.filter(t=>t.round<=draws.value.length))
const versions=computed(()=>[...new Set(all.value.map(t=>t.version))])
const live=ref(false),version=ref(''),id=ref('custom'),order=ref('mean')
const selected=computed(()=>versions.value.includes(version.value)?version.value:versions.value[0])
const groups=computed(()=>versions.value.map(v=>{
  const items=complete.value.filter(t=>t.version===v)
  return {v,items,data:diagnoseScores(prospect(props.game,items,draws.value))}
}))
const group=computed(()=>groups.value.find(g=>g.v===selected.value))
const past=computed(()=>diagnoseScores(historical(props.game,report.value)))
const rows=computed(()=>live.value?group.value?.data??[]:past.value)
const chosen=computed(()=>rows.value.find(r=>r.id===id.value))
const metric=computed(()=>pension.value?'끝자리 연속 일치':'당첨번호 일치')
const label=computed(()=>[pension.value?'연금복권':'로또',live.value?'사전 등록 v'+selected.value:'과거 재현',
  live.value&&group.value?.items.length?group.value.items.at(-1)!.round+'~'+group.value.items[0]!.round+'회':report.value.start+'~'+report.value.end+'회',
  (chosen.value?.n??0)+'회 평가'].join(' · '))
const pct=(v:number)=>(v*100).toFixed(2)+'%'
const fmt=(v:number)=>(v>0?'+':'')+v.toFixed(3)
const sorted=computed(()=>[...rows.value].sort((a,b)=>value(b)-value(a)))
function value(r:Summary){
  if(order.value==='rate')return r.rate
  if(order.value==='coverage')return r.coverage
  if(order.value==='stable')return -(r.sd??Infinity)
  return r.mean
}
function number(r:Summary){
  return order.value==='rate'?pct(r.rate):order.value==='stable'?(r.sd?.toFixed(3)??'—'):value(r).toFixed(3)
}
const maxDelta=computed(()=>Math.max(.001,...rows.value.map(r=>Math.abs(r.delta))))
const changes=computed(()=>report.value.lab?.changes.slice().reverse()??[])
const saving=ref(false),notice=ref('')
async function download(pdf:boolean){
  saving.value=true;notice.value=''
  const filename='전략평가-'+props.game+'-'+(live.value?'등록':'과거')
  try{
    const data=pdf?evaluationPdf(sorted.value,label.value,pension.value):await sheet(sorted.value,label.value,pension.value)
    if(native){
      const reader=new FileReader()
      const encoded=await new Promise<string>((ok,fail)=>{
        reader.onload=()=>ok(String(reader.result).split(',')[1]!)
        reader.onerror=fail
        reader.readAsDataURL(data)
      })
      native.exportStrategy(encoded,pdf)
    }else{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(data);a.download=filename+(pdf?'.pdf':'.xlsx')
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }
  }catch{notice.value='저장하지 못했어요. 저장 공간을 확인하세요.'}
  finally{saving.value=false}
}
const scenario=shallowRef<{repeats:number,counts:number[],average:number}>()
const running=ref(false),failure=ref('')
let worker:Worker|undefined
function cancel(){worker?.terminate();worker=undefined;running.value=false}
onUnmounted(cancel)
watch([id,report,live],()=>{cancel();scenario.value=undefined;failure.value=''})
function simulate(){
  cancel();running.value=true;scenario.value=undefined;failure.value=''
  function failed(){failure.value='모의 추첨을 실행하지 못했어요.';cancel()}
  try{
    const w=new Worker(new URL('../../scenario.worker.ts',import.meta.url),{type:'module'})
    worker=w
    w.onmessage=e=>{if(w===worker){scenario.value=e.data;cancel()}}
    w.onerror=()=>{if(w===worker)failed()}
    w.postMessage({past:draws.value.slice(-100),weights:report.value.weights,index:past.value.findIndex(r=>r.id===id.value)})
  }catch{failed()}
}
</script>
<template>
  <section class="evaluation mb-5 overflow-hidden rounded-3xl border border-slate-200 bg-white text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
    <header class="flex items-center justify-between gap-2 px-4 pt-5">
      <h2 class="text-xl font-black tracking-tight">전략 진단</h2>
      <span class="text-xs font-bold">{{report.end}}회 기준 · 전략별 5장</span>
    </header>
    <div class="grid grid-cols-2 gap-2 px-4 py-3">
      <button v-for="(title,i) in ['과거 재현','사전 등록']" :key="title" class="selector-mode" :class="{'selector-mode-active':live===!!i}" :aria-pressed="live===!!i" @click="live=!!i">{{title}}</button>
    </div>
    <div v-if="live&&versions.length" class="px-4 pb-3">
      <select v-model="version" aria-label="비교할 사전 등록 버전" class="min-h-11 max-w-full rounded-xl border px-2 dark:bg-slate-900">
        <option value="">최신 버전</option><option v-for="v in versions" :key="v" :value="v">v{{v}}</option>
      </select>
    </div>
    <div v-if="chosen" class="space-y-4">
      <div class="scorecard px-4 py-5 text-white sm:px-6" :class="pension?'bg-violet-950':'bg-emerald-950'">
        <p class="text-xs leading-5 text-white/85">{{label}}</p>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <select v-model="id" class="min-h-11 max-w-full rounded-xl border border-white/30 bg-transparent px-2 text-lg font-black" aria-label="진단 전략">
            <option class="bg-white text-slate-950" v-for="r in rows" :key="r.id" :value="r.id">{{r.name}}</option>
          </select>
          <b class="text-sm text-amber-200">{{chosen.status}}</b>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-2 border-y border-dashed border-white/35 py-4">
          <div><p class="text-xs">평균 {{metric}}</p><b class="text-2xl">{{chosen.mean.toFixed(3)}}</b>개</div>
          <div><p class="text-xs">가상 당첨률</p><b class="text-2xl">{{pct(chosen.rate)}}</b></div>
          <div class="text-xs">무작위 대비 {{fmt(chosen.delta)}}개</div>
          <div class="text-xs">{{chosen.size.toLocaleString()}}장 중 {{chosen.wins}}장</div>
        </div>
        <p class="mt-3 text-sm leading-6" role="status">{{chosen.id==='random'?'비교에 쓰는 균등 무작위 번호예요.':!chosen.ready?'100회 미만이거나 차이의 변동이 없어 판단을 유보해요.':chosen.adjusted<.05?'이 구간에서 차이가 관찰됐어요. 별도 기간에서 재검증해야 해요.':'무작위와 통계적으로 뚜렷한 차이가 없어요.'}}</p>
        <p v-if="chosen.ready" class="text-xs text-white/80">보정 구간 {{fmt(chosen.delta-chosen.margin)}} ~ {{fmt(chosen.delta+chosen.margin)}}개 · Holm p {{chosen.adjusted.toFixed(4)}}</p>
      </div>
      <div class="space-y-3 px-4">
        <div class="flex flex-wrap gap-2">
          <span v-for="(n,i) in chosen.ranks.slice(1,pension?9:6)" :key="i" class="rounded-md bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">{{i===7?'보너스':i+1+'등'}} <b>{{n}}장</b></span>
        </div>
        <div v-if="pension" class="space-y-2">
          <h3 class="font-bold">오른쪽부터 연속 일치</h3>
          <div v-for="(cnt,i) in chosen.ends" :key="i" class="flex items-center gap-3 text-xs">
            <span>{{i+1}}자리 이상</span>
            <span class="h-2 flex-1 rounded bg-slate-100 dark:bg-slate-700"><i class="block h-full rounded bg-violet-500" :style="{width:100*cnt/Math.max(1,chosen.ends[0]!)+'%'}"/></span>
            <strong class="w-16 text-right">{{cnt}}장</strong>
          </div>
          <p class="text-xs">조 일치 {{pct(chosen.groups)}} · 여섯 자리 중 같은 위치 평균 {{chosen.positions.toFixed(3)}}개</p>
        </div>
        <details class="diagnostic">
          <summary>성적 변화와 번호 분산</summary>
          <p v-if="chosen.n>=3">무작위 대비 앞 ⅔ {{fmt(chosen.early)}}개 · 마지막 ⅓ {{fmt(chosen.late)}}개</p>
          <p v-if="chosen.reversal">뒤 구간에서 우위가 사라졌어요. 과적합 가능성을 점검하세요.</p>
          <p v-if="chosen.n>=50">최근 25회와 그 전 25회의 차이 변화 {{fmt(chosen.recent)}}개 · {{chosen.jump?'급변 신호':'급변 미감지'}}</p>
          <p v-if="chosen.sd!==null">25회 구간별 평균의 표준편차 {{chosen.sd.toFixed(3)}}개</p>
          <p>5장 30칸 중 서로 다른 {{pension?'자리·숫자 조합':'번호'}} 평균 {{chosen.coverage.toFixed(2)}}개</p>
          <p>균등 분포와의 거리 {{pct(chosen.bias)}} · 0%에 가까울수록 고르게 선택했어요.</p>
          <p>가장 비슷한 선택 분포 · {{chosen.nearest.name}}<br>상관계수 {{chosen.nearest.rho.toFixed(3)}} · 분포 거리 {{pct(chosen.nearest.tv)}}</p>
          <p>100회 이상에서 상관계수 0.95 이상, 거리 5% 이하면 통합 검토 대상으로 표시해요. 편향이나 성적 변화만으로 삭제하지 않아요.</p>
        </details>
        <details class="diagnostic">
          <summary>버전별 실전 기록과 과거 재현 비교</summary>
          <p v-if="past.length">현재 방식의 과거 전체 평균 {{past.find(r=>r.id===id)?.mean.toFixed(3)}}개</p>
          <p v-if="!groups.length">추첨 전 등록을 기다리고 있어요.</p>
          <p v-for="g in groups" :key="g.v">v{{g.v}} · {{g.items.length}}회 · {{g.data.find(r=>r.id===id)?.mean.toFixed(3)??'발표 대기'}}</p>
          <p>실전은 추첨 전 등록한 시험 번호예요. 버전별 기간과 표본 수가 달라 단순 순위로 비교하기 어려워요.</p>
        </details>
        <details v-if="!live" class="diagnostic">
          <summary>AI 자동 비율 변경 이력 · {{changes.length}}건</summary>
          <div class="max-h-64 overflow-auto">
            <p v-for="c in changes" :key="c.round" class="border-t border-slate-400/30 py-2"><b>{{c.round}}회 적용</b> · {{c.reason}}<br>{{ratio(c.weights)}}</p>
          </div>
          <p>현재 계산 방식으로 과거를 재현했어요. 직접 지정한 비율은 바꾸지 않아요.</p>
        </details>
        <details v-if="!live" class="diagnostic">
          <summary>몬테카를로 모의 추첨</summary>
          <p>최근 100회로 {{chosen.name}} 시험 번호 5장을 만들고 같은 묶음을 가상의 균등 추첨 5,000회에 대조해요. 가상 결과는 사전 등록하지 않아요.</p>
          <button class="secondary-button" @click="running?cancel():simulate()"><ChartNoAxesCombined :size="17"/>{{running?'중단':'5,000회 모의 추첨'}}</button>
          <p role="status" v-if="failure">{{failure}}</p>
          <template v-if="scenario">
            <p>한 장 평균 {{metric}} {{scenario.average.toFixed(3)}}개</p>
            <p v-for="(n,i) in scenario.counts" :key="i">{{i}}장 당첨 · {{n.toLocaleString()}}회 ({{pct(n/scenario.repeats)}})</p>
          </template>
        </details>
        <details class="diagnostic">
          <summary>15개 전략 정렬 및 내보내기</summary>
          <select v-model="order" aria-label="전략 정렬" class="min-h-11 max-w-full rounded-lg border px-2 dark:bg-slate-900">
            <option value="mean">평균 일치순</option><option value="rate">당첨률순</option><option value="coverage">다양성순</option><option value="stable">안정성순 · 표준편차</option>
          </select>
          <p>가운데 선이 무작위 평균이에요. 오른쪽일수록 평균 일치가 많아요. 전략을 누르면 위 진단에 반영해요.</p>
          <button v-for="r in sorted" :key="r.id" :aria-pressed="id===r.id" class="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_28%_24%] items-center gap-1 border-b border-slate-400/30 text-left" @click="id=r.id">
            <span :class="{'font-black underline':id===r.id}">{{r.name}}</span>
            <span class="relative h-4 border-x border-slate-400/20"><i class="absolute left-1/2 h-4 border-l border-slate-400"/><i class="absolute top-1 h-2 rounded" :class="r.delta>0?'left-1/2 bg-teal-500':'right-1/2 bg-orange-500'" :style="{width:49*Math.abs(r.delta)/maxDelta+'%'}"/></span>
            <b class="text-right">{{number(r)}}</b>
          </button>
          <div class="flex flex-wrap gap-2">
            <button :disabled="saving" class="secondary-button" @click="download(true)"><FileDown :size="16"/>전략 PDF</button>
            <button :disabled="saving" class="secondary-button" @click="download(false)"><FileSpreadsheet :size="16"/>전략 엑셀</button>
          </div>
          <p role="status">{{notice}}</p>
        </details>
        <details class="diagnostic">
          <summary>평가 방법과 주의점</summary>
          <p>같은 회차의 5장 평균을 한 쌍으로 비교해요. {{pension?'연금복권은 조와 보너스를 제외하고 끝자리부터 연속 일치한 길이를 사용해요.':'로또는 보너스를 제외한 일치 개수를 사용해요.'}} 당첨률은 보너스 등수를 포함해요.</p>
          <p>복권별 14개 비교에 Holm 보정과 보수적인 본페로니 95% 동시 구간을 적용해요. 정규 근사치로, 여러 버전이나 반복 조회에 따른 추가 오류는 보정하지 않아요.</p>
          <p>30회 미만은 수집, 100회 미만은 탐색 단계예요. 급변은 최근 두 구간 차이가 전체 변동 기준 표준오차의 두 배를 넘을 때 표시해요. 미래 성적을 보장하지 않아요.</p>
        </details>
      </div>
    </div>
    <div v-else class="px-4 pb-4 leading-6" role="status">
      <p v-if="live">이 버전의 추첨 전 등록 결과를 기다리고 있어요. 발표 후 자동으로 채점합니다.</p>
      <p v-else>상세 진단 자료가 없는 이전 이력이에요. 아래 기존 보고서를 확인하거나 설정에서 이력을 갱신하세요.</p>
    </div>
  </section>
</template>
<style scoped>
.evaluation{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.diagnostic{border-top:1px solid #94a3b844;font-size:.84rem;line-height:1.7}
.diagnostic summary{cursor:pointer;font-weight:750;padding-block:14px}
.diagnostic[open]>*:not(summary){margin-bottom:12px}
:global(html.large) .diagnostic{font-size:1rem}
</style>
