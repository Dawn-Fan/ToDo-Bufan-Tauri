<script setup lang="ts">
import { computed, ref } from "vue";
import {
  NDrawer,
  NDrawerContent,
  NInput,
  NButton,
  NSelect,
  NDatePicker,
  NDynamicTags,
  NCheckbox,
  NTag,
  NSpace,
  NDivider,
  NPopconfirm,
  NEmpty,
} from "naive-ui";
import {
  store,
  actions,
  todoById,
  allOwners,
  activeTodos,
  listName,
} from "../store";
import type { Priority } from "../types";

const todo = computed(() => todoById(store.selectedTodoId));
const visible = computed({
  get: () => store.selectedTodoId != null,
  set: (v: boolean) => {
    if (!v) actions.closeTodo();
  },
});

const priOptions = [
  { label: "高", value: "High" },
  { label: "中", value: "Medium" },
  { label: "低", value: "Low" },
  { label: "无", value: "None" },
];
const ownerOptions = computed(() => allOwners().map((o) => ({ label: o, value: o })));
const depOptions = computed(() =>
  activeTodos()
    .filter((t) => t.id !== store.selectedTodoId)
    .map((t) => ({ label: t.title, value: t.id })),
);
const depValue = computed(() => (todo.value?.deps as number[]) ?? []);

const sub = ref("");
function addSub() {
  const t = sub.value.trim();
  if (t && todo.value) {
    actions.addSubtask(todo.value.id, t);
    sub.value = "";
  }
}
function onDepChange(ids: number[]) {
  const t = todo.value;
  if (!t) return;
  const cur = new Set((t.deps as number[]) ?? []);
  const next = new Set(ids ?? []);
  for (const id of next) if (!cur.has(id)) actions.addDep(t.id, id);
  for (const id of cur) if (!next.has(id)) actions.removeDep(t.id, id);
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="420" placement="right">
    <NDrawerContent closable :title="todo?.title || '任务详情'">
      <template v-if="todo">
        <div class="fld">
          <label>标题</label>
          <NInput
            type="textarea"
            :autosize="{ minRows: 1, maxRows: 3 }"
            :value="todo.title"
            @blur="(e: any) => actions.updateTodo(todo!.id, { title: (e.target as HTMLTextAreaElement).value })"
          />
        </div>

        <div class="row">
          <div class="fld grow">
            <label>清单</label>
            <div class="static">{{ listName(todo.list_id) }}</div>
          </div>
          <div class="fld grow">
            <label>优先级</label>
            <NSelect
              :value="todo.priority"
              :options="priOptions"
              size="small"
              @update:value="(v: Priority) => actions.updateTodo(todo!.id, { priority: v })"
            />
          </div>
        </div>

        <div class="fld">
          <label>负责人</label>
          <NSelect
            filterable
            tag
            clearable
            size="small"
            :value="todo.owner || null"
            :options="ownerOptions"
            placeholder="未指派"
            @update:value="(v: string | null) => actions.updateTodo(todo!.id, { owner: v || '' })"
          />
        </div>

        <div class="row">
          <div class="fld grow">
            <label>开始</label>
            <NDatePicker
              type="date"
              size="small"
              clearable
              :value="todo.start_at ? todo.start_at * 1000 : null"
              @update:value="(v: number | null) => actions.updateTodo(todo!.id, { start_at: v ? Math.round(v / 1000) : null })"
            />
          </div>
          <div class="fld grow">
            <label>截止</label>
            <NDatePicker
              type="date"
              size="small"
              clearable
              :value="todo.due_at ? todo.due_at * 1000 : null"
              @update:value="(v: number | null) => actions.updateTodo(todo!.id, { due_at: v ? Math.round(v / 1000) : null })"
            />
          </div>
        </div>

        <div class="fld">
          <label>标签</label>
          <NDynamicTags
            :value="todo.tags ?? []"
            @update:value="(v: string[]) => actions.setTags(todo!.id, v)"
          />
        </div>

        <div class="fld">
          <label>依赖（前置任务）</label>
          <NSelect
            multiple
            filterable
            clearable
            size="small"
            :value="depValue"
            :options="depOptions"
            placeholder="无"
            @update:value="onDepChange"
          />
        </div>

        <NDivider title-placement="left">子任务</NDivider>
        <div class="subs">
          <div v-for="s in todo.subtasks ?? []" :key="s.id" class="subrow">
            <NCheckbox
              :checked="s.completed"
              @update:checked="() => actions.toggleSubtask(todo!.id, s.id)"
            >
              <span :class="{ done: s.completed }">{{ s.title }}</span>
            </NCheckbox>
            <NButton text size="tiny" type="error" @click="actions.removeSubtask(todo!.id, s.id)">删除</NButton>
          </div>
          <NSpace>
            <NInput v-model:value="sub" size="small" placeholder="新子任务，回车添加" style="width: 240px" @keyup.enter="addSub" />
            <NButton size="small" type="primary" @click="addSub">添加</NButton>
          </NSpace>
        </div>

        <div class="fld">
          <label>备注</label>
          <NInput
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 6 }"
            :value="todo.notes || ''"
            @blur="(e: any) => actions.updateTodo(todo!.id, { notes: (e.target as HTMLTextAreaElement).value })"
          />
        </div>

        <div class="foot">
          <span class="time">创建 {{ new Date((todo.created_at as number) * 1000).toLocaleDateString() }}</span>
          <NSpace>
            <NButton v-if="todo.deleted_at" size="small" type="primary" @click="actions.restoreTodo(todo!.id)">恢复</NButton>
            <NPopconfirm v-else @positive-click="actions.deleteTodo(todo!.id)">
              <template #trigger><NButton size="small" type="error" ghost>移入回收站</NButton></template>
              确定删除该任务？
            </NPopconfirm>
          </NSpace>
        </div>
      </template>
      <NEmpty v-else description="未选择任务" />
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.fld {
  margin-bottom: 14px;
}
.fld label {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-bottom: 4px;
}
.row {
  display: flex;
  gap: 12px;
}
.grow {
  flex: 1;
}
.static {
  font-size: 13px;
  color: var(--text);
  padding: 4px 0;
}
.subs {
  margin-bottom: 8px;
}
.subrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 0;
}
.done {
  text-decoration: line-through;
  color: var(--text-tertiary);
}
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18px;
  border-top: 1px solid var(--border);
  padding-top: 12px;
}
.time {
  font-size: 12px;
  color: var(--text-tertiary);
}
</style>