<script setup lang="ts">
import { computed, ref } from "vue";
import { store, actions, allOwners } from "../store";
import { api, isTauri } from "../backend";

const now = () => Math.floor(Date.now() / 1000);
const rows = computed(() =>
  allOwners().map((o) => {
    const todos = (store.data?.todos ?? []).filter((t) => t.owner === o && !t.deleted_at);
    const reqs = (store.data?.requirements ?? []).filter((r) => r.owner === o && !r.deleted_at);
    const done = todos.filter((t) => t.completed).length;
    const overdue = todos.filter((t) => !t.completed && t.due_at && t.due_at < now()).length;
    const active = todos.length - done;
    const activeList = todos.filter((t) => !t.completed).slice(0, 4);
    return {
      owner: o, todos: todos.length, reqs: reqs.length, done, active, overdue,
      pct: todos.length ? Math.round((done / todos.length) * 100) : 0,
      activeList,
    };
  }).sort((a, b) => b.active - a.active || b.overdue - a.overdue),
);
const totals = computed(() => {
  const r = rows.value;
  return {
    people: r.length,
    active: r.reduce((n, x) => n + x.active, 0),
    overdue: r.reduce((n, x) => n + x.overdue, 0),
    done: r.reduce((n, x) => n + x.done, 0),
  };
});
function focus(o: string) {
  store.query = o; store.filter = "all"; store.showCompleted = true; actions.setView("tasks");
}

const exporting = ref(false);
function buildCsv(): string {
  const head = ["负责人", "进行中", "已完成", "逾期", "负责需求", "任务总数", "完成率%"];
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [head.map(esc).join(",")];
  for (const r of rows.value) {
    lines.push([r.owner, r.active, r.done, r.overdue, r.reqs, r.todos, r.pct].map(esc).join(","));
  }
  return "\uFEFF" + lines.join("\r\n");
}
async function exportCsv() {
  const csv = buildCsv();
  const fname = `人员负载_${new Date().toISOString().slice(0, 10)}.csv`;
  if (isTauri) {
    exporting.value = true;
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({ defaultPath: fname, filters: [{ name: "CSV", extensions: ["csv"] }] });
      if (path) {
        await api.saveTextFile(path, csv);
        msg.value = "已导出：" + path;
      }
    } catch (e) {
      msg.value = "导出失败：" + e;
    } finally {
      exporting.value = false;
    }
  } else {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fname; a.click();
    URL.revokeObjectURL(url);
    msg.value = "已下载 " + fname;
  }
}
const msg = ref("");
</script>

<template>
  <div class="pv">
    <div class="hd">
      <div>
        <h2 class="pg">人员</h2>
        <div class="sum">
          <span><b>{{ totals.people }}</b> 人</span>
          <span><b>{{ totals.active }}</b> 进行中</span>
          <span class="od"><b>{{ totals.overdue }}</b> 逾期</span>
          <span><b>{{ totals.done }}</b> 已完成</span>
        </div>
      </div>
      <button class="btn primary" :disabled="exporting" @click="exportCsv">⬇ 导出 CSV</button>
    </div>
    <p v-if="msg" class="tip">{{ msg }}</p>

    <div class="grid">
      <div v-for="(r, i) in rows" :key="r.owner" class="pcard glass" :style="{ animationDelay: i * 40 + 'ms' }" @click="focus(r.owner)">
        <div class="top">
          <div class="avatar big">{{ r.owner.slice(0, 1) }}</div>
          <div class="ring" :style="{ '--p': r.pct }"><span class="pv">{{ r.pct }}%</span></div>
        </div>
        <div class="name">{{ r.owner }}</div>
        <div class="load"><div class="fill" :style="{ width: Math.min(100, r.active * 18) + '%' }" /></div>
        <div class="stats">
          <span><b>{{ r.active }}</b>进行中</span>
          <span><b>{{ r.done }}</b>已完成</span>
          <span :class="{ od: r.overdue }"><b>{{ r.overdue }}</b>逾期</span>
          <span><b>{{ r.reqs }}</b>需求</span>
        </div>
        <div v-if="r.activeList.length" class="tasks">
          <div v-for="t in r.activeList" :key="t.id" class="tk">
            <span class="tdot" :class="{ od: t.due_at && t.due_at < now() }" />{{ t.title }}
          </div>
          <div v-if="r.active > r.activeList.length" class="more">还有 {{ r.active - r.activeList.length }} 项…</div>
        </div>
        <div v-else class="tasks"><span class="free">当前无进行中任务</span></div>
      </div>
      <div v-if="rows.length === 0" class="empty">暂无指派人员</div>
    </div>
  </div>
</template>

<style scoped>
.pv { min-height: 100%; display: flex; flex-direction: column; }
.hd { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
.pg { font-size: 24px; color: var(--text); }
.sum { display: flex; gap: 16px; margin-top: 8px; font-size: 13px; color: var(--text-3); }
.sum b { font-size: 16px; color: var(--text); font-weight: 800; margin-right: 2px; }
.sum .od, .sum .od b { color: var(--danger); }
.tip { font-size: 12px; color: var(--brand); margin: -6px 0 10px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; flex: 1; align-content: start; }
.pcard { border-radius: var(--r-card); padding: 18px; cursor: pointer; animation: fadeUp 0.3s both; transition: box-shadow 0.16s; }
.pcard:hover { box-shadow: var(--sh-panel); }
.top { display: flex; align-items: center; justify-content: space-between; }
.avatar.big { width: 48px; height: 48px; font-size: 20px; border-radius: 16px; background: linear-gradient(135deg, var(--brand-2), var(--brand)); color: #fff; display: grid; place-items: center; font-weight: 800; box-shadow: var(--sh-card); }
.ring { width: 46px; height: 46px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring .pv { width: 36px; height: 36px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 12px; font-weight: 800; color: var(--text); }
.name { font-size: 17px; font-weight: 700; color: var(--text); margin: 14px 0 8px; }
.load { height: 6px; background: var(--chip); border-radius: 3px; overflow: hidden; margin-bottom: 12px; }
.fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--brand-2)); border-radius: 3px; transition: width 0.4s; }
.stats { display: flex; gap: 12px; font-size: 11px; color: var(--text-3); flex-wrap: wrap; }
.stats b { font-size: 15px; color: var(--text); font-weight: 800; display: block; }
.stats .od, .stats .od b { color: var(--danger); }
.tasks { margin-top: 12px; border-top: 1px solid var(--sep); padding-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.tk { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand); flex: none; }
.tdot.od { background: var(--danger); }
.more { font-size: 11px; color: var(--text-4); padding-left: 13px; }
.free { font-size: 12px; color: var(--text-4); }
.empty { grid-column: 1 / -1; text-align: center; padding: 60px; color: var(--text-3); }
</style>