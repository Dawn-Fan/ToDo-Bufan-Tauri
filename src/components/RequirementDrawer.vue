<script setup lang="ts">
import { computed } from "vue";
import {
  NDrawer, NDrawerContent, NInput, NSelect, NDatePicker, NButton,
  NCheckbox, NPopconfirm, NEmpty,
} from "naive-ui";
import { store, actions, reqById, devTasksOf, sortedStages, hexOf, priColor, relDue, allOwners, readableOn } from "../store";
import type { Priority } from "../types";
import AddDevTask from "./AddDevTask.vue";

const req = computed(() => reqById(store.selectedReqId));
const visible = computed({
  get: () => store.selectedReqId !== null,
  set: (v: boolean) => { if (!v) actions.openReq(null); },
});
const owners = computed(() => allOwners().map((o) => ({ label: o, value: o })));
const priOptions: { label: string; value: Priority }[] = [
  { label: "高", value: "High" }, { label: "中", value: "Medium" }, { label: "低", value: "Low" }, { label: "无", value: "None" },
];
const devTasks = computed(() => (req.value ? devTasksOf(req.value.id) : []));
const progress = computed(() => {
  const done = devTasks.value.filter((d) => d.completed).length;
  return { done, total: devTasks.value.length, pct: devTasks.value.length ? Math.round((done / devTasks.value.length) * 100) : 0 };
});
const listName = computed(() => store.data?.lists.find((l) => l.id === req.value?.list_id)?.name ?? "");
const curStageIdx = computed(() => sortedStages.value.findIndex((s) => s.id === req.value?.stage_id));
const due = computed(() => relDue(req.value?.due_at));
const patch = (p: Record<string, unknown>) => { if (req.value) actions.updateRequirement(req.value.id, p); };
function setStage(id: number | null) { if (req.value) actions.moveRequirementStage(req.value.id, id); }
</script>

<template>
  <NDrawer v-model:show="visible" :width="420">
    <NDrawerContent :title="req?.title || '需求详情'" closable>
      <div v-if="req" class="form">
        <div class="tags">
          <span class="stag" :style="{ background: priColor[req.priority], color: readableOn(priColor[req.priority]) }">{{ req.priority === 'High' ? '高优先' : req.priority === 'Medium' ? '中优先' : req.priority === 'Low' ? '低优先' : '无优先' }}</span>
          <span class="stag soft">清单 · {{ listName }}</span>
          <span v-if="due" class="stag" :class="due.tone">期望 {{ due.text }}</span>
        </div>

        <!-- 阶段流转 -->
        <div class="sec">
          <div class="sec-t">阶段流转</div>
          <div class="flow">
            <button
              v-for="(st, i) in sortedStages"
              :key="st.id"
              class="fstep"
              :class="{ done: i <= curStageIdx, cur: i === curStageIdx }"
              :style="i <= curStageIdx ? { background: hexOf(st.color), borderColor: hexOf(st.color), color: readableOn(hexOf(st.color)) } : {}"
              @click="setStage(st.id)"
            >
              <span class="fdot">{{ i + 1 }}</span>{{ st.name }}
            </button>
          </div>
        </div>

        <label>标题</label>
        <NInput :value="req.title" @update:value="(v: string) => req && (req.title = v)" @blur="patch({ title: req.title })" />

        <div class="grid2">
          <div>
            <label>负责人</label>
            <NSelect :value="req.owner || null" :options="owners" clearable placeholder="未指派" size="small" @update:value="(v: string | null) => patch({ owner: v ?? '' })" />
          </div>
          <div>
            <label>优先级</label>
            <NSelect :value="req.priority" :options="priOptions" size="small" @update:value="(v: Priority) => patch({ priority: v })" />
          </div>
        </div>

        <label>来源</label>
        <NInput :value="req.source" placeholder="如：客户 / 内部 / 监管" size="small" @update:value="(v: string) => req && (req.source = v)" @blur="patch({ source: req.source })" />

        <label>期望上线</label>
        <NDatePicker :value="req.due_at ? req.due_at * 1000 : null" type="date" clearable size="small" style="width: 100%" @update:value="(v: number | null) => patch({ due_at: v ? Math.floor(v / 1000) : null })" />

        <!-- 留痕 -->
        <div v-if="req.stage_log?.length" class="sec">
          <div class="sec-t">流转留痕</div>
          <div class="logs">
            <div v-for="(l, i) in req.stage_log" :key="i" class="log">
              <span class="ldot" />
              <div>
                <div>{{ l.from ?? '新建' }} → {{ l.to ?? '未归类' }}</div>
                <div class="muted">{{ new Date(l.at * 1000).toLocaleString() }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 开发任务 -->
        <div class="sec">
          <div class="sec-t">
            <span>开发任务</span>
            <span class="ring" :style="{ '--p': progress.pct }"><b>{{ progress.done }}/{{ progress.total }}</b></span>
          </div>
          <div class="devlist">
            <div v-for="d in devTasks" :key="d.id" class="devrow">
              <NCheckbox :checked="d.completed" @update:checked="actions.toggleTodo(d.id)">
                <span :class="{ done: d.completed }">{{ d.title }}</span>
              </NCheckbox>
              <button class="mini del" @click="actions.deleteTodo(d.id)">✕</button>
            </div>
            <NEmpty v-if="devTasks.length === 0" description="暂无开发任务" size="small" />
          </div>
          <AddDevTask :req-id="req.id" />
        </div>

        <div class="danger">
          <NPopconfirm @positive-click="actions.deleteRequirement(req!.id)">
            <template #trigger><NButton size="small" quaternary type="error">删除需求</NButton></template>
            删除后仅解除关联，其开发任务不会被删除。确认？
          </NPopconfirm>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.form { display: flex; flex-direction: column; gap: 8px; }
.tags { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
.stag { font-size: 11px; font-weight: 700; color: #fff; padding: 3px 10px; border-radius: 9px; }
.stag.soft { background: var(--chip); color: var(--text-2); }
.stag.over { background: var(--danger); }
.stag.today { background: var(--brand-solid); }
label { font-size: 12px; color: var(--text-3); margin-top: 4px; font-weight: 600; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.sec { border-top: 1px solid var(--sep); padding-top: 12px; margin-top: 8px; }
.sec-t { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700; color: var(--text); margin-bottom: 10px; }
.flow { display: flex; flex-wrap: wrap; gap: 6px; }
.fstep { display: flex; align-items: center; gap: 5px; border: 1px solid var(--border); background: var(--chip); color: var(--text-3); padding: 5px 10px; border-radius: 10px; font-size: 12px; font-weight: 600; transition: background 0.15s, border-color 0.15s, color 0.15s; }
.fstep:hover { border-color: var(--brand); }
.fstep.done { border-color: transparent; }
.fstep.cur { box-shadow: 0 0 0 2px var(--brand-soft); font-weight: 800; }
.fdot { width: 15px; height: 15px; border-radius: 50%; background: rgba(255,255,255,0.3); display: grid; place-items: center; font-size: 10px; }
.fstep:not(.done) .fdot { background: var(--border-strong); }
.logs { display: flex; flex-direction: column; gap: 10px; }
.log { display: flex; gap: 10px; font-size: 12.5px; color: var(--text); }
.ldot { width: 8px; height: 8px; border-radius: 50%; background: var(--brand); margin-top: 5px; flex: none; }
.muted { color: var(--text-3); font-size: 11px; }
.ring { width: 40px; height: 40px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring b { width: 30px; height: 30px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 9px; color: var(--text); }
.devlist { display: flex; flex-direction: column; gap: 4px; margin: 6px 0; }
.devrow { display: flex; align-items: center; justify-content: space-between; }
.done { text-decoration: line-through; color: var(--text-3); }
.mini.del { border: none; background: transparent; color: var(--text-4); cursor: pointer; padding: 2px 6px; border-radius: 6px; }
.mini.del:hover { color: var(--danger); background: var(--danger-soft); }
.danger { margin-top: 18px; }
</style>