<script setup lang="ts">
import {ref} from 'vue'
import {drafts,memoDrafts,hasDraft} from '../../workspace'
import {seal,unseal} from '../../utils/vault'
import {entries} from '../../book'
import {draftKey,cleanDraft} from '../../utils/draftSafe'
const password=ref(''),status=ref(''),working=ref(false)
async function run(action:'save'|'load'|'clear'){
  if(working.value)return
  working.value=true
  try{
    if(action==='clear'){
      if(confirm('암호화한 임시 보관본을 지울까요?')){localStorage.removeItem(draftKey);status.value='보관본 삭제 완료'}
      return
    }
    if(password.value.length<8||password.value.length>256){status.value='비밀번호는 8~256자로 입력하세요.';return}
    cleanDraft()
    const before=localStorage.getItem(draftKey)
    if(action==='save'){
      if(!hasDraft()){status.value='저장할 초안이 없어요.';return}
      if(before&&!confirm('기존 임시 보관본을 교체할까요?'))return
      const expires=Date.now()+86400000
      const body=await seal(JSON.stringify({expires,rows:[...drafts],plans:[...memoDrafts]}),password.value)
      if(before!==localStorage.getItem(draftKey))throw Error()
      localStorage.setItem(draftKey,JSON.stringify({body,expires}))
      status.value='이 기기에 24시간 암호화 보관했어요.'
    }else{
      if(!before){status.value='유효한 보관본이 없어요.';return}
      const obj=JSON.parse(before)
      const data=JSON.parse(await unseal(obj.body,password.value))
      if(data.expires!==obj.expires||data.expires<=Date.now()||!Array.isArray(data.rows)||!Array.isArray(data.plans))throw Error()
      if(before!==localStorage.getItem(draftKey)||data.rows.some((item:unknown)=>!Array.isArray(item)||item.length!==2||typeof item[0]!=='string'||typeof item[1]?.day!=='string')||
        data.plans.some((item:unknown)=>!Array.isArray(item)||item.length!==2||typeof item[0]!=='string'||!['raw','name','memo','target'].every(k=>typeof item[1]?.[k]==='string')))throw Error()
      if(!confirm('현재 초안을 임시 보관본으로 교체할까요? 구매 장부는 바뀌지 않아요.'))return
      drafts.clear();memoDrafts.clear()
      const ids=new Set(entries.value.map(p=>JSON.stringify([p.id,p.game,p.round,p.code])))
      for(const [key,value] of data.rows)if(ids.has(key))drafts.set(key,value)
      for(const [key,value] of data.plans)memoDrafts.set(key,value)
      status.value='계획과 현재 장부에 연결된 수령 초안을 복구했어요.'
    }
  }catch{status.value='암호, 남은 시간, 저장 공간을 확인하세요.'}
  finally{working.value=false;password.value=''}
}
</script>
<template>
<details class="paper24 desk26"><summary>초안 금고 · 24시간</summary>
<p>작성 중인 계획과 수령액만 이 기기에 보관해요. 비밀번호를 잊으면 복구할 수 없어요. 만료 후 앱 실행 시 삭제돼요.</p>
<input aria-label="초안 암호" type="password" autocomplete="new-password" v-model="password" placeholder="초안 전용 비밀번호 8자 이상"/>
<div class="flex flex-wrap gap-2"><button v-for="(title,action) in {save:'암호화 보관',load:'초안 복구',clear:'보관본 삭제'}" :key="action" :disabled="working" class="secondary-button" @click="run(action)">{{title}}</button></div>
<p role="status">{{status}}</p></details>
</template>
