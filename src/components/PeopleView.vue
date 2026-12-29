<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { Download, Pencil, Plus, X, Eye, EyeOff, Settings2 } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { store, actions, allOwners } from "../store";
import { api, isTauri } from "../backend";
import type { FieldKind, Person, PersonField } from "../types";

const now = () => Math.floor(Date.now() / 1000);
const fields = computed<PersonField[]>(() => (store.data?.person_fields as PersonField[]) ?? []);
const persons = computed<Person[]>(() => (store.data?.persons as Person[]) ?? []);
// 姓名走「改名」流程（同步任务负责人），不在字段编辑器里直接改。
const editFields = computed(() => fields.value.filter((f) => f.key !== "name"));

// 与 core::people::Person::get / set 相同的读写规则：x_ 前缀进 extra，其余是内置列。
function valueOf(p: Person, key: string): string {
  if (key.startsWith("x_")) return String(p.extra?.[key] ?? "");
  return String((p as Record<string, unknown>)[key] ?? "");
}
// 与 core::people::mask 相同的脱敏规则：身份证保留前 4 后 4；密码一律定长掩码（不泄露长度）。
function maskValue(f: PersonField, value: string): string {
  if (f.kind !== "Secret" || !value) return value;
  const chars = [...value];
  const isIdLike = chars.length >= 15 && chars.every((c) => /[0-9Xx]/.test(c));
  if (isIdLike) {
    return chars.slice(0, 4).join("") + "*".repeat(chars.length - 8) + chars.slice(-4).join("");
  }
  return "•".repeat(6);
}

// 敏感字段：默认只读显示脱敏值，聚焦后才进入输入态；失焦时仅当输入了新值才提交。
const editingSecret = ref<string | null>(null);
const secretDraft = ref("");
const secKey = (p: Person, f: PersonField) => `${p.id}:${f.key}`;
function beginSecret(p: Person, f: PersonField) {
  const k = secKey(p, f);
  editingSecret.value = k;
  // 已点眼睛（明文态）→ 预填真实值，可直接编辑修改；未点眼睛 → 空草稿 + 密码点，输入即覆盖新值。
  secretDraft.value = revealed.value[k] ? valueOf(p, f.key) : "";
}
function commitSecret(p: Person, f: PersonField) {
  const v = secretDraft.value.trim();
  if (v) actions.setPersonField(p.id, f.key, v);
  editingSecret.value = null;
  secretDraft.value = "";
}
function cancelSecret() {
  secretDraft.value = "";
  editingSecret.value = null;
}
// 小眼睛：切换某个敏感字段是否明文显示真实值（仅查看，不改动数据）。
const revealed = ref<Record<string, boolean>>({});
const isRevealed = (p: Person, f: PersonField) => !!revealed.value[secKey(p, f)];
function toggleReveal(p: Person, f: PersonField) {
  const k = secKey(p, f);
  revealed.value = { ...revealed.value, [k]: !revealed.value[k] };
}
// 敏感字段的显示值：编辑态=草稿；已点眼睛=真实值；否则=脱敏值。
function secretDisplay(p: Person, f: PersonField): string {
  if (editingSecret.value === secKey(p, f)) return secretDraft.value;
  if (revealed.value[secKey(p, f)]) return valueOf(p, f.key);
  return maskValue(f, valueOf(p, f.key));
}
function commitField(p: Person, f: PersonField, v: string) {
  const cur = valueOf(p, f.key);
  if (v.trim() !== cur) actions.setPersonField(p.id, f.key, v);
}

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
async function createPerson() {
  const v = newName.value.trim();
  newName.value = "";
  adding.value = false;
  if (v) await actions.addPerson(v);
}
const editingId = ref<number | null>(null);
const editName = ref("");
function startRename(id: number, name: string) { editingId.value = id; editName.value = name; }
function commitRename(id: number) { const v = editName.value.trim(); if (v) actions.renamePerson(id, v); editingId.value = null; }
const confirmDel = ref<number | null>(null);

// ── 自定义字段管理 ──
const addingField = ref(false);
const newFieldLabel = ref("");
const newFieldKind = ref<FieldKind>("Text");
const KIND_OPTIONS: { v: FieldKind; t: string }[] = [
  { v: "Text", t: "文本" }, { v: "Number", t: "数字" }, { v: "Date", t: "日期" },
  { v: "Enum", t: "下拉" }, { v: "Secret", t: "敏感（永不导出）" },
];
const fieldMsg = ref("");
async function createField() {
  const label = newFieldLabel.value.trim();
  if (!label) return;
  if (fields.value.some((f) => f.label === label)) { fieldMsg.value = `已有同名列「${label}」`; return; }
  await actions.addPersonField(label, newFieldKind.value);
  newFieldLabel.value = "";
  addingField.value = false;
  fieldMsg.value = "";
}
// 列显示名可改（内置列与自定义列均可，key 不动，已有档案值不受影响）。
const renamingField = ref<string | null>(null);
const fieldLabelDraft = ref("");
function startFieldRename(f: PersonField) {
  renamingField.value = f.key;
  fieldLabelDraft.value = f.label;
}
function commitFieldRename(f: PersonField) {
  if (renamingField.value !== f.key) return;
  const label = fieldLabelDraft.value.trim();
  renamingField.value = null;
  if (!label || label === f.label) return;
  if (fields.value.some((x) => x.key !== f.key && x.label === label)) {
    fieldMsg.value = `已有同名列「${label}」`;
    return;
  }
  fieldMsg.value = "";
  actions.renamePersonField(f.key, label);
}
function removeField(f: PersonField) {
  if (f.builtin) return;
  const filled = persons.value.filter((p) => valueOf(p, f.key) !== "").length;
  const tip = filled
    ? `删除字段「${f.label}」会同时清空 ${filled} 条已填数据，且不可撤销。确定删除？`
    : `删除字段「${f.label}」？确定删除？`;
  if (window.confirm(tip)) actions.removePersonField(f.key);
}

// 编辑已有字段的定义（类型 / 下拉候选项）。内置列不显示此入口。
const editDefKey = ref<string | null>(null);
const editDefKind = ref<FieldKind>("Text");
const editDefOptions = ref("");
function startEditDef(f: PersonField) {
  editDefKey.value = f.key;
  editDefKind.value = f.kind;
  editDefOptions.value = (f.options ?? []).join(", ");
  renamingField.value = null;
}
function cancelEditDef() {
  editDefKey.value = null;
}
function saveEditDef(f: PersonField) {
  const options = editDefKind.value === "Enum"
    ? editDefOptions.value.split(/[,，、\n]/).map((s) => s.trim()).filter(Boolean)
    : [];
  if (editDefKind.value === "Enum" && !options.length) {
    fieldMsg.value = "下拉类型至少要有一个候选项";
    return;
  }
  fieldMsg.value = "";
  actions.setPersonFieldKind(f.key, editDefKind.value, options);
  editDefKey.value = null;
}

const msg = ref("");
async function exportCsv() {
  try {
    const csv = await api.exportPeopleCsv();
    const fname = `花名册_${new Date().toISOString().slice(0, 10)}.csv`;
    if (isTauri) {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({ defaultPath: fname, filters: [{ name: "CSV", extensions: ["csv"] }] });
      if (path) { await api.saveTextFile(path, csv); msg.value = "已导出（已按策略排除敏感列）：" + path; }
    } else {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = fname; a.click(); URL.revokeObjectURL(url);
      msg.value = "已下载 " + fname + "（已按策略排除敏感列）";
    }
  } catch (e) {
    msg.value = "导出失败：" + e;
  }
}

// 首次进入：把花名册里还没有档案的人依次补建（串行，避免并发读旧快照互相覆盖）。
onMounted(async () => {
  for (const o of allOwners()) {
    if (!persons.value.some((p) => p.name === o)) await actions.addPerson(o);
  }
});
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
        <Button variant="outline" size="sm" @click="addingField = !addingField"><Plus :size="14" />字段</Button>
        <Button variant="outline" size="sm" @click="adding = !adding"><Plus :size="14" />成员</Button>
        <Button size="sm" @click="exportCsv"><Download :size="14" />导出 CSV</Button>
      </div>
    </div>
    <div v-if="adding" class="addbox">
      <Input v-model="newName" class="field smf" placeholder="成员姓名，回车添加" @keyup.enter="createPerson" @keyup.esc="adding = false" />
      <Button size="sm" @click="createPerson">添加</Button>
    </div>
    <div v-if="addingField" class="addbox wide">
      <Input v-model="newFieldLabel" class="field smf" placeholder="新字段名，如：工位 / 银行卡号" @keyup.enter="createField" @keyup.esc="addingField = false" />
      <Select v-model="newFieldKind">
        <SelectTrigger class="field smf sel"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem v-for="k in KIND_OPTIONS" :key="k.v" :value="k.v">{{ k.t }}</SelectItem>
        </SelectContent>
      </Select>
      <Button size="sm" @click="createField">添加字段</Button>
      <span class="fhint">敏感字段在界面默认打码，且永远不会进入 CSV 导出</span>
    </div>
    <p v-if="fieldMsg" class="tip err">{{ fieldMsg }}</p>
    <p v-if="msg" class="tip">{{ msg }}</p>

    <div class="grid">
      <div v-for="(r, i) in rows" :key="r.p.id" class="pcard glass" :style="{ animationDelay: i * 40 + 'ms' }">
        <div class="top">
          <div class="avatar big" @click="focus(r.p.name)">{{ (r.p.name || '?').slice(0, 1) }}</div>
          <div class="ring" :style="{ '--p': r.pct }"><span class="pv">{{ r.pct }}%</span></div>
        </div>
        <template v-if="editingId === r.p.id">
          <Input class="name-edit" v-model="editName" @keyup.enter="commitRename(r.p.id)" @blur="commitRename(r.p.id)" />
        </template>
        <div v-else class="name" @click="focus(r.p.name)">{{ r.p.name || "未命名" }}</div>
        <div class="load"><div class="fill" :style="{ width: Math.min(100, r.active * 18) + '%' }" /></div>
        <div class="stats">
          <span><b>{{ r.active }}</b>进行中</span>
          <span><b>{{ r.done }}</b>已完成</span>
          <span :class="{ od: r.overdue }"><b>{{ r.overdue }}</b>逾期</span>
          <span><b>{{ r.reqs }}</b>需求</span>
        </div>
        <div class="pfields">
          <div v-for="f in editFields" :key="f.key" class="pf">
            <Input
              v-if="renamingField === f.key"
              v-model="fieldLabelDraft"
              class="pfl-edit"
              @keyup.enter="(e: any) => e.target.blur()"
              @keyup.esc="renamingField = null"
              @blur="commitFieldRename(f)"
            />
            <button v-else class="pfl" title="点击改名" @click="startFieldRename(f)">{{ f.label }}</button>
            <template v-if="editDefKey === f.key">
              <div class="def-edit">
                <Select :model-value="editDefKind" @update:model-value="(v: any) => { if (v) editDefKind = v as FieldKind; }">
                  <SelectTrigger class="pfi sel"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="k in KIND_OPTIONS" :key="k.v" :value="k.v">{{ k.t }}</SelectItem>
                  </SelectContent>
                </Select>
                <Input v-if="editDefKind === 'Enum'" v-model="editDefOptions" class="pfi" placeholder="候选项，逗号分隔" />
                <button class="mini def-save" @click="saveEditDef(f)">保存</button>
                <button class="mini" @click="cancelEditDef()">取消</button>
              </div>
            </template>
            <template v-else-if="f.kind === 'Secret'">
              <div class="sec-wrap">
                <Input
                  class="pfi secret"
                  :type="editingSecret === secKey(r.p, f) && !isRevealed(r.p, f) ? 'password' : 'text'"
                  :readonly="editingSecret !== secKey(r.p, f)"
                  :model-value="secretDisplay(r.p, f)"
                  :placeholder="editingSecret === secKey(r.p, f) ? (isRevealed(r.p, f) ? '编辑后失焦保存' : '输入新值，失焦保存') : '未填写（点击输入）'"
                  autocomplete="off"
                  @focus="beginSecret(r.p, f)"
                  @update:model-value="(v) => (secretDraft = String(v))"
                  @keyup.enter="(e: any) => e.target.blur()"
                  @keyup.esc="cancelSecret"
                  @blur="commitSecret(r.p, f)"
                />
                <button
                  v-if="valueOf(r.p, f.key)"
                  type="button"
                  class="eye"
                  :title="isRevealed(r.p, f) ? '隐藏' : '查看'"
                  @mousedown.prevent="toggleReveal(r.p, f)"
                >
                  <EyeOff v-if="isRevealed(r.p, f)" :size="14" />
                  <Eye v-else :size="14" />
                </button>
              </div>
            </template>
            <template v-else-if="f.kind === 'Enum'">
              <Select :model-value="valueOf(r.p, f.key) || '__none__'" @update:model-value="(v: any) => commitField(r.p, f, !v || v === '__none__' ? '' : String(v))">
                <SelectTrigger class="pfi sel"><SelectValue placeholder="未填写" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">未填写</SelectItem>
                  <SelectItem v-for="o in f.options ?? []" :key="o" :value="o">{{ o }}</SelectItem>
                </SelectContent>
              </Select>
            </template>
            <template v-else>
              <Input
                class="pfi"
                :model-value="valueOf(r.p, f.key)"
                :placeholder="f.label"
                @change="(e: any) => commitField(r.p, f, e.target.value)"
              />
            </template>
            <button v-if="!f.builtin" class="fx" title="编辑字段类型" @click="startEditDef(f)"><Settings2 :size="12" /></button>
            <button v-if="!f.builtin" class="fx" title="删除该自定义字段" @click="removeField(f)"><X :size="12" /></button>
          </div>
          <div v-if="!editFields.length" class="free">还没有字段，点右上角「＋ 字段」添加</div>
        </div>
        <div class="tasks">
          <div v-for="t in r.activeList" :key="t.id" class="tk"><span class="tdot" :class="{ od: t.due_at && t.due_at < now() }" />{{ t.title }}</div>
          <div v-if="r.active > r.activeList.length" class="more">还有 {{ r.active - r.activeList.length }} 项…</div>
          <div v-if="!r.activeList.length" class="free">当前无进行中任务</div>
        </div>
        <div class="pacts">
          <button class="mini" @click="startRename(r.p.id, r.p.name)"><Pencil :size="12" />改名</button>
          <button class="mini del" @click="confirmDel === r.p.id ? actions.removePerson(r.p.id) : (confirmDel = r.p.id)">
            <X :size="12" />{{ confirmDel === r.p.id ? '确认删除?' : '移除' }}
          </button>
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
.hact { display: flex; gap: 8px; flex-wrap: wrap; }
.addbox { display: flex; gap: 8px; margin-bottom: 12px; max-width: 360px; flex-wrap: wrap; }
.addbox.wide { max-width: 720px; align-items: center; }
.smf { height: 32px; flex: 1; min-width: 160px; }
.sel { padding: 0 6px; }
.fhint { font-size: 11.5px; color: var(--text-3); }
.tip { font-size: 12px; color: var(--brand); margin: -4px 0 10px; }
.tip.err { color: var(--danger); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; align-content: start; }
.pcard { border-radius: var(--r-card); padding: 18px; animation: fadeUp 0.3s both; transition: box-shadow 0.16s; }
.pcard:hover { box-shadow: var(--sh-panel); }
.top { display: flex; align-items: center; justify-content: space-between; }
.avatar.big { width: 44px; height: 44px; font-size: 19px; border-radius: var(--r-ctrl); background: var(--brand-solid); color: #fff; display: grid; place-items: center; font-weight: 800; cursor: pointer; box-shadow: var(--sh-card); }
.ring { width: 44px; height: 44px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring .pv { width: 34px; height: 34px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 11px; font-weight: 800; color: var(--text); }
.name { font-size: 17px; font-weight: 700; color: var(--text); margin: 12px 0 6px; cursor: pointer; }
.name:hover { color: var(--brand); }
.name-edit { height: 32px; font-size: 16px; font-weight: 700; margin: 12px 0 6px; border: 1px solid var(--brand); background: var(--input); color: var(--text); border-radius: 8px; padding: 3px 8px; width: 100%; outline: none; }
.load { height: 6px; background: var(--chip); border-radius: 3px; overflow: hidden; margin-bottom: 12px; }
.fill { height: 100%; background: var(--brand); border-radius: 3px; }
.stats { display: flex; gap: 12px; font-size: 11px; color: var(--text-3); flex-wrap: wrap; }
.stats b { font-size: 15px; color: var(--text); font-weight: 800; display: block; }
.stats .od, .stats .od b { color: var(--danger); }
.pfields { margin-top: 12px; display: flex; flex-direction: column; gap: 6px; }
.pf { display: flex; align-items: center; gap: 6px; }
.pfl { font-size: 11px; color: var(--text-3); width: 62px; flex: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: none; background: transparent; padding: 2px 0; text-align: left; cursor: pointer; }
.pfl:hover { color: var(--brand); }
.pfl-edit { width: 62px; flex: none; height: 24px; font-size: 11px; padding: 2px 4px; border: 1px solid var(--brand); background: var(--input); color: var(--text); border-radius: 6px; outline: none; box-shadow: none; }
.pfi { flex: 1; height: 28px; border: 1px solid var(--border); background: var(--input); color: var(--text); border-radius: 8px; padding: 3px 8px; font-size: 12px; outline: none; min-width: 0; box-shadow: none; }
:deep(.pfi:focus) { border-color: var(--brand); }
:deep(.pfi.secret) { color: var(--text-2); letter-spacing: 0.4px; padding-right: 30px; }
:deep(.pfi.secret:read-only) { cursor: pointer; }
.sec-wrap { position: relative; flex: 1; min-width: 0; display: flex; }
.sec-wrap .pfi { flex: 1; }
.eye { position: absolute; right: 5px; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--text-4); width: 20px; height: 20px; border-radius: 5px; padding: 0; display: grid; place-items: center; cursor: pointer; }
.eye:hover { color: var(--brand); background: var(--brand-soft); }
.sel { padding: 0 22px 0 8px; }
.fx { border: none; background: transparent; color: var(--text-4); width: 20px; height: 22px; border-radius: 6px; flex: none; padding: 0; display: grid; place-items: center; }
.fx:hover { color: var(--danger); background: var(--danger-soft); }
.tasks { margin-top: 12px; border-top: 1px solid var(--sep); padding-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.tk { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdot { width: 6px; height: 6px; border-radius: 50%; background: var(--brand); flex: none; }
.tdot.od { background: var(--danger); }
.more, .free { font-size: 11px; color: var(--text-4); padding-left: 2px; }
.pacts { display: flex; justify-content: space-between; margin-top: 10px; }
.mini { border: none; background: transparent; color: var(--text-4); cursor: pointer; font-size: 12px; padding: 3px 8px; border-radius: 7px; display: inline-flex; align-items: center; gap: 4px; }
.mini:hover { color: var(--text); background: var(--hover); }
.mini.del:hover { color: var(--danger); background: var(--danger-soft); }
.def-edit { flex: 1; display: flex; align-items: center; gap: 6px; min-width: 0; }
.def-edit .pfi { flex: none; width: 118px; }
.def-edit .pfi.sel { width: 130px; }
.mini.def-save { color: var(--brand); }
.mini.def-save:hover { background: var(--brand-soft); }
.empty { grid-column: 1 / -1; text-align: center; padding: 60px; color: var(--text-3); }
</style>
