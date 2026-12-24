<script setup lang="ts">
import { store, actions } from "../store";

const hex = (n: number) => "#" + (n >>> 0).toString(16).padStart(6, "0");
const lists = () => store.data?.lists ?? [];
const reqCount = (id: number) =>
  (store.data?.requirements ?? []).filter((r) => r.list_id === id && !r.deleted_at).length;
</script>

<template>
  <aside class="side">
    <div class="grp">视图</div>
    <div
      class="item"
      :class="{ active: store.activeList === null }"
      @click="actions.setList(null)"
    >
      <span class="dot" style="background: #1e7bff" /> 全部需求
    </div>
    <div class="grp">清单</div>
    <div
      v-for="l in lists()"
      :key="l.id"
      class="item"
      :class="{ active: store.activeList === l.id }"
      @click="actions.setList(l.id)"
    >
      <span class="dot" :style="{ background: hex(l.color) }" />
      <span class="nm">{{ l.name }}</span>
      <span class="c">{{ reqCount(l.id) }}</span>
    </div>
  </aside>
</template>

<style scoped>
.side {
  width: 180px;
  flex: none;
  padding: 12px 8px;
  border-right: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.5);
  overflow-y: auto;
}
.grp {
  font-size: 11px;
  color: var(--text-tertiary);
  margin: 10px 8px 4px;
}
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-secondary);
}
.item:hover {
  background: #eef2fa;
}
.item.active {
  background: var(--brand);
  color: #fff;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
}
.nm {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c {
  font-size: 11px;
  opacity: 0.7;
}
</style>
