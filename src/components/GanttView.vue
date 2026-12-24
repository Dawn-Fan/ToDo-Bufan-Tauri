<script setup lang="ts">
import { computed } from "vue";
import { store, visibleTodos } from "../store";

// 基础甘特：近 21 天窗口，按 start/due 画条。完整核心排程（core::gantt）在 Rust 侧已可用，
// 后续通过 gantt_data 命令提供精确列宽/刻度/拖拽；此处先给可读时间轴。
const DAY = 44;
const days = computed(() => {
  const out: { label: string; dow: string; isToday: boolean; weekend: boolean }[] = [];
  const n = new Date();
  const base = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const dow = ["日", "一", "二", "三", "四", "五", "六"];
  for (let i = 0; i < 21; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i - 3);
    out.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      dow: dow[d.getDay()],
      isToday: i === 3,
      weekend: d.getDay() === 0 || d.getDay() === 6,
    });
  }
  return out;
});
const rows = computed(() => {
  const base = new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  start.setDate(start.getDate() - 3);
  const startTs = Math.floor(start.getTime() / 1000);
  return visibleTodos()
    .filter((t) => t.due_at || t.start_at)
    .map((t) => {
      const s = t.start_at ?? t.due_at!;
      const e = t.due_at ?? t.start_at!;
      const left = ((s - startTs) / 86400) * DAY;
      const w = Math.max(DAY * 0.9, ((e - s) / 86400) * DAY + DAY);
      return { t, left, w };
    });
});
</script>

<template>
  <div class="gantt">
    <div class="head" :style="{ width: days.length * DAY + 'px' }">
      <div v-for="(d, i) in days" :key="i" class="dh" :class="{ today: d.isToday, wk: d.weekend }">
        <div class="lbl">{{ d.label }}</div>
        <div class="dw">{{ d.dow }}</div>
      </div>
    </div>
    <div class="body" :style="{ width: days.length * DAY + 'px' }">
      <div v-for="(row, i) in rows" :key="row.t.id" class="gr" :class="{ alt: i % 2 }">
        <div
          class="bar"
          :class="{ done: row.t.completed }"
          :style="{ left: row.left + 'px', width: row.w + 'px' }"
          :title="row.t.title"
        >
          {{ row.t.title }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gantt {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--panel-bg);
}
.head {
  display: flex;
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  background: var(--chip-bg);
}
.dh {
  width: 44px;
  flex: none;
  text-align: center;
  padding: 4px 0;
  font-size: 11px;
  color: var(--text-secondary);
  border-right: 1px solid var(--border);
}
.dh.wk {
  background: #f0f2f7;
}
.dh.today {
  background: var(--brand);
  color: #fff;
}
.dw {
  opacity: 0.7;
}
.gr {
  height: 34px;
  position: relative;
  border-bottom: 1px dashed var(--border);
}
.gr.alt {
  background: var(--chip-bg);
}
.bar {
  position: absolute;
  top: 7px;
  height: 20px;
  line-height: 20px;
  background: linear-gradient(90deg, #62a2ff, #1e7bff);
  color: #fff;
  border-radius: 5px;
  font-size: 11px;
  padding: 0 6px;
  white-space: nowrap;
  overflow: hidden;
}
.bar.done {
  background: #1fa97a;
}
</style>
