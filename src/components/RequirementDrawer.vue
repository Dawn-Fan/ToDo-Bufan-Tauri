<script setup lang="ts">
import { computed } from "vue";
import { CalendarDateTime, fromDate, getLocalTimeZone, type DateValue } from "@internationalized/date";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { store, actions, reqById, devTasksOf, sortedStages, hexOf, priColor, relDue, allOwners, readableOn } from "../store";
import type { Priority } from "../types";
import AddDevTask from "./AddDevTask.vue";

const req = computed(() => reqById(store.selectedReqId));
const visible = computed({
  get: () => store.selectedReqId !== null,
  set: (v: boolean) => { if (!v) actions.openReq(null); },
});
const owners = computed(() => allOwners());
const priOptions: { label: string; value: Priority }[] = [
  { label: "高", value: "High" }, { label: "中", value: "Medium" }, { label: "低", value: "Low" }, { label: "无", value: "None" },
];
const devTasks = computed(() => (req.value ? devTasksOf(req.value.id) : []));
const progress = computed(() => {
  const done = devTasks.value.filter((d) => d.completed).length;
  return { done, total: devTasks.value.length, pct: devTasks.value.length ? Math.round((done / devTasks.value.length) * 100) : 0 };
});
const listName = computed(() => store.data?.lists.find((l) => l.id === req.value?.list_id)?.name ?? "");
const curStageIdx = computed(() => sortedStages.value.findIndex((s) => s.id === req.value?.stage_id));
const due = computed(() => relDue(req.value?.due_at));
const patch = (p: Record<string, unknown>) => { if (req.value) actions.updateRequirement(req.value.id, p); };
function setStage(id: number | null) { if (req.value) actions.moveRequirementStage(req.value.id, id); }

// 期望上线为「日期」语义，写入秒级时间戳时固定 18:00（与自然语言解析一致）
const tz = () => getLocalTimeZone();
function tsToDate(ts: number | null | undefined): CalendarDateTime | null {
  if (!ts) return null;
  const z = fromDate(new Date(ts * 1000), tz());
  return new CalendarDateTime(z.year, z.month, z.day, 18, 0, 0, 0);
}
function dateToTs(d: DateValue | undefined): number | null {
  if (!d) return null;
  const cd = new CalendarDateTime(d.year, d.month, d.day, 18, 0, 0, 0);
  return Math.floor(cd.toDate(tz()).getTime() / 1000);
}
function fmtDay(d: DateValue | null | undefined) {
  if (!d) return "选择期望上线";
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}
</script>

<template>
  <Sheet v-model:open="visible">
    <SheetContent side="right" class="w-[420px] max-w-[92vw] sm:max-w-[420px] p-0 flex flex-col">
      <SheetHeader class="px-5 pt-4 pb-3 border-b border-[var(--sep)] shrink-0">
        <SheetTitle as="div" class="dh-t">{{ req?.title || '需求详情' }}</SheetTitle>
        <SheetDescription class="sr-only">需求详情与阶段流转</SheetDescription>
      </SheetHeader>

      <div v-if="req" class="form rd-body">
        <div class="tags">
          <span class="stag" :style="{ background: priColor[req.priority], color: readableOn(priColor[req.priority]) }">{{ req.priority === 'High' ? '高优先' : req.priority === 'Medium' ? '中优先' : req.priority === 'Low' ? '低优先' : '无优先' }}</span>
          <span class="stag soft">清单 · {{ listName }}</span>
          <span v-if="due" class="stag" :class="due.tone">期望 {{ due.text }}</span>
        </div>

        <!-- 阶段流转 -->
        <div class="sec">
          <div class="sec-t">阶段流转</div>
          <div class="flow">
            <button
              v-for="(st, i) in sortedStages"
              :key="st.id"
              class="fstep"
              :class="{ done: i <= curStageIdx, cur: i === curStageIdx }"
              :style="i <= curStageIdx ? { background: hexOf(st.color), borderColor: hexOf(st.color), color: readableOn(hexOf(st.color)) } : {}"
              @click="setStage(st.id)"
            >
              <span class="fdot">{{ i + 1 }}</span>{{ st.name }}
            </button>
          </div>
        </div>

        <div class="fld"><Label>标题</Label>
          <Input
            :model-value="req.title"
            @update:model-value="(v) => { if (req) req.title = String(v); }"
            @blur="patch({ title: req.title })"
          />
        </div>

        <div class="grid2">
          <div class="fld"><Label>负责人</Label>
            <Select :model-value="req.owner || ''" @update:model-value="(v: any) => patch({ owner: String(v ?? '') })">
              <SelectTrigger size="sm" class="w-full">
                <SelectValue placeholder="未指派" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="o in owners" :key="o" :value="o">{{ o }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="fld"><Label>优先级</Label>
            <Select :model-value="req.priority" @update:model-value="(v: any) => patch({ priority: v })">
              <SelectTrigger size="sm" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="o in priOptions" :key="o.value" :value="o.value">{{ o.label }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div class="fld"><Label>来源</Label>
          <Input
            :model-value="req.source"
            placeholder="如：客户 / 内部 / 监管"
            @update:model-value="(v) => { if (req) req.source = String(v); }"
            @blur="patch({ source: req.source })"
          />
        </div>

        <div class="fld"><Label>期望上线</Label>
          <div class="dtrow">
            <Popover>
              <PopoverTrigger as-child>
                <Button variant="outline" size="sm" class="justify-start font-normal flex-1 min-w-0">
                  {{ fmtDay(tsToDate(req.due_at)) }}
                </Button>
              </PopoverTrigger>
              <PopoverContent class="w-auto p-0" align="start">
                <Calendar
                  :model-value="tsToDate(req.due_at) ?? undefined"
                  locale="zh-CN"
                  @update:model-value="(d) => patch({ due_at: dateToTs(d) })"
                />
              </PopoverContent>
            </Popover>
            <Button v-if="req.due_at" variant="ghost" size="sm" class="text-[var(--text-3)]" @click="patch({ due_at: null })">清除</Button>
          </div>
        </div>

        <!-- 留痕 -->
        <div v-if="req.stage_log?.length" class="sec">
          <div class="sec-t">流转留痕</div>
          <div class="logs">
            <div v-for="(l, i) in req.stage_log" :key="i" class="log">
              <span class="ldot" />
              <div>
                <div>{{ l.from ?? '新建' }} → {{ l.to ?? '未归类' }}</div>
                <div class="muted">{{ new Date(l.at * 1000).toLocaleString() }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- 开发任务 -->
        <div class="sec">
          <div class="sec-t">
            <span>开发任务</span>
            <span class="ring" :style="{ '--p': progress.pct }"><b>{{ progress.done }}/{{ progress.total }}</b></span>
          </div>
          <div class="devlist">
            <div v-for="d in devTasks" :key="d.id" class="devrow">
              <label class="devcheck">
                <Checkbox :model-value="d.completed" @update:model-value="() => actions.toggleTodo(d.id)">
                  <span class="sr-only">{{ d.title }}</span>
                </Checkbox>
                <span :class="{ done: d.completed }">{{ d.title }}</span>
              </label>
              <button class="mini del" title="删除开发任务" @click="actions.deleteTodo(d.id)">✕</button>
            </div>
            <div v-if="devTasks.length === 0" class="empty">暂无开发任务</div>
          </div>
          <AddDevTask :req-id="req.id" />
        </div>

        <div class="danger">
          <AlertDialog>
            <AlertDialogTrigger as-child>
              <Button variant="outline" size="sm" class="text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]">删除需求</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>删除需求？</AlertDialogTitle>
                <AlertDialogDescription>删除后仅解除关联，其开发任务不会被删除。确认？</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction @click="actions.deleteRequirement(req!.id)">删除需求</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.rd-body { padding: 16px 20px 24px; overflow-y: auto; flex: 1; }
.dh-t { font-size: 16px; font-weight: 700; color: var(--text); }
.form { display: flex; flex-direction: column; gap: 8px; }
.fld { display: flex; flex-direction: column; gap: 5px; }
.fld :deep(label) { font-size: 12px; color: var(--text-3); font-weight: 600; }
.tags { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
.stag { font-size: 11px; font-weight: 700; color: #fff; padding: 3px 10px; border-radius: 9px; }
.stag.soft { background: var(--chip); color: var(--text-2); }
.stag.over { background: var(--danger); }
.stag.today { background: var(--brand-solid); }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.sec { border-top: 1px solid var(--sep); padding-top: 12px; margin-top: 8px; }
.sec-t { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 700; color: var(--text); margin-bottom: 10px; }
.flow { display: flex; flex-wrap: wrap; gap: 6px; }
.fstep { display: flex; align-items: center; gap: 5px; border: 1px solid var(--border); background: var(--chip); color: var(--text-3); padding: 5px 10px; border-radius: 10px; font-size: 12px; font-weight: 600; transition: background 0.15s, border-color 0.15s, color 0.15s; }
.fstep:hover { border-color: var(--brand); }
.fstep.done { border-color: transparent; }
.fstep.cur { box-shadow: 0 0 0 2px var(--brand-soft); font-weight: 800; }
.fdot { width: 15px; height: 15px; border-radius: 50%; background: rgba(255,255,255,0.3); display: grid; place-items: center; font-size: 10px; }
.fstep:not(.done) .fdot { background: var(--border-strong); }
.logs { display: flex; flex-direction: column; gap: 10px; }
.log { display: flex; gap: 10px; font-size: 12.5px; color: var(--text); }
.ldot { width: 8px; height: 8px; border-radius: 50%; background: var(--brand); margin-top: 5px; flex: none; }
.muted { color: var(--text-3); font-size: 11px; }
.ring { width: 40px; height: 40px; border-radius: 50%; background: conic-gradient(var(--success) calc(var(--p) * 1%), var(--chip) 0); display: grid; place-items: center; }
.ring b { width: 30px; height: 30px; border-radius: 50%; background: var(--panel); display: grid; place-items: center; font-size: 9px; color: var(--text); }
.devlist { display: flex; flex-direction: column; gap: 4px; margin: 6px 0; }
.devrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.devcheck { display: flex; align-items: center; gap: 8px; cursor: pointer; font-size: var(--fs-base); color: var(--text); min-width: 0; }
.devcheck :deep([data-slot="checkbox"]) { width: 16px; height: 16px; flex: none; }
.done { text-decoration: line-through; color: var(--text-3); }
.empty { padding: 18px 0; text-align: center; color: var(--text-3); font-size: var(--fs-sm); background: var(--input); border: 1px dashed var(--border); border-radius: var(--r-card); }
.mini.del { border: none; background: transparent; color: var(--text-4); cursor: pointer; padding: 2px 6px; border-radius: 6px; }
.mini.del:hover { color: var(--danger); background: var(--danger-soft); }
.danger { margin-top: 18px; }
.dtrow { display: flex; gap: 6px; align-items: center; }
</style>
