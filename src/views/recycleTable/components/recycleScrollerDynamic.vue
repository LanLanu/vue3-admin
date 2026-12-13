<!--
  动态高度虚拟列表
  原理：正常流布局 + 前后占位符撑高度 + ResizeObserver 测量每项真实高度
  - 不依赖固定 itemSize，每项高度由内容自然撑开
  - 容器高度由父组件决定（需 overflow 滚动），不写死
  - 已渲染项被回收后，其高度仍保留在 measuredHeights 里，用占位替代，不丢滚动位置
-->
<template>
  <div ref="container" class="recycle-scroller-dynamic" @scroll="onScroll">
    <div
      v-if="beforeHeight > 0"
      class="recycle-scroller-dynamic__before"
      :style="{ height: beforeHeight + 'px' }"
    ></div>
    <div class="recycle-scroller-dynamic__items">
      <div
        v-for="entry in visibleEntries"
        :key="entry.key"
        class="recycle-scroller-dynamic__item"
        :ref="(el) => setItemRef(el, entry.index)"
      >
        <slot :item="entry.item" />
      </div>
    </div>
    <div
      v-if="afterHeight > 0"
      class="recycle-scroller-dynamic__after"
      :style="{ height: afterHeight + 'px' }"
    ></div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
const props = defineProps({
  items: { type: Array, default: () => [] }, // 列表数据
  keyField: { type: String, default: "id" }, // 唯一标识字段
  // 每项预估高度：用于"尚未测量"的项兜底，避免占位为 0
  estimatedItemHeight: { type: Number, default: 50 },
  // 可视区上下额外缓冲的"条数"，防止快速滚动白屏
  overscan: { type: Number, default: 4 },
});

const container = ref(null);
// 当前渲染范围 [startIndex, endIndex)，只渲染这一段，其余回收
const startIndex = ref(0);
const endIndex = ref(0);
// 每项的真实高度，按全局下标存；被回收的项也保留这里的高度
const measuredHeights = ref({});
// 可视区顶部与底部的位置（scrollTop 与 scrollTop+clientHeight）
let viewTop = 0;
let viewBottom = 0;
// 每个已渲染项对应的 DOM 引用，便于挂 ResizeObserver
const itemEls = new Map();
let itemObserver = null;
let containerRO = null;

// 某项高度的兜底值
const heightOf = (i) => measuredHeights.value[i] ?? props.estimatedItemHeight;

// 当前渲染出来的这一段：{ item, index(全局), key }
const visibleEntries = computed(() => {
  const out = [];
  for (let i = startIndex.value; i < endIndex.value; i++) {
    const item = props.items[i];
    out.push({
      item,
      index: i,
      key: item?.[props.keyField] ?? `__i${i}`,
    });
  }
  return out;
});

// 前缀占位：第 0..startIndex-1 项的累计高度
const beforeHeight = computed(() => {
  let sum = 0;
  for (let i = 0; i < startIndex.value; i++) sum += heightOf(i);
  return sum;
});
// 后缀占位：第 endIndex..len-1 项的累计高度
const afterHeight = computed(() => {
  let sum = 0;
  for (let i = endIndex.value; i < props.items.length; i++) sum += heightOf(i);
  return sum;
});

// 给每个渲染项挂 ResizeObserver，测到真实高度后写回 measuredHeights
const setItemRef = (el, index) => {
  if (el) {
    itemEls.set(index, el);
    itemObserver?.observe(el);
  } else {
    itemEls.delete(index);
  }
};

// 根据可视区位置，收缩 / 扩张渲染范围
const adjustRange = () => {
  if (!props.items.length) {
    startIndex.value = 0;
    endIndex.value = 0;
    return;
  }
  const len = props.items.length;
  const buf = props.overscan;

  // 扩张：从当前 endIndex 累加高度，直到覆盖可视区下边界，再带缓冲
  let end = endIndex.value;
  let pos = 0;
  for (let i = 0; i < end; i++) pos += heightOf(i);
  while (end < len && pos < viewBottom + 1) {
    pos += heightOf(end);
    end++;
  }
  end = Math.min(len, end + buf);

  // 收缩：从当前 startIndex 累加高度，直到越过可视区上边界，再带缓冲
  let start = startIndex.value;
  let startTop = 0;
  for (let i = 0; i < start; i++) startTop += heightOf(i);
  while (start < end && startTop < viewTop) {
    startTop += heightOf(start);
    start++;
  }
  start = Math.max(0, start - buf);

  startIndex.value = start;
  endIndex.value = end;
};

const onScroll = () => {
  const el = container.value;
  if (!el) return;
  viewTop = el.scrollTop;
  viewBottom = el.scrollTop + el.clientHeight;
  adjustRange();
};

onMounted(() => {
  // 观察每个已渲染项的高度
  itemObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      let idx;
      itemEls.forEach((el, i) => {
        if (el === entry.target) idx = i;
      });
      if (idx !== undefined) {
        const h = Math.round(entry.target.getBoundingClientRect().height);
        if (h > 0 && measuredHeights.value[idx] !== h) {
          measuredHeights.value = { ...measuredHeights.value, [idx]: h };
        }
      }
    }
  });

  // 容器尺寸变化（折叠/resize/tab 切换）→ 重算可视范围
  containerRO = new ResizeObserver(() => {
    const el = container.value;
    if (!el) return;
    viewTop = el.scrollTop;
    viewBottom = viewTop + el.clientHeight;
    adjustRange();
  });
  if (container.value) containerRO.observe(container.value);

  // 首屏：先渲染足够覆盖首屏的项
  viewTop = 0;
  viewBottom = container.value?.clientHeight ?? 0;
  adjustRange();
});

// items 长度变化（异步加载）→ 保留已测高度，重算渲染范围
watch(
  () => props.items.length,
  (len) => {
    const el = container.value;
    if (!el) return;
    viewTop = el.scrollTop;
    viewBottom = viewTop + el.clientHeight;
    if (endIndex.value > len) endIndex.value = len;
    if (startIndex.value > len) startIndex.value = 0;
    adjustRange();
  },
);

onBeforeUnmount(() => {
  itemObserver?.disconnect();
  containerRO?.disconnect();
  itemObserver = null;
  containerRO = null;
  itemEls.clear();
});
</script>

<style scoped lang="scss">
.recycle-scroller-dynamic {
  // 容器本身不写死高度，由父组件给高度 + overflow 滚动
  position: relative;
  &__item {
    width: 100%;
  }
  &__before,
  &__after {
    width: 100%;
  }
}
</style>
