<script setup lang="ts">
import {computed,ref} from 'vue'
import {histories,trials} from '../../utils/histories'
import {ratio} from '../../utils/generation'
import {grade} from '../../utils/trial'
import {formatCode} from '../../utils/ledger'
import type {LotteryTab} from '../../types/lottery'
const props=defineProps<{game:LotteryTab}>()
const period=ref(30),version=ref(''),round=ref(0)
const draws=computed(()=>histories[props.game].draws)
const list=computed(()=>trials.value.filter(r=>r.game===props.game).sort((a,b)=>b.round-a.round))
const versions=computed(()=>[...new Set(list.value.map(t=>t.version))])
const current=computed(()=>list.value.filter(t=>t.version===(version.value||versions.value[0])))
const picked=computed(()=>current.value.find(t=>t.round===round.value)??current.value[0])
const finished=computed(()=>current.value.filter(t=>t.round<=draws.value.length).slice(0,period.value))
const grades=computed(()=>grade(picked.value?[picked.value]:[],draws.value))
const rows=computed(()=>grade(finished.value,draws.value))
</script>
<template>
  <details class="lab mb-4">
    <summary>추첨 전 등록한 전략 성적</summary>
    <p v-if="finished.length<10" role="status">채점 {{finished.length}}회 · 전략당 {{finished.length*5}}장 · 표본이 적어 순위 해석에 주의하세요.</p>
    <p>예약 갱신 때 다음 추첨 전에 등록한 시험 번호만 채점해요. 전략당 5장씩이며 구매 장부에는 들어가지 않아요.</p>
    <p v-if="!list.length">첫 사전 등록을 기다리고 있어요. 발표가 끝난 회차는 소급 등록하지 않아요.</p>
    <template v-else>
      <div class="flex flex-wrap gap-2">
        <select aria-label="알고리즘 버전" :value="version||versions[0]" @change="version=($event.target as HTMLSelectElement).value;round=0"><option v-for="v in versions" :key="v" :value="v">v{{v}}</option></select>
        <select aria-label="평가 기간" v-model="period"><option v-for="n in [10,30,50,100]" :key="n" :value="n">최근 {{n}}회</option></select>
      </div>
      <p v-if="game==='pension'">이 표의 평균은 같은 위치의 숫자 일치 개수예요. 끝자리 연속 일치 길이는 전문가 모드의 전략 진단에서 확인하세요.</p>
      <p>채점 {{finished.length}}회 · {{finished.length<30?'표본 부족으로 평가 보류':'한 장당 평균 일치 개수와 무작위 대비 차이'}}</p>
      <table v-if="finished.length"><thead><tr><th>전략</th><th>평균</th><th>당첨</th><th>차이</th></tr></thead>
        <tbody><tr v-for="r in rows" :key="r.id"><td>{{r.name}}</td><td>{{r.mean.toFixed(3)}}</td><td>{{r.wins}}장</td><td>{{(r.mean-rows[0]!.mean).toFixed(3)}}</td></tr></tbody>
      </table>
      <select v-model="round" aria-label="등록 번호 조회"><option :value="0">최신 등록</option><option v-for="r in current" :key="r.round" :value="r.round">{{r.round}}회</option></select>
      <template v-if="picked">
        <p>{{picked.round}}회 · {{new Date(picked.created).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}} 한국 시간 등록 · {{picked.round>draws.length?'결과 대기':'채점 완료'}}</p>
        <p>사전 등록 당시 AI 커스텀 비율 · {{ratio(picked.weights)}}</p>
        <details v-for="r in grades" :key="r.id"><summary>{{r.name}}{{r.count?' · '+r.wins+'장 당첨':''}}</summary>
          <div v-if="r.count"><span v-for="(n,idx) in r.ranks" :key="idx"><span v-if="n">{{idx===8?'보너스':idx?idx+'등':'미당첨'}} {{n}}장　</span></span></div>
          <p v-for="(code,i) in picked.codes[r.id]" :key="i">{{formatCode(game,code)}}</p>
        </details>
      </template>
    </template>
    <a class="underline" href="https://github.com/Garim12/LottoRandom/commits/main/src/data/trials.json" target="_blank" rel="noopener">등록 커밋 확인 ↗</a>
  </details>
</template>
