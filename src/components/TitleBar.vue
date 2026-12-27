<script setup lang="ts">
// 自定义无边框标题栏：隐藏系统标题栏后，居中显示「Todo不烦」，右侧自绘最小化/最大化/关闭，整条可拖拽。
import { ref, onMounted, onBeforeUnmount } from "vue";
import { Minus, Square, X, Copy } from "@lucide/vue";

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as unknown as object);
const maximized = ref(false);

let appWindow: import("@tauri-apps/api/window").Window | null = null;
let unlisten: (() => void) | null = null;

async function refresh() {
  if (appWindow) {
    try { maximized.value = await appWindow.isMaximized(); } catch { /* ignore */ }
  }
}
async function minimize() { try { await appWindow?.minimize(); } catch { /* ignore */ } }
async function toggleMax() { try { if (appWindow) { await appWindow.toggleMaximize(); await refresh(); } } catch { /* ignore */ } }
async function close() { try { await appWindow?.close(); } catch { /* ignore */ } }

onMounted(async () => {
  if (!isTauri) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    appWindow = getCurrentWindow();
    await refresh();
    unlisten = await appWindow.onResized(() => { refresh(); });
  } catch { /* non-tauri or API unavailable */ }
});
onBeforeUnmount(() => { try { unlisten?.(); } catch { /* ignore */ } });
</script>

<template>
  <div class="titlebar" data-tauri-drag-region @dblclick="toggleMax">
    <span class="tb-brand" data-tauri-drag-region>Todo不烦</span>
    <div class="tb-win">
      <button class="wb" title="最小化" aria-label="最小化" @click.stop="minimize"><Minus :size="16" /></button>
      <button class="wb" :title="maximized ? '还原' : '最大化'" :aria-label="maximized ? '还原' : '最大化'" @click.stop="toggleMax">
        <Copy v-if="maximized" :size="13" />
        <Square v-else :size="12" />
      </button>
      <button class="wb close" title="关闭" aria-label="关闭" @click.stop="close"><X :size="16" /></button>
    </div>
  </div>
</template>

<style scoped>
.titlebar {
  height: 34px; flex: none; display: flex; align-items: center; justify-content: center;
  background: var(--glass); border-bottom: 1px solid var(--border);
  position: relative; user-select: none; -webkit-user-select: none;
}
.tb-brand { font-size: 13px; font-weight: 600; color: var(--text-2); letter-spacing: .5px; }
.tb-win { position: absolute; right: 0; top: 0; bottom: 0; display: flex; }
.wb {
  width: 44px; height: 100%; display: grid; place-items: center; border: none;
  background: transparent; color: var(--text-2); cursor: pointer; transition: background .12s, color .12s;
}
.wb:hover { background: var(--hover); }
.wb.close:hover { background: #e81123; color: #fff; }
</style>
