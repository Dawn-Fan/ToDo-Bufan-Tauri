<script setup lang="ts">
import { computed, ref, watch, nextTick } from "vue";
import { NModal } from "naive-ui";
import { store, actions } from "../store";

const open = computed({
  get: () => store.paletteOpen,
  set: (v: boolean) => (store.paletteOpen = v),
});
const q = ref("");
const active = ref(0);

interface Act { label: string; cat: string; run: () => void; hint?: string }
const all: Act[] = [
  { label: "新任务（把输入作为标题）", cat: "创建", run: () => { const kw = q.value.trim(); if (kw) actions.addTodo(kw, store.activeList ?? 1); } },
  { label: "新需求", cat: "创建", run: () => { const kw = q.value.trim(); if (kw) actions.createRequirement(kw, store.activeList ?? 1); } },
  { label: "新清单", cat: "创建", run: () => { const kw = q.value.trim(); if (kw) actions.addList(kw, 0x1e7bff); } },
  { label: "切换深色 / 浅色主题", cat: "外观", run: () => actions.setDark(!store.data?.settings?.dark) },
  { label: "流畅模式开关", cat: "外观", run: () => actions.setSettings({ smooth_mode: !store.data?.settings?.smooth_mode }) },
  { label: "视图 · 任务", cat: "导航", run: () => actions.setView("tasks") },
  { label: "视图 · 日历", cat: "导航", run: () => actions.setView("calendar") },
  { label: "视图 · 甘特", cat: "导航", run: () => actions.setView("gantt") },
  { label: "视图 · 流水线", cat: "导航", run: () => actions.setView("pipeline") },
  { label: "视图 · 统计", cat: "导航", run: () => actions.setView("stats") },
  { label: "视图 · 人员", cat: "导航", run: () => actions.setView("people") },
  { label: "视图 · 设置", cat: "导航", run: () => actions.setView("settings") },
  { label: "筛选 · 今天", cat: "筛选", run: () => actions.setFilter("today") },
  { label: "筛选 · 已逾期", cat: "筛选", run: () => actions.setFilter("overdue") },
  { label: "筛选 · 回收站", cat: "筛选", run: () => actions.setFilter("trash") },
];
const list = computed<Act[]>(() => {
  const kw = q.value.trim();
  return kw ? all.filter((a) => (a.label + a.cat).includes(kw)) : all;
});
watch(list, () => (active.value = 0));

const catOrder = ["创建", "导航", "筛选", "外观"];
const grouped = computed(() => {
  const m = new Map<string, { a: Act; idx: number }[]>();
  list.value.forEach((a, idx) => {
    if (!m.has(a.cat)) m.set(a.cat, []);
    m.get(a.cat)!.push({ a, idx });
  });
  return catOrder.filter((c) => m.has(c)).map((c) => ({ cat: c, items: m.get(c)! }));
});
function move(d: number) {
  if (!list.value.length) return;
  active.value = (active.value + d + list.value.length) % list.value.length;
  nextTick(() => document.getElementById("cp-" + active.value)?.scrollIntoView({ block: "nearest" }));
}
function fire(i: number) {
  list.value[i]?.run();
  q.value = "";
  open.value = false;
}
function onKey(e: KeyboardEvent) {
  if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
  else if (e.key === "Enter") { e.preventDefault(); fire(active.value); }
}
watch(open, (v) => { if (!v) q.value = ""; });
</script>

<template>
  <NModal :show="open" @update:show="(v) => (open = v)" :auto-focus="true" transform-origin="center">
    <div class="panel glass-strong anim-up" style="margin-top: 14vh">
      <div class="qbox">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
        <input
          class="q"
          v-model="q"
          placeholder="搜索命令、视图、筛选，或直接输入任务名…"
          @keydown="onKey"
          @keyup.esc="open = false"
        />
        <span class="kbd">Enter ↵</span>
      </div>
      <div class="list">
        <template v-for="grp in grouped" :key="grp.cat">
          <div class="cat">{{ grp.cat }}</div>
          <div
            v-for="it in grp.items"
            :key="it.idx"
            :id="'cp-' + it.idx"
            class="row"
            :class="{ on: active === it.idx }"
            @mouseenter="active = it.idx"
            @click="fire(it.idx)"
          >
            <span class="dot" />
            <span class="lbl">{{ it.idx === 0 && q ? '＋ ' + it.a.label : it.a.label }}</span>
            <span v-if="active === it.idx" class="hint">↵</span>
          </div>
        </template>
        <div v-if="!list.length" class="nores">无匹配命令</div>
      </div>
      <div class="tip">
        <span>↑↓ 选择</span><span>↵ 执行</span><span>Esc 关闭</span><span>Ctrl+K 开关</span>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.panel { width: 560px; max-width: 92vw; border-radius: 18px; padding: 14px; }
.qbox { display: flex; align-items: center; gap: 10px; padding: 4px 12px; border-radius: 12px; background: var(--input); border: 1px solid var(--border); }
.qbox svg { width: 18px; height: 18px; color: var(--text-3); }
.q { flex: 1; border: none; background: transparent; outline: none; color: var(--text); font-size: 15px; height: 42px; }
.q::placeholder { color: var(--text-4); }
.kbd { font-size: 11px; color: var(--text-3); background: var(--chip); padding: 3px 8px; border-radius: 7px; }
.list { margin-top: 10px; max-height: 340px; overflow-y: auto; }
.cat { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-4); padding: 8px 10px 4px; }
.row { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 10px; cursor: pointer; font-size: 13.5px; color: var(--text); }
.row.on { background: var(--selected); color: var(--brand); }
.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand-2); opacity: 0.7; }
.lbl { flex: 1; }
.hint { color: var(--brand); font-weight: 700; }
.nores { padding: 30px; text-align: center; color: var(--text-3); font-size: 13px; }
.tip { display: flex; gap: 16px; font-size: 11px; color: var(--text-3); padding: 10px 6px 2px; border-top: 1px solid var(--sep); margin-top: 8px; }
</style>