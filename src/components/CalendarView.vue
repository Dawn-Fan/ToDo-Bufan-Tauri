<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Check, ChevronLeft, ChevronRight } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { store, actions, visibleTodos, hexOf, priColor, isOverdue } from "../store";
import type { Todo } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = ref(new Date());
const cursor = ref(new Date(today.value.getFullYear(), today.value.getMonth(), 1));
const selectedKey = ref<string | null>(null);
const dow = ["一", "二", "三", "四", "五", "六", "日"];

function refreshToday() {
  const n = new Date();
  if (n.toDateString() !== today.value.toDateString()) today.value = n;
}
let timer: number | undefined;
onMounted(() => {
  timer = window.setInterval(refreshToday, 30000);
  document.addEventListener("visibilitychange", refreshToday);
});
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer);
  document.removeEventListener("visibilitychange", refreshToday);
});

const monthLabel = computed(() => `${cursor.value.getFullYear()} 年 ${cursor.value.getMonth() + 1} 月`);
function shift(n: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1);
  selectedKey.value = null;
}
function goToday() {
  today.value = new Date();
  cursor.value = new Date(today.value.getFullYear(), today.value.getMonth(), 1);
  selectedKey.value = dateKey(today.value);
}

const byDay = computed(() => {
  const m = new Map<string, Todo[]>();
  for (const t of visibleTodos()) {
    if (!t.due_at) continue;
    const d = new Date(t.due_at * 1000);
    const k = dateKey(d);
    (m.get(k) ?? m.set(k, []).get(k)!).push(t);
  }
  return m;
});

interface Cell { key: string; day: number; date: Date; inMonth: boolean; isToday: boolean; isWeekend: boolean; items: Todo[] }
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
    const key = dateKey(d);
    const items = (byDay.value.get(key) ?? []).slice(0, max);
    out.push({
      key, day: d.getDate(), date: d, inMonth: d.getMonth() === mo,
      isToday: d.toDateString() === today.value.toDateString(),
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
      items,
    });
  }
  return out;
});
function overflow(key: string): number {
  const all = byDay.value.get(key)?.length ?? 0;
  const max = store.data?.settings?.calendar_cell_max ?? 3;
  return Math.max(0, all - max);
}
// 点日期：选中并在下方展开当天完整议程（不再只打开第一个任务）。
function pick(c: Cell) {
  if (!c.inMonth) {
    cursor.value = new Date(c.date.getFullYear(), c.date.getMonth(), 1);
  }
  selectedKey.value = c.key;
}
function openFromCell(key: string, t: Todo) {
  selectedKey.value = key;
  actions.openTodo(t.id);
}

const agenda = computed(() => {
  if (!selectedKey.value) return null;
  const [y, m, d] = selectedKey.value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return {
    key: selectedKey.value,
    label: `${y} 年 ${m} 月 ${d} 日 · 周${dow[(date.getDay() + 6) % 7]}`,
    items: byDay.value.get(selectedKey.value) ?? [],
  };
});

const listColor = (t: Todo) => hexOf((store.data?.lists.find((l) => l.id === t.list_id)?.color ?? 0x125fd6) as number);
const fmtTime = (ts?: number | null) => {
  if (!ts) return "全天";
  const d = new Date(ts * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
</script>

<template>
  <div class="cal glass-strong">
    <header class="ch">
      <div class="navs">
        <Button variant="outline" size="icon-sm" class="nbtn" aria-label="上个月" @click="shift(-1)"><ChevronLeft :size="15" /></Button>
        <div class="mlabel">{{ monthLabel }}</div>
        <Button variant="outline" size="icon-sm" class="nbtn" aria-label="下个月" @click="shift(1)"><ChevronRight :size="15" /></Button>
        <Button variant="outline" size="sm" class="today" @click="goToday">今天</Button>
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
        :class="{ out: !c.inMonth, wk: c.isWeekend, today: c.isToday, sel: selectedKey === c.key }"
        @click="pick(c)"
      >
        <div class="dnum">{{ c.day }}</div>
        <div class="evs">
          <div
            v-for="t in c.items"
            :key="t.id"
            class="ev"
            :class="{ donec: t.completed }"
            :title="t.title"
            @click.stop="openFromCell(c.key, t)"
          >
            <i class="d" :style="{ background: priColor[t.priority] || listColor(t) }" />
            <span class="etxt">{{ t.title }}</span>
          </div>
          <div v-if="overflow(c.key)" class="more">+{{ overflow(c.key) }} 条</div>
        </div>
      </div>
    </div>

    <!-- 当天议程：点击任意日期格后在此展开当天全部任务 -->
    <section v-if="agenda" class="agenda">
      <header class="ah">
        <div class="atitle">{{ agenda.label }} <span class="acnt">{{ agenda.items.length }} 项</span></div>
        <Button variant="ghost" size="xs" class="aclose" title="收起当日议程" @click="selectedKey = null">收起</Button>
      </header>
      <div v-if="!agenda.items.length" class="aempty">这一天没有安排任务</div>
      <div v-else class="alist">
        <div
          v-for="t in agenda.items"
          :key="t.id"
          class="aitem"
          :class="{ done: t.completed }"
          @click="actions.openTodo(t.id)"
        >
          <button class="acb" :class="{ on: t.completed }" :title="t.completed ? '标记未完成' : '标记完成'" @click.stop="actions.toggleTodo(t.id)">
            <Check :size="11" :stroke-width="3" />
          </button>
          <span class="adot" :style="{ background: priColor[t.priority] || listColor(t) }" />
          <span class="att">{{ t.title }}</span>
          <span v-if="isOverdue(t)" class="atag od">已逾期</span>
          <span class="atime">{{ fmtTime(t.due_at) }}</span>
          <span v-if="t.owner" class="aowner" :title="t.owner">{{ t.owner.slice(0, 1) }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cal { border-radius: var(--r-card); padding: 16px; display: flex; flex-direction: column; height: 100%; min-height: 0; }
.ch { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.navs { display: flex; align-items: center; gap: 8px; }
.mlabel { font-size: 17px; font-weight: 700; color: var(--text); min-width: 130px; text-align: center; }
.nbtn { width: 30px; height: 30px; border-radius: 9px; color: var(--text-2); }
.nbtn:hover { color: var(--brand); }
.today { background: var(--brand-soft) !important; border-color: transparent !important; color: var(--brand) !important; font-weight: 600; border-radius: 9px; font-size: 13px; }
.legend { display: flex; gap: 12px; }
.lg { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-3); }
.d { width: 8px; height: 8px; border-radius: 50%; }
.dowrow { display: grid; grid-template-columns: repeat(7, 1fr); margin-bottom: 6px; }
.dowh { text-align: center; font-size: 12px; font-weight: 700; color: var(--text-4); padding: 6px 0; }
.grid { display: grid; grid-template-columns: repeat(7, 1fr); grid-auto-rows: 1fr; gap: 6px; flex: 1; min-height: 240px; }
.cell { border-radius: 12px; padding: 6px; min-height: 92px; background: var(--chip); border: 1px solid transparent; cursor: pointer; transition: border-color 0.14s, background 0.14s; overflow: hidden; }
.cell:hover { border-color: var(--brand); }
.cell.out { opacity: 0.4; }
.cell.wk { background: color-mix(in srgb, var(--chip) 70%, var(--brand-soft)); }
.cell.today { background: var(--brand-soft); border-color: var(--brand); }
.cell.sel { border-color: var(--brand); box-shadow: 0 0 0 2px var(--brand-soft); }
.cell.today .dnum { background: var(--brand-solid); color: #fff; }
.dnum { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--text-2); margin-bottom: 4px; }
.evs { display: flex; flex-direction: column; gap: 3px; }
.ev { display: flex; align-items: center; gap: 4px; font-size: 11px; background: var(--panel); border-radius: 6px; padding: 2px 5px; }
.ev:hover { background: var(--hover); }
.ev.donec { opacity: 0.5; text-decoration: line-through; }
.etxt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.more { font-size: 10px; color: var(--brand); font-weight: 700; padding-left: 4px; }

.agenda { margin-top: 12px; border-top: 1px solid var(--sep); padding-top: 10px; flex: none; max-height: 38%; overflow-y: auto; }
.ah { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.atitle { font-size: 13px; font-weight: 700; color: var(--text-2); }
.acnt { font-weight: 600; font-size: 11px; color: var(--text-3); background: var(--chip); border-radius: 10px; padding: 1px 8px; margin-left: 4px; }
.aclose { border: none; background: transparent; color: var(--text-3); font-size: 12px; padding: 3px 8px; border-radius: 7px; }
.aclose:hover { background: var(--hover); color: var(--text); }
.aempty { font-size: 12px; color: var(--text-4); padding: 8px 2px; }
.alist { display: flex; flex-direction: column; gap: 4px; }
.aitem { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 8px; cursor: pointer; background: var(--panel); border: 1px solid var(--border); }
.aitem:hover { border-color: var(--border-strong); }
.aitem.done .att { text-decoration: line-through; color: var(--text-3); }
.acb { width: 18px; height: 18px; flex: none; border-radius: 6px; border: 2px solid var(--border-strong); background: var(--panel); display: grid; place-items: center; color: transparent; padding: 0; }
.acb svg { width: 11px; height: 11px; }
.acb.on { background: var(--success); border-color: var(--success); color: var(--panel); }
.adot { width: 3px; height: 18px; border-radius: 2px; flex: none; }
.att { flex: 1; min-width: 0; font-size: 13px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.atag.od { font-size: 11px; color: var(--danger); background: var(--danger-soft); border-radius: 6px; padding: 1px 6px; }
.atime { font-size: 11.5px; color: var(--text-3); flex: none; }
.aowner { width: 20px; height: 20px; border-radius: 6px; background: var(--brand-solid); color: #fff; font-size: 11px; font-weight: 700; display: grid; place-items: center; flex: none; }
</style>
