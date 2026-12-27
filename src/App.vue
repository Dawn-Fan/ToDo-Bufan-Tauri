<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch, computed } from "vue";
import { Moon, Sun, Terminal } from "@lucide/vue";
import { store, actions, filterCounts } from "./store";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { isTauri } from "./backend";
import NavRail from "./components/NavRail.vue";
import TitleBar from "./components/TitleBar.vue";
import AppSidebar from "./components/AppSidebar.vue";
import PipelineBoard from "./components/PipelineBoard.vue";
import TaskListView from "./components/TaskListView.vue";
import CalendarView from "./components/CalendarView.vue";
import GanttView from "./components/GanttView.vue";
import StatsView from "./components/StatsView.vue";
import PeopleView from "./components/PeopleView.vue";
import RemindersView from "./components/RemindersView.vue";
import SettingsView from "./components/SettingsView.vue";
import TodoDetailDrawer from "./components/TodoDetailDrawer.vue";
import RequirementDrawer from "./components/RequirementDrawer.vue";
import CommandPalette from "./components/CommandPalette.vue";
import { applyAutostart, registerGlobalHotkey, notifyDigest, localDayKey } from "./system";

const VIEW_META: Record<string, { t: string; s: string }> = {
  tasks: { t: "任务", s: "按清单与智能视图管理你的待办" },
  calendar: { t: "日历", s: "按日期查看安排" },
  gantt: { t: "甘特", s: "时间轴排程，拖动条形改期" },
  pipeline: { t: "流水线", s: "需求看板，拖拽卡片流转阶段" },
  stats: { t: "统计", s: "完成情况与分布总览" },
  people: { t: "人员", s: "成员负载与交接" },
  reminders: { t: "提醒", s: "逾期 / 待验收 / 该催 / 今天 / 近 7 天" },
  settings: { t: "设置", s: "外观、视图、数据与备份" },
};
const meta = computed(() => VIEW_META[store.activeView] ?? { t: "Todo不烦", s: "" });
const fc = computed(() => filterCounts());
const subtitle = computed(() =>
  store.activeView === "tasks"
    ? `${fc.value.all} 项待办 · ${fc.value.overdue} 项逾期`
    : meta.value.s,
);

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    store.paletteOpen = !store.paletteOpen;
  }
}

// 滚动条三档：0 滚动时 / 1 悬停 / 2 常驻（默认）；scroll 不冒泡，用捕获阶段监听所有滚动容器
let scrollHideTimer: number | undefined;
function applyScrollbarMode(m: number | undefined) {
  const root = document.documentElement;
  root.classList.toggle("auto-scroll", m === 0);
  root.classList.toggle("hover-scroll", m === 1);
  root.classList.remove("scrolling");
}
function onAnyScroll() {
  const root = document.documentElement;
  if (!root.classList.contains("auto-scroll")) return;
  root.classList.add("scrolling");
  if (scrollHideTimer) window.clearTimeout(scrollHideTimer);
  scrollHideTimer = window.setTimeout(() => root.classList.remove("scrolling"), 650);
}

// 每日摘要：开启 daily_digest 时，每天首次启动汇总一次并推送系统通知（有需要处理的事项才推送）。
// 去重双保险：核心 AppData.last_digest 落盘（跨设备 / 清缓存仍有效）+ localStorage 按日 key
// （未授权时也只尝试一次，避免反复弹权限请求）。
async function maybeDailyDigest() {
  if (!store.data?.settings?.daily_digest) return;
  const day = localDayKey();
  if (store.data.last_digest === day) return;
  const key = "todo-bufan.digest." + day;
  try {
    if (localStorage.getItem(key) === "1") return;
  } catch {
    /* 存储不可用时仍继续，只是无法跨启动去重 */
  }
  try {
    const d = await actions.fetchDigest();
    if ((d.overdue ?? 0) + (d.awaiting ?? 0) + (d.blocked ?? 0) > 0) {
      const result = await notifyDigest(d);
      if (result === "sent") await actions.markDigest(day);
    }
  } catch {
    /* 通知失败不影响启动 */
  }
  try {
    localStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
}

onMounted(async () => {
  await actions.load();
  document.addEventListener("keydown", onKey);
  window.addEventListener("scroll", onAnyScroll, true);
  applyAutostart(!!store.data?.settings?.autostart);
  registerGlobalHotkey();
  void maybeDailyDigest();
});
onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKey);
  window.removeEventListener("scroll", onAnyScroll, true);
  if (scrollHideTimer) window.clearTimeout(scrollHideTimer);
});

watch(() => store.data?.settings?.autostart, (v) => applyAutostart(!!v));
watch(() => store.data?.settings?.dark, (d) => document.documentElement.classList.toggle("dark", !!d));
watch(() => store.data?.settings?.smooth_mode, (s) => document.documentElement.classList.toggle("smooth", !!s));
watch(() => store.data?.settings?.scrollbar_mode, applyScrollbarMode);
</script>

<template>
  <div class="aura-bg"><i /><i /><i /></div>
  <div class="app">
    <TitleBar />
    <div class="app-row">
    <NavRail />
    <div class="mid">
      <header class="topbar">
        <div class="tb-l">
          <h1 class="tb-title">{{ meta.t }}</h1>
          <span class="tb-sub">{{ subtitle }}</span>
        </div>
        <div class="tb-r">
          <Button variant="outline" size="icon-sm" class="tbtn" title="命令面板 · Ctrl+K" aria-label="命令面板" @click="store.paletteOpen = true">
            <Terminal :size="16" />
          </Button>
          <Button variant="outline" size="icon-sm" class="tbtn" :title="store.data?.settings?.dark ? '切到浅色' : '切到深色'" :aria-label="store.data?.settings?.dark ? '切到浅色' : '切到深色'" @click="actions.setDark(!store.data?.settings?.dark)">
            <Sun v-if="store.data?.settings?.dark" :size="16" />
            <Moon v-else :size="16" />
          </Button>
        </div>
      </header>
      <div class="body">
        <AppSidebar />
        <main class="main">
          <p v-if="store.error" class="err">出错：{{ store.error }}</p>
          <p v-else-if="store.loading" class="loading">正在加载数据…（首次运行会创建默认数据文件）</p>
          <template v-else-if="store.data">
            <TaskListView v-if="store.activeView === 'tasks'" />
            <CalendarView v-else-if="store.activeView === 'calendar'" />
            <GanttView v-else-if="store.activeView === 'gantt'" />
            <PipelineBoard v-else-if="store.activeView === 'pipeline'" />
            <StatsView v-else-if="store.activeView === 'stats'" />
            <PeopleView v-else-if="store.activeView === 'people'" />
            <RemindersView v-else-if="store.activeView === 'reminders'" />
            <SettingsView v-else-if="store.activeView === 'settings'" />
          </template>
        </main>
      </div>
    </div>
    </div>

    <TodoDetailDrawer />
    <RequirementDrawer />
    <CommandPalette />
    <div class="envbadge" :class="{ tauri: isTauri }">{{ isTauri ? "Tauri 原生" : "预览 · mock" }}</div>
  </div>
  <Toaster position="bottom-right" :duration="2400" />
</template>

<style>
.err { color: var(--danger); }
.loading { color: var(--text-3); padding: 40px; }
.envbadge {
  position: fixed; right: 14px; bottom: 12px; z-index: 20;
  font-size: 11px; padding: 4px 10px; border-radius: 20px;
  background: rgba(120, 124, 160, 0.5); color: #fff; opacity: 0.85;
}
.envbadge.tauri { background: var(--success); }

/* 外壳：满高 + 只在主区滚动，杜绝 body 级滚动条导致的横向抖动 */
.app { height: 100vh; height: 100dvh; overflow: hidden; display: flex; flex-direction: column; }
.app-row { flex: 1; display: flex; min-height: 0; min-width: 0; }
.mid { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.topbar {
  height: 54px; flex: none; display: flex; align-items: center; justify-content: space-between;
  padding: 0 20px; background: var(--glass); border-bottom: 1px solid var(--border);
}
.tb-l { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
.tb-title { font-size: 18px; color: var(--text); }
.tb-sub { font-size: 12.5px; color: var(--text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tb-r { display: flex; align-items: center; gap: 8px; }
.tbtn {
  width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--panel); color: var(--text-2); display: grid; place-items: center; transition: all 0.14s;
}
.tbtn:hover { color: var(--brand); border-color: var(--brand); }
.tbtn svg { width: 18px; height: 18px; }
.body { flex: 1; display: flex; min-height: 0; }
.main { flex: 1; overflow: auto; scrollbar-gutter: stable; padding: 16px 20px; min-width: 0; }
</style>