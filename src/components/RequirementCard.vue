<script setup lang="ts">
import { computed } from "vue";
import type { Requirement } from "../types";
import { devTasksOf } from "../store";

const props = defineProps<{ req: Requirement; accent?: string }>();
defineEmits<{ (e: "open", id: number): void }>();

const progress = computed(() => {
  const tasks = devTasksOf(props.req.id);
  const done = tasks.filter((t) => t.completed).length;
  return { done, total: tasks.length, pct: tasks.length ? (done / tasks.length) * 100 : 0 };
});
</script>

<template>
  <div class="card" @click="$emit('open', req.id)">
    <div class="t">{{ req.title }}</div>
    <div class="meta">
      <span class="owner">{{ req.owner || "未指派" }}</span>
      <span class="pri">{{ req.source }}</span>
    </div>
    <div class="bar"><span class="fill" :style="{ width: progress.pct + '%', background: accent }" /></div>
    <div class="foot">开发任务 {{ progress.done }}/{{ progress.total }}</div>
  </div>
</template>

<style scoped>
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 9px 11px;
  cursor: pointer;
  transition: box-shadow 0.15s, transform 0.05s;
}
.card:hover {
  box-shadow: 0 3px 12px rgba(30, 60, 120, 0.12);
}
.card:active {
  transform: scale(0.99);
}
.t {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  margin-bottom: 6px;
  line-height: 1.35;
}
.meta {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-tertiary);
  margin-bottom: 7px;
}
.pri {
  background: var(--chip-bg);
  border-radius: 8px;
  padding: 0 6px;
}
.bar {
  height: 5px;
  background: #eef1f6;
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}
.fill {
  display: block;
  height: 100%;
}
.foot {
  font-size: 11px;
  color: var(--text-tertiary);
}
</style>
