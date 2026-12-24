<script setup lang="ts">
import { ref, computed } from "vue";
import { NButton, NInput } from "naive-ui";
import { store, actions, visibleTodos, listName } from "../store";
import type { Todo } from "../types";

const input = ref("");

function submit() {
  const v = input.value.trim();
  if (!v) return;
  actions.addTodo(v, store.activeList ?? 1);
  input.value = "";
}
const fmt = (ts?: number | null) => (ts ? new Date(ts * 1000).toLocaleDateString() : "");
const priColor: Record<string, string> = {
  High: "#e4573d",
  Medium: "#e0942f",
  Low: "#2e86de",
  None: "transparent",
};
const now = () => Math.floor(Date.now() / 1000);
const overdue = (t: Todo) => !t.completed && t.due_at && t.due_at < now();
const subDone = (t: Todo) => (t.subtasks ?? []).filter((s) => s.completed).length;
const grouped = computed(() => visibleTodos());
</script>

<template>
  <div>
    <div class="bar">
      <NInput
        v-model:value="input"
        placeholder="＋ 新任务（支持自然语言，如「明天 15:00 交周报」）"
        @keyup.enter="submit"
      />
      <NButton type="primary" @click="submit">添加</NButton>
    </div>
    <ul class="list">
      <li v-for="t in grouped" :key="t.id" class="row" @click="actions.openTodo(t.id)">
        <input
          type="checkbox"
          class="ck"
          :checked="t.completed"
          @click.stop
          @change="actions.toggleTodo(t.id)"
        />
        <span class="pri" :style="{ background: priColor[t.priority] || 'transparent' }" />
        <div class="grow">
          <div class="title" :class="{ done: t.completed }">{{ t.title }}</div>
          <div class="sub">
            <span v-if="t.subtasks?.length" class="chip">子任务 {{ subDone(t) }}/{{ t.subtasks.length }}</span>
            <span v-if="t.requirement_id" class="chip">需求内</span>
            <span v-for="tag in t.tags" :key="tag" class="chip">{{ tag }}</span>
          </div>
        </div>
        <div class="meta">
          <span>{{ listName(t.list_id) }}</span>
          <span v-if="t.owner">· {{ t.owner }}</span>
          <span v-if="fmt(t.due_at)" :class="{ od: overdue(t) }">· {{ fmt(t.due_at) }}</span>
        </div>
        <NButton
          size="tiny"
          quaternary
          type="error"
          style="margin-left: 8px"
          @click.stop="actions.deleteTodo(t.id)"
          >删除</NButton
        >
      </li>
      <p v-if="!grouped.length" class="empty">该视图下暂无任务（可切换左侧清单或新建）</p>
    </ul>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 9px;
  margin-bottom: 6px;
  background: var(--panel-bg);
  cursor: pointer;
}
.row:hover {
  border-color: var(--brand);
}
.ck {
  cursor: pointer;
}
.pri {
  width: 4px;
  height: 18px;
  border-radius: 2px;
  flex: none;
}
.grow {
  flex: 1;
  min-width: 0;
}
.title {
  font-size: 14px;
  color: var(--text);
}
.title.done {
  text-decoration: line-through;
  color: var(--text-tertiary);
}
.sub {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.chip {
  font-size: 10px;
  background: var(--chip-bg);
  color: var(--text-tertiary);
  border-radius: 8px;
  padding: 1px 6px;
}
.meta {
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  display: flex;
  gap: 4px;
}
.od {
  color: var(--error, #e4573d);
  font-weight: 600;
}
.empty {
  color: var(--text-tertiary);
  font-size: 13px;
  padding: 20px;
  text-align: center;
}
</style>
