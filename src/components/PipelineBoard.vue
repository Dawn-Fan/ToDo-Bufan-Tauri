<script setup lang="ts">
import { computed, ref } from "vue";
import type { AppData, Requirement } from "../types";
import * as api from "../tauri-api";

const props = defineProps<{
  data: AppData;
  refresh: (p: Promise<AppData>) => void;
}>();

const input = ref("");

const activeReqs = computed(() => props.data.requirements.filter((r) => !r.deleted_at));
const sortedStages = computed(() =>
  [...props.data.stages].sort((a, b) => a.order - b.order),
);

interface Column {
  id: number | null;
  name: string;
  color: number;
  reqs: Requirement[];
}

const columns = computed<Column[]>(() => {
  const cols: Column[] = [
    { id: null, name: "未归类", color: 0x948b82, reqs: [] },
    ...sortedStages.value.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      reqs: [] as Requirement[],
    })),
  ];
  for (const r of activeReqs.value) {
    const col = cols.find((c) => c.id === (r.stage_id ?? null)) ?? cols[0];
    col.reqs.push(r);
  }
  return cols;
});

function devCount(reqId: number) {
  const tasks = props.data.todos.filter(
    (t) => t.requirement_id === reqId && !t.deleted_at,
  );
  return { done: tasks.filter((t) => t.completed).length, total: tasks.length };
}

const colorCss = (hex: number) => "#" + (hex >>> 0).toString(16).padStart(6, "0");

function submit() {
  const v = input.value.trim();
  if (!v) return;
  props.refresh(api.createRequirement(v, 1));
  input.value = "";
}

// ◀▶：在未归类 + 各阶段之间前后移动
const seq = computed<(number | null)[]>(() => [
  null,
  ...sortedStages.value.map((s) => s.id),
]);
function moveBy(r: Requirement, delta: number) {
  const idx = seq.value.indexOf(r.stage_id ?? null);
  const next = seq.value[Math.min(seq.value.length - 1, Math.max(0, idx + delta))];
  props.refresh(api.moveRequirementStage(r.id, next ?? null));
}

// 原生 HTML5 拖拽
let dragging: number | null = null;
function onDragStart(r: Requirement) {
  dragging = r.id;
}
function onDrop(stageId: number | null) {
  if (dragging != null) props.refresh(api.moveRequirementStage(dragging, stageId));
  dragging = null;
}
</script>

<template>
  <div class="pipe">
    <div class="bar">
      <input v-model="input" placeholder="新需求，回车创建" @keyup.enter="submit" />
      <button class="btn primary" @click="submit">＋ 新需求</button>
      <span class="count">共 {{ activeReqs.length }} 个需求</span>
    </div>

    <div class="board">
      <div
        v-for="col in columns"
        :key="String(col.id)"
        class="col"
        @dragover.prevent
        @drop.prevent="onDrop(col.id)"
      >
        <div class="col-h" :style="{ borderTop: '3px solid ' + colorCss(col.color) }">
          <span>{{ col.name }}</span>
          <span class="cnt">{{ col.reqs.length }}</span>
        </div>
        <div class="col-body">
          <div
            v-for="r in col.reqs"
            :key="r.id"
            class="card"
            draggable="true"
            @dragstart="onDragStart(r)"
          >
            <div class="card-t">{{ r.title }}</div>
            <div class="card-m">
              <span
                class="prog"
                :style="{ width: devCount(r.id).total ? (devCount(r.id).done / devCount(r.id).total) * 100 + '%' : '0%' }"
              ></span>
            </div>
            <div class="card-a">
              <span class="dev">开发任务 {{ devCount(r.id).done }}/{{ devCount(r.id).total }}</span>
              <span class="arrows">
                <button class="mini" @click="moveBy(r, -1)">◀</button>
                <button class="mini" @click="moveBy(r, 1)">▶</button>
              </span>
            </div>
          </div>
          <p v-if="col.reqs.length === 0" class="empty-col">空</p>
        </div>
      </div>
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
.count {
  color: var(--text-tertiary);
  font-size: 13px;
}
.board {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  overflow-x: auto;
  height: calc(100vh - 160px);
}
.col {
  flex: 1 1 0;
  min-width: 200px;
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
  padding: 0 8px 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card {
  background: var(--panel-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  cursor: grab;
}
.card:active {
  cursor: grabbing;
}
.card-t {
  font-size: 13px;
  margin-bottom: 6px;
}
.card-m {
  height: 5px;
  background: #e9edf3;
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}
.prog {
  display: block;
  height: 100%;
  background: var(--success);
}
.card-a {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.dev {
  font-size: 11px;
  color: var(--text-tertiary);
}
.mini {
  border: 1px solid var(--border);
  background: #fff;
  border-radius: 6px;
  width: 24px;
  cursor: pointer;
}
.empty-col {
  color: var(--text-tertiary);
  font-size: 12px;
  text-align: center;
}
</style>
