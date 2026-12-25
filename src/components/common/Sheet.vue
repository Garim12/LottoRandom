<script setup lang="ts">
import {onMounted,ref,useId,watch} from 'vue'
defineProps<{title:string}>()
const open=defineModel<boolean>('open',{required:true})
const panel=ref<HTMLDialogElement>()
const id=useId()
function sync(){
  if(!open.value)panel.value?.close()
  else if(!panel.value?.open)panel.value?.showModal()
}
watch(open,sync,{flush:'post'})
onMounted(sync)
</script>
<template>
  <dialog ref="panel" class="sheet" :aria-labelledby="id" @close="open=false" @click.self="open=false">
    <div v-if="open">
      <i class="grip" aria-hidden="true"></i>
      <h2 :id="id" tabindex="-1" autofocus class="outline-none">{{title}}</h2>
      <slot/>
      <div class="sheet-action"><slot name="action"><button type="button" class="cta24" @click="open=false">확인</button></slot></div>
    </div>
  </dialog>
</template>
