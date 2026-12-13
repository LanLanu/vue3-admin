<template>
  <button @click="show = !show">切换</button>
  <Transition name="fade">
    <div v-if="show">淡入淡出内容</div>
  </Transition>
</template>

<script setup>
import { ref } from "vue";
const show = ref(false);
</script>

<style>
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}
</style>
