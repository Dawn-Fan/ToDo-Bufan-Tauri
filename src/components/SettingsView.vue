<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { toast } from "vue-sonner";
import { FolderOpen } from "@lucide/vue";
import { store, actions } from "../store";
import { api, isTauri } from "../backend";
import type { DataInfo } from "../types";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const s = computed(() => store.data?.settings ?? ({} as any));
const set = (k: string, v: unknown) => actions.setSettings({ [k]: v });

const views: { t: string; v: number }[] = [
  { t: "任务", v: 0 }, { t: "日历", v: 1 }, { t: "甘特", v: 2 },
  { t: "流水线", v: 3 }, { t: "统计", v: 4 }, { t: "人员", v: 5 },
];
function step(k: string, delta: number, min: number, max: number) {
  const cur = Number(s.value[k] ?? min);
  set(k, Math.max(min, Math.min(max, cur + delta)));
}

// ToggleGroup 的值是字符串；空串代表用户再次点击已选项取消选中，这里忽略以保持必选
function setSeg(key: string, v: unknown) {
  if (v === "" || v === undefined || v === null) return;
  set(key, Number(v));
}

// ── 数据与备份 ──
const info = ref<DataInfo | null>(null);
const busy = ref(false);
const msg = ref("");
onMounted(async () => {
  try {
    info.value = await api.dataInfo();
  } catch {
    info.value = null;
  }
});
const fmtB = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B");

async function pickDir(): Promise<string | null> {
  if (isTauri) {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const sel = await open({ directory: true, multiple: false });
      return typeof sel === "string" ? sel : null;
    } catch {
      return window.prompt("输入目标文件夹路径：") || null;
    }
  }
  return window.prompt("输入目标文件夹路径（浏览器预览为模拟）：") || null;
}
async function openDataDir() {
  if (!isTauri) {
    msg.value = "浏览器预览不支持打开系统目录，请用桌面版";
    return;
  }
  try {
    await api.openDataDir();
    msg.value = "已在资源管理器中打开数据目录";
  } catch (e) {
    msg.value = "打开失败：" + e;
  }
}
async function doExport() {
  const root = await pickDir();
  if (!root) return;
  busy.value = true;
  msg.value = "";
  try {
    const path = await api.exportBackup(root);
    msg.value = isTauri ? "已导出到：" + path : "浏览器预览仅模拟导出（真机会生成备份文件夹）";
    toast.success("备份已导出");
  } catch (e) {
    msg.value = "导出失败：" + e;
    toast.error("导出失败", { description: String(e) });
  } finally {
    busy.value = false;
  }
}

// 恢复分两步：先在对话框里选文件夹，再点确认才真正导入（防误触）
const restoreOpen = ref(false);
const restoreSrc = ref("");
async function chooseRestoreSrc() {
  const src = await pickDir();
  if (src) restoreSrc.value = src;
}
async function doImport() {
  const src = restoreSrc.value;
  if (!src) return;
  restoreOpen.value = false;
  busy.value = true;
  msg.value = "";
  try {
    await actions.importBackup(src);
    msg.value = isTauri ? "已恢复并重新载入" : "浏览器预览模拟恢复";
    info.value = await api.dataInfo();
    toast.success("已从备份恢复");
  } catch (e) {
    msg.value = "恢复失败：" + e;
    toast.error("恢复失败", { description: String(e) });
  } finally {
    busy.value = false;
    restoreSrc.value = "";
  }
}
function onClearTrash() {
  actions.clearTrash();
  toast("回收站已清空");
}

// ── 标签管理 ──
const tagRows = computed(() => {
  const defs = (store.data?.tags as { name: string; color: number }[]) ?? [];
  const todos = store.data?.todos ?? [];
  return defs.map((d) => ({
    name: d.name,
    color: "#" + (d.color >>> 0).toString(16).padStart(6, "0"),
    count: todos.filter((t) => !t.deleted_at && !t.completed && (t.tags ?? []).includes(d.name)).length,
  }));
});
const editingTag = ref<string | null>(null);
const tagEdit = ref("");
function startTagEdit(name: string) { editingTag.value = name; tagEdit.value = name; }
function commitTagEdit() {
  if (editingTag.value && tagEdit.value.trim() && tagEdit.value.trim() !== editingTag.value)
    actions.renameTag(editingTag.value, tagEdit.value.trim());
  editingTag.value = null;
}
</script>

<template>
  <div class="sv">
    <section class="card">
      <div class="card-h">外观</div>
      <div class="row">
        <div class="info"><div class="t">深色主题</div><div class="d">界面切换为靛紫夜色配色</div></div>
        <Switch :model-value="!!s.dark" aria-label="深色主题" @update:model-value="(v: any) => set('dark', !!v)" />
      </div>
      <div class="row">
        <div class="info"><div class="t">流畅模式</div><div class="d">关闭阴影与过渡动效，降低 GPU 开销，提升滚动流畅度</div></div>
        <Switch :model-value="!!s.smooth_mode" aria-label="流畅模式" @update:model-value="(v: any) => set('smooth_mode', !!v)" />
      </div>
      <div class="row">
        <div class="info"><div class="t">滚动条样式</div><div class="d">滚动条显示方式：滚动时 / 悬停 / 常驻（默认）</div></div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          :model-value="String(s.scrollbar_mode ?? 2)"
          @update:model-value="(v: any) => setSeg('scrollbar_mode', v)"
        >
          <ToggleGroupItem value="0">滚动时</ToggleGroupItem>
          <ToggleGroupItem value="1">悬停</ToggleGroupItem>
          <ToggleGroupItem value="2">常驻</ToggleGroupItem>
        </ToggleGroup>
      </div>
    </section>

    <section class="card">
      <div class="card-h">视图与提醒</div>
      <div class="row">
        <div class="info"><div class="t">默认视图</div><div class="d">启动时打开的视图</div></div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          class="flex-wrap justify-end max-w-[320px]"
          :model-value="String(s.default_view ?? 0)"
          @update:model-value="(v: any) => setSeg('default_view', v)"
        >
          <ToggleGroupItem v-for="v in views" :key="v.v" :value="String(v.v)">{{ v.t }}</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div class="row">
        <div class="info"><div class="t">甘特默认缩放</div><div class="d">打开甘特视图时的初始档位（日 / 周 / 月）</div></div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          :model-value="String(s.default_zoom ?? 1)"
          @update:model-value="(v: any) => setSeg('default_zoom', v)"
        >
          <ToggleGroupItem value="0">日</ToggleGroupItem>
          <ToggleGroupItem value="1">周</ToggleGroupItem>
          <ToggleGroupItem value="2">月</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div class="row">
        <div class="info"><div class="t">每日摘要</div><div class="d">每日首次启动时汇总逾期 / 待验收 / 被阻塞并推送系统通知，同时在「提醒」页展示（桌面端需授权通知）</div></div>
        <Switch :model-value="!!s.daily_digest" aria-label="每日摘要" @update:model-value="(v: any) => set('daily_digest', !!v)" />
      </div>
      <div class="row">
        <div class="info"><div class="t">每组提醒数</div><div class="d">提醒页 / 通知里同组任务最多展示条数（2–10）</div></div>
        <div class="stepper">
          <button @click="step('reminder_per_group', -1, 2, 10)">−</button>
          <span>{{ s.reminder_per_group }}</span>
          <button @click="step('reminder_per_group', 1, 2, 10)">＋</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">跟催宽限</div><div class="d">派出任务逾期超过多少天计入「该催了」（1–14 天）</div></div>
        <div class="stepper">
          <button @click="step('chase_grace_days', -1, 1, 14)">−</button>
          <span>{{ s.chase_grace_days }}</span>
          <button @click="step('chase_grace_days', 1, 1, 14)">＋</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-h">显示密度</div>
      <div class="row">
        <div class="info"><div class="t">甘特条标题字数</div><div class="d">超出截断，同时影响月视图每天列宽（8–30 字）</div></div>
        <div class="stepper">
          <button @click="step('bar_title_chars', -1, 8, 30)">−</button><span>{{ s.bar_title_chars }}</span><button @click="step('bar_title_chars', 1, 8, 30)">＋</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">日历每格上限</div><div class="d">每天最多显示的条数，超出折成「+N」（1–6）</div></div>
        <div class="stepper">
          <button @click="step('calendar_cell_max', -1, 1, 6)">−</button><span>{{ s.calendar_cell_max }}</span><button @click="step('calendar_cell_max', 1, 1, 6)">＋</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">标签每行数</div><div class="d">任务行内最多直接显示的标签数，其余折成「+N」（1–8）</div></div>
        <div class="stepper">
          <button @click="step('tags_per_row', -1, 1, 8)">−</button><span>{{ s.tags_per_row }}</span><button @click="step('tags_per_row', 1, 1, 8)">＋</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">启用流水线看板</div><div class="d">在导航显示流水线，管理需求阶段</div></div>
        <Switch :model-value="!!s.pipeline_enabled" aria-label="启用流水线看板" @update:model-value="(v: any) => set('pipeline_enabled', !!v)" />
      </div>
    </section>

    <section class="card">
      <div class="card-h">数据与系统</div>
      <div class="row">
        <div class="info"><div class="t">开机自启</div><div class="d">登录系统后自动运行（仅桌面版生效）</div></div>
        <Switch :model-value="!!s.autostart" aria-label="开机自启" @update:model-value="(v: any) => set('autostart', !!v)" />
      </div>
      <div class="row">
        <div class="info"><div class="t">关闭最小化到托盘</div><div class="d">点关闭按钮收进系统托盘而非退出</div></div>
        <Switch :model-value="!!s.close_to_taskbar" aria-label="关闭最小化到托盘" @update:model-value="(v: any) => set('close_to_taskbar', !!v)" />
      </div>
      <div class="row">
        <div class="info"><div class="t">回收站保留</div><div class="d">已删任务自动清理前的保留时长（7–90 天）与条数（50–2000 条）</div></div>
        <div class="steplist">
          <div class="stepper"><button @click="step('trash_keep_days', -1, 7, 90)">−</button><span>{{ s.trash_keep_days }} 天</span><button @click="step('trash_keep_days', 1, 7, 90)">＋</button></div>
          <div class="stepper"><button @click="step('trash_keep_count', -10, 50, 2000)">−</button><span>{{ s.trash_keep_count }} 条</span><button @click="step('trash_keep_count', 10, 50, 2000)">＋</button></div>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">备份保留数</div><div class="d">每日自动备份保留份数，超出后清理最旧的（3–60 份）</div></div>
        <div class="stepper"><button @click="step('backup_keep', -1, 3, 60)">−</button><span>{{ s.backup_keep }}</span><button @click="step('backup_keep', 1, 3, 60)">＋</button></div>
      </div>
      <div class="row danger">
        <div class="info"><div class="t">清空回收站</div><div class="d">永久删除所有已软删的任务与需求，不可撤销</div></div>
        <AlertDialog>
          <AlertDialogTrigger as-child>
            <Button variant="outline" size="sm" class="text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]">清空</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>永久清空回收站？</AlertDialogTitle>
              <AlertDialogDescription>所有已删除的任务与需求会被永久删除，无法恢复。</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction class="bg-[var(--danger-solid)] hover:bg-[var(--danger-solid)]/90" @click="onClearTrash">永久清空</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>

    <section class="card">
      <div class="card-h">标签管理</div>
      <div v-if="!tagRows.length" class="row"><div class="info"><div class="d">还没有标签，在任务详情里添加标签后会出现在这里</div></div></div>
      <div v-for="t in tagRows" :key="t.name" class="row">
        <div class="info tagrow">
          <span class="tdot" :style="{ background: t.color }" />
          <template v-if="editingTag === t.name">
            <Input class="h-7 w-32" v-model="tagEdit" @keyup.enter="commitTagEdit" @blur="commitTagEdit" />
          </template>
          <span v-else class="tname">{{ t.name }}</span>
          <span class="tcount">{{ t.count }} 进行中</span>
        </div>
        <div class="tacts">
          <Button variant="outline" size="sm" @click="startTagEdit(t.name)">改名</Button>
          <Button variant="ghost" size="sm" class="text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]" @click="actions.removeTag(t.name)">删除</Button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-h">数据与备份</div>
      <div class="row">
        <div class="info">
          <div class="t">存储位置</div>
          <div class="d mono">{{ info?.data_dir || '读取中…' }}</div>
          <div class="d" v-if="info">附件：{{ fmtB(info.bytes) }}{{ info.capped ? '（较多，未完全统计）' : '' }} · {{ info.files }} 个文件</div>
        </div>
        <Button variant="outline" size="sm" @click="openDataDir">打开目录</Button>
      </div>
      <div class="row">
        <div class="info"><div class="t">导出备份</div><div class="d">把数据与附件成套复制到所选文件夹（含恢复说明）</div></div>
        <Button size="sm" :disabled="busy" @click="doExport">导出…</Button>
      </div>
      <div class="row">
        <div class="info"><div class="t">从备份恢复</div><div class="d">选择备份文件夹替换当前数据（恢复前自动保留现状）</div></div>
        <Button variant="outline" size="sm" :disabled="busy" @click="restoreSrc = ''; restoreOpen = true">恢复…</Button>
      </div>
      <p v-if="msg" class="dbmsg">{{ msg }}</p>
    </section>

    <AlertDialog :open="restoreOpen" @update:open="(v: any) => (restoreOpen = !!v)">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>从备份恢复？</AlertDialogTitle>
          <AlertDialogDescription>当前数据会先自动保留一份，然后被所选备份替换。请先选择备份文件夹。</AlertDialogDescription>
        </AlertDialogHeader>
        <div class="srcrow">
          <div class="srcpath" :class="{ empty: !restoreSrc }">{{ restoreSrc || '尚未选择备份文件夹' }}</div>
          <Button variant="outline" size="sm" @click="chooseRestoreSrc"><FolderOpen class="size-3.5" />选择…</Button>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel @click="restoreSrc = ''">取消</AlertDialogCancel>
          <AlertDialogAction :disabled="!restoreSrc" class="bg-[var(--danger-solid)] hover:bg-[var(--danger-solid)]/90" @click="doImport">开始恢复</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<style scoped>
.sv { max-width: 860px; }
.card { background: var(--panel); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--sh-card); padding: 6px 18px; margin-bottom: 16px; }
.card-h { font-size: 12px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: var(--text-4); padding: 14px 0 6px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 13px 0; border-top: 1px solid var(--sep); }
.row:first-of-type { border-top: none; }
.info { min-width: 0; }
.t { font-size: 14px; font-weight: 600; color: var(--text); }
.d { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.stepper { display: inline-flex; align-items: center; background: var(--chip); border: 1px solid var(--border); border-radius: 11px; overflow: hidden; flex: none; }
.stepper button { border: none; background: transparent; color: var(--text-2); width: 30px; height: 30px; font-size: 16px; }
.stepper button:hover { background: var(--hover); color: var(--brand); }
.stepper span { min-width: 48px; text-align: center; font-size: 13px; font-weight: 700; color: var(--text); }
.steplist { display: flex; gap: 10px; }
.row.danger .t { color: var(--danger); }
.mono { font-family: ui-monospace, "Consolas", monospace; font-size: 11px; word-break: break-all; }
.dbmsg { font-size: 12px; color: var(--brand); margin: 4px 0 10px; }
.tagrow { display: flex; align-items: center; gap: 10px; }
.tdot { width: 12px; height: 12px; border-radius: 4px; flex: none; }
.tname { font-size: 14px; font-weight: 600; color: var(--text); }
.tcount { font-size: 12px; color: var(--text-3); }
.tacts { display: flex; gap: 8px; }
.srcrow { display: flex; align-items: center; gap: 8px; }
.srcpath { flex: 1; min-width: 0; font-size: 12px; padding: 6px 10px; border: 1px solid var(--border); border-radius: var(--r-ctrl); background: var(--input); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.srcpath.empty { color: var(--text-4); }
</style>
