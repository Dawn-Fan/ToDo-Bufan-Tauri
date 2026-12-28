<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { toast } from "vue-sonner";
import { Check, ChevronDown, ClipboardList, FileText, FolderOpen, Plus, RotateCcw, X } from "@lucide/vue";
import { CalendarDateTime, fromDate, getLocalTimeZone, type DateValue } from "@internationalized/date";
import { store, actions, todoById, allOwners, activeTodos, relDue, hexOf, handState, handKindLabel } from "../store";
import { isTauri, api } from "../backend";
import type { Priority, Attachment, AttachmentChild, HandEvent } from "../types";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { TagsInput, TagsInputInput, TagsInputItem, TagsInputItemDelete, TagsInputItemText } from "@/components/ui/tags-input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
const ownerOptions = computed(() => {
  const list = allOwners();
  const cur = todo.value?.owner?.trim();
  if (cur && !list.includes(cur)) list.unshift(cur);
  return list;
});
const depOptions = computed(() =>
  activeTodos().filter((t) => t.id !== store.selectedTodoId),
);
const depValue = computed<number[]>(() => (todo.value?.deps as number[]) ?? []);
const subProgress = computed(() => {
  const subs = todo.value?.subtasks ?? [];
  const done = subs.filter((s) => s.completed).length;
  return { done, total: subs.length, pct: subs.length ? Math.round((done / subs.length) * 100) : 0 };
});
const deps = computed(() => depValue.value.map((id) => activeTodos().find((t) => t.id === id)).filter(Boolean) as any[]);
const attachments = computed<Attachment[]>(() => (todo.value?.attachments as Attachment[]) ?? []);
const handLog = computed<HandEvent[]>(() => ((todo.value?.hand_log as HandEvent[]) ?? []).slice().reverse());
const hs = computed(() => (todo.value ? handState(todo.value) : null));
const selectedDeps = computed(() => new Set(depValue.value));

function onDepSelect(id: number, checked: boolean) {
  const t = todo.value; if (!t) return;
  if (checked) actions.addDep(t.id, id);
  else actions.removeDep(t.id, id);
}

const sub = ref("");
function addSub() {
  const t = sub.value.trim();
  if (t && todo.value) { actions.addSubtask(todo.value.id, t); sub.value = ""; }
}

// 附件：Tauri 用原生选择器（支持多选），浏览器 mock 用路径输入
const manualPath = ref("");
const showPathInput = ref(false);
async function pickFile() {
  if (isTauri) {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const sel = await open({ multiple: true, directory: false });
      const list = Array.isArray(sel) ? sel : sel ? [sel] : [];
      for (const p of list) await actions.addAttachment(todo.value!.id, p as string);
      if (list.length > 1) toast.success(`已添加 ${list.length} 个附件`);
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
  toast.success(`已转交给 ${to}`);
}
function doReport() { if (todo.value) { actions.handReport(todo.value.id, handNote.value); handNote.value = ""; } }
function doReject() { if (todo.value) { actions.handReject(todo.value.id, handNote.value); handNote.value = ""; } }

// ── 日期时间：shadcn Calendar 只给「日期」，时间用分离的 HH:mm 输入，最终仍落回秒级时间戳 ──
const tz = () => getLocalTimeZone();
function tsToDateTime(ts: number | null | undefined): CalendarDateTime | null {
  if (!ts) return null;
  const z = fromDate(new Date(ts * 1000), tz());
  return new CalendarDateTime(z.year, z.month, z.day, z.hour, z.minute, 0, 0);
}
function dateToTs(d: DateValue | undefined, time: string, base: number | null | undefined): number | null {
  if (!d) return null;
  const [h, m] = (time || "18:00").split(":").map((n) => Number(n) || 0);
  const cd = new CalendarDateTime(d.year, d.month, d.day, h, m, 0, 0);
  return Math.floor(cd.toDate(tz()).getTime() / 1000);
}
const hhmm = (ts: number | null | undefined) => {
  if (!ts) return "18:00";
  const d = new Date(ts * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function setStart(v: DateValue | undefined) {
  const t = todo.value; if (!t) return;
  actions.updateTodo(t.id, { start_at: dateToTs(v, hhmm(t.start_at), t.start_at) });
}
function setDue(v: DateValue | undefined) {
  const t = todo.value; if (!t) return;
  actions.updateTodo(t.id, { due_at: dateToTs(v, hhmm(t.due_at), t.due_at) });
}
function setStartTime(v: string | number) {
  const t = todo.value; if (!t) return;
  const base = tsToDateTime(t.start_at);
  if (base) actions.updateTodo(t.id, { start_at: dateToTs(base, String(v), t.start_at) });
}
function setDueTime(v: string | number) {
  const t = todo.value; if (!t) return;
  const base = tsToDateTime(t.due_at);
  if (base) actions.updateTodo(t.id, { due_at: dateToTs(base, String(v), t.due_at) });
}
function fmtDay(d: DateValue | null | undefined) {
  if (!d) return "选择日期";
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

// 标题 / 备注：本地草稿，避免受控输入在每次刷新时丢焦点
const draftTitle = ref("");
const draftNotes = ref("");
watch(
  () => todo.value?.id,
  () => {
    draftTitle.value = String(todo.value?.title ?? "");
    draftNotes.value = String(todo.value?.notes ?? "");
  },
  { immediate: true },
);
function commitTitle() {
  const t = todo.value; if (!t) return;
  const v = draftTitle.value.trim();
  if (v && v !== t.title) actions.updateTodo(t.id, { title: v });
}
function commitNotes() {
  const t = todo.value; if (!t) return;
  if (draftNotes.value !== (t.notes ?? "")) actions.updateTodo(t.id, { notes: draftNotes.value });
}
function onDelete() {
  const t = todo.value; if (!t) return;
  actions.deleteTodo(t.id);
  toast("已移入回收站", { description: t.title });
}
</script>

<template>
  <Sheet v-model:open="visible">
    <SheetContent side="right" class="w-[440px] max-w-[92vw] sm:max-w-[440px] p-0 flex flex-col">
      <SheetHeader class="px-5 pt-4 pb-3 border-b border-[var(--sep)] shrink-0">
        <SheetTitle as="div" class="flex items-center gap-2.5 pr-8">
          <span class="dh-flag" :style="{ background: priTone[todo?.priority || 'None'] }" />
          <span class="dh-t">{{ todo?.title || '任务详情' }}</span>
        </SheetTitle>
        <SheetDescription class="sr-only">任务详情与编辑</SheetDescription>
      </SheetHeader>

      <div v-if="todo" class="td-body">
        <div class="quick">
          <Button
            variant="outline"
            size="sm"
            :class="todo.completed ? 'text-[var(--brand)] border-[var(--brand)]' : ''"
            @click="actions.toggleTodo(todo.id)"
          >
            <RotateCcw v-if="todo.completed" class="size-3.5" />
            <Check v-else class="size-3.5" />
            {{ todo.completed ? '标记未完成' : '标记完成' }}
          </Button>
          <div class="seg pri-seg">
            <button v-for="o in priOptions" :key="o.value" :class="{ on: todo.priority === o.value }"
              :style="todo.priority === o.value ? { color: priTone[o.value], background: priTone[o.value] + '22' } : {}"
              @click="actions.updateTodo(todo.id, { priority: o.value })">{{ o.label }}</button>
          </div>
        </div>

        <div class="fld">
          <Label for="td-title">标题</Label>
          <Textarea id="td-title" v-model="draftTitle" :rows="1" class="td-textarea" @blur="commitTitle" />
        </div>

        <div class="grid2">
          <div class="fld"><Label>清单</Label>
            <Select :model-value="String(todo.list_id)" @update:model-value="(v: any) => actions.updateTodo(todo!.id, { list_id: Number(v) })">
              <SelectTrigger size="sm" class="w-full">
                <span class="ldot" :style="{ background: hexOf((store.data?.lists.find((l) => l.id === todo!.list_id)?.color ?? 0x0062ce) as number) }" />
                <SelectValue placeholder="选择清单" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="l in (store.data?.lists ?? []).filter((x) => !x.archived)" :key="l.id" :value="String(l.id)">{{ l.name }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="fld"><Label>负责人</Label>
            <Select :model-value="todo.owner || ''" @update:model-value="(v: any) => actions.updateTodo(todo!.id, { owner: String(v ?? '') })">
              <SelectTrigger size="sm" class="w-full">
                <SelectValue placeholder="未指派" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="o in ownerOptions" :key="o" :value="o">{{ o }}</SelectItem>
              </SelectContent>
            </Select>
            <p class="hint">负责人可在人员花名册中管理</p>
          </div>
        </div>

        <div class="grid2 grid-dates">
          <div class="fld"><Label>开始</Label>
            <div class="dtrow">
              <Popover>
                <PopoverTrigger as-child>
                  <Button variant="outline" size="sm" class="dt-btn justify-start font-normal flex-1 min-w-0">
                    <span class="truncate">{{ fmtDay(tsToDateTime(todo.start_at)) }}</span>
                    <ChevronDown :size="14" class="ml-auto shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent class="w-auto p-0" align="start">
                  <Calendar
                    :model-value="tsToDateTime(todo.start_at) ?? undefined"
                    locale="zh-CN"
                    @update:model-value="(d) => setStart(d)"
                  />
                </PopoverContent>
              </Popover>
              <Input
                type="time"
                class="td-time"
                :model-value="hhmm(todo.start_at)"
                :disabled="!todo.start_at"
                @update:model-value="setStartTime"
              />
            </div>
          </div>
          <div class="fld"><Label>截止<span v-if="relDue(todo?.due_at)" class="due-tag" :class="relDue(todo?.due_at)!.tone">{{ relDue(todo?.due_at)!.text }}</span></Label>
            <div class="dtrow">
              <Popover>
                <PopoverTrigger as-child>
                  <Button variant="outline" size="sm" class="dt-btn justify-start font-normal flex-1 min-w-0">
                    <span class="truncate">{{ fmtDay(tsToDateTime(todo.due_at)) }}</span>
                    <ChevronDown :size="14" class="ml-auto shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent class="w-auto p-0" align="start">
                  <Calendar
                    :model-value="tsToDateTime(todo.due_at) ?? undefined"
                    locale="zh-CN"
                    @update:model-value="(d) => setDue(d)"
                  />
                </PopoverContent>
              </Popover>
              <Input
                type="time"
                class="td-time"
                :model-value="hhmm(todo.due_at)"
                :disabled="!todo.due_at"
                @update:model-value="setDueTime"
              />
            </div>
          </div>
        </div>

        <div class="fld"><Label>标签</Label>
          <TagsInput class="td-tags" :model-value="todo.tags ?? []" @update:model-value="(v: any) => actions.setTags(todo!.id, (v ?? []) as string[])">
            <TagsInputItem v-for="tag in todo.tags ?? []" :key="tag" :value="tag">
              <TagsInputItemText>{{ tag }}</TagsInputItemText>
              <TagsInputItemDelete />
            </TagsInputItem>
            <TagsInputInput placeholder="回车添加标签" />
          </TagsInput>
        </div>

        <div class="fld">
          <Label>依赖（前置任务）</Label>
          <Popover>
            <PopoverTrigger as-child>
              <Button variant="outline" size="sm" class="w-full justify-between font-normal">
                <span class="truncate">
                  {{ deps.length ? deps.map((d) => d!.title).join('、') : '无' }}
                </span>
                <span class="muted text-xs">选择…</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent class="w-[300px] p-1" align="start">
              <div class="deppick">
                <label v-for="t2 in depOptions" :key="t2.id" class="depopt">
                  <Checkbox
                    :model-value="selectedDeps.has(t2.id)"
                    @update:model-value="(v: any) => onDepSelect(t2.id, !!v)"
                  />
                  <span class="truncate">{{ t2.title }}</span>
                </label>
                <p v-if="!depOptions.length" class="hint px-2 py-3">没有可选的前置任务</p>
              </div>
            </PopoverContent>
          </Popover>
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
              <label class="subcheck">
                <Checkbox :model-value="s.completed" @update:model-value="() => actions.toggleSubtask(todo!.id, s.id)" />
                <span :class="{ done: s.completed }">{{ s.title }}</span>
              </label>
              <Button variant="ghost" size="icon-xs" class="mini" title="移除子任务" @click="actions.removeSubtask(todo!.id, s.id)"><X /></Button>
            </div>
            <div class="addsub">
              <Input v-model="sub" placeholder="新子任务，回车添加" class="flex-1" @keyup.enter="addSub" />
              <Button size="sm" @click="addSub"><Plus class="size-3.5" />添加</Button>
            </div>
          </div>
        </div>

        <!-- 附件 -->
        <div class="sec">
          <div class="sec-h"><span>附件（{{ attachments.length }}）</span>
            <Button variant="outline" size="sm" @click="pickFile"><FileText class="size-3.5" />添加</Button>
          </div>
          <div v-if="showPathInput" class="addsub" style="margin-bottom:8px">
            <Input v-model="manualPath" placeholder="粘贴文件或目录完整路径" class="flex-1" @keyup.enter="addManual" />
            <Button size="sm" @click="addManual">导入</Button>
          </div>
          <div class="attlist">
            <div v-for="a in attachments" :key="a.id" class="attwrap">
              <div class="att">
                <span class="att-ic">{{ a.kind === 'Dir' ? '📁' : '📄' }}</span>
                <div class="att-main">
                  <span class="att-n">{{ a.name }}</span>
                  <span class="att-s muted">{{ fmtSize(a.size) || '—' }} · {{ a.kind === 'Dir' ? '目录' : '文件' }}</span>
                </div>
                <Button v-if="a.kind === 'Dir'" variant="ghost" size="icon-xs" class="mini" :title="expanded === a.id ? '收起' : '展开一层'" @click="toggleExpand(a)">{{ expanded === a.id ? '▾' : '▸' }}</Button>
                <Button variant="ghost" size="icon-xs" class="mini" title="打开" @click="actions.openAttachment(todo.id, a.id)">↗</Button>
                <Button variant="ghost" size="icon-xs" class="mini" title="在文件夹中显示" @click="actions.revealAttachment(todo.id, a.id)"><FolderOpen /></Button>
                <Button variant="ghost" size="icon-xs" class="mini" title="移除" @click="actions.removeAttachment(todo.id, a.id)"><X /></Button>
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
            <Input v-model="toOwner" placeholder="转交给…" class="flex-1" list="owner-list" />
            <datalist id="owner-list">
              <option v-for="o in ownerOptions" :key="o" :value="o" />
            </datalist>
            <Input v-model="handNote" placeholder="备注（可空）" class="flex-1" />
            <Button size="sm" @click="doTransfer"><ClipboardList class="size-3.5" />指派</Button>
          </div>
          <div v-if="hs && hs.state === 'Waiting'" class="handctl" style="margin-top:8px">
            <Button variant="outline" size="sm" @click="doReport"><Check class="size-3.5" />对方反馈完成</Button>
          </div>
          <div v-if="hs && hs.state === 'AwaitingMe'" class="handctl" style="margin-top:8px">
            <Button size="sm" @click="actions.toggleTodo(todo.id)">验收通过</Button>
            <Button variant="destructive" size="sm" @click="doReject">退回</Button>
          </div>
          <div v-if="handLog.length" class="hand">
            <div v-for="(h, i) in handLog" :key="i" class="hrow">
              <span class="hdot" :class="h.kind.toLowerCase()" />
              <div><div><b>{{ handKindLabel[h.kind] }}</b> {{ h.note }}</div><div class="muted">{{ new Date(h.at * 1000).toLocaleString() }}</div></div>
            </div>
          </div>
        </div>

        <div class="fld" style="margin-top: 12px"><Label for="td-notes">备注</Label>
          <Textarea id="td-notes" v-model="draftNotes" :rows="3" placeholder="添加备注…" @blur="commitNotes" />
        </div>

        <div class="foot">
          <span class="time muted">创建于 {{ new Date((todo.created_at as number) * 1000).toLocaleDateString() }}</span>
          <AlertDialog v-if="!todo.deleted_at">
            <AlertDialogTrigger as-child>
              <Button variant="ghost" size="sm" class="text-[var(--danger)] hover:bg-[var(--danger-soft)]">移入回收站</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>移入回收站？</AlertDialogTitle>
                <AlertDialogDescription>任务会进入「回收站」，可在 30 天内从回收站视图恢复。</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction class="bg-[var(--danger-solid)] hover:bg-[var(--danger-solid)]/90" @click="onDelete">移入回收站</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button v-else size="sm" @click="actions.restoreTodo(todo!.id)">恢复任务</Button>
        </div>
      </div>
      <div v-else class="empty">未选择任务</div>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.dh-flag { width: 5px; height: 20px; border-radius: 3px; flex: none; }
.dh-t { font-size: 15px; font-weight: 700; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.td-body { flex: 1; overflow-y: auto; padding: 16px 20px 20px; }
.td-textarea { min-height: 40px; resize: none; }
.dtrow { display: flex; align-items: center; gap: 8px; }
.dtrow :deep(button.dt-btn) { height: 34px; border: 1px solid var(--border); border-radius: 10px; background: var(--input); color: var(--text); box-shadow: none; }
.dtrow :deep(button.dt-btn:hover) { border-color: var(--text-4); background: var(--panel); }
.td-time { width: 96px; flex: none; height: 34px; border: 1px solid var(--border); border-radius: 10px; background: var(--input); color: var(--text); padding: 0 8px; font-size: 13px; }
.quick { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.fld { margin-bottom: 15px; min-width: 0; }
.fld > label, .fld :deep([data-slot="label"]) { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-3); margin-bottom: 6px; font-weight: 600; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.grid-dates { grid-template-columns: 1fr; gap: 12px; }
.static { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--text); padding: 6px 0; }
.ldot { width: 9px; height: 9px; border-radius: 50%; }
.due-tag { font-size: 11px; padding: 1px 7px; border-radius: 9px; background: var(--chip); margin-left: auto; font-weight: 600; }
.due-tag.over { background: var(--danger-soft); color: var(--danger); }
.due-tag.today { background: var(--brand-soft); color: var(--brand); }
.deplist { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
.deppick { max-height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.depopt { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px; font-size: 13px; cursor: pointer; }
.depopt:hover { background: var(--hover); }
.sec { border-top: 1px solid var(--sep); padding-top: 12px; margin-top: 14px; }
.sec-h { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700; color: var(--text); margin-bottom: 10px; }
.prog { display: flex; align-items: center; gap: 8px; }
.ring { width: 22px; height: 22px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); position: relative; }
.ring::after { content: ""; position: absolute; inset: 4px; background: var(--panel); border-radius: 50%; }
.pcnt { font-size: 12px; color: var(--text-2); font-weight: 600; }
.subs { display: flex; flex-direction: column; gap: 2px; }
.subrow { display: flex; align-items: center; justify-content: space-between; padding: 4px 2px; }
.subcheck { display: flex; align-items: center; gap: 8px; font-size: 13px; cursor: pointer; min-width: 0; }
.done { text-decoration: line-through; color: var(--text-3); }
.mini { color: var(--text-4); }
.addsub { display: flex; gap: 8px; margin-top: 8px; }
.hint { font-size: 12px; color: var(--text-4); margin-top: 5px; }
.attlist { display: flex; flex-direction: column; gap: 6px; }
.att { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border-radius: 10px; background: var(--chip); }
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
