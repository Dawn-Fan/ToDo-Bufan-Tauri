<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch, computed } from "vue";
import { NConfigProvider, darkTheme } from "naive-ui";
import { store, actions } from "./store";
import { isTauri } from "./backend";
import NavRail from "./components/NavRail.vue";
import AppSidebar from "./components/AppSidebar.vue";
import PipelineBoard from "./components/PipelineBoard.vue";
import TaskListView from "./components/TaskListView.vue";
import CalendarView from "./components/CalendarView.vue";
import GanttView from "./components/GanttView.vue";
import StatsView from "./components/StatsView.vue";
import PeopleView from "./components/PeopleView.vue";
import SettingsView from "./components/SettingsView.vue";
import TodoDetailDrawer from "./components/TodoDetailDrawer.vue";
import RequirementDrawer from "./components/RequirementDrawer.vue";
import CommandPalette from "./components/CommandPalette.vue";
import { applyAutostart, registerGlobalHotkey } from "./system";

const naiveTheme = computed(() => (store.data?.settings?.dark ? darkTheme : null));
const themeOverrides = {
  common: {
    primaryColor: "#1e7bff",
    primaryColorHover: "#0f6ae8",
    primaryColorPressed: "#0f6ae8",
    borderRadius: "12px",
    fontFamily: '"Microsoft YaHei UI", system-ui, sans-serif',
  },
};

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    store.paletteOpen = !store.paletteOpen;
  }
}

onMounted(async () => {
  await actions.load();
  document.addEventListener("keydown", onKey);
  applyAutostart(!!store.data?.settings?.autostart);
  registerGlobalHotkey();
});
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));

watch(
  () => store.data?.settings?.autostart,
  (v) => applyAutostart(!!v),
);
watch(
  () => store.data?.settings?.dark,
  (d) => document.documentElement.classList.toggle("dark", !!d),
);
watch(
  () => store.data?.settings?.smooth_mode,
  (s) => document.documentElement.classList.toggle("smooth", !!s),
);
watch(
  () => store.data?.settings?.scrollbar_mode,
  (m) => document.documentElement.classList.toggle("thin-scroll", m === 1),
);
</script>

<template>
  <NConfigProvider :theme="naiveTheme" :theme-overrides="themeOverrides">
    <div class="aura-bg"><i /><i /><i /></div>
    <div class="app">
      <NavRail />
      <div class="mid">
        <AppSidebar />
        <main class="main" :style="{ zoom: store.zoom / 100 }">
          <p v-if="store.error" class="err">出错：{{ store.error }}</p>
          <p v-else-if="store.loading" class="loading">正在加载数据…（首次运行会创建默认数据文件）</p>
          <template v-else-if="store.data">
            <TaskListView v-if="store.activeView === 'tasks'" />
            <CalendarView v-else-if="store.activeView === 'calendar'" />
            <GanttView v-else-if="store.activeView === 'gantt'" />
            <PipelineBoard v-else-if="store.activeView === 'pipeline'" />
            <StatsView v-else-if="store.activeView === 'stats'" />
            <PeopleView v-else-if="store.activeView === 'people'" />
            <SettingsView v-else-if="store.activeView === 'settings'" />
          </template>
        </main>
      </div>

      <TodoDetailDrawer />
      <RequirementDrawer />
      <CommandPalette />
      <div class="envbadge" :class="{ tauri: isTauri }">{{ isTauri ? "Tauri 原生" : "预览 · mock" }}</div>
    </div>
  </NConfigProvider>
</template>

<style>
.err { color: var(--danger); }
.loading { color: var(--text-3); padding: 40px; }
.envbadge {
  position: fixed; right: 12px; bottom: 10px; z-index: 20;
  font-size: 11px; padding: 4px 10px; border-radius: 20px;
  background: rgba(120, 124, 160, 0.5); color: #fff;
  backdrop-filter: blur(8px); opacity: 0.85;
}
.envbadge.tauri { background: var(--success); }
</style>