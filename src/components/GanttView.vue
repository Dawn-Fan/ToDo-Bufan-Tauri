<script setup lang="ts">
import { computed } from "vue";
import { store, actions, visibleTodos, priColor, hexOf, relDue } from "../store";

const DAY = 46;
const NAME_W = 200;
const N = 21;
const dow = ["日", "一", "二", "三", "四", "五", "六"];

const days = computed(() => {
  const out: { label: string; dow: string; isToday: boolean; weekend: boolean }[] = [];
  const base = new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  start.setDate(start.getDate() - 3);
  const todayStr = new Date().toDateString();
  for (let i = 0; i < N; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      dow: dow[d.getDay()],
      isToday: d.toDateString() === todayStr,
      weekend: d.getDay() === 0 || d.getDay() === 6,
    });
  }
  return out;
});
const startTs = computed(() => {
  const base = new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  start.setDate(start.getDate() - 3);
  return Math.floor(start.getTime() / 1000);
});
const rows = computed(() =>
  visibleTodos()
    .filter((t) => t.due_at || t.start_at)
    .sort((a, b) => (a.start_at ?? a.due_at ?? 9e12) - (b.start_at ?? b.due_at ?? 9e12))
    .map((t) => {
      const s = t.start_at ?? t.due_at!;
      const e = t.due_at ?? t.start_at!;
      const left = ((s - startTs.value) / 86400) * DAY;
      const w = Math.max(DAY * 0.85, ((e - s) / 86400) * DAY + DAY);
      const color = t.priority && t.priority !== "None" ? priColor[t.priority] : hexOf((store.data?.lists.find((l) => l.id === t.list_id)?.color ?? 0x1e7bff) as number);
      const due = relDue(t.due_at);
      return { t, left: Math.max(0, left), w, color, due };
    }),
);
const todayLeft = computed(() => 3 * DAY + DAY / 2);
const totalW = computed(() => N * DAY);
</script>

<template>
  <div class="gwrap">
    <div class="gantt glass-strong">
      <div class="inner" :style="{ width: NAME_W + totalW + 'px' }">
        <!-- 表头 -->
        <div class="hrow">
          <div class="hname" :style="{ width: NAME_W + 'px' }">任务</div>
          <div class="htime" :style="{ width: totalW + 'px' }">
            <div v-for="(d, i) in days" :key="i" class="dh" :class="{ today: d.isToday, wk: d.weekend }" :style="{ width: DAY + 'px' }">
              <div class="lbl">{{ d.label }}</div>
              <div class="dw">{{ d.dow }}</div>
            </div>
          </div>
        </div>
        <!-- 今日线 -->
        <div class="todayline" :style="{ left: NAME_W + todayLeft + 'px' }" />
        <!-- 行 -->
        <div v-for="row in rows" :key="row.t.id" class="gr" @click="actions.openTodo(row.t.id)">
          <div class="gname" :style="{ width: NAME_W + 'px' }">
            <span class="gf" :style="{ background: row.color }" />
            <span class="gnm" :class="{ done: row.t.completed }">{{ row.t.title }}</span>
          </div>
          <div class="gtrack" :style="{ width: totalW + 'px' }">
            <div
              v-for="(d, i) in days"
              :key="'g' + i"
              class="gc"
              :class="{ wk: d.weekend }"
              :style="{ width: DAY + 'px' }"
            />
            <div
              class="bar"
              :class="{ done: row.t.completed, over: row.due?.tone === 'over' }"
              :style="{ left: row.left + 'px', width: row.w + 'px' }"
              :title="row.t.title"
            >
              <span class="bt">{{ row.t.title }}</span>
            </div>
          </div>
        </div>
        <div v-if="!rows.length" class="empty">暂无带起止日期的任务</div>
      </div>
    </div>
    <div class="tip">共 {{ rows.length }} 条排程 · 点击任务行查看详情 · 竖线为今天</div>
  </div>
</template>

<style scoped>
.gwrap { display: flex; flex-direction: column; gap: 10px; }
.gantt { border-radius: var(--r-card); overflow: auto; max-height: calc(100vh - 150px); }
.inner { position: relative; }
.hrow { display: flex; position: sticky; top: 0; z-index: 3; background: var(--glass-2); backdrop-filter: blur(10px); }
.hname { flex: none; display: flex; align-items: center; padding: 8px 12px; font-size: 12px; font-weight: 700; color: var(--text-3); border-right: 1px solid var(--sep); position: sticky; left: 0; background: var(--glass-2); }
.htime { display: flex; }
.dh { flex: none; text-align: center; padding: 6px 0; font-size: 11px; color: var(--text-3); border-right: 1px solid var(--sep); }
.dh.wk { background: var(--chip); }
.dh.today { color: var(--brand); font-weight: 800; }
.dw { opacity: 0.6; font-size: 10px; }
.todayline { position: absolute; top: 34px; bottom: 0; width: 2px; background: var(--brand); opacity: 0.55; z-index: 2; pointer-events: none; }
.gr { display: flex; height: 38px; align-items: center; border-top: 1px solid var(--sep); cursor: pointer; transition: background 0.14s; position: relative; }
.gr:hover { background: var(--hover); }
.gname { flex: none; display: flex; align-items: center; gap: 8px; padding: 0 12px; position: sticky; left: 0; background: var(--glass); backdrop-filter: blur(6px); z-index: 1; }
.gf { width: 4px; height: 16px; border-radius: 2px; flex: none; }
.gnm { font-size: 13px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gnm.done { text-decoration: line-through; color: var(--text-4); }
.gtrack { position: relative; height: 100%; display: flex; align-items: center; }
.gc { height: 100%; flex: none; border-right: 1px solid var(--sep); }
.gc.wk { background: color-mix(in srgb, var(--chip) 60%, transparent); }
.bar { position: absolute; height: 20px; border-radius: 6px; display: flex; align-items: center; padding: 0 8px; color: #fff; font-size: 11px; white-space: nowrap; overflow: hidden; box-shadow: var(--sh-card); transition: transform 0.14s, filter 0.14s; background: linear-gradient(135deg, var(--brand), var(--brand-2)); }
.bar:hover { transform: translateY(-1px); filter: brightness(1.08); }
.bar.over { background: linear-gradient(135deg, var(--danger), #f08a5d); }
.bar.done { background: linear-gradient(135deg, var(--success), #4ec99b); opacity: 0.8; }
.bt { overflow: hidden; text-overflow: ellipsis; }
.empty { padding: 40px; text-align: center; color: var(--text-3); font-size: 13px; }
.tip { font-size: 12px; color: var(--text-3); padding-left: 4px; }
</style>