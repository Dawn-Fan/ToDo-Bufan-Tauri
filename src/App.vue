<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from "vue";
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

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    store.paletteOpen = !store.paletteOpen;
  }
}

onMounted(async () => {
  await actions.load();
  // 依据默认视图设置初始化
  const map: Record<number, typeof store.activeView> = {
    0: "tasks",
    1: "calendar",
    2: "gantt",
    3: "pipeline",
    4: "stats",
    5: "people",
  };
  if (store.data?.settings?.default_view != null) {
    const v = map[store.data.settings.default_view];
    if (v) store.activeView = v;
  }
  document.addEventListener("keydown", onKey);
  // 系统集成（仅 Tauri 生效，浏览器下静默）
  applyAutostart(!!store.data?.settings?.autostart);
  registerGlobalHotkey();
});
onBeforeUnmount(() => document.removeEventListener("keydown", onKey));

// 自动启动开关变化时同步
watch(
  () => store.data?.settings?.autostart,
  (v) => applyAutostart(!!v),
);

watch(
  () => store.data?.settings?.dark,
  (d) => document.documentElement.classList.toggle("dark", !!d),
);
</script>

<template>
  <div class="app">
    <NavRail />
    <div class="mid">
      <AppSidebar />
      <main class="main">
        <p v-if="store.error" class="err">出错：{{ store.error }}</p>
        <p v-else-if="store.loading">加载中…（首次运行会创建默认数据文件）</p>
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
    <div class="envbadge" :class="{ tauri: isTauri }">{{ isTauri ? "Tauri" : "预览 · mock" }}</div>
  </div>
</template>

<style>
.err {
  color: #e4573d;
}
.mid {
  flex: 1;
  display: flex;
  min-width: 0;
}
.envbadge {
  position: fixed;
  right: 12px;
  bottom: 10px;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 8px;
  background: #6b7688;
  color: #fff;
  opacity: 0.8;
}
.envbadge.tauri {
  background: #1fa97a;
}
</style>
