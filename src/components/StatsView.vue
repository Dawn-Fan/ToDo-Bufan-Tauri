<script setup lang="ts">
import { computed } from "vue";
import VChart from "vue-echarts";
import { use } from "echarts/core";
import { BarChart, PieChart, LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { NGrid, NGridItem, NStatistic, NCard } from "naive-ui";
import { store, activeTodos } from "../store";
import type { Priority } from "../types";

use([BarChart, PieChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const listColor = (id: number) => {
  const l = store.data?.lists.find((x) => x.id === id);
  return l ? "#" + (l.color >>> 0).toString(16).padStart(6, "0") : "#1e7bff";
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
    return (
      d.getFullYear() === n.getFullYear() &&
      d.getMonth() === n.getMonth() &&
      d.getDate() === n.getDate()
    );
  }).length;
  return { total: t.length, done, overdue, today };
});

const byList = computed(() => {
  const m = new Map<number, number>();
  for (const t of activeTodos()) m.set(t.list_id, (m.get(t.list_id) ?? 0) + 1);
  return [...m.entries()].map(([id, value]) => ({
    name: store.data?.lists.find((l) => l.id === id)?.name ?? "?",
    value,
    itemStyle: { color: listColor(id) },
  }));
});

const byPriority = computed(() => {
  const m: Record<Priority, number> = { High: 0, Medium: 0, Low: 0, None: 0 };
  for (const t of activeTodos()) m[(t.priority || "None") as Priority]++;
  return m;
});

const trend = computed(() => {
  const days: string[] = [];
  const cnt: number[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getMonth() + 1}/${d.getDate()}`;
    days.push(key);
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000;
    const e = s + 86400;
    cnt.push(
      (store.data?.todos ?? []).filter(
        (t) => t.completed && t.completed_at && t.completed_at >= s && t.completed_at < e,
      ).length,
    );
  }
  return { days, cnt };
});
</script>

<template>
  <div>
    <NGrid cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
      <NGridItem span="4 m:1"><NCard size="small"><NStatistic label="总任务" :value="counts.total" /></NCard></NGridItem>
      <NGridItem span="4 m:1"><NCard size="small"><NStatistic label="已完成" :value="counts.done" /></NCard></NGridItem>
      <NGridItem span="4 m:1"><NCard size="small"><NStatistic label="逾期" :value="counts.overdue" /></NCard></NGridItem>
      <NGridItem span="4 m:1"><NCard size="small"><NStatistic label="今日到期" :value="counts.today" /></NCard></NGridItem>
    </NGrid>
    <div class="charts">
      <NCard title="按清单分布" size="small"><VChart :option="{ series: [{ type: 'pie', data: byList }] }" autoresize /></NCard>
      <NCard title="按优先级" size="small">
        <VChart
          :option="{
            xAxis: { type: 'category', data: ['高', '中', '低', '无'] },
            yAxis: { type: 'value' },
            series: [
              {
                type: 'bar',
                data: [
                  { value: byPriority.High, itemStyle: { color: '#e4573d' } },
                  { value: byPriority.Medium, itemStyle: { color: '#e0942f' } },
                  { value: byPriority.Low, itemStyle: { color: '#2e86de' } },
                  { value: byPriority.None, itemStyle: { color: '#8a91a2' } },
                ],
              },
            ],
            tooltip: {},
          }"
          autoresize
        />
      </NCard>
      <NCard title="近 14 日完成趋势" size="small">
        <VChart
          :option="{
            xAxis: { type: 'category', data: trend.days },
            yAxis: { type: 'value' },
            series: [{ type: 'line', data: trend.cnt, smooth: true }],
            tooltip: {},
          }"
          autoresize
        />
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.charts :deep(.n-card__content) {
  height: 240px;
}
</style>
