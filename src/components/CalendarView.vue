<script setup lang="ts">
import { ref, computed } from "vue";
import { store, actions, visibleTodos, hexOf, priColor } from "../store";
import type { Todo } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");
const today = new Date();
const cursor = ref(new Date(today.getFullYear(), today.getMonth(), 1));
const dow = ["一", "二", "三", "四", "五", "六", "日"];

const monthLabel = computed(() => `${cursor.value.getFullYear()} 年 ${cursor.value.getMonth() + 1} 月`);
function shift(n: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1);
}
function goToday() {
  cursor.value = new Date(today.getFullYear(), today.getMonth(), 1);
}

const byDay = computed(() => {
  const m = new Map<string, Todo[]>();
  for (const t of visibleTodos()) {
    if (!t.due_at) continue;
    const d = new Date(t.due_at * 1000);
    const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    (m.get(k) ?? m.set(k, []).get(k)!).push(t);
  }
  return m;
});

interface Cell { key: string; day: number; inMonth: boolean; isToday: boolean; isWeekend: boolean; items: Todo[] }
const cells = computed<Cell[]>(() => {
  const y = cursor.value.getFullYear(), mo = cursor.value.getMonth();
  const first = new Date(y, mo, 1);
  let startDow = first.getDay() - 1; // 周一开头
  if (startDow < 0) startDow = 6;
  const out: Cell[] = [];
  const max = store.data?.settings?.calendar_cell_max ?? 3;
  const gridStart = new Date(y, mo, 1 - startDow);
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const items = (byDay.value.get(key) ?? []).slice(0, max);
    out.push({
      key, day: d.getDate(), inMonth: d.getMonth() === mo,
      isToday: d.toDateString() === today.toDateString(),
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
      items,
    });
  }
  return out;
});
function overflow(key: string): number {
  const c = cells.value.find((x) => x.key === key);
  const all = byDay.value.get(key)?.length ?? 0;
  const max = store.data?.settings?.calendar_cell_max ?? 3;
  return c && c.items.length === max && all > max ? all - max : 0;
}
function pick(c: Cell) {
  if (!c.inMonth) return;
  store.query = "";
  actions.setView("tasks");
  store.filter = "all";
  // 用搜索定位当天：直接切到全部并按日期无法精确，改为展示当天任务抽屉列表（简单：设为搜索该日子任务标题前缀不现实）
  // 这里退而求其次：点击日期 → 打开当天第一个任务
  const items = byDay.value.get(c.key) ?? [];
  if (items[0]) actions.openTodo(items[0].id);
}
const listColor = (t: Todo) => hexOf((store.data?.lists.find((l) => l.id === t.list_id)?.color ?? 0x1e7bff) as number);
</script>

<template>
  <div class="cal glass-strong">
    <header class="ch">
      <div class="navs">
        <button class="nbtn" @click="shift(-1)">‹</button>
        <div class="mlabel">{{ monthLabel }}</div>
        <button class="nbtn" @click="shift(1)">›</button>
        <button class="today" @click="goToday">今天</button>
      </div>
      <div class="legend">
        <span class="lg"><i class="d" style="background:var(--hi)" />高</span>
        <span class="lg"><i class="d" style="background:var(--mid)" />中</span>
        <span class="lg"><i class="d" style="background:var(--lo)" />低</span>
      </div>
    </header>
    <div class="dowrow">
      <div v-for="d in dow" :key="d" class="dowh">{{ d }}</div>
    </div>
    <div class="grid">
      <div
        v-for="c in cells"
        :key="c.key"
        class="cell"
        :class="{ out: !c.inMonth, wk: c.isWeekend, today: c.isToday }"
        @click="pick(c)"
      >
        <div class="dnum">{{ c.day }}</div>
        <div class="evs">
          <div v-for="t in c.items" :key="t.id" class="ev" :class="{ donec: t.completed }">
            <i class="d" :style="{ background: priColor[t.priority] || listColor(t) }" />
            <span class="etxt">{{ t.title }}</span>
          </div>
          <div v-if="overflow(c.key)" class="more">+{{ overflow(c.key) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cal { border-radius: var(--r-card); padding: 16px; display: flex; flex-direction: column; height: 100%; }
.ch { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.navs { display: flex; align-items: center; gap: 8px; }
.mlabel { font-size: 17px; font-weight: 700; color: var(--text); min-width: 130px; text-align: center; }
.nbtn { width: 30px; height: 30px; border-radius: 9px; border: 1px solid var(--border); background: var(--glass); color: var(--text-2); font-size: 18px; line-height: 1; }
.nbtn:hover { background: var(--hover); color: var(--brand); }
.today { border: none; background: var(--brand-soft); color: var(--brand); font-weight: 600; padding: 5px 12px; border-radius: 9px; font-size: 13px; }
.legend { display: flex; gap: 12px; }
.lg { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-3); }
.d { width: 8px; height: 8px; border-radius: 50%; }
.dowrow { display: grid; grid-template-columns: repeat(7, 1fr); margin-bottom: 6px; }
.dowh { text-align: center; font-size: 12px; font-weight: 700; color: var(--text-4); padding: 6px 0; }
.grid { display: grid; grid-template-columns: repeat(7, 1fr); grid-auto-rows: 1fr; gap: 6px; flex: 1; min-height: 0; }
.cell { border-radius: 12px; padding: 6px; min-height: 92px; background: var(--chip); border: 1px solid transparent; cursor: pointer; transition: border-color 0.14s, transform 0.12s, background 0.14s; overflow: hidden; }
.cell:hover { border-color: var(--brand); transform: translateY(-1px); }
.cell.out { opacity: 0.4; }
.cell.wk { background: color-mix(in srgb, var(--chip) 70%, var(--brand-soft)); }
.cell.today { background: var(--brand-soft); border-color: var(--brand); }
.cell.today .dnum { background: var(--brand-solid); color: #fff; }
.dnum { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--text-2); margin-bottom: 4px; }
.evs { display: flex; flex-direction: column; gap: 3px; }
.ev { display: flex; align-items: center; gap: 4px; font-size: 11px; background: var(--panel); border-radius: 6px; padding: 2px 5px; }
.ev.donec { opacity: 0.5; text-decoration: line-through; }
.etxt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.more { font-size: 10px; color: var(--brand); font-weight: 700; padding-left: 4px; }
</style>