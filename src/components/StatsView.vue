<script setup lang="ts">
import { computed } from "vue";
import VChart from "vue-echarts";
import { use } from "echarts/core";
import { BarChart, PieChart, LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { store, activeTodos, hexOf, priColor } from "../store";
import type { Priority } from "../types";

use([BarChart, PieChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const dark = computed(() => !!store.data?.settings?.dark);
const axisText = computed(() => (dark.value ? "#b8bcd6" : "#565a78"));
const splitLine = computed(() => (dark.value ? "rgba(150,158,200,0.14)" : "rgba(120,124,160,0.12)"));
const tipBg = computed(() => (dark.value ? "#2a2d4a" : "#ffffff"));

const listColor = (id: number) => {
  const l = store.data?.lists.find((x) => x.id === id);
  return l ? hexOf(l.color as number) : "#125fd6";
};

const counts = computed(() => {
  const t = activeTodos();
  const done = t.filter((x) => x.completed).length;
  const now = Math.floor(Date.now() / 1000);
  const overdue = t.filter((x) => !x.completed && x.due_at && x.due_at < now).length;
  const today = t.filter((x) => {
    if (!x.due_at) return false;
    const d = new Date(x.due_at * 1000);
    const n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  }).length;
  const rate = t.length ? Math.round((done / t.length) * 100) : 0;
  return { total: t.length, done, overdue, today, rate };
});

const statCards = computed(() => [
  { k: "总任务", v: counts.value.total, g: "var(--brand-solid)", ic: "▦" },
  { k: "完成率", v: counts.value.rate + "%", g: "var(--success)", ic: "✓" },
  { k: "今日到期", v: counts.value.today, g: "var(--warn)", ic: "◔" },
  { k: "逾期未办", v: counts.value.overdue, g: "var(--danger)", ic: "⚑" },
]);

const byList = computed(() => {
  const m = new Map<number, number>();
  // 先把所有未归档清单计入（空清单为 0），保证「按清单分布」数据完整
  for (const l of store.data?.lists ?? []) if (!l.archived) m.set(l.id, 0);
  for (const t of activeTodos()) m.set(t.list_id, (m.get(t.list_id) ?? 0) + 1);
  return [...m.entries()].map(([id, value]) => ({
    name: store.data?.lists.find((l) => l.id === id)?.name ?? "?",
    value,
    itemStyle: { color: listColor(id) },
  }));
});

const listCountOf = (name: string) => byList.value.find((x) => x.name === name)?.value ?? 0;

const pieOption = computed(() => ({
  tooltip: { trigger: "item", formatter: "{b}：{c} 项 ({d}%)", backgroundColor: tipBg.value, textStyle: { color: axisText.value }, borderColor: "transparent" },
  legend: {
    type: "scroll", orient: "vertical", right: 2, top: "middle",
    itemWidth: 9, itemHeight: 9, itemGap: 8, icon: "circle",
    textStyle: { color: axisText.value, fontSize: 11 },
    formatter: (name: string) => `${name}  ${listCountOf(name)}`,
  },
  series: [{
    type: "pie", radius: ["46%", "72%"], center: ["34%", "50%"], avoidLabelOverlap: true,
    itemStyle: { borderColor: tipBg.value, borderWidth: 3, borderRadius: 6 },
    label: { show: true, formatter: "{b}\n{d}%", color: axisText.value, fontSize: 11 },
    labelLine: { length: 6, length2: 6 },
    emphasis: { label: { show: true } },
    data: byList.value,
  }],
}));

const byPriority = computed(() => {
  const m: Record<Priority, number> = { High: 0, Medium: 0, Low: 0, None: 0 };
  for (const t of activeTodos()) m[(t.priority || "None") as Priority]++;
  return m;
});
const barOption = computed(() => ({
  grid: { left: 34, right: 16, top: 20, bottom: 24 },
  tooltip: { trigger: "axis", backgroundColor: tipBg.value, textStyle: { color: axisText.value }, borderColor: "transparent" },
  xAxis: { type: "category", data: ["高", "中", "低", "无"], axisLabel: { color: axisText.value }, axisLine: { lineStyle: { color: splitLine.value } } },
  yAxis: { type: "value", axisLabel: { color: axisText.value }, splitLine: { lineStyle: { color: splitLine.value } } },
  series: [{
    type: "bar", barWidth: "46%", itemStyle: { borderRadius: [7, 7, 0, 0] },
    data: [
      { value: byPriority.value.High, itemStyle: { color: priColor.High } },
      { value: byPriority.value.Medium, itemStyle: { color: priColor.Medium } },
      { value: byPriority.value.Low, itemStyle: { color: priColor.Low } },
      { value: byPriority.value.None, itemStyle: { color: "#636b88" } },
    ],
  }],
}));

const trend = computed(() => {
  const days: string[] = [];
  const cnt: number[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(`${d.getMonth() + 1}/${d.getDate()}`);
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000;
    const e = s + 86400;
    cnt.push((store.data?.todos ?? []).filter((t) => t.completed && t.completed_at && t.completed_at >= s && t.completed_at < e).length);
  }
  return { days, cnt };
});
const lineOption = computed(() => ({
  grid: { left: 34, right: 16, top: 20, bottom: 24 },
  tooltip: { trigger: "axis", backgroundColor: tipBg.value, textStyle: { color: axisText.value }, borderColor: "transparent" },
  xAxis: { type: "category", boundaryGap: false, data: trend.value.days, axisLabel: { color: axisText.value, interval: 2 }, axisLine: { lineStyle: { color: splitLine.value } } },
  yAxis: { type: "value", axisLabel: { color: axisText.value }, splitLine: { lineStyle: { color: splitLine.value } } },
  series: [{
    type: "line", smooth: true, symbol: "circle", symbolSize: 6, data: trend.value.cnt,
    lineStyle: { width: 3, color: "#125fd6" },
    itemStyle: { color: "#125fd6" },
    areaStyle: { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "rgba(18,95,214,0.22)" }, { offset: 1, color: "rgba(18,95,214,0.01)" }] } },
  }],
}));
</script>

<template>
  <div class="stats">
    <div class="cards">
      <div v-for="c in statCards" :key="c.k" class="scard" :style="{ '--g': c.g }">
        <div class="sico">{{ c.ic }}</div>
        <div class="sbody">
          <div class="sval">{{ c.v }}</div>
          <div class="sk">{{ c.k }}</div>
        </div>
      </div>
    </div>
    <div class="charts">
      <div class="chart glass-strong"><div class="ct">按清单分布</div><VChart :option="pieOption" autoresize /></div>
      <div class="chart glass-strong"><div class="ct">按优先级</div><VChart :option="barOption" autoresize /></div>
      <div class="chart glass-strong wide"><div class="ct">近 14 日完成趋势</div><VChart :option="lineOption" autoresize /></div>
    </div>
  </div>
</template>

<style scoped>
.stats { display: flex; flex-direction: column; gap: 16px; min-height: 100%; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.scard { position: relative; overflow: hidden; display: flex; align-items: center; gap: 14px; padding: 18px; border-radius: var(--r-card); background: var(--panel); border: 1px solid var(--border); box-shadow: var(--sh-card); animation: fadeUp 0.3s both; }
.scard::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--g); }
.sico { width: 46px; height: 46px; border-radius: 14px; background: var(--g); color: var(--bg); display: grid; place-items: center; font-size: 22px; box-shadow: var(--sh-card); }
.sval { font-size: 26px; font-weight: 800; color: var(--text); line-height: 1; }
.sk { font-size: 12px; color: var(--text-3); margin-top: 4px; }
.charts { display: grid; grid-template-columns: repeat(2, 1fr); grid-auto-rows: minmax(240px, 1fr); gap: 14px; flex: 1; min-height: 0; }
.chart { border-radius: var(--r-card); padding: 14px 16px; display: flex; flex-direction: column; min-height: 0; }
.chart.wide { grid-column: 1 / -1; }
.ct { font-size: 14px; font-weight: 700; color: var(--text); margin-bottom: 4px; }
.chart :deep(div) { flex: 1; min-height: 0; height: auto !important; }
@media (max-width: 720px) { .charts { grid-template-columns: 1fr; } }
</style>