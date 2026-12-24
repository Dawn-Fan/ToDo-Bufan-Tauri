<script setup lang="ts">
import { computed } from "vue";
import type { Requirement } from "../types";
import { devTasksOf, relDue, priColor } from "../store";

const props = defineProps<{ req: Requirement; accent?: string }>();
defineEmits<{ (e: "open", id: number): void }>();

const tasks = computed(() => devTasksOf(props.req.id));
const progress = computed(() => {
  const done = tasks.value.filter((t) => t.completed).length;
  return { done, total: tasks.value.length, pct: tasks.value.length ? (done / tasks.value.length) * 100 : 0 };
});
const due = computed(() => relDue(props.req.due_at));
</script>

<template>
  <div class="card" :style="{ '--accent': accent }" @click="$emit('open', req.id)">
    <div class="pri" :style="{ background: priColor[req.priority] || 'transparent' }" />
    <div class="t">{{ req.title }}</div>
    <div class="src" v-if="req.source">{{ req.source }}</div>
    <div class="bar"><span class="fill" :style="{ width: progress.pct + '%' }" /></div>
    <div class="foot">
      <span class="owner"><span class="avatar sm">{{ (req.owner || '—').slice(0, 1) }}</span>{{ req.owner || "未指派" }}</span>
      <span v-if="due" class="due" :class="due.tone">{{ due.text }}</span>
      <span v-else class="dev">{{ progress.done }}/{{ progress.total }} 任务</span>
    </div>
  </div>
</template>

<style scoped>
.card {
  position: relative; background: var(--panel); backdrop-filter: blur(12px);
  border: 1px solid var(--border); border-radius: 13px; padding: 11px 12px 10px;
  cursor: grab; transition: transform 0.16s cubic-bezier(0.22,1,0.36,1), box-shadow 0.16s, border-color 0.14s;
  box-shadow: var(--sh-card);
}
.card:hover { transform: translateY(-2px); box-shadow: var(--sh-panel); border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }
.card:active { cursor: grabbing; }
.pri { position: absolute; left: 0; top: 12px; bottom: 12px; width: 3px; border-radius: 3px; }
.t { font-size: 13.5px; font-weight: 600; color: var(--text); margin: 0 0 6px 4px; line-height: 1.4; }
.src { font-size: 11px; color: var(--text-3); margin: 0 0 8px 4px; }
.bar { height: 5px; background: var(--chip); border-radius: 3px; overflow: hidden; margin: 0 4px 8px; }
.fill { display: block; height: 100%; background: linear-gradient(90deg, var(--accent), var(--brand-2)); transition: width 0.3s; }
.foot { display: flex; align-items: center; justify-content: space-between; margin: 0 4px; font-size: 11px; color: var(--text-3); }
.owner { display: flex; align-items: center; gap: 5px; }
.avatar.sm { width: 18px; height: 18px; font-size: 10px; }
.due.over { color: var(--danger); font-weight: 600; }
.due.today { color: var(--brand); font-weight: 600; }
</style>