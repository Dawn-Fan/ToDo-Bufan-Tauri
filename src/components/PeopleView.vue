<script setup lang="ts">
import { computed } from "vue";
import { store, actions, allOwners } from "../store";

const now = () => Math.floor(Date.now() / 1000);
const rows = computed(() =>
  allOwners().map((o) => {
    const todos = (store.data?.todos ?? []).filter((t) => t.owner === o && !t.deleted_at);
    const reqs = (store.data?.requirements ?? []).filter((r) => r.owner === o && !r.deleted_at);
    const done = todos.filter((t) => t.completed).length;
    const overdue = todos.filter((t) => !t.completed && t.due_at && t.due_at < now()).length;
    const active = todos.length - done;
    return {
      owner: o,
      todos: todos.length,
      reqs: reqs.length,
      done,
      active,
      overdue,
      pct: todos.length ? Math.round((done / todos.length) * 100) : 0,
    };
  }).sort((a, b) => b.active - a.active),
);
function focus(o: string) {
  store.query = o;
  store.filter = "all";
  store.showCompleted = true;
  actions.setView("tasks");
}
</script>

<template>
  <div class="pv">
    <h2 class="pg">人员</h2>
    <div class="grid">
      <div v-for="(r, i) in rows" :key="r.owner" class="pcard glass" :style="{ animationDelay: i * 40 + 'ms' }" @click="focus(r.owner)">
        <div class="top">
          <div class="avatar big">{{ r.owner.slice(0, 1) }}</div>
          <div class="ring" :style="{ '--p': r.pct }">
            <span class="pv">{{ r.pct }}%</span>
          </div>
        </div>
        <div class="name">{{ r.owner }}</div>
        <div class="load"><div class="fill" :style="{ width: Math.min(100, r.active * 20) + '%' }" /></div>
        <div class="stats">
          <span><b>{{ r.active }}</b> 进行中</span>
          <span><b>{{ r.done }}</b> 已完成</span>
          <span :class="{ od: r.overdue }"><b>{{ r.overdue }}</b> 逾期</span>
        </div>
        <div class="foot">负责 {{ r.reqs }} 需求 · 共 {{ r.todos }} 任务</div>
      </div>
      <div v-if="rows.length === 0" class="empty">暂无指派人员</div>
    </div>
  </div>
</template>

<style scoped>
.pv { min-height: 100%; display: flex; flex-direction: column; }
.pg { font-size: 24px; color: var(--text); margin-bottom: 16px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 14px; flex: 1; align-content: center; }
.pcard { border-radius: var(--r-card); padding: 18px; cursor: pointer; animation: fadeUp 0.3s both; transition: transform 0.16s, box-shadow 0.16s; }
.pcard:hover { transform: translateY(-3px); box-shadow: var(--sh-panel); }
.top { display: flex; align-items: center; justify-content: space-between; }
.avatar.big { width: 48px; height: 48px; font-size: 20px; border-radius: 16px; background: linear-gradient(135deg, var(--brand-2), var(--brand)); color: #fff; display: grid; place-items: center; font-weight: 800; box-shadow: var(--sh-card); }
.ring { width: 46px; height: 46px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring .pv { width: 36px; height: 36px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 12px; font-weight: 800; color: var(--text); }
.name { font-size: 17px; font-weight: 700; color: var(--text); margin: 14px 0 8px; }
.load { height: 6px; background: var(--chip); border-radius: 3px; overflow: hidden; margin-bottom: 12px; }
.fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--brand-2)); border-radius: 3px; transition: width 0.4s; }
.stats { display: flex; gap: 14px; font-size: 12px; color: var(--text-3); }
.stats b { font-size: 16px; color: var(--text); font-weight: 800; display: block; }
.stats .od, .stats .od b { color: var(--danger); }
.foot { margin-top: 10px; font-size: 11px; color: var(--text-4); }
.empty { grid-column: 1 / -1; text-align: center; padding: 60px; color: var(--text-3); }
</style>