<template>
  <button @click="show = !show">弹出侧边</button>
  <Transition name="slide">
    <div v-if="show" class="side">侧边弹窗</div>
  </Transition>
</template>

<script scoped setup>
import { ref } from "vue";
const show = ref(false);
</script>

<style scoped>
.side {
  width: 200px;
  height: 300px;
  background: #42b983;
  color: #fff;
}
/* 进入：起点在右边外面 */
.slide-enter-from {
  transform: translateX(100%);
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.4s ease;
}
/* 离开：终点滑到右边外面 */
.slide-leave-to {
  transform: translateX(100%);
}
</style>
