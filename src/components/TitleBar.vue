<script setup lang="ts">
// macOS 风格统一工具栏：左侧红绿灯窗口按钮 + 居中「Todo不烦」+ 右侧命令面板/主题切换；整条可拖拽。
import { ref, onMounted, onBeforeUnmount } from "vue";
import { Terminal, Sun, Moon } from "@lucide/vue";
import { store, actions } from "../store";

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as unknown as object);
const maximized = ref(false);
let appWindow: import("@tauri-apps/api/window").Window | null = null;
let unlisten: (() => void) | null = null;

async function refresh() { if (appWindow) { try { maximized.value = await appWindow.isMaximized(); } catch { /* ignore */ } } }
async function minimize() { try { await appWindow?.minimize(); } catch { /* ignore */ } }
async function toggleMax() { try { if (appWindow) { await appWindow.toggleMaximize(); await refresh(); } } catch { /* ignore */ } }
async function close() { try { await appWindow?.close(); } catch { /* ignore */ } }

onMounted(async () => {
  if (!isTauri) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    appWindow = getCurrentWindow();
    await refresh();
    unlisten = await appWindow.onResized(() => refresh());
  } catch { /* non-tauri */ }
});
onBeforeUnmount(() => { try { unlisten?.(); } catch { /* ignore */ } });
</script>

<template>
  <div class="titlebar" data-tauri-drag-region @dblclick="toggleMax">
    <div class="lights" data-tauri-not-drag>
      <button class="light close" title="关闭" aria-label="关闭" @click.stop="close"><svg v-if="isTauri" viewBox="0 0 12 12" class="gl"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" /></svg></button>
      <button class="light min" title="最小化" aria-label="最小化" @click.stop="minimize"><svg v-if="isTauri" viewBox="0 0 12 12" class="gl"><path d="M3 6.5h6" /></svg></button>
      <button class="light max" :title="maximized ? '缩放' : '最大化'" :aria-label="maximized ? '缩放' : '最大化'" @click.stop="toggleMax"><svg v-if="isTauri" viewBox="0 0 12 12" class="gl"><path d="M4 8V4h4M8 4v4H4" /></svg></button>
    </div>
    <span class="tb-brand" data-tauri-drag-region>Todo不烦</span>
    <div class="tb-actions" data-tauri-not-drag>
      <button class="tb-btn" title="命令面板 · Ctrl+K" aria-label="命令面板" @click.stop="store.paletteOpen = true"><Terminal :size="16" /></button>
      <button class="tb-btn" :title="store.data?.settings?.dark ? '切到浅色' : '切到深色'" :aria-label="store.data?.settings?.dark ? '切到浅色' : '切到深色'" @click.stop="actions.setDark(!store.data?.settings?.dark)">
        <Sun v-if="store.data?.settings?.dark" :size="16" />
        <Moon v-else :size="16" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.titlebar {
  height: 46px; flex: none; display: flex; align-items: center; padding: 0 12px;
  background: var(--toolbar); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 1px solid var(--border); position: relative; user-select: none; -webkit-user-select: none;
}
.lights { display: flex; gap: 8px; align-items: center; }
.light { width: 13px; height: 13px; border-radius: 50%; border: none; padding: 0; display: grid; place-items: center; cursor: pointer; }
.light.close { background: #ff5f57; } .light.min { background: #febc2e; } .light.max { background: #28c840; }
.light:not(:hover) .gl { opacity: 0; }
.gl { width: 8px; height: 8px; stroke: rgba(0,0,0,.55); stroke-width: 1.2; fill: none; stroke-linecap: round; stroke-linejoin: round; }
.tb-brand { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); font-size: 13px; font-weight: 600; color: var(--label-2); letter-spacing: .3px; }
.tb-actions { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.tb-btn { width: 30px; height: 30px; border-radius: 8px; border: none; background: transparent; color: var(--text-2); display: grid; place-items: center; cursor: pointer; transition: background .14s var(--ease-out); }
.tb-btn:hover { background: var(--fill-2); color: var(--text); }
</style>
