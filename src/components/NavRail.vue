<script setup lang="ts">
import type { Component } from "vue";
import {
  Bell, CalendarDays, ChartColumn, ChartGantt, Check, CheckSquare,
  Columns3, Settings, Users,
} from "@lucide/vue";
import { store, actions, type ViewKey } from "../store";

interface NavItem { key: ViewKey; label: string; icon: Component; show?: () => boolean }
const items: NavItem[] = [
  { key: "tasks", label: "任务", icon: CheckSquare },
  { key: "calendar", label: "日历", icon: CalendarDays },
  { key: "gantt", label: "甘特", icon: ChartGantt },
  { key: "pipeline", label: "流水线", icon: Columns3, show: () => !!store.data?.settings?.pipeline_enabled },
  { key: "stats", label: "统计", icon: ChartColumn },
  { key: "people", label: "人员", icon: Users },
  { key: "reminders", label: "提醒", icon: Bell },
];
</script>

<template>
  <nav class="rail glass">
    <div class="logo" title="Todo不烦"><Check :size="24" :stroke-width="3" /></div>
    <div class="grp">
      <button
        v-for="it in items"
        :key="it.key"
        class="nav"
        :class="{ on: store.activeView === it.key, hid: it.show && !it.show() }"
        :title="it.label"
        @click="actions.setView(it.key)"
      >
        <component :is="it.icon" :size="21" :stroke-width="1.9" />
        <span class="tip">{{ it.label }}</span>
      </button>
    </div>
    <div class="spacer" />
    <button class="nav" :class="{ on: store.activeView === 'settings' }" title="设置" @click="actions.setView('settings')">
      <Settings :size="21" :stroke-width="1.9" />
      <span class="tip">设置</span>
    </button>
  </nav>
</template>

<style scoped>
.rail {
  width: 68px; flex: none; z-index: 2;
  display: flex; flex-direction: column; align-items: center;
  padding: 14px 0 12px; gap: 6px;
  border-right: 1px solid var(--border); border-radius: 0;
}
.logo {
  width: 42px; height: 42px; border-radius: var(--r-ctrl);
  background: var(--brand-solid);
  color: #fff; display: grid; place-items: center; margin-bottom: 12px;
  box-shadow: var(--sh-card);
}
.grp { display: flex; flex-direction: column; gap: 4px; width: 100%; align-items: center; }
.nav {
  position: relative; width: 52px; height: 46px; border: none; background: transparent;
  border-radius: 13px; color: var(--text-3);
  display: grid; place-items: center; transition: color 0.16s, background 0.16s, transform 0.12s;
}
.nav:hover { color: var(--text); background: var(--hover); }
.nav:active { transform: scale(0.94); }
.nav.on { color: var(--brand); background: var(--selected); }
.nav.on::before {
  content: ""; position: absolute; left: -8px; top: 50%; transform: translateY(-50%);
  width: 4px; height: 22px; border-radius: 4px; background: var(--brand);
}
.nav.hid { display: none; }
.tip { display: none; }
.spacer { flex: 1; }
</style>
