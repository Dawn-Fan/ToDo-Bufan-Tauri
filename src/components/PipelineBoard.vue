<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { VueDraggable } from "vue-draggable-plus";
// vue-draggable-plus 的泛型 props 类型对 template 用法过严（class/onAdd 误报），
// 运行时正常（看板卡片已验证渲染）；此处以 any 别名规避类型摩擦。
const Draggable = VueDraggable as any;
import type { Requirement } from "../types";
import { store, actions, sortedStages, activeRequirements, hexOf } from "../store";
import RequirementCard from "./RequirementCard.vue";

interface Column { id: number | null; name: string; color: string; reqs: Requirement[] }

const newTitle = ref("");
const columns = ref<Column[]>([]);

function rebuild() {
  const cols: Column[] = [
    { id: null, name: "未归类", color: "#948b82", reqs: [] },
    ...sortedStages.value.map((s) => ({ id: s.id, name: s.name, color: hexOf(s.color), reqs: [] as Requirement[] })),
  ];
  for (const r of activeRequirements.value) {
    const col = cols.find((c) => c.id === (r.stage_id ?? null)) ?? cols[0];
    col.reqs.push(r);
  }
  columns.value = cols;
}
watch(() => store.data, () => rebuild(), { immediate: true });

function onAdd(colId: number | null, evt: { newIndex?: number }) {
  const col = columns.value.find((c) => c.id === colId);
  const moved = col && evt.newIndex != null ? col.reqs[evt.newIndex] : undefined;
  if (moved && (moved.stage_id ?? null) !== colId) actions.moveRequirementStage(moved.id, colId);
}
function submitNew() {
  const v = newTitle.value.trim();
  if (!v) return;
  actions.createRequirement(v, store.activeList ?? 1);
  newTitle.value = "";
}
const total = computed(() => activeRequirements.value.length);
</script>

<template>
  <div class="board-wrap">
    <header class="hd">
      <div class="hd-l">
        <h2 class="ttl">流水线</h2>
        <span class="cnt-pill">{{ total }} 需求</span>
      </div>
      <div class="add glass-row">
        <span class="plus">＋</span>
        <input v-model="newTitle" class="add-input" placeholder="新需求，回车创建" @keyup.enter="submitNew" />
        <button class="btn primary sm" @click="submitNew">创建</button>
      </div>
      <div class="hint">拖动卡片可跨列改阶段 · 点击卡片查看需求详情</div>
    </header>

    <div class="board">
      <div v-for="col in columns" :key="String(col.id)" class="col" :style="{ '--accent': col.color }">
        <div class="col-h">
          <span class="ch-dot" />
          <span class="ch-nm">{{ col.name }}</span>
          <span class="cnt">{{ col.reqs.length }}</span>
        </div>
        <Draggable
          :list="(col.reqs as any)"
          :group="{ name: 'kanban' }"
          :animation="180"
          ghost-class="kan-ghost"
          chosen-class="kan-chosen"
          drag-class="kan-drag"
          class="col-body"
          @add="(e: any) => onAdd(col.id, e)"
        >
          <RequirementCard
            v-for="req in col.reqs"
            :key="req.id"
            :req="req"
            :accent="col.color"
            @open="actions.openReq"
          />
        </Draggable>
        <p v-if="col.reqs.length === 0" class="empty-col">拖卡片到这里</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board-wrap { display: flex; flex-direction: column; height: 100%; gap: 14px; }
.hd { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.hd-l { display: flex; align-items: center; gap: 10px; }
.ttl { font-size: 22px; color: var(--text); }
.cnt-pill { background: var(--chip); color: var(--text-2); font-size: 13px; font-weight: 700; padding: 2px 10px; border-radius: 12px; }
.hint { font-size: 12px; color: var(--text-3); }
.glass-row { display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 14px; border-radius: var(--r-card); background: var(--glass); backdrop-filter: blur(14px); border: 1px solid var(--border); box-shadow: var(--sh-card); flex: 1; max-width: 460px; margin-left: auto; }
.plus { font-size: 18px; color: var(--brand); font-weight: 700; }
.add-input { flex: 1; border: none; background: transparent; outline: none; color: var(--text); font-size: 14px; }
.add-input::placeholder { color: var(--text-4); }
.board { display: flex; gap: 12px; align-items: stretch; overflow-x: auto; flex: 1; min-height: 0; padding-bottom: 10px; }
.col { flex: 1 1 0; min-width: 210px; max-width: 300px; display: flex; flex-direction: column; background: var(--glass); backdrop-filter: blur(16px) saturate(160%); border: 1px solid var(--border); border-radius: var(--r-card); overflow: hidden; box-shadow: var(--sh-card); }
.col-h { display: flex; align-items: center; gap: 8px; padding: 11px 12px; font-weight: 700; font-size: 13px; border-bottom: 1px solid var(--sep); }
.ch-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
.ch-nm { flex: 1; color: var(--text); }
.cnt { background: var(--accent); color: #fff; border-radius: 10px; padding: 1px 8px; font-size: 12px; font-weight: 700; }
.col-body { flex: 1; min-height: 70px; padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 9px; }
.empty-col { color: var(--text-4); font-size: 12px; text-align: center; padding: 14px; margin: 0; border: 1px dashed var(--border-strong); border-radius: 10px; }
.kan-ghost { opacity: 0.4; filter: grayscale(0.4); }
.kan-chosen { box-shadow: 0 14px 30px -10px rgba(40,46,90,0.4) !important; transform: scale(1.02) rotate(0.6deg); }
.kan-drag { cursor: grabbing; }
</style>