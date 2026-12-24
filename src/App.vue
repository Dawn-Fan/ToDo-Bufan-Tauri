<script setup lang="ts">
import { onMounted, ref } from "vue";
import * as api from "./tauri-api";
import type { AppData } from "./types";
import TaskList from "./components/TaskList.vue";
import PipelineBoard from "./components/PipelineBoard.vue";

const data = ref<AppData | null>(null);
const tab = ref<"tasks" | "pipeline">("pipeline");
const loading = ref(true);
const error = ref<string | null>(null);

// 命令返回最新 AppData，用它整体刷新。
async function refresh(promise: Promise<AppData>) {
  try {
    data.value = await promise;
  } catch (e) {
    error.value = String(e);
  }
}

onMounted(async () => {
  await refresh(api.getData());
  loading.value = false;
});
</script>

<template>
  <header class="tabs">
    <span class="brand">Todo不烦 · Tauri MVP</span>
    <div class="tab" :class="{ active: tab === 'pipeline' }" @click="tab = 'pipeline'">
      流水线看板
    </div>
    <div class="tab" :class="{ active: tab === 'tasks' }" @click="tab = 'tasks'">任务</div>
  </header>

  <main>
    <p v-if="error" class="err">出错了：{{ error }}</p>
    <p v-else-if="loading">加载中…（首次运行会创建默认数据文件）</p>
    <template v-else-if="data">
      <PipelineBoard v-if="tab === 'pipeline'" :data="data" :refresh="refresh" />
      <TaskList v-else :data="data" :refresh="refresh" />
    </template>
  </main>
</template>

<style>
.err {
  color: #e4573d;
}
</style>
