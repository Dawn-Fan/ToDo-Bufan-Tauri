<script setup lang="ts">
import { computed, ref } from "vue";
import {
  NDrawer, NDrawerContent, NInput, NButton, NSelect, NDatePicker,
  NDynamicTags, NCheckbox, NPopconfirm, NEmpty,
} from "naive-ui";
import {
  store, actions, todoById, allOwners, activeTodos, listName, tagColor,
  relDue, hexOf, handState, handKindLabel,
} from "../store";
import { isTauri } from "../backend";
import { api } from "../backend";
import type { Priority, Attachment, AttachmentChild, HandEvent } from "../types";

const todo = computed(() => todoById(store.selectedTodoId));
const visible = computed({
  get: () => store.selectedTodoId != null,
  set: (v: boolean) => { if (!v) actions.closeTodo(); },
});

const priOptions: { label: string; value: Priority }[] = [
  { label: "高", value: "High" }, { label: "中", value: "Medium" },
  { label: "低", value: "Low" }, { label: "无", value: "None" },
];
const priTone: Record<string, string> = { High: "var(--danger)", Medium: "var(--warn)", Low: "var(--info)", None: "var(--none)" };
const ownerOptions = computed(() => allOwners().map((o) => ({ label: o, value: o })));
const depOptions = computed(() =>
  activeTodos().filter((t) => t.id !== store.selectedTodoId).map((t) => ({ label: t.title, value: t.id })),
);
const depValue = computed(() => (todo.value?.deps as number[]) ?? []);
const subProgress = computed(() => {
  const subs = todo.value?.subtasks ?? [];
  const done = subs.filter((s) => s.completed).length;
  return { done, total: subs.length, pct: subs.length ? Math.round((done / subs.length) * 100) : 0 };
});
const deps = computed(() => depValue.value.map((id) => activeTodos().find((t) => t.id === id)).filter(Boolean));
const attachments = computed<Attachment[]>(() => (todo.value?.attachments as Attachment[]) ?? []);
const handLog = computed<HandEvent[]>(() => ((todo.value?.hand_log as HandEvent[]) ?? []).slice().reverse());
const hs = computed(() => (todo.value ? handState(todo.value) : null));

const sub = ref("");
function addSub() {
  const t = sub.value.trim();
  if (t && todo.value) { actions.addSubtask(todo.value.id, t); sub.value = ""; }
}
function onDepChange(ids: number[]) {
  const t = todo.value; if (!t) return;
  const cur = new Set((t.deps as number[]) ?? []);
  const next = new Set(ids ?? []);
  for (const id of next) if (!cur.has(id)) actions.addDep(t.id, id);
  for (const id of cur) if (!next.has(id)) actions.removeDep(t.id, id);
}

// 附件：Tauri 用原生选择器，浏览器 mock 用路径输入
const manualPath = ref("");
const showPathInput = ref(false);
async function pickFile() {
  if (isTauri) {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const sel = await open({ multiple: false, directory: false });
      if (typeof sel === "string") actions.addAttachment(todo.value!.id, sel);
    } catch { showPathInput.value = true; }
  } else {
    showPathInput.value = true;
  }
}
function addManual() {
  const v = manualPath.value.trim();
  if (v && todo.value) { actions.addAttachment(todo.value.id, v); manualPath.value = ""; showPathInput.value = false; }
}
const fmtSize = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + "MB" : n >= 1024 ? Math.round(n / 1024) + "KB" : n ? n + "B" : "");

// 目录型附件：展开一层（core::files::list_children）
const expanded = ref<number | null>(null);
const kids = ref<Record<number, AttachmentChild[]>>({});
async function toggleExpand(a: Attachment) {
  if (a.kind !== "Dir") return;
  if (expanded.value === a.id) { expanded.value = null; return; }
  expanded.value = a.id;
  if (!kids.value[a.id]) {
    try { kids.value[a.id] = await api.listAttachmentChildren(todo.value!.id, a.id); }
    catch { kids.value[a.id] = []; }
  }
}

// 交接
const toOwner = ref("");
const handNote = ref("");
function doTransfer() {
  const t = todo.value; if (!t) return;
  const to = toOwner.value.trim(); if (!to) return;
  actions.transferTodo(t.id, to, handNote.value);
  handNote.value = "";
}
function doReport() { if (todo.value) { actions.handReport(todo.value.id, handNote.value); handNote.value = ""; } }
function doReject() { if (todo.value) { actions.handReject(todo.value.id, handNote.value); handNote.value = ""; } }
</script>

<template>
  <NDrawer v-model:show="visible" :width="440" placement="right">
    <NDrawerContent closable>
      <template #header>
        <div class="dh">
          <span class="dh-flag" :style="{ background: priTone[todo?.priority || 'None'] }" />
          <span class="dh-t">{{ todo?.title || '任务详情' }}</span>
        </div>
      </template>

      <template v-if="todo">
        <div class="quick">
          <button class="qbtn" :class="{ done: todo.completed }" @click="actions.toggleTodo(todo.id)">
            {{ todo.completed ? '↺ 标记未完成' : '✓ 标记完成' }}
          </button>
          <div class="seg pri-seg">
            <button v-for="o in priOptions" :key="o.value" :class="{ on: todo.priority === o.value }"
              :style="todo.priority === o.value ? { color: priTone[o.value], background: priTone[o.value] + '22' } : {}"
              @click="actions.updateTodo(todo.id, { priority: o.value })">{{ o.label }}</button>
          </div>
        </div>

        <div class="fld">
          <label>标题</label>
          <NInput type="textarea" :autosize="{ minRows: 1, maxRows: 3 }" :value="todo.title"
            @blur="(e: any) => actions.updateTodo(todo!.id, { title: (e.target as HTMLTextAreaElement).value })" />
        </div>

        <div class="grid2">
          <div class="fld"><label>清单</label>
            <div class="static"><span class="ldot" :style="{ background: hexOf((store.data?.lists.find((l) => l.id === todo!.list_id)?.color ?? 0x125fd6) as number) }" />{{ listName(todo.list_id) }}</div>
          </div>
          <div class="fld"><label>负责人</label>
            <NSelect filterable tag clearable size="small" :value="todo.owner || null" :options="ownerOptions" placeholder="未指派"
              @update:value="(v: string | null) => actions.updateTodo(todo!.id, { owner: v || '' })" />
          </div>
        </div>

        <div class="grid2">
          <div class="fld"><label>开始</label>
            <NDatePicker type="datetime" size="small" clearable :value="todo.start_at ? todo.start_at * 1000 : null"
              @update:value="(v: number | null) => actions.updateTodo(todo!.id, { start_at: v ? Math.round(v / 1000) : null })" />
          </div>
          <div class="fld"><label>截止<span v-if="relDue(todo?.due_at)" class="due-tag" :class="relDue(todo?.due_at)!.tone">{{ relDue(todo?.due_at)!.text }}</span></label>
            <NDatePicker type="datetime" size="small" clearable :value="todo.due_at ? todo.due_at * 1000 : null"
              @update:value="(v: number | null) => actions.updateTodo(todo!.id, { due_at: v ? Math.round(v / 1000) : null })" />
          </div>
        </div>

        <div class="fld"><label>标签</label>
          <NDynamicTags :value="todo.tags ?? []" @update:value="(v: string[]) => actions.setTags(todo!.id, v)" />
        </div>

        <div class="fld"><label>依赖（前置任务）</label>
          <NSelect multiple filterable clearable size="small" :value="depValue" :options="depOptions" placeholder="无" @update:value="onDepChange" />
          <div v-if="deps.length" class="deplist">
            <span v-for="d in deps" :key="d!.id" class="chip" :class="{ donec: d!.completed }">{{ d!.title }}</span>
          </div>
        </div>

        <!-- 子任务 -->
        <div class="sec">
          <div class="sec-h"><span>子任务</span>
            <div class="prog"><span class="ring" :style="{ '--p': subProgress.pct }" /><span class="pcnt">{{ subProgress.done }}/{{ subProgress.total }}</span></div>
          </div>
          <div class="subs">
            <div v-for="s in todo.subtasks ?? []" :key="s.id" class="subrow">
              <NCheckbox :checked="s.completed" @update:checked="() => actions.toggleSubtask(todo!.id, s.id)"><span :class="{ done: s.completed }">{{ s.title }}</span></NCheckbox>
              <button class="mini del" @click="actions.removeSubtask(todo!.id, s.id)">✕</button>
            </div>
            <div class="addsub">
              <input v-model="sub" class="field smf" placeholder="新子任务，回车添加" @keyup.enter="addSub" />
              <button class="btn sm primary" @click="addSub">＋</button>
            </div>
          </div>
        </div>

        <!-- 附件 -->
        <div class="sec">
          <div class="sec-h"><span>附件（{{ attachments.length }}）</span>
            <button class="btn sm" @click="pickFile">📎 添加</button>
          </div>
          <div v-if="showPathInput" class="addsub" style="margin-bottom:8px">
            <input v-model="manualPath" class="field smf" placeholder="粘贴文件或目录完整路径" @keyup.enter="addManual" />
            <button class="btn sm primary" @click="addManual">导入</button>
          </div>
          <div class="attlist">
            <div v-for="a in attachments" :key="a.id" class="attwrap">
              <div class="att">
                <span class="att-ic">{{ a.kind === 'Dir' ? '📁' : '📄' }}</span>
                <div class="att-main">
                  <span class="att-n">{{ a.name }}</span>
                  <span class="att-s muted">{{ fmtSize(a.size) || '—' }} · {{ a.kind === 'Dir' ? '目录' : '文件' }}</span>
                </div>
                <button v-if="a.kind === 'Dir'" class="mini" :title="expanded === a.id ? '收起' : '展开一层'" @click="toggleExpand(a)">{{ expanded === a.id ? '▾' : '▸' }}</button>
                <button class="mini" title="打开" @click="actions.openAttachment(todo.id, a.id)">↗</button>
                <button class="mini" title="在文件夹中显示" @click="actions.revealAttachment(todo.id, a.id)">📂</button>
                <button class="mini del" title="移除" @click="actions.removeAttachment(todo.id, a.id)">✕</button>
              </div>
              <div v-if="expanded === a.id" class="kids">
                <Transition name="fade">
                  <div>
                    <div v-for="(k, i) in kids[a.id] || []" :key="i" class="kid">
                      <span>{{ k.is_dir ? '📁' : '📄' }}</span>
                      <span class="kid-n">{{ k.name }}</span>
                      <span class="kid-s muted">{{ k.is_dir ? '' : fmtSize(k.size) }}</span>
                    </div>
                    <div v-if="!kids[a.id]" class="hint">加载中…</div>
                    <div v-else-if="!kids[a.id].length" class="hint">空目录</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div v-if="!attachments.length && !showPathInput" class="hint">暂无附件</div>
          </div>
        </div>

        <!-- 交接 -->
        <div class="sec">
          <div class="sec-h"><span>交接台账</span>
            <span v-if="hs" class="hs" :class="hs.state.toLowerCase()">{{ hs.label }}</span>
          </div>
          <div class="handctl">
            <NSelect size="small" :value="toOwner || null" :options="ownerOptions" placeholder="转交给…" tag filterable style="flex:1"
              @update:value="(v: string | null) => (toOwner = v || '')" />
            <input v-model="handNote" class="field smf" placeholder="备注（可空）" style="flex:1" />
            <button class="btn sm primary" @click="doTransfer">指派</button>
          </div>
          <div v-if="hs && hs.state === 'Waiting'" class="handctl" style="margin-top:8px">
            <button class="btn sm" @click="doReport">✓ 对方反馈完成</button>
          </div>
          <div v-if="hs && hs.state === 'AwaitingMe'" class="handctl" style="margin-top:8px">
            <button class="btn sm primary" @click="actions.toggleTodo(todo.id)">验收通过</button>
            <button class="btn sm danger" @click="doReject">退回</button>
          </div>
          <div v-if="handLog.length" class="hand">
            <div v-for="(h, i) in handLog" :key="i" class="hrow">
              <span class="hdot" :class="h.kind.toLowerCase()" />
              <div><div><b>{{ handKindLabel[h.kind] }}</b> {{ h.note }}</div><div class="muted">{{ new Date(h.at * 1000).toLocaleString() }}</div></div>
            </div>
          </div>
        </div>

        <div class="fld" style="margin-top: 12px"><label>备注</label>
          <NInput type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" :value="todo.notes || ''" placeholder="添加备注…"
            @blur="(e: any) => actions.updateTodo(todo!.id, { notes: (e.target as HTMLTextAreaElement).value })" />
        </div>

        <div class="foot">
          <span class="time muted">创建于 {{ new Date((todo.created_at as number) * 1000).toLocaleDateString() }}</span>
          <NPopconfirm v-if="!todo.deleted_at" @positive-click="actions.deleteTodo(todo!.id)">
            <template #trigger><NButton size="small" type="error" ghost>移入回收站</NButton></template>确定删除该任务？
          </NPopconfirm>
          <NButton v-else size="small" type="primary" @click="actions.restoreTodo(todo!.id)">恢复任务</NButton>
        </div>
      </template>
      <NEmpty v-else description="未选择任务" />
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.dh { display: flex; align-items: center; gap: 9px; }
.dh-flag { width: 5px; height: 20px; border-radius: 3px; }
.dh-t { font-size: 17px; font-weight: 700; color: var(--text); overflow: hidden; text-overflow: ellipsis; }
.quick { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.qbtn { border: 1px solid var(--border); background: var(--glass); color: var(--text-2); padding: 6px 14px; border-radius: var(--r-ctrl); font-size: 13px; font-weight: 600; transition: all 0.15s; }
.qbtn:hover { border-color: var(--success); color: var(--success); background: var(--success-soft); }
.qbtn.done { border-color: var(--brand); color: var(--brand); }
.fld { margin-bottom: 15px; }
.fld label { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-3); margin-bottom: 6px; font-weight: 600; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.static { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--text); padding: 6px 0; }
.ldot { width: 9px; height: 9px; border-radius: 50%; }
.due-tag { font-size: 11px; padding: 1px 7px; border-radius: 9px; background: var(--chip); margin-left: auto; }
.due-tag.over { background: var(--danger-soft); color: var(--danger); }
.due-tag.today { background: var(--brand-soft); color: var(--brand); }
.deplist { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
.chip { display: inline-flex; height: 20px; align-items: center; padding: 0 8px; border-radius: 10px; font-size: 11px; background: var(--chip); color: var(--text-2); }
.chip.donec { text-decoration: line-through; opacity: 0.7; }
.sec { border-top: 1px solid var(--sep); padding-top: 12px; margin-top: 14px; }
.sec-h { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700; color: var(--text); margin-bottom: 10px; }
.prog { display: flex; align-items: center; gap: 8px; }
.ring { width: 22px; height: 22px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); position: relative; }
.ring::after { content: ""; position: absolute; inset: 4px; background: var(--panel); border-radius: 50%; }
.pcnt { font-size: 12px; color: var(--text-2); font-weight: 600; }
.subs { display: flex; flex-direction: column; gap: 2px; }
.subrow { display: flex; align-items: center; justify-content: space-between; padding: 4px 2px; }
.done { text-decoration: line-through; color: var(--text-3); }
.mini { border: none; background: transparent; color: var(--text-4); cursor: pointer; padding: 2px 6px; border-radius: 6px; font-size: 13px; }
.mini:hover { color: var(--brand); background: var(--hover); }
.mini.del:hover { color: var(--danger); background: var(--danger-soft); }
.addsub { display: flex; gap: 8px; margin-top: 8px; }
.smf { height: 32px; }
.hint { font-size: 12px; color: var(--text-4); }
.attlist { display: flex; flex-direction: column; gap: 6px; }
.att { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 10px; background: var(--chip); }
.attwrap { display: flex; flex-direction: column; gap: 2px; }
.kids { padding: 2px 0 4px 14px; display: flex; flex-direction: column; gap: 2px; }
.kid { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--text-2); padding: 3px 8px; border-left: 2px solid var(--border); }
.kid-n { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kid-s { font-size: 11px; }
.fade-enter-active, .fade-leave-active { transition: opacity 0.15s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.att-main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.att-n { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.att-s { font-size: 11px; }
.muted { color: var(--text-3); }
.handctl { display: flex; gap: 8px; align-items: center; }
.hs { font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 9px; }
.hs.mine { background: var(--chip); color: var(--text-2); }
.hs.waiting { background: var(--brand-soft); color: var(--brand); }
.hs.awaitingme { background: var(--warn-soft); color: var(--warn); }
.hs.done { background: var(--success-soft); color: var(--success); }
.hand { margin-top: 12px; display: flex; flex-direction: column; gap: 10px; }
.hrow { display: flex; gap: 10px; font-size: 12.5px; color: var(--text); }
.hdot { width: 8px; height: 8px; border-radius: 50%; background: var(--brand); margin-top: 5px; flex: none; }
.hdot.reported { background: var(--warn); }
.hdot.rejected { background: var(--danger); }
.foot { display: flex; align-items: center; justify-content: space-between; margin-top: 20px; border-top: 1px solid var(--sep); padding-top: 14px; }
.time { font-size: 12px; }
</style>