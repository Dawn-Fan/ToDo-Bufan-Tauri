<script setup lang="ts">
import { computed } from "vue";
import { NCalendar } from "naive-ui";
import { store, visibleTodos } from "../store";

const pad = (n: number) => String(n).padStart(2, "0");
const byDay = computed(() => {
  const m = new Map<string, number>();
  for (const t of visibleTodos()) {
    if (t.due_at) {
      const d = new Date(t.due_at * 1000);
      const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
  }
  return m;
});
</script>

<template>
  <NCalendar>
    <template #date-cell="{ data }">
      <div class="cell">
        <span class="d">{{ Number(String(data.day).split("-")[2]) }}</span>
        <span v-if="byDay.get(data.day)" class="cnt">{{ byDay.get(data.day) }}</span>
      </div>
    </template>
  </NCalendar>
</template>

<style scoped>
.cell {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 100%;
}
.cnt {
  background: var(--brand);
  color: #fff;
  border-radius: 10px;
  padding: 0 6px;
  font-size: 11px;
}
</style>
