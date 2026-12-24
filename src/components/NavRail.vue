<script setup lang="ts">
import { store, actions, activeRequirements } from "../store";

interface NavItem {
  key: NonNullable<typeof store.activeView>;
  label: string;
  glyph: string;
  show?: () => boolean;
}
const items: NavItem[] = [
  { key: "tasks", label: "任务", glyph: "☑" },
  { key: "calendar", label: "日历", glyph: "▦" },
  { key: "gantt", label: "甘特", glyph: "≡" },
  { key: "pipeline", label: "流水线", glyph: "▤", show: () => !!store.data?.settings?.pipeline_enabled },
  { key: "stats", label: "统计", glyph: "◔" },
  { key: "people", label: "人员", glyph: "◉" },
];
</script>

<template>
  <nav class="rail">
    <div class="logo" :title="'Todo不烦 · Tauri'">✓</div>
    <button
      v-for="it in items"
      :key="it.key"
      class="btn"
      :class="{ active: store.activeView === it.key, hidden: it.show && !it.show() }"
      :title="it.label"
      @click="actions.setView(it.key)"
    >
      <span class="g">{{ it.glyph }}</span><span class="l">{{ it.label }}</span>
    </button>
    <div class="spacer" />
    <button class="btn" title="快捷键 Ctrl+K：命令面板" @click="store.paletteOpen = true">
      <span class="g">⌘</span><span class="l">面板</span>
    </button>
    <button
      class="btn"
      :title="store.data?.settings?.dark ? '切换浅色' : '切换深色'"
      @click="actions.setDark(!store.data?.settings?.dark)"
    >
      <span class="g">{{ store.data?.settings?.dark ? "☀" : "☾" }}</span><span class="l">主题</span>
    </button>
    <button class="btn" :class="{ active: store.activeView === 'settings' }" title="设置" @click="actions.setView('settings')">
      <span class="g">⚙</span><span class="l">设置</span>
    </button>
  </nav>
</template>

<style scoped>
.rail {
  width: 72px;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 0;
  gap: 4px;
  border-right: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.55);
}
.logo {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, #2f8bff, #1e6bff);
  color: #fff;
  font-weight: 800;
  display: grid;
  place-items: center;
  margin-bottom: 10px;
  font-size: 22px;
}
.btn {
  width: 60px;
  padding: 8px 0;
  border: none;
  background: transparent;
  border-radius: 10px;
  cursor: pointer;
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.btn:hover {
  background: var(--chip-bg);
}
.btn.active {
  background: var(--brand);
  color: #fff;
}
.btn.hidden {
  display: none;
}
.g {
  font-size: 18px;
}
.l {
  font-size: 11px;
}
.spacer {
  flex: 1;
}
</style>
