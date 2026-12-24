<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { store, actions, type ViewKey } from "../store";
import { api, isTauri } from "../backend";
import type { DataInfo } from "../types";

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
  } catch (e) {
    msg.value = "导出失败：" + e;
  } finally {
    busy.value = false;
  }
}
async function doImport() {
  const src = await pickDir();
  if (!src) return;
  if (!window.confirm("确定从该备份恢复？当前数据会先自动保留一份再被替换。")) return;
  busy.value = true;
  msg.value = "";
  try {
    await actions.importBackup(src);
    msg.value = isTauri ? "已恢复并重新载入" : "浏览器预览模拟恢复";
    info.value = await api.dataInfo();
  } catch (e) {
    msg.value = "恢复失败：" + e;
  } finally {
    busy.value = false;
  }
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
        <button class="toggle" :class="{ on: s.dark }" @click="set('dark', !s.dark)"><span /></button>
      </div>
      <div class="row">
        <div class="info"><div class="t">流畅模式</div><div class="d">关闭阴影与过渡动效，降低 GPU 开销，提升滚动流畅度</div></div>
        <button class="toggle" :class="{ on: s.smooth_mode }" @click="set('smooth_mode', !s.smooth_mode)"><span /></button>
      </div>
      <div class="row">
        <div class="info"><div class="t">滚动条样式</div><div class="d">滚动条显示方式：滚动时 / 悬停 / 常驻（默认）</div></div>
        <div class="seg">
          <button :class="{ on: s.scrollbar_mode === 0 }" @click="set('scrollbar_mode', 0)">滚动时</button>
          <button :class="{ on: s.scrollbar_mode === 1 }" @click="set('scrollbar_mode', 1)">悬停</button>
          <button :class="{ on: s.scrollbar_mode === 2 }" @click="set('scrollbar_mode', 2)">常驻</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-h">视图与提醒</div>
      <div class="row">
        <div class="info"><div class="t">默认视图</div><div class="d">启动时打开的视图</div></div>
        <div class="seg wrap">
          <button v-for="v in views" :key="v.v" :class="{ on: s.default_view === v.v }" @click="set('default_view', v.v)">{{ v.t }}</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">甘特默认缩放</div><div class="d">打开甘特视图时的初始档位（日 / 周 / 月）</div></div>
        <div class="seg">
          <button :class="{ on: s.default_zoom === 0 }" @click="set('default_zoom', 0)">日</button>
          <button :class="{ on: s.default_zoom === 1 }" @click="set('default_zoom', 1)">周</button>
          <button :class="{ on: s.default_zoom === 2 }" @click="set('default_zoom', 2)">月</button>
        </div>
      </div>
      <div class="row">
        <div class="info"><div class="t">每日摘要</div><div class="d">每日首次启动时汇总逾期 / 待验收 / 被阻塞并推送系统通知，同时在「提醒」页展示（桌面端需授权通知）</div></div>
        <button class="toggle" :class="{ on: s.daily_digest }" @click="set('daily_digest', !s.daily_digest)"><span /></button>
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
        <button class="toggle" :class="{ on: s.pipeline_enabled }" @click="set('pipeline_enabled', !s.pipeline_enabled)"><span /></button>
      </div>
    </section>

    <section class="card">
      <div class="card-h">数据与系统</div>
      <div class="row">
        <div class="info"><div class="t">开机自启</div><div class="d">登录系统后自动运行（仅桌面版生效）</div></div>
        <button class="toggle" :class="{ on: s.autostart }" @click="set('autostart', !s.autostart)"><span /></button>
      </div>
      <div class="row">
        <div class="info"><div class="t">关闭最小化到托盘</div><div class="d">点关闭按钮收进系统托盘而非退出</div></div>
        <button class="toggle" :class="{ on: s.close_to_taskbar }" @click="set('close_to_taskbar', !s.close_to_taskbar)"><span /></button>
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
        <button class="btn danger" @click="actions.clearTrash()">清空</button>
      </div>
    </section>

    <section class="card">
      <div class="card-h">标签管理</div>
      <div v-if="!tagRows.length" class="row"><div class="info"><div class="d">还没有标签，在任务详情里添加标签后会出现在这里</div></div></div>
      <div v-for="t in tagRows" :key="t.name" class="row">
        <div class="info tagrow">
          <span class="tdot" :style="{ background: t.color }" />
          <template v-if="editingTag === t.name">
            <input class="tagedit" v-model="tagEdit" @keyup.enter="commitTagEdit" @blur="commitTagEdit" />
          </template>
          <span v-else class="tname">{{ t.name }}</span>
          <span class="tcount">{{ t.count }} 进行中</span>
        </div>
        <div class="tacts">
          <button class="btn sm" @click="startTagEdit(t.name)">改名</button>
          <button class="btn sm danger" @click="actions.removeTag(t.name)">删除</button>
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
        <button class="btn" @click="openDataDir">打开目录</button>
      </div>
      <div class="row">
        <div class="info"><div class="t">导出备份</div><div class="d">把数据与附件成套复制到所选文件夹（含恢复说明）</div></div>
        <button class="btn primary" :disabled="busy" @click="doExport">导出…</button>
      </div>
      <div class="row">
        <div class="info"><div class="t">从备份恢复</div><div class="d">选择备份文件夹替换当前数据（恢复前自动保留现状）</div></div>
        <button class="btn" :disabled="busy" @click="doImport">恢复…</button>
      </div>
      <p v-if="msg" class="dbmsg">{{ msg }}</p>
    </section>
  </div>
</template>

<style scoped>
.sv { max-width: 860px; }
.pg { font-size: 24px; color: var(--text); margin-bottom: 16px; }
.card { background: var(--panel); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--sh-card); padding: 6px 18px; margin-bottom: 16px; }
.card-h { font-size: 12px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: var(--text-4); padding: 14px 0 6px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 13px 0; border-top: 1px solid var(--sep); }
.row:first-of-type { border-top: none; }
.info { min-width: 0; }
.t { font-size: 14px; font-weight: 600; color: var(--text); }
.d { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.toggle { width: 46px; height: 27px; border-radius: 14px; border: none; background: var(--border-strong); position: relative; transition: background 0.2s; flex: none; }
.toggle span { position: absolute; top: 3px; left: 3px; width: 21px; height: 21px; border-radius: 50%; background: #fff; box-shadow: 0 2px 5px rgba(0,0,0,0.25); transition: transform 0.2s; }
.toggle.on { background: var(--brand-solid); }
.toggle.on span { transform: translateX(19px); }
.seg { display: inline-flex; padding: 3px; gap: 2px; background: var(--chip); border-radius: 11px; border: 1px solid var(--border); }
.seg.wrap { flex-wrap: wrap; max-width: 320px; justify-content: flex-end; }
.seg button { border: none; background: transparent; color: var(--text-2); padding: 5px 11px; border-radius: 8px; font-size: 12px; font-weight: 600; }
.seg button.on { background: var(--panel); color: var(--brand); box-shadow: var(--sh-card); }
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
.tagedit { border: 1px solid var(--brand); background: var(--input); color: var(--text); border-radius: 8px; padding: 3px 8px; font-size: 14px; outline: none; }
.tacts { display: flex; gap: 8px; }
</style>