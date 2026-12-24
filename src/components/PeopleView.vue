<script setup lang="ts">
import { computed } from "vue";
import { NCard, NProgress } from "naive-ui";
import { store, allOwners } from "../store";

const rows = computed(() => {
  const owners = allOwners();
  return owners.map((o) => {
    const todos = (store.data?.todos ?? []).filter((t) => t.owner === o && !t.deleted_at);
    const reqs = (store.data?.requirements ?? []).filter(
      (r) => r.owner === o && !r.deleted_at,
    );
    const done = todos.filter((t) => t.completed).length;
    return {
      owner: o,
      todos: todos.length,
      reqs: reqs.length,
      done,
      pct: todos.length ? Math.round((done / todos.length) * 100) : 0,
    };
  });
});
const listName = (id: number) => store.data?.lists.find((l) => l.id === id)?.name ?? "";
</script>

<template>
  <div class="grid">
    <NCard v-for="r in rows" :key="r.owner" size="small" :bordered="true" class="pcard">
      <div class="avatar">{{ r.owner.slice(0, 1) }}</div>
      <div class="info">
        <div class="name">{{ r.owner }}</div>
        <div class="sub">{{ r.todos }} 任务 · {{ r.reqs }} 需求</div>
        <NProgress type="line" :percentage="r.pct" :height="6" :show-indicator="false" />
      </div>
    </NCard>
    <p v-if="rows.length === 0" class="empty">暂无指派人员</p>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.pcard {
  cursor: pointer;
}
.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  float: left;
  margin-right: 12px;
}
.name {
  font-weight: 600;
  color: var(--text);
}
.sub {
  font-size: 12px;
  color: var(--text-tertiary);
  margin: 4px 0 8px;
}
</style>
