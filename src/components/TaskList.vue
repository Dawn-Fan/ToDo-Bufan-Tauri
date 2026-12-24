<script setup lang="ts">
import { computed, ref } from "vue";
import type { AppData } from "../types";
import * as api from "../tauri-api";

const props = defineProps<{
  data: AppData;
  refresh: (p: Promise<AppData>) => void;
}>();

const input = ref("");

const listName = (id: number) =>
  props.data.lists.find((l) => l.id === id)?.name ?? "?";

// 独立任务：未关联需求、未软删
const todos = computed(() =>
  props.data.todos.filter((t) => t.requirement_id == null && !t.deleted_at),
);

function submit() {
  const v = input.value.trim();
  if (!v) return;
  props.refresh(api.addTodo(v, 1)); // MVP：默认进收集箱（list_id=1）
  input.value = "";
}
</script>

<template>
  <div class="wrap">
    <div class="bar">
      <input
        v-model="input"
        placeholder="新任务，回车创建"
        @keyup.enter="submit"
      />
      <button class="btn primary" @click="submit">＋ 新任务</button>
      <span class="count">共 {{ todos.length }} 个独立任务</span>
    </div>

    <ul class="list">
      <li v-for="t in todos" :key="t.id" class="row" :class="{ done: t.completed }">
        <label class="left">
          <input
            type="checkbox"
            :checked="t.completed"
            @change="refresh(api.toggleTodo(t.id))"
          />
          <span class="title">{{ t.title }}</span>
        </label>
        <span class="meta">{{ listName(t.list_id) }}</span>
        <button class="btn tiny" @click="refresh(api.deleteTodo(t.id))">删除</button>
      </li>
    </ul>
    <p v-if="todos.length === 0" class="empty">暂无独立任务（需求下的开发任务请到看板看）</p>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
.bar input {
  flex: 1;
}
.count {
  color: var(--text-tertiary);
  font-size: 13px;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--panel-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 12px;
}
.row .left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row.done .title {
  text-decoration: line-through;
  color: var(--text-tertiary);
}
.meta {
  color: var(--text-secondary);
  font-size: 12px;
}
.btn.tiny {
  padding: 3px 8px;
  font-size: 12px;
}
.empty {
  color: var(--text-tertiary);
}
</style>
