<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import { VueDraggable as Draggable } from "vue-draggable-plus";
import type { Requirement } from "../types";
import { store, actions, sortedStages, activeRequirements } from "../store";
import RequirementCard from "./RequirementCard.vue";

interface Column {
  id: number | null;
  name: string;
  color: string;
  reqs: Requirement[];
}

const newTitle = ref("");
const columns = ref<Column[]>([]);

const hex = (n: number) => "#" + (n >>> 0).toString(16).padStart(6, "0");

function rebuild() {
  const cols: Column[] = [
    { id: null, name: "未归类", color: "#948b82", reqs: [] },
    ...sortedStages.value.map((s) => ({
      id: s.id,
      name: s.name,
      color: hex(s.color),
      reqs: [] as Requirement[],
    })),
  ];
  for (const r of activeRequirements.value) {
    const col = cols.find((c) => c.id === (r.stage_id ?? null)) ?? cols[0];
    col.reqs.push(r);
  }
  columns.value = cols;
}

watch(
  () => store.data,
  () => rebuild(),
  { immediate: true },
);

// 跨列拖入 → 改阶段（vue-draggable-plus 已把元素放进目标 col.reqs）
function onAdd(colId: number | null, evt: { newIndex?: number }) {
  const col = columns.value.find((c) => c.id === colId);
  const moved = col && evt.newIndex != null ? col.reqs[evt.newIndex] : undefined;
  if (moved && (moved.stage_id ?? null) !== colId) {
    actions.moveRequirementStage(moved.id, colId);
  }
}

function submitNew() {
  const v = newTitle.value.trim();
  if (!v) return;
  actions.createRequirement(v, store.activeList ?? 1);
  newTitle.value = "";
}

function open(id: number) {
  actions.openReq(id);
}
</script>

<template>
  <div class="board-wrap">
    <div class="bar">
      <input v-model="newTitle" placeholder="新需求，回车创建" @keyup.enter="submitNew" />
      <button class="btn primary" @click="submitNew">＋ 新需求</button>
      <span class="hint">{{ activeRequirements.length }} 个需求 · 可拖拽卡片跨列</span>
    </div>

    <div class="board">
      <div v-for="col in columns" :key="String(col.id)" class="col">
        <div class="col-h" :style="{ borderTop: '3px solid ' + col.color }">
          <span>{{ col.name }}</span>
          <span class="cnt">{{ col.reqs.length }}</span>
        </div>
        <Draggable
          :list="(col.reqs as any)"
          :group="{ name: 'kanban' }"
          item-key="id"
          :animation="150"
          ghost-class="ghost"
          class="col-body"
          @add="(e: any) => onAdd(col.id, e)"
        >
          <template #item="{ element }">
            <RequirementCard :req="element" :accent="col.color" @open="open" />
          </template>
        </Draggable>
        <p v-if="col.reqs.length === 0" class="empty-col">空</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
}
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
.board {
  display: flex;
  gap: 10px;
  align-items: stretch;
  overflow-x: auto;
  flex: 1;
  padding-bottom: 8px;
}
.col {
  flex: 1 1 0;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  background: var(--chip-bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
}
.col-h {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  font-weight: 600;
  font-size: 13px;
}
.cnt {
  background: #fff;
  border-radius: 10px;
  padding: 0 8px;
  font-size: 12px;
  color: var(--text-secondary);
}
.col-body {
  flex: 1;
  min-height: 60px;
  padding: 0 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.empty-col {
  color: var(--text-tertiary);
  font-size: 12px;
  text-align: center;
  padding: 6px;
  margin: 0;
}
.ghost {
  opacity: 0.5;
}
</style>
