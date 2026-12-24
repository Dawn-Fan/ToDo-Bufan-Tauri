<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { store, actions, allOwners } from "../store";
import { api, isTauri } from "../backend";
import type { Person, PersonField } from "../types";

const now = () => Math.floor(Date.now() / 1000);
const fields = computed<PersonField[]>(() => (store.data?.person_fields as PersonField[]) ?? []);
const persons = computed<Person[]>(() => (store.data?.persons as Person[]) ?? []);

// 每个成员的负载统计
const rows = computed(() =>
  persons.value.map((p) => {
    const todos = (store.data?.todos ?? []).filter((t) => t.owner === p.name && !t.deleted_at);
    const reqs = (store.data?.requirements ?? []).filter((r) => r.owner === p.name && !r.deleted_at);
    const done = todos.filter((t) => t.completed).length;
    const overdue = todos.filter((t) => !t.completed && t.due_at && t.due_at < now()).length;
    const active = todos.length - done;
    const activeList = todos.filter((t) => !t.completed).slice(0, 4);
    return {
      p, todos: todos.length, reqs: reqs.length, done, active, overdue,
      pct: todos.length ? Math.round((done / todos.length) * 100) : 0, activeList,
    };
  }).sort((a, b) => b.active - a.active || b.overdue - a.overdue),
);
const totals = computed(() => ({
  people: rows.value.length,
  active: rows.value.reduce((n, x) => n + x.active, 0),
  overdue: rows.value.reduce((n, x) => n + x.overdue, 0),
  done: rows.value.reduce((n, x) => n + x.done, 0),
}));
function focus(name: string) { store.query = name; store.filter = "all"; store.showCompleted = true; actions.setView("tasks"); }

const adding = ref(false);
const newName = ref("");
function createPerson() { const v = newName.value.trim(); if (v) actions.addPerson(v); newName.value = ""; adding.value = false; }
const editingId = ref<number | null>(null);
const editName = ref("");
function startRename(id: number, name: string) { editingId.value = id; editName.value = name; }
function commitRename(id: number) { const v = editName.value.trim(); if (v) actions.renamePerson(id, v); editingId.value = null; }
const confirmDel = ref<number | null>(null);

const msg = ref("");
async function exportCsv() {
  const csv = await api.exportPeopleCsv();
  const fname = `花名册_${new Date().toISOString().slice(0, 10)}.csv`;
  if (isTauri) {
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({ defaultPath: fname, filters: [{ name: "CSV", extensions: ["csv"] }] });
      if (path) { await api.saveTextFile(path, csv); msg.value = "已导出：" + path; }
    } catch (e) { msg.value = "导出失败：" + e; }
  } else {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = fname; a.click(); URL.revokeObjectURL(url);
    msg.value = "已下载 " + fname;
  }
}
onMounted(() => { if (!persons.value.length && allOwners().length) allOwners().forEach((o) => actions.addPerson(o)); });
</script>

<template>
  <div class="pv">
    <div class="hd">
      <div class="sum">
        <span><b>{{ totals.people }}</b> 人</span>
        <span><b>{{ totals.active }}</b> 进行中</span>
        <span class="od"><b>{{ totals.overdue }}</b> 逾期</span>
        <span><b>{{ totals.done }}</b> 已完成</span>
      </div>
      <div class="hact">
        <button class="btn sm" @click="adding = !adding">＋ 成员</button>
        <button class="btn primary sm" @click="exportCsv">⬇ 导出 CSV</button>
      </div>
    </div>
    <div v-if="adding" class="addbox">
      <input v-model="newName" class="field smf" placeholder="成员姓名，回车添加" @keyup.enter="createPerson" @keyup.esc="adding = false" />
      <button class="btn sm primary" @click="createPerson">添加</button>
    </div>
    <p v-if="msg" class="tip">{{ msg }}</p>

    <div class="grid">
      <div v-for="(r, i) in rows" :key="r.p.id" class="pcard glass" :style="{ animationDelay: i * 40 + 'ms' }">
        <div class="top">
          <div class="avatar big" @click="focus(r.p.name)">{{ r.p.name.slice(0, 1) }}</div>
          <div class="ring" :style="{ '--p': r.pct }"><span class="pv">{{ r.pct }}%</span></div>
        </div>
        <template v-if="editingId === r.p.id">
          <input class="name-edit" v-model="editName" @keyup.enter="commitRename(r.p.id)" @blur="commitRename(r.p.id)" />
        </template>
        <div v-else class="name" @click="focus(r.p.name)">{{ r.p.name }}</div>
        <div class="load"><div class="fill" :style="{ width: Math.min(100, r.active * 18) + '%' }" /></div>
        <div class="stats">
          <span><b>{{ r.active }}</b>进行中</span>
          <span><b>{{ r.done }}</b>已完成</span>
          <span :class="{ od: r.overdue }"><b>{{ r.overdue }}</b>逾期</span>
          <span><b>{{ r.reqs }}</b>需求</span>
        </div>
        <div class="pfields">
          <div v-for="f in fields" :key="f.key" class="pf">
            <span class="pfl">{{ f.label }}</span>
            <input
              class="pfi"
              :type="f.kind === 'Secret' ? 'text' : 'text'"
              :value="f.key === 'phone' || f.key === 'note' ? (r.p as any)[f.key] : (r.p.fields || {})[f.key] || ''"
              :placeholder="f.kind === 'Secret' ? '••••（已脱敏）' : f.label"
              @change="(e: any) => actions.setPersonField(r.p.id, f.key, e.target.value)"
            />
          </div>
        </div>
        <div class="tasks">
          <div v-for="t in r.activeList" :key="t.id" class="tk"><span class="tdot" :class="{ od: t.due_at && t.due_at < now() }" />{{ t.title }}</div>
          <div v-if="r.active > r.activeList.length" class="more">还有 {{ r.active - r.activeList.length }} 项…</div>
          <div v-if="!r.activeList.length" class="free">当前无进行中任务</div>
        </div>
        <div class="pacts">
          <button class="mini" @click="startRename(r.p.id, r.p.name)">✎ 改名</button>
          <button class="mini del" @click="confirmDel === r.p.id ? actions.removePerson(r.p.id) : (confirmDel = r.p.id)">{{ confirmDel === r.p.id ? '确认删除?' : '✕ 移除' }}</button>
        </div>
      </div>
      <div v-if="rows.length === 0" class="empty">还没有成员，点「＋ 成员」添加</div>
    </div>
  </div>
</template>

<style scoped>
.pv { min-height: 100%; display: flex; flex-direction: column; }
.hd { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; flex-wrap: wrap; }
.sum { display: flex; gap: 16px; font-size: 13px; color: var(--text-3); }
.sum b { font-size: 16px; color: var(--text); font-weight: 800; margin-right: 2px; }
.sum .od, .sum .od b { color: var(--danger); }
.hact { display: flex; gap: 8px; }
.addbox { display: flex; gap: 8px; margin-bottom: 12px; max-width: 320px; }
.smf { height: 32px; }
.tip { font-size: 12px; color: var(--brand); margin: -4px 0 10px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; align-content: start; }
.pcard { border-radius: var(--r-card); padding: 18px; animation: fadeUp 0.3s both; transition: box-shadow 0.16s; }
.pcard:hover { box-shadow: var(--sh-panel); }
.top { display: flex; align-items: center; justify-content: space-between; }
.avatar.big { width: 44px; height: 44px; font-size: 19px; border-radius: 15px; background: linear-gradient(135deg, var(--brand-2), var(--brand)); color: #fff; display: grid; place-items: center; font-weight: 800; cursor: pointer; box-shadow: var(--sh-card); }
.ring { width: 44px; height: 44px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring .pv { width: 34px; height: 34px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 11px; font-weight: 800; color: var(--text); }
.name { font-size: 17px; font-weight: 700; color: var(--text); margin: 12px 0 6px; cursor: pointer; }
.name:hover { color: var(--brand); }
.name-edit { font-size: 16px; font-weight: 700; margin: 12px 0 6px; border: 1px solid var(--brand); background: var(--input); color: var(--text); border-radius: 8px; padding: 3px 8px; width: 100%; outline: none; }
.load { height: 6px; background: var(--chip); border-radius: 3px; overflow: hidden; margin-bottom: 12px; }
.fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--brand-2)); border-radius: 3px; }
.stats { display: flex; gap: 12px; font-size: 11px; color: var(--text-3); flex-wrap: wrap; }
.stats b { font-size: 15px; color: var(--text); font-weight: 800; display: block; }
.stats .od, .stats .od b { color: var(--danger); }
.pfields { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.pf { display: flex; align-items: center; gap: 8px; }
.pfl { font-size: 11px; color: var(--text-3); width: 40px; flex: none; }
.pfi { flex: 1; border: 1px solid var(--border); background: var(--input); color: var(--text); border-radius: 8px; padding: 4px 8px; font-size: 12px; outline: none; min-width: 0; }
.pfi:focus { border-color: var(--brand); }
.tasks { margin-top: 12px; border-top: 1px solid var(--sep); padding-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.tk { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand); flex: none; }
.tdot.od { background: var(--danger); }
.more, .free { font-size: 11px; color: var(--text-4); padding-left: 13px; }
.pacts { display: flex; justify-content: space-between; margin-top: 10px; }
.mini { border: none; background: transparent; color: var(--text-4); cursor: pointer; font-size: 12px; padding: 3px 8px; border-radius: 7px; }
.mini:hover { color: var(--text); background: var(--hover); }
.mini.del:hover { color: var(--danger); background: var(--danger-soft); }
.empty { grid-column: 1 / -1; text-align: center; padding: 60px; color: var(--text-3); }
</style>