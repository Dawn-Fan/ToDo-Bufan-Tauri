<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { ChevronLeft, ChevronRight, Pencil, Plus, X } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VueDraggable } from "vue-draggable-plus";
import type { Requirement } from "../types";
import { store, actions, sortedStages, activeRequirements, hexOf, readableOn } from "../store";
import RequirementCard from "./RequirementCard.vue";

const Draggable = VueDraggable as any;
interface Column { id: number | null; name: string; color: string; reqs: Requirement[] }

const newTitle = ref("");
const columns = ref<Column[]>([]);
const addingStage = ref(false);
const stageName = ref("");
const editingStage = ref<number | null>(null);
const editName = ref("");
const confirmDel = ref<number | null>(null);

function rebuild() {
  const cols: Column[] = [
    { id: null, name: "未归类", color: "#636b88", reqs: [] },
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
function submitStage() {
  const v = stageName.value.trim();
  if (v) actions.addStage(v, 0x125fd6);
  stageName.value = "";
  addingStage.value = false;
}
function commitRename(id: number) {
  const v = editName.value.trim();
  if (v) actions.renameStage(id, v);
  editingStage.value = null;
}
const total = computed(() => activeRequirements.value.length);
</script>

<template>
  <div class="board-wrap">
    <header class="hd">
      <div class="add glass-row">
        <span class="plus">＋</span>
        <Input v-model="newTitle" class="add-input" placeholder="新需求，回车创建" @keyup.enter="submitNew" />
        <Button size="sm" @click="submitNew">创建</Button>
      </div>
      <Button variant="outline" size="sm" @click="addingStage = !addingStage"><Plus :size="14" />阶段</Button>
      <Input
        v-if="addingStage"
        v-model="stageName"
        class="field smf"
        style="max-width: 160px"
        placeholder="阶段名，回车"
        @keyup.enter="submitStage"
        @keyup.esc="addingStage = false"
      />
      <div class="hint">拖卡片跨列改阶段 · 悬停列标题可管理阶段</div>
    </header>

    <div class="board">
      <div v-for="(col, ci) in columns" :key="String(col.id)" class="col" :style="{ '--accent': col.color }">
        <div class="col-h">
          <span class="ch-dot" />
          <template v-if="editingStage === col.id">
            <Input v-model="editName" class="ch-rename" @keyup.enter="commitRename(col.id!)" @blur="commitRename(col.id!)" />
          </template>
          <span v-else class="ch-nm">{{ col.name }}</span>
          <span class="cnt" :style="{ background: col.color, color: readableOn(col.color) }">{{ col.reqs.length }}</span>
          <div v-if="col.id != null" class="ch-acts">
            <button class="mini" title="左移" @click="actions.moveStage(col.id, -1)"><ChevronLeft :size="13" /></button>
            <button class="mini" title="右移" @click="actions.moveStage(col.id, 1)"><ChevronRight :size="13" /></button>
            <button class="mini" title="改名" @click="editingStage = col.id; editName = col.name"><Pencil :size="12" /></button>
            <button class="mini del" title="删除阶段" @click="confirmDel === col.id ? actions.removeStage(col.id) : (confirmDel = col.id)">
              <template v-if="confirmDel === col.id">确认?</template><X v-else :size="12" />
            </button>
          </div>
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
.hd { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.hint { font-size: 12px; color: var(--text-3); }
.glass-row { display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 14px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--border); box-shadow: var(--sh-card); flex: 1; max-width: 420px; }
.plus { font-size: 18px; color: var(--brand); font-weight: 700; }
.add-input { flex: 1; height: 30px; border: none; background: transparent; outline: none; box-shadow: none; color: var(--text); font-size: 14px; padding: 0; }
:deep(.add-input:focus-visible) { outline: none; box-shadow: none; }
.add-input::placeholder { color: var(--text-4); }
.smf { height: 30px; }
.board { display: flex; gap: 12px; align-items: stretch; overflow-x: auto; flex: 1; min-height: 0; padding-bottom: 10px; }
.col { flex: 1 1 0; min-width: 210px; max-width: 300px; display: flex; flex-direction: column; background: var(--panel); border: 1px solid var(--border); border-radius: var(--r-card); overflow: hidden; box-shadow: var(--sh-card); }
.col-h { display: flex; align-items: center; gap: 6px; padding: 10px 10px; font-weight: 700; font-size: 13px; border-bottom: 1px solid var(--sep); }
.ch-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); flex: none; }
.ch-nm { flex: 1; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ch-rename { flex: 1; height: 26px; border: 1px solid var(--brand); background: var(--input); color: var(--text); border-radius: 7px; padding: 2px 6px; font-size: 13px; outline: none; min-width: 0; box-shadow: none; }
.cnt { border-radius: 10px; padding: 1px 8px; font-size: 12px; font-weight: 700; }
.ch-acts { display: none; gap: 1px; }
.col:hover .ch-acts { display: inline-flex; }
.mini { border: none; background: transparent; color: var(--text-4); cursor: pointer; font-size: 12px; padding: 2px 4px; border-radius: 5px; white-space: nowrap; display: inline-flex; align-items: center; }
.mini:hover { color: var(--text); background: var(--hover); }
.mini.del:hover { color: var(--danger); }
.col-body { flex: 1; min-height: 70px; padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 9px; }
.empty-col { color: var(--text-4); font-size: 12px; text-align: center; padding: 14px; margin: 0; border: 1px dashed var(--border-strong); border-radius: 10px; }
.kan-ghost { opacity: 0.4; filter: grayscale(0.4); }
.kan-chosen { box-shadow: 0 14px 30px -10px rgba(40,46,90,0.4) !important; transform: scale(1.02) rotate(0.6deg); }
.kan-drag { cursor: grabbing; }
</style>