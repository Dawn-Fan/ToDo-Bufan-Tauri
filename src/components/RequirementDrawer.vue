<script setup lang="ts">
import { computed } from "vue";
import {
  NDrawer,
  NDrawerContent,
  NInput,
  NSelect,
  NDatePicker,
  NButton,
  NCheckbox,
  NSpace,
  NTag,
  NPopconfirm,
  NEmpty,
} from "naive-ui";
import { store, actions, reqById, devTasksOf } from "../store";
import type { Priority } from "../types";
import AddDevTask from "./AddDevTask.vue";

const req = computed(() => reqById(store.selectedReqId));
const visible = computed({
  get: () => store.selectedReqId !== null,
  set: (v: boolean) => {
    if (!v) actions.openReq(null);
  },
});

const owners = computed(() =>
  (store.data?.owners ?? []).map((o) => ({ label: o, value: o })),
);
const priOptions = [
  { label: "高", value: "High" },
  { label: "中", value: "Medium" },
  { label: "低", value: "Low" },
  { label: "无", value: "None" },
];
const devTasks = computed(() => (req.value ? devTasksOf(req.value.id) : []));
const listName = computed(
  () => store.data?.lists.find((l) => l.id === req.value?.list_id)?.name ?? "",
);

const patch = (p: Record<string, unknown>) => {
  if (req.value) actions.updateRequirement(req.value.id, p);
};
</script>

<template>
  <NDrawer v-model:show="visible" :width="380">
    <NDrawerContent :title="req?.title || '需求详情'" closable>
      <div v-if="req" class="form">
        <label>标题</label>
        <NInput
          :value="req.title"
          @update:value="(v: string) => req && (req.title = v)"
          @blur="patch({ title: req.title })"
        />

        <label>负责人</label>
        <NSelect
          :value="req.owner || null"
          :options="owners"
          clearable
          placeholder="未指派"
          @update:value="(v: string | null) => patch({ owner: v ?? '' })"
        />

        <label>优先级</label>
        <NSelect
          :value="req.priority"
          :options="priOptions"
          @update:value="(v: Priority) => patch({ priority: v })"
        />

        <label>来源</label>
        <NInput
          :value="req.source"
          placeholder="如：客户 / 内部 / 监管"
          @update:value="(v: string) => req && (req.source = v)"
          @blur="patch({ source: req.source })"
        />

        <label>期望上线</label>
        <NDatePicker
          :value="req.due_at ? req.due_at * 1000 : null"
          type="date"
          clearable
          style="width: 100%"
          @update:value="(v: number | null) => patch({ due_at: v ? Math.floor(v / 1000) : null })"
        />

        <div class="rowinfo">
          <span>清单：<NTag size="small">{{ listName }}</NTag></span>
          <span>阶段：<NTag size="small">{{ store.data?.stages.find((s) => s.id === req.stage_id)?.name ?? "未归类" }}</NTag></span>
        </div>

        <div class="sec">
          <span class="sec-t">开发任务（{{ devTasks.filter((d) => d.completed).length }}/{{ devTasks.length }}）</span>
        </div>
        <div class="devlist">
          <div v-for="d in devTasks" :key="d.id" class="devrow">
            <NCheckbox
              :checked="d.completed"
              @update:checked="actions.toggleTodo(d.id)"
            >
              <span :class="{ done: d.completed }">{{ d.title }}</span>
            </NCheckbox>
            <button class="del" @click="actions.deleteTodo(d.id)">删除</button>
          </div>
          <NEmpty v-if="devTasks.length === 0" description="暂无开发任务" size="small" />
        </div>
        <AddDevTask :req-id="req.id" />

        <div class="danger">
          <NPopconfirm @positive-click="actions.deleteRequirement(req!.id)">
            <template #trigger><NButton size="small" quaternary type="error">删除需求</NButton></template>
            删除后仅解除，关联的开发任务不会被删除。确认？
          </NPopconfirm>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
label {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
}
.rowinfo {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 6px;
}
.sec {
  margin-top: 10px;
  border-top: 1px solid var(--border);
  padding-top: 10px;
}
.sec-t {
  font-size: 13px;
  font-weight: 600;
}
.devlist {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 6px 0;
}
.devrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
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
.addtask {
  display: flex;
  gap: 6px;
}
.danger {
  margin-top: 16px;
}
</style>
