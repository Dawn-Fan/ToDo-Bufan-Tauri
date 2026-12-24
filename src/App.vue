<script setup lang="ts">
import { onMounted } from "vue";
import { NConfigProvider, NMessageProvider } from "naive-ui";
import { store, actions } from "./store";
import { isTauri } from "./backend";
import AppSidebar from "./components/AppSidebar.vue";
import PipelineBoard from "./components/PipelineBoard.vue";
import TaskListView from "./components/TaskListView.vue";
import RequirementDrawer from "./components/RequirementDrawer.vue";

onMounted(() => actions.load());
</script>

<template>
  <NConfigProvider>
    <NMessageProvider>
      <div class="app">
        <header class="top">
          <span class="brand">Todo不烦 · Tauri</span>
          <div class="tabs">
            <div
              class="tab"
              :class="{ active: store.tab === 'pipeline' }"
              @click="actions.setTab('pipeline')"
            >
              流水线看板
            </div>
            <div
              class="tab"
              :class="{ active: store.tab === 'tasks' }"
              @click="actions.setTab('tasks')"
            >
              任务
            </div>
          </div>
          <span class="badge" :class="{ real: isTauri }">
            {{ isTauri ? "Tauri 后端" : "浏览器预览 (mock)" }}
          </span>
        </header>

        <div class="body">
          <AppSidebar />
          <main class="main">
            <p v-if="store.error" class="err">出错：{{ store.error }}</p>
            <p v-else-if="store.loading" class="muted">加载中…（首次运行创建默认数据）</p>
            <template v-else-if="store.data">
              <PipelineBoard v-if="store.tab === 'pipeline'" />
              <TaskListView v-else :data="store.data" />
            </template>
          </main>
        </div>

        <RequirementDrawer />
      </div>
    </NMessageProvider>
  </NConfigProvider>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
.top {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.65);
}
.brand {
  font-weight: 700;
  color: var(--brand);
}
.tabs {
  display: flex;
  gap: 6px;
}
.tab {
  padding: 6px 14px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: var(--text-secondary);
}
.tab.active {
  background: var(--brand);
  color: #fff;
}
.badge {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-tertiary);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 2px 10px;
}
.badge.real {
  color: #1fa97a;
  border-color: #b6e6d3;
}
.body {
  display: flex;
  flex: 1;
  min-height: 0;
}
.main {
  flex: 1;
  min-width: 0;
  padding: 16px;
  overflow: auto;
}
.err {
  color: #e4573d;
}
.muted {
  color: var(--text-tertiary);
}
</style>
