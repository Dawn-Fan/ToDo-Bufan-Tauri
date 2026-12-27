<script setup lang="ts">
import { ref, computed, nextTick, type Component } from "vue";
import {
  Archive, ArchiveRestore, ArrowDown, ArrowUp, CalendarDays, CircleCheck,
  ChevronDown, ChevronRight, Clock, Inbox, ListFilter, Pencil, Plus,
  Trash2, TriangleAlert, X, Tag,
} from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { store, actions, filterCounts, listActiveCount, hexOf, type SmartFilter } from "../store";

const fc = computed(() => filterCounts());
const lists = computed(() =>
  [...(store.data?.lists ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
);
const activeLists = computed(() => lists.value.filter((l) => !l.archived));
const archivedLists = computed(() => lists.value.filter((l) => l.archived));
const archiveOpen = ref(false);

const smart: { key: SmartFilter; label: string; icon: Component }[] = [
  { key: "all", label: "全部", icon: ListFilter },
  { key: "today", label: "今天", icon: Clock },
  { key: "scheduled", label: "计划", icon: CalendarDays },
  { key: "overdue", label: "已逾期", icon: TriangleAlert },
  { key: "done", label: "已完成", icon: CircleCheck },
  { key: "inbox", label: "收集箱", icon: Inbox },
  { key: "trash", label: "回收站", icon: Trash2 },
];
const dotColor: Record<string, string> = {
  all: "var(--brand)", today: "var(--success)", scheduled: "var(--info)",
  overdue: "var(--danger)", done: "var(--none)", inbox: "var(--brand-solid)", trash: "var(--none)",
};

const addOpen = ref(false);
const newName = ref("");
function createList() {
  const v = newName.value.trim();
  if (v) actions.addList(v, 0x125fd6);
  newName.value = "";
  addOpen.value = false;
}

const editing = ref<number | null>(null);
const editName = ref("");
const renameRef = ref<HTMLInputElement | null>(null);
function startRename(id: number, name: string) {
  editing.value = id;
  editName.value = name;
  // 进入改名即聚焦并全选，避免“点铅笔后还要再点一下输入框”的迟滞感
  nextTick(() => {
    const el = renameRef.value;
    if (el) {
      el.focus();
      el.select();
    }
  });
}
function commitRename() {
  if (editing.value != null && editName.value.trim())
    actions.renameList(editing.value, editName.value.trim());
  editing.value = null;
}
function onListClick(id: number) {
  if (store.filter === "trash") store.filter = "all";
  actions.setList(id);
}

// 标签单独筛选：侧栏「清单」下直接按标签过滤任务（与行内标签点选共用 store.tagFilter）
const tagRows = computed(() => {
  const defs = (store.data?.tags as { name: string; color: number }[] | undefined) ?? [];
  const todos = store.data?.todos ?? [];
  return defs
    .map((d) => ({
      name: d.name,
      color: hexOf(d.color),
      count: todos.filter((t) => !t.deleted_at && !t.completed && (t.tags ?? []).includes(d.name)).length,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
});
function toggleTagFilter(name: string) {
  store.tagFilter = store.tagFilter === name ? null : name;
}
</script>

<template>
  <aside class="side glass">
    <div class="sec">
      <div class="sec-t">智能视图</div>
      <button
        v-for="s in smart"
        :key="s.key"
        class="item"
        :class="{ on: store.filter === s.key && store.activeList === null }"
        @click="actions.setFilter(s.key)"
      >
        <span class="ic"><component :is="s.icon" :size="17" :stroke-width="1.9" /></span>
        <span class="nm">{{ s.label }}</span>
        <span v-if="fc[s.key]" class="cnt" :class="{ danger: s.key === 'overdue' }">{{ fc[s.key] }}</span>
      </button>
    </div>

    <div class="sec">
      <div class="sec-t">
        <span>清单</span>
        <Button variant="ghost" size="icon-xs" class="add" title="新建清单" aria-label="新建清单" @click="addOpen = !addOpen">
          <Plus :size="14" />
        </Button>
      </div>
      <div v-if="addOpen" class="addbox">
        <Input
          v-model="newName"
          class="field sm-field"
          placeholder="清单名，回车创建"
          @keyup.enter="createList"
          @keyup.esc="addOpen = false"
        />
      </div>
      <div
        v-for="l in activeLists"
        :key="l.id"
        class="item list-item"
        :class="{ on: store.activeList === l.id && store.filter !== 'trash' }"
        @click="onListClick(l.id)"
      >
        <span class="dot" :style="{ background: hexOf(l.color) }" />
        <template v-if="editing === l.id">
          <Input
            ref="renameRef"
            v-model="editName"
            class="rename"
            @click.stop
            @keyup.enter.stop="commitRename"
            @keyup.esc.stop="editing = null"
            @blur="commitRename"
          />
        </template>
        <span v-else class="nm">{{ l.name }}</span>
        <span v-if="editing !== l.id && listActiveCount(l.id)" class="cnt">{{ listActiveCount(l.id) }}</span>
        <span v-if="editing !== l.id" class="acts">
          <Button variant="ghost" size="icon-xs" class="mini" title="上移" aria-label="上移" @click.stop="actions.moveList(l.id, -1)"><ArrowUp :size="12" /></Button>
          <Button variant="ghost" size="icon-xs" class="mini" title="下移" aria-label="下移" @click.stop="actions.moveList(l.id, 1)"><ArrowDown :size="12" /></Button>
          <Button variant="ghost" size="icon-xs" class="mini" title="改名" aria-label="改名" @click.stop="startRename(l.id, l.name)"><Pencil :size="12" /></Button>
          <Button variant="ghost" size="icon-xs" class="mini" title="归档清单" aria-label="归档清单" @click.stop="actions.setListArchived(l.id, true)"><Archive :size="12" /></Button>
          <Button variant="ghost" size="icon-xs" class="mini del" title="删除" aria-label="删除" @click.stop="actions.deleteList(l.id)"><X :size="12" /></Button>
        </span>
      </div>
    </div>

    <div v-if="archivedLists.length" class="sec">
      <div class="sec-t arch-head" @click="archiveOpen = !archiveOpen">
        <span class="arch-label">
          <ChevronDown v-if="archiveOpen" :size="13" /><ChevronRight v-else :size="13" />
          已归档清单
        </span>
        <span class="cnt">{{ archivedLists.length }}</span>
      </div>
      <template v-if="archiveOpen">
        <div
          v-for="l in archivedLists"
          :key="l.id"
          class="item list-item archived"
          :class="{ on: store.activeList === l.id && store.filter !== 'trash' }"
          @click="onListClick(l.id)"
        >
          <span class="dot" :style="{ background: hexOf(l.color) }" />
          <span class="nm">{{ l.name }}</span>
          <span class="acts">
            <Button variant="ghost" size="icon-xs" class="mini" title="取消归档" aria-label="取消归档" @click.stop="actions.setListArchived(l.id, false)"><ArchiveRestore :size="12" /></Button>
            <Button variant="ghost" size="icon-xs" class="mini del" title="删除" aria-label="删除" @click.stop="actions.deleteList(l.id)"><X :size="12" /></Button>
          </span>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.side {
  width: 216px; flex: none; z-index: 1;
  padding: 14px 10px; overflow-y: auto;
  border-right: 1px solid var(--border); border-radius: 0;
  display: flex; flex-direction: column; gap: 6px;
}
.sec { margin-bottom: 8px; }
.sec-t {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 11px; font-weight: 700; letter-spacing: 0.6px; color: var(--text-4);
  margin: 10px 8px 4px; text-transform: uppercase;
}
.add { color: var(--text-3); }
.add:hover { color: var(--brand); }
.addbox { padding: 0 6px 6px; }
.sm-field { height: 30px; font-size: 12px; }
.item {
  display: flex; align-items: center; gap: 9px;
  padding: 8px 10px; border-radius: var(--r-row); cursor: pointer;
  font-size: 13px; color: var(--text-2); border: none; background: transparent;
  width: 100%; text-align: left; transition: background 0.14s, color 0.14s;
  position: relative;
}
.item:hover { background: var(--hover); color: var(--text); }
.item.on { background: var(--selected); color: var(--brand); font-weight: 600; }
.ic { display: grid; place-items: center; width: 18px; height: 18px; flex: none; opacity: 0.9; }
.dot { width: 10px; height: 10px; border-radius: 50%; flex: none; box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.04); }
.nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cnt { font-size: 11px; font-weight: 600; color: var(--text-3); min-width: 16px; text-align: right; }
.cnt.danger { color: var(--danger); }
.list-item { padding-left: 12px; }
.rename {
  flex: 1; height: 26px; padding: 2px 6px; font-size: 13px;
  border: 1px solid var(--brand); background: var(--panel); color: var(--text);
  border-radius: 7px; outline: none;
}
.arch-head { cursor: pointer; }
.arch-head:hover { color: var(--text-2); }
.arch-label { display: inline-flex; align-items: center; gap: 4px; }
.archived .nm { color: var(--text-4); }
.acts { display: none; gap: 2px; flex: none; }
.list-item:hover .acts { display: inline-flex; }
.list-item:hover .cnt { display: none; }
.mini { color: var(--text-4); }
.mini:hover { color: var(--text); }
.mini.del:hover { color: var(--danger); }
</style>
