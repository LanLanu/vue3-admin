<!--
  用法：动态高度虚拟列表
  每项高度由内容自然撑开，容器高度由父组件决定（需 overflow 滚动）
-->
<template>
  <div>
    {{ "动态高度虚拟列表" }}
    <RecycleScrollerDynamic
      class="dyn-list"
      :items="list"
      key-field="id"
      :estimated-item-height="60"
      :overscan="5"
    >
      <template #default="{ item }">
        <!-- 这里每项内容不同，高度自然不一样 -->
        <div class="dyn-item">
          <div class="dyn-item__title">{{ item.label }}</div>
          <div v-if="item.desc" class="dyn-item__desc">{{ item.desc }}</div>
        </div>
      </template>
    </RecycleScrollerDynamic>
  </div>
</template>

<script setup>
import { ref } from "vue";
import RecycleScrollerDynamic from "../components/recycleScrollerDynamic.vue";

// 模拟数据：desc 有的长有的短，造成高度不同
const list = ref(
  Array(10000)
    .fill("")
    .map((_, index) => ({
      id: index + 1,
      label: `第 ${index} 项`,
      // 约 30% 的项带描述，模拟高度差异
      desc:
        index % 3 === 0
          ? "这是比较长的描述文本，用来撑高这一行，模拟真实场景里内容不定长的列表项高度。"
          : "",
    })),
);
</script>

<style scoped lang="scss">
.dyn-list {
  height: 400px; /* 父组件决定高度，必须 overflow 才能滚动 */
  overflow-y: auto;
  border: 1px solid;
  background: #fff;
}
.dyn-item {
  padding: 8px 16px;
  border-bottom: 1px solid #eee;
  &__title {
    font-weight: 600;
  }
  &__desc {
    margin-top: 4px;
    color: #666;
    font-size: 13px;
  }
}
</style>
