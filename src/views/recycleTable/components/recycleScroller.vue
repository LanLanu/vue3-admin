<template>
  <!-- 初版
   父组件	.list 上的 height:400px + overflow-y:auto
   子组件	onMounted 里 container.value.clientHeight 
   虚拟化的列表渲染：子组件	slice + transform
  -->
  <div ref="container" class="recycle-scroller" @scroll="onScroll">
    <div class="recycle-scroller__wrapper" :style="{ height: height + 'px' }">
      <!-- 计算出在列表在的位置：需要的偏移量 -->
      <div
        class="recycle-scroller_item"
        v-for="(item, index) in list"
        :style="{
          transform: `translateY(${(index + startIndex) * itemSize}px)`,
        }"
        :key="item[keyField]"
      >
        <slot :item="item" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
// defineProps<{
//     items:any[];
//     itemSize:number;
//     keyField:string
// }>();
const props = defineProps({
  items: [], // 列表数据
  itemSize: 0, // 列表项的高度
  keyField: "id", // key字段
});
const container = ref(null);
// 截取起点
const startIndex = ref(0);
// 截取终点
const endIndex = ref(0);
//   计算可视区域需要的元素数量
const count = ref(0);
let resizeObserver = null;

// 基于父组件容器实际高度计算可视区项数
const updateCount = () => {
  if (!container.value) return;
  const clientHeight = container.value.clientHeight;
  // 多渲染 2 条作为缓冲，避免滚动时出现空白
  count.value = Math.ceil(clientHeight / props.itemSize) + 2;
  // 首屏同步 endIndex，避免 count 更新前 slice(0, 0) 导致空白
  endIndex.value = startIndex.value + count.value;
};

// 基于startIndex，endIndex,props.items截取
const list = computed(() =>
  props.items.slice(startIndex.value, endIndex.value),
);
// 基于props.items的长度和props.itemSize计算出元素整体高度
const height = computed(() => props.items.length * props.itemSize);
const onScroll = (event) => {
  // 计算滚动距离
  const scrollTop = event.target.scrollTop;
  // 计算滚去的高度。获取新的截取起点位置，将已经滚动到隐藏区的项截掉,就是应该截掉该隐藏的项
  startIndex.value = Math.floor(scrollTop / props.itemSize); // 向下取整，滚动到完全看不到才会截掉，滚动到没有完全隐藏就不截掉，才会将该项完全截掉，有小数就表示这个项还没有完全隐藏
  // 重新计算可视区的项了，就是起点+可视区总共可以看见的元素数量
  // clamp 到 items.length，防止快速滚动到底部时 endIndex 越界 slice 出空数组导致闪白
  endIndex.value = Math.min(
    startIndex.value + count.value,
    props.items.length,
  );
};

// items 长度变化时修正 endIndex，防止越界
watch(
  () => props.items.length,
  (len) => {
    if (endIndex.value > len) endIndex.value = len;
  },
);

onMounted(() => {
  updateCount();
  // 监听容器尺寸变化（折叠、resize、tab 切换等），动态重算 count
  resizeObserver = new ResizeObserver(() => {
    updateCount();
  });
  if (container.value) {
    resizeObserver.observe(container.value);
  }
});

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});
</script>

<style scoped lang="scss">
.recycle-scroller {
  position: relative;
  .recycle-scroller__wrapper {
  }
  .recycle-scroller_item {
    position: absolute;
    top: 0;
    left: 0;
  }
}
</style>
