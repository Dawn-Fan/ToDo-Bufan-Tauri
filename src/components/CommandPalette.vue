<script setup lang="ts">
import { computed, ref, watch, nextTick } from "vue";
import { Search, CornerDownLeft } from "@lucide/vue";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { store, actions, listName } from "../store";

const open = computed({
  get: () => store.paletteOpen,
  set: (v: boolean) => (store.paletteOpen = v),
});
const q = ref("");
const active = ref(0);

interface Act { label: string; cat: string; run: () => void; hint?: string }
const VIEWS: { v: "tasks" | "calendar" | "gantt" | "pipeline" | "stats" | "people" | "reminders" | "settings"; t: string }[] = [
  { v: "tasks", t: "任务" }, { v: "calendar", t: "日历" }, { v: "gantt", t: "甘特" },
  { v: "pipeline", t: "流水线" }, { v: "stats", t: "统计" }, { v: "people", t: "人员" },
  { v: "reminders", t: "提醒" }, { v: "settings", t: "设置" },
];
const FILTERS: { f: "all" | "today" | "scheduled" | "overdue" | "done" | "inbox" | "trash"; t: string }[] = [
  { f: "all", t: "全部" }, { f: "today", t: "今天" }, { f: "scheduled", t: "已安排" },
  { f: "overdue", t: "已逾期" }, { f: "done", t: "已完成" }, { f: "inbox", t: "收集箱" }, { f: "trash", t: "回收站" },
];
const all: Act[] = [
  ...VIEWS.map((v) => ({ label: `视图 · ${v.t}`, cat: "导航", run: () => actions.setView(v.v) })),
  ...FILTERS.map((f) => ({ label: `筛选 · ${f.t}`, cat: "筛选", run: () => { actions.setView("tasks"); actions.setFilter(f.f); } })),
  { label: "切换深色 / 浅色主题", cat: "外观", run: () => actions.setDark(!store.data?.settings?.dark) },
  { label: "流畅模式开关", cat: "外观", run: () => actions.setSettings({ smooth_mode: !store.data?.settings?.smooth_mode }) },
  { label: "默认视图 · 任务", cat: "外观", run: () => actions.setSettings({ default_view: 0 }) },
  { label: "默认视图 · 日历", cat: "外观", run: () => actions.setSettings({ default_view: 1 }) },
  { label: "默认视图 · 甘特", cat: "外观", run: () => actions.setSettings({ default_view: 2 }) },
  { label: "默认视图 · 流水线", cat: "外观", run: () => actions.setSettings({ default_view: 3 }) },
  { label: "默认视图 · 统计", cat: "外观", run: () => actions.setSettings({ default_view: 4 }) },
  { label: "默认视图 · 人员", cat: "外观", run: () => actions.setSettings({ default_view: 5 }) },
];

// 模糊匹配打分：前缀 1、子串 2+、按序散列 10、不匹配 Infinity
function score(text: string, s: string): number {
  const t = text.toLowerCase();
  const idx = t.indexOf(s);
  if (idx === 0) return 1;
  if (idx > 0) return 2 + idx * 0.01;
  let ti = 0;
  for (const ch of s) {
    ti = t.indexOf(ch, ti);
    if (ti < 0) return Infinity;
    ti++;
  }
  return 10;
}

const list = computed<Act[]>(() => {
  const kw = q.value.trim();
  if (!kw) return all;
  const s = kw.toLowerCase();
  const cmdHits = all
    .map((a) => ({ a, sc: score(a.label + " " + a.cat, s) }))
    .filter((x) => x.sc !== Infinity)
    .sort((x, y) => x.sc - y.sc)
    .map((x) => x.a);

  // 已有任务直搜：优先按标题前缀 / 子串 / 模糊子序列，其次负责人、标签
  const taskHits = (store.data?.todos ?? [])
    .filter((t) => !t.deleted_at)
    .map((t) => {
      let sc = score(t.title, s);
      if (sc === Infinity && (t.owner || "").toLowerCase().includes(s)) sc = 20;
      if (sc === Infinity && (t.tags ?? []).some((g) => g.toLowerCase().includes(s))) sc = 25;
      return { t, sc };
    })
    .filter((x) => x.sc !== Infinity)
    .sort((a, b) => a.sc - b.sc || (a.t.due_at ?? 9e15) - (b.t.due_at ?? 9e15) || b.t.id - a.t.id)
    .slice(0, 6)
    .map<Act>(({ t }) => ({
      label: `打开任务：${t.title}`,
      cat: "任务",
      hint: listName(t.list_id) + (t.completed ? " · 已完成" : ""),
      run: () => {
        store.showCompleted = true;
        actions.setView("tasks");
        actions.setFilter("all");
        actions.openTodo(t.id);
      },
    }));

  // 需求直搜：与任务同口径，命中标题 / 负责人 / 来源，一键进流水线并打开需求详情
  const reqHits = (store.data?.requirements ?? [])
    .filter((r) => !r.deleted_at)
    .map((r) => {
      let sc = score(r.title, s);
      if (sc === Infinity && String(r.owner ?? "").toLowerCase().includes(s)) sc = 20;
      if (sc === Infinity && String(r.source ?? "").toLowerCase().includes(s)) sc = 25;
      return { r, sc };
    })
    .filter((x) => x.sc !== Infinity)
    .sort((a, b) => a.sc - b.sc || b.r.id - a.r.id)
    .slice(0, 4)
    .map<Act>(({ r }) => ({
      label: `打开需求：${r.title}`,
      cat: "需求",
      hint: (r.owner || "未指派") + (r.stage_id ? ` · ${store.data?.stages.find((st) => st.id === r.stage_id)?.name ?? ""}` : ""),
      run: () => {
        actions.setView("pipeline");
        actions.openReq(r.id);
      },
    }));

  const create: Act[] = [
    { label: `新建任务：「${kw}」`, cat: "创建", run: () => actions.addTodo(kw, store.activeList ?? 1) },
    { label: `新建需求：「${kw}」`, cat: "创建", run: () => actions.createRequirement(kw, store.activeList ?? 1) },
    { label: `新建清单：「${kw}」`, cat: "创建", run: () => actions.addList(kw, 0x125fd6) },
  ];
  return [...taskHits, ...reqHits, ...create, ...cmdHits];
});
watch(list, () => (active.value = 0));
watch(open, (v) => {
  if (!v) q.value = "";
  else nextTick(() => (document.querySelector(".cp-dialog .q") as HTMLInputElement | null)?.focus());
});

const catOrder = ["任务", "需求", "创建", "导航", "筛选", "外观"];
const grouped = computed(() => {
  const m = new Map<string, { a: Act; idx: number }[]>();
  list.value.forEach((a, idx) => {
    if (!m.has(a.cat)) m.set(a.cat, []);
    m.get(a.cat)!.push({ a, idx });
  });
  const cats = [...catOrder.filter((c) => m.has(c)), ...Array.from(m.keys()).filter((c) => !catOrder.includes(c))];
  return cats.map((c) => ({ cat: c, items: m.get(c)! }));
});
function move(d: number) {
  if (!list.value.length) return;
  active.value = (active.value + d + list.value.length) % list.value.length;
  nextTick(() => document.getElementById("cp-" + active.value)?.scrollIntoView({ block: "nearest" }));
}
function fire(i: number) {
  const act = list.value[i];
  if (!act) return;
  q.value = "";
  open.value = false;
  act.run();
}
function onKey(e: KeyboardEvent) {
  if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
  else if (e.key === "Enter") { e.preventDefault(); fire(active.value); }
}
</script>

<template>
  <Dialog :open="open" @update:open="(v: boolean) => (open = v)">
    <DialogContent
      :show-close-button="false"
      class="cp-dialog block p-0 gap-0 w-[580px] max-w-[92vw] rounded-[18px] border border-[var(--border)] bg-[var(--panel)] shadow-[var(--sh-pop)]"
    >
      <DialogTitle class="sr-only">命令面板</DialogTitle>
      <div class="panel anim-up">
        <div class="qbox">
          <Search :size="18" class="cp-icon" />
          <Input
            v-model="q"
            class="q"
            placeholder="搜索任务、需求、命令、视图、筛选，或直接输入文字新建…"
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
              <span class="lbl">{{ it.a.label }}</span>
              <span v-if="it.a.hint" class="meta">{{ it.a.hint }}</span>
              <CornerDownLeft v-if="active === it.idx" :size="13" class="hint" />
            </div>
          </template>
          <div v-if="!list.length" class="nores">无匹配命令</div>
        </div>
        <div class="tip">
          <span>↑↓ 选择</span><span>↵ 执行</span><span>Esc 关闭</span><span>Ctrl+K 开关</span>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.panel { padding: 14px; }
.qbox { display: flex; align-items: center; gap: 10px; padding: 4px 12px; border-radius: 12px; background: var(--input); border: 1px solid var(--border); }
.qbox .cp-icon { color: var(--text-3); flex: none; }
.qbox .q { flex: 1; border: none; background: transparent; outline: none; box-shadow: none; color: var(--text); font-size: 15px; height: 42px; min-width: 0; padding: 0; }
.qbox .q::placeholder { color: var(--text-4); }
.qbox :deep(.q:focus-visible) { border: none; box-shadow: none; ring: 0; }
.kbd { font-size: 11px; color: var(--text-3); background: var(--chip); padding: 3px 8px; border-radius: 7px; flex: none; }
.list { margin-top: 10px; max-height: 360px; overflow-y: auto; }
.cat { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-4); padding: 8px 10px 4px; }
.row { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: 10px; cursor: pointer; font-size: 13.5px; color: var(--text); }
.row.on { background: var(--selected); color: var(--brand); }
.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand-2); opacity: 0.7; flex: none; }
.lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { font-size: 11px; color: var(--text-4); flex: none; }
.row.on .meta { color: var(--brand); opacity: 0.8; }
.hint { color: var(--brand); flex: none; }
.nores { padding: 30px; text-align: center; color: var(--text-3); font-size: 13px; }
.tip { display: flex; gap: 16px; font-size: 11px; color: var(--text-3); padding: 10px 6px 2px; border-top: 1px solid var(--sep); margin-top: 8px; }
</style>
