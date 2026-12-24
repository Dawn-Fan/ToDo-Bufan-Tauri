<script setup lang="ts">
import { ref, computed } from "vue";
import { store, actions, filterCounts, listActiveCount, hexOf, type SmartFilter } from "../store";

const fc = computed(() => filterCounts());
const lists = computed(() =>
  [...(store.data?.lists ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
);

const smart: { key: SmartFilter; label: string; icon: string }[] = [
  { key: "all", label: "全部", icon: "M4 6h16M4 12h16M4 18h10" },
  { key: "today", label: "今天", icon: "M12 8v4l3 2M12 22a10 10 0 100-20 10 10 0 000 20z" },
  { key: "scheduled", label: "计划", icon: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" },
  { key: "overdue", label: "已逾期", icon: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" },
  { key: "done", label: "已完成", icon: "M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" },
  { key: "inbox", label: "收集箱", icon: "M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13l3.5 7v5a2 2 0 01-2 2H4a2 2 0 01-2-2v-5z" },
  { key: "trash", label: "回收站", icon: "M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" },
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
function startRename(id: number, name: string) {
  editing.value = id;
  editName.value = name;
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
</script>

<template>
  <aside class="side glass">
    <div class="sec">
      <div class="sec-t">智能视图</div>
      <button
        v-for="s in smart"
        :key="s.key"
        class="item"
        :class="{ on: store.filter === s.key && store.activeList === null && store.activeView === 'tasks' }"
        @click="actions.setFilter(s.key)"
      >
        <span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path :d="s.icon" /></svg></span>
        <span class="nm">{{ s.label }}</span>
        <span v-if="fc[s.key]" class="cnt" :class="{ danger: s.key === 'overdue' }">{{ fc[s.key] }}</span>
      </button>
    </div>

    <div class="sec">
      <div class="sec-t">
        <span>清单</span>
        <button class="add" title="新建清单" @click="addOpen = !addOpen">＋</button>
      </div>
      <div v-if="addOpen" class="addbox">
        <input
          v-model="newName"
          class="field sm-field"
          placeholder="清单名，回车创建"
          @keyup.enter="createList"
          @keyup.esc="addOpen = false"
        />
      </div>
      <div
        v-for="l in lists"
        :key="l.id"
        class="item list-item"
        :class="{ on: store.activeList === l.id && store.filter !== 'trash' }"
        @click="onListClick(l.id)"
      >
        <span class="dot" :style="{ background: hexOf(l.color) }" />
        <template v-if="editing === l.id">
          <input
            v-model="editName"
            class="rename"
            @click.stop
            @keyup.enter.stop="commitRename"
            @blur="commitRename"
          />
        </template>
        <span v-else class="nm">{{ l.name }}</span>
        <span v-if="listActiveCount(l.id)" class="cnt">{{ listActiveCount(l.id) }}</span>
        <span v-else class="acts">
          <button class="mini" title="上移" @click.stop="actions.moveList(l.id, -1)">↑</button>
          <button class="mini" title="下移" @click.stop="actions.moveList(l.id, 1)">↓</button>
          <button class="mini" title="改名" @click.stop="startRename(l.id, l.name)">✎</button>
          <button class="mini del" title="删除" @click.stop="actions.deleteList(l.id)">✕</button>
        </span>
      </div>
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
.add {
  border: none; background: transparent; color: var(--text-3);
  font-size: 16px; width: 20px; height: 20px; border-radius: 6px; line-height: 1;
}
.add:hover { background: var(--hover); color: var(--brand); }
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
.ic svg { width: 17px; height: 17px; }
.dot { width: 10px; height: 10px; border-radius: 50%; flex: none; box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.04); }
.nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cnt { font-size: 11px; font-weight: 600; color: var(--text-3); min-width: 16px; text-align: right; }
.cnt.danger { color: var(--danger); }
.list-item { padding-left: 12px; }
.rename {
  flex: 1; border: 1px solid var(--brand); background: var(--panel); color: var(--text);
  border-radius: 7px; padding: 2px 6px; font-size: 13px; outline: none;
}
.acts { display: none; gap: 2px; }
.list-item:hover .acts { display: inline-flex; }
.mini { border: none; background: transparent; color: var(--text-4); cursor: pointer; font-size: 12px; padding: 2px 3px; border-radius: 5px; }
.mini:hover { color: var(--text); background: var(--hover); }
.mini.del:hover { color: var(--danger); }
</style>