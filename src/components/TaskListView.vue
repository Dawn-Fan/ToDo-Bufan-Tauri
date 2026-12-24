<script setup lang="ts">
import { computed, ref } from "vue";
import { NButton, NCheckbox, NInput, NSpace, NTag } from "naive-ui";
import { store, actions, devTasksOf } from "../store";

const props = defineProps<{ data: unknown }>(); // 依赖 store 响应，props 仅占位
const input = ref("");

const todos = computed(() =>
  (store.data?.todos ?? []).filter((t) => t.requirement_id == null && !t.deleted_at),
);
const listName = (id: number) =>
  store.data?.lists.find((l) => l.id === id)?.name ?? "?";

function submit() {
  const v = input.value.trim();
  if (!v) return;
  actions.addTodo(v, store.activeList ?? 1);
  input.value = "";
}
</script>

<template>
  <div class="tasks">
    <div class="bar">
      <input v-model="input" placeholder="新任务，回车创建" @keyup.enter="submit" />
      <NButton type="primary" size="small" @click="submit">＋ 新任务</NButton>
      <span class="hint">共 {{ todos.length }} 个独立任务</span>
    </div>
    <div class="list">
      <div v-for="t in todos" :key="t.id" class="row">
        <NCheckbox :checked="t.completed" @update:checked="actions.toggleTodo(t.id)">
          <span :class="{ done: t.completed }">{{ t.title }}</span>
        </NCheckbox>
        <NSpace :size="8" align="center">
          <NTag size="small" :bordered="false">{{ listName(t.list_id) }}</NTag>
          <button class="del" @click="actions.deleteTodo(t.id)">删除</button>
        </NSpace>
      </div>
      <p v-if="todos.length === 0" class="empty">暂无独立任务</p>
    </div>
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
.hint {
  color: var(--text-tertiary);
  font-size: 12px;
}
.list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 12px;
}
.done {
  text-decoration: line-through;
  color: var(--text-tertiary);
}
.del {
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  font-size: 12px;
}
.del:hover {
  color: #e4573d;
}
.empty {
  color: var(--text-tertiary);
}
</style>
