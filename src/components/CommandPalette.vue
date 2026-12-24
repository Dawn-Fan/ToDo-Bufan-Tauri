<script setup lang="ts">
import { computed, ref } from "vue";
import { NModal, NInput, NButton } from "naive-ui";
import { store, actions, allLists, activeRequirements } from "../store";
import { api } from "../backend";

const open = computed({
  get: () => store.paletteOpen,
  set: (v: boolean) => (store.paletteOpen = v),
});

const q = ref("");
const listInput = ref("");

interface Act { label: string; run: () => void; hint?: string }
const acts = computed<Act[]>(() => {
  const kw = q.value.trim();
  const a: Act[] = [];
  a.push({ label: "＋ 新任务" + (kw ? `「${kw}」` : ""), run: () => kw && actions.addTodo(kw, store.activeList ?? 1), hint: "Enter" });
  a.push({ label: "＋ 新需求" + (kw ? `「${kw}」` : ""), run: () => kw && actions.createRequirement(kw, store.activeList ?? 1) });
  a.push({ label: "＋ 新清单" + (kw ? `「${kw}」` : ""), run: () => kw && actions.addList(kw, 0x1e7bff) });
  a.push({ label: "切换主题（深/浅）", run: () => actions.setDark(!store.data?.settings?.dark) });
  a.push({ label: "视图 · 任务", run: () => actions.setView("tasks") });
  a.push({ label: "视图 · 日历", run: () => actions.setView("calendar") });
  a.push({ label: "视图 · 甘特", run: () => actions.setView("gantt") });
  a.push({ label: "视图 · 流水线", run: () => actions.setView("pipeline") });
  a.push({ label: "视图 · 统计", run: () => actions.setView("stats") });
  a.push({ label: "视图 · 人员", run: () => actions.setView("people") });
  a.push({ label: "视图 · 设置", run: () => actions.setView("settings") });
  const filter = q.value.trim();
  return filter ? a.filter((x) => x.label.includes(filter)) : a;
});
function fire(i: number) {
  acts.value[i]?.run();
  q.value = "";
  open.value = false;
}
</script>

<template>
  <NModal :show="open" @update:show="(v) => (open = v)" :auto-focus="true">
    <div class="panel">
      <input
        class="q"
        v-model="q"
        placeholder="输入命令 / 关键字，回车执行第一项"
        @keyup.enter="fire(0)"
        @keyup.esc="open = false"
      />
      <div class="list">
        <div
          v-for="(a, i) in acts"
          :key="i"
          class="row"
          @click="fire(i)"
        >
          <span>{{ a.label }}</span>
          <span v-if="a.hint" class="hint">{{ a.hint }}</span>
        </div>
      </div>
      <div class="tip">
        Esc 关闭 · 点击任一项执行 · 顶栏 ⌘ 按钮或 Ctrl+K 打开
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.panel {
  width: 520px;
  background: var(--panel-bg);
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.22);
  margin: 15vh auto 0;
}
.q {
  width: 100%;
  padding: 10px;
  font-size: 15px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--chip-bg);
  color: var(--text);
  outline: none;
}
.list {
  margin-top: 8px;
  max-height: 340px;
  overflow-y: auto;
}
.row {
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  display: flex;
  justify-content: space-between;
  color: var(--text);
}
.row:hover {
  background: var(--brand);
  color: #fff;
}
.hint {
  opacity: 0.6;
  font-size: 11px;
}
.tip {
  font-size: 11px;
  color: var(--text-tertiary);
  padding: 8px 4px 0;
  border-top: 1px solid var(--border);
  margin-top: 8px;
}
</style>
