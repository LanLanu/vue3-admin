<!-- 
    虚拟列表基本原理
    1. 可视区域的高度固定，每一项列表的高度固定
    2. 可以基于第一点计算出截取的数组长度
    3. 监听滚动事件，计算新的偏移量startIndex、endIndex
-->
<template>
  <div>
    {{ "vue-virtual-scroller插件" }}
    <RecycleScroller class="list" :items="list" :item-size="50" key-field="id">
      <template #default="{ item }">
        <div class="item">{{ item.label }}</div>
      </template>
    </RecycleScroller>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { RecycleScroller } from "vue-virtual-scroller";
import "vue-virtual-scroller/index.css";
const list = ref(
  Array(10000)
    .fill("")
    .map((_, index) => ({
      id: index + 1,
      label: `当前是第${index}项数据`,
    })),
);
// const list = ref([]);
</script>
<style scoped lang="scss">
.list {
  height: 400px;
  border: 1px solid;
  overflow-y: auto;
  background-color: #fff;
}
.item {
  padding-left: 16px;
  height: 50px;
  line-height: 50px;
  // background-color: sandybrown;
}
</style>
