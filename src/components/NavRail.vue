<script setup lang="ts">
import { store, actions, type ViewKey } from "../store";

const ic = (d: string) => d;
const ICONS: Record<string, string> = {
  tasks: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z',
  gantt: 'M4 6h10M4 12h14M4 18h7M2 3v18',
  pipeline: 'M4 4h4v12H4zM12 4h4v7h-4zM20 4h0M10 4v16M18 4v16',
  stats: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  people: 'M17 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9.5 7a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  palette: 'M18 3a3 3 0 00-3 3v1H6a3 3 0 000 6h12a3 3 0 010 6H7a3 3 0 01-3-3V6',
  theme: 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z',
};
interface NavItem { key: ViewKey; label: string; icon: string; show?: () => boolean }
const items: NavItem[] = [
  { key: "tasks", label: "任务", icon: ICONS.tasks },
  { key: "calendar", label: "日历", icon: ICONS.calendar },
  { key: "gantt", label: "甘特", icon: ICONS.gantt },
  { key: "pipeline", label: "流水线", icon: ICONS.pipeline, show: () => !!store.data?.settings?.pipeline_enabled },
  { key: "stats", label: "统计", icon: ICONS.stats },
  { key: "people", label: "人员", icon: ICONS.people },
  { key: "reminders", label: "提醒", icon: ICONS.bell },
];
</script>

<template>
  <nav class="rail glass">
    <div class="logo" title="Todo不烦">✓</div>
    <div class="grp">
      <button
        v-for="it in items"
        :key="it.key"
        class="nav"
        :class="{ on: store.activeView === it.key, hid: it.show && !it.show() }"
        :title="it.label"
        @click="actions.setView(it.key)"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path :d="ic(it.icon)" />
        </svg>
        <span class="tip">{{ it.label }}</span>
      </button>
    </div>
    <div class="spacer" />
    <button class="nav" :class="{ on: store.activeView === 'settings' }" title="设置" @click="actions.setView('settings')">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path :d="ic(ICONS.settings)" /></svg>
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
  width: 42px; height: 42px; border-radius: 13px;
  background: linear-gradient(135deg, #2f8bff, #6b78ff);
  color: #fff; font-weight: 800; font-size: 22px;
  display: grid; place-items: center; margin-bottom: 12px;
  box-shadow: 0 8px 18px -6px rgba(47, 139, 255, 0.7);
}
.grp { display: flex; flex-direction: column; gap: 4px; width: 100%; align-items: center; }
.nav {
  position: relative; width: 52px; height: 46px; border: none; background: transparent;
  border-radius: 13px; color: var(--text-3);
  display: grid; place-items: center; transition: color 0.16s, background 0.16s, transform 0.12s;
}
.nav svg { width: 22px; height: 22px; }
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