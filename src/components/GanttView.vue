<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from "vue";
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api } from "../backend";
import { store, actions, todoById, hexOf } from "../store";
import type { GanttData, GanttBar } from "../types";

const NAME_W = 190;
// 0 日 / 1 周 / 2 月：初始档位读取 settings.default_zoom（核心 clamp 0–2）。
const savedZoom = () => Math.min(2, Math.max(0, Number(store.data?.settings?.default_zoom ?? 1)));
const zoom = ref(savedZoom());
const zoomVal = computed({
  get: () => String(zoom.value),
  set: (v: string) => {
    if (v !== "") zoom.value = Number(v);
  },
});
// 今日（本地 YYYY-MM-DD），用于表头「今天」列高亮。
const todayStr = computed(() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
});
const offset = ref(0);
const availW = ref(900);
const loading = ref(true);
const gd = ref<GanttData | null>(null);
const wrap = ref<HTMLElement | null>(null);
const scrollEl = ref<HTMLElement | null>(null);

const zooms = [
  { v: 0, t: "日" },
  { v: 1, t: "周" },
  { v: 2, t: "月" },
];

async function fetchGantt() {
  loading.value = true;
  const w = wrap.value?.clientWidth ? wrap.value.clientWidth - NAME_W - 8 : 900;
  availW.value = Math.max(360, w);
  try {
    gd.value = await api.ganttData(zoom.value, availW.value, offset.value);
  } catch (e) {
    console.error("gantt_data 失败", e);
    gd.value = null;
  } finally {
    loading.value = false;
  }
}
function reflow() {
  fetchGantt();
}
onMounted(async () => {
  await nextTick();
  fetchGantt();
  window.addEventListener("resize", reflow);
});
onBeforeUnmount(() => window.removeEventListener("resize", reflow));
watch(() => store.data, () => fetchGantt());
watch(zoom, () => {
  offset.value = 0;
  fetchGantt();
});
watch(offset, fetchGantt);
// 在设置页改了「甘特默认缩放」时，已打开的甘特视图同步切换档位。
watch(savedZoom, (z) => {
  if (z !== zoom.value) zoom.value = z;
});

function setZoom(z: number) {
  zoom.value = z;
}
function pan(dir: number) {
  // 步长对齐 core nav_step：日 1 天 / 周 7 天 / 月 31 天（月档会吸附到当月 1 号，故 +31 必进下月）
  offset.value += dir * (zoom.value === 0 ? 1 : zoom.value === 1 ? 7 : 31);
}
function goToday() {
  offset.value = 0;
}

const barColor = (b: GanttBar): string => {
  if (b.completed) return "var(--success)";
  if (b.overdue) return "var(--danger)";
  if (b.tag_color) return hexOf(b.tag_color);
  const m: Record<string, string> = {
    High: "var(--danger)",
    Medium: "var(--warn)",
    Low: "var(--info)",
    None: "var(--brand)",
  };
  return m[b.priority] || m.None;
};

// 拖动改期：move=整体平移；start/end=只调开始或截止时间（拖条的左右边缘）
type DragMode = "move" | "start" | "end";
const drag = ref<{ id: number; mode: DragMode; x0: number; dx: number } | null>(null);
// 真实拖动结束后浏览器还会补发一次 click；用位移阈值抑制，避免拖完误开详情抽屉
let dragMoved = false;
function onBarDown(e: PointerEvent, b: GanttBar, mode: DragMode = "move") {
  try {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  } catch {
    /* 无活动指针（如程序化事件）时忽略，不影响后续拖动状态 */
  }
  dragMoved = false;
  drag.value = { id: b.todo_id, mode, x0: e.clientX, dx: 0 };
}
function onBarMove(e: PointerEvent) {
  if (drag.value) {
    drag.value.dx = e.clientX - drag.value.x0;
    if (Math.abs(drag.value.dx) > 4) dragMoved = true;
  }
}
function barStyle(b: GanttBar) {
  let left = b.x;
  let width = b.width;
  const d = drag.value && drag.value.id === b.todo_id ? drag.value : null;
  if (d) {
    if (d.mode === "move") left = b.x + d.dx;
    else if (d.mode === "start") {
      const dx = Math.min(d.dx, b.width - 24);
      left = b.x + dx;
      width = b.width - dx;
    } else {
      width = Math.max(24, b.width + d.dx);
    }
  }
  return { left: left + "px", width: width + "px", background: barColor(b) };
}
function onBarUp() {
  const d = drag.value;
  drag.value = null;
  if (!d || !gd.value) return;
  const pxD = gd.value.px_per_day || 1;
  const t = todoById(d.id);
  if (!t) return;
  const DAY = 86400;
  // 与 core drag_delta_secs 语义对齐：日档按小时量化（窗口仅一天，按天取整会把任何拖动归零），周/月档按天量化
  let delta: number;
  if (gd.value.zoom === 0) delta = Math.round(d.dx / (pxD / 24)) * 3600;
  else delta = Math.round(d.dx / pxD) * DAY;
  if (!delta) return;
  const patch: Record<string, unknown> = {};
  if (d.mode === "move") {
    const hasStart = !!t.start_at;
    const hasDue = !!t.due_at;
    if (!hasStart && !hasDue) return;
    if (hasStart) patch.start_at = (t.start_at as number) + delta;
    if (hasDue) patch.due_at = (t.due_at as number) + delta;
  } else if (d.mode === "start") {
    if (!t.due_at && !t.start_at) return;
    const bar = gd.value.bars.find((x) => x.todo_id === d.id);
    const spanSecs = bar ? Math.round((bar.width / pxD) * DAY) : 3600;
    const effStart = t.start_at ?? (t.due_at as number) - spanSecs;
    let ns = effStart + delta;
    if (t.due_at) ns = Math.min(ns, (t.due_at as number) - 3600);
    patch.start_at = ns;
  } else {
    if (!t.due_at && !t.start_at) return;
    const effDue = t.due_at ?? (t.start_at as number);
    let nd = effDue + delta;
    if (t.start_at) nd = Math.max(nd, (t.start_at as number) + 3600);
    patch.due_at = nd;
  }
  actions.updateTodo(d.id, patch);
}
function onBarClick(id: number) {
  if (dragMoved) {
    dragMoved = false;
    return;
  }
  actions.openTodo(id);
}
</script>

<template>
  <div class="gw">
    <div class="tb">
      <ToggleGroup v-model:model-value="zoomVal" type="single" class="seg" aria-label="缩放档位">
        <ToggleGroupItem v-for="z in zooms" :key="z.v" :value="String(z.v)">{{ z.t }}</ToggleGroupItem>
      </ToggleGroup>
      <div class="nav">
        <Button variant="ghost" size="icon-sm" aria-label="向前" @click="pan(-1)"><ChevronLeft :size="15" /></Button>
        <Button variant="outline" size="sm" class="today-btn" @click="goToday">回到今天</Button>
        <Button variant="ghost" size="icon-sm" aria-label="向后" @click="pan(1)"><ChevronRight :size="15" /></Button>
      </div>
      <div v-if="gd" class="range muted">{{ gd.start }} → 共 {{ gd.days }} 天 · {{ gd.zoom_label }}档</div>
      <div class="spacer" />
      <div class="hint muted">拖动条形按天改期 · 点击打开任务</div>
    </div>

    <div ref="wrap" class="gantt glass-strong">
      <p v-if="loading" class="ld">计算排程…</p>
      <div v-else-if="!gd || !gd.bars.length" class="empty">
        {{ gd && gd.zoom === 0 ? "日视图只显示落在当天的任务——今天没有带日期的任务" : "暂无带起止日期的任务" }}
        <template v-if="gd && gd.zoom === 0">
          ，可切到
          <button class="lnk" @click="setZoom(1)">周视图</button>
          查看前后安排
        </template>
      </div>
      <div v-else ref="scrollEl" class="scroll" @pointermove="onBarMove" @pointerup="onBarUp">
        <div class="inner" :style="{ width: NAME_W + gd.total_width + 'px' }">
          <!-- 表头 -->
          <div class="hrow">
            <div class="hname" :style="{ width: NAME_W + 'px' }">任务</div>
            <div class="hright" :style="{ width: gd.total_width + 'px' }">
              <div class="htop">
                <div v-for="(c, i) in gd.top" :key="'t' + i" class="topc" :style="{ left: c.x + 'px', width: c.width + 'px' }">{{ c.label }}</div>
              </div>
              <div class="hbot">
                <div
                  v-for="(t, i) in gd.bottom"
                  :key="'b' + i"
                  class="botc"
                  :class="{ wk: t.is_weekend, today: t.date === todayStr }"
                  :style="{ left: t.x + 'px', width: t.width + 'px' }"
                >
                  <span class="bl">{{ t.label }}</span>
                  <span class="bs">{{ t.sub }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="gbody">
            <!-- 今日线 -->
            <div v-if="gd.today_x != null" class="todayline" :style="{ left: NAME_W + gd.today_x + 'px' }"><span class="tbadge">今天</span></div>
            <!-- 纵向网格 -->
            <div class="gridlines" :style="{ width: gd.total_width + 'px', left: NAME_W + 'px' }">
              <div v-for="(t, i) in gd.bottom" :key="'g' + i" class="gl" :class="{ wkg: t.is_weekend }" :style="{ left: t.x + 'px', width: t.width + 'px' }" />
            </div>
            <div v-for="b in gd.bars" :key="b.todo_id" class="grow">
              <div class="gname" :style="{ width: NAME_W + 'px' }" @click="actions.openTodo(b.todo_id)">
                <i class="dot" :style="{ background: barColor(b) }" />
                <span class="gnm">{{ b.title }}</span>
              </div>
              <div class="gtrack" :style="{ width: gd.total_width + 'px' }">
                <div
                  class="bar"
                  :class="{ dragging: drag?.id === b.todo_id }"
                  :style="barStyle(b)"
                  @pointerdown.stop="onBarDown($event, b, 'move')"
                  @click.stop="onBarClick(b.todo_id)"
                >
                  <div class="fill" :style="{ width: b.progress + '%' }" />
                  <span class="bt">{{ b.title }}</span>
                  <span v-if="b.progress > 0 && b.progress < 100" class="pct">{{ b.progress }}%</span>
                  <div class="hnd l" @pointerdown.stop="onBarDown($event, b, 'start')" />
                  <div class="hnd r" @pointerdown.stop="onBarDown($event, b, 'end')" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gw { display: flex; flex-direction: column; gap: 12px; height: 100%; }
.tb { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.nav { display: flex; align-items: center; gap: 4px; }
.range { font-size: var(--fs-xs); color: var(--text-3); font-variant-numeric: tabular-nums; }
.spacer { flex: 1; }
.hint { font-size: var(--fs-xs); color: var(--text-4); }
.today-btn { border-radius: var(--r-ctrl); }

/* Apple 分段控件（shadcn ToggleGroup 之上换装） */
.seg {
  display: inline-flex; gap: 2px; padding: 2px; border-radius: var(--r-ctrl);
  background: var(--hover); border: 0.5px solid rgba(0, 0, 0, 0.04);
}
.seg :deep(button) {
  appearance: none; border: 0; background: transparent; cursor: pointer; font: inherit;
  padding: 4px 16px; border-radius: 8px; font-size: var(--fs-sm); color: var(--text-2);
  transition: all var(--dur-base) var(--ease-out); box-shadow: none;
}
.seg :deep(button:hover) { color: var(--text); background: transparent; }
.seg :deep(button[data-state="on"]) {
  background: var(--panel); color: var(--text); font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), 0 0 0 0.5px rgba(0, 0, 0, 0.04);
}

.gantt { border-radius: var(--r-card); overflow: hidden; flex: 1; min-height: 0; position: relative; background: var(--panel); box-shadow: var(--sh-card); }
.ld, .empty { padding: 50px; text-align: center; color: var(--text-3); font-size: var(--fs-base); }
.empty .lnk { border: none; background: none; color: var(--brand-solid); font: inherit; cursor: pointer; text-decoration: underline; padding: 0; }
.scroll { overflow: auto; height: 100%; touch-action: none; }
.inner { position: relative; }

/* 表头：毛玻璃 sticky + 两层日期 */
.hrow { display: flex; position: sticky; top: 0; z-index: 4; background: var(--toolbar); backdrop-filter: blur(14px); border-bottom: 0.5px solid var(--sep); }
.hname { flex: none; display: flex; align-items: center; padding: 8px 14px; font-size: var(--fs-sm); font-weight: 600; color: var(--text-3); border-right: 0.5px solid var(--sep); position: sticky; left: 0; z-index: 5; background: var(--toolbar); backdrop-filter: blur(14px); }
.hright { position: relative; }
.htop { height: 24px; position: relative; border-bottom: 1px solid var(--sep); }
.topc { position: absolute; top: 0; height: 24px; display: flex; align-items: center; justify-content: center; font-size: var(--fs-sm); font-weight: 600; color: var(--text-2); border-right: 1px solid var(--sep); overflow: hidden; white-space: nowrap; }
.hbot { height: 30px; position: relative; }
.botc { position: absolute; top: 0; height: 30px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: var(--fs-xs); color: var(--text-3); border-right: 1px solid var(--sep); transition: color var(--dur-base) var(--ease-out); }
.botc.wk { background: rgba(120, 120, 128, 0.06); }
.botc.wk .bl { color: var(--text-3); }
.botc.today { color: var(--brand); }
.bl { font-weight: 600; color: var(--text-2); }
.botc.today .bl { color: var(--brand); font-weight: 700; }
.bs { font-size: 9px; opacity: 0.7; }

.gbody { position: relative; }
/* 今天线 + 徽标 */
.todayline { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--brand); z-index: 3; pointer-events: none; border-radius: 1px; }
.tbadge { position: absolute; top: 2px; left: 4px; font-size: 9px; font-weight: 700; color: var(--brand); background: var(--brand-soft); padding: 1px 5px; border-radius: 20px; white-space: nowrap; }
.gridlines { position: absolute; top: 0; bottom: 0; z-index: 0; }
.gl { position: absolute; top: 0; bottom: 0; border-right: 1px solid var(--sep); }
.gl.wkg { background: rgba(120, 120, 128, 0.05); }

/* 任务行：macOS 分组列表 */
.grow { display: flex; height: 44px; align-items: center; border-top: 0.5px solid var(--sep); position: relative; z-index: 1; transition: background var(--dur-base) var(--ease-out); }
.grow:first-child { border-top: 0; }
.grow:hover { background: var(--hover); }
.gname { flex: none; display: flex; align-items: center; gap: 8px; padding: 0 14px; position: sticky; left: 0; background: var(--panel); z-index: 2; cursor: pointer; border-right: 0.5px solid var(--sep); }
.grow:hover .gname { background: var(--hover); }
.dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
.gname:hover .gnm { color: var(--brand); }
.gnm { font-size: var(--fs-base); font-weight: 500; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gtrack { position: relative; height: 100%; }

/* 胶囊条形 */
.bar { position: absolute; top: 9px; height: 26px; border-radius: 13px; display: flex; align-items: center; padding: 0 10px; color: #fff; font-size: var(--fs-xs); font-weight: 600; white-space: nowrap; overflow: hidden; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18); cursor: grab; touch-action: none; transition: filter 0.14s, transform 0.08s, box-shadow 0.14s; }
.bar:hover { filter: brightness(1.06); transform: scale(1.01); }
.bar.dragging { cursor: grabbing; z-index: 5; box-shadow: var(--sh-pop); transform: scale(1.02); }
.bar .fill { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255, 255, 255, 0.22); border-radius: inherit; }
.bt { position: relative; overflow: hidden; text-overflow: ellipsis; z-index: 1; }
.pct { position: relative; z-index: 1; margin-left: 6px; font-size: 9px; font-weight: 500; opacity: 0.85; }
/* 拖拽手柄：悬停才显现 */
.bar .hnd { position: absolute; top: 0; bottom: 0; width: 10px; z-index: 3; cursor: ew-resize; opacity: 0; transition: opacity 0.14s; }
.bar .hnd.l { left: 0; border-radius: 13px 0 0 13px; }
.bar .hnd.r { right: 0; border-radius: 0 13px 13px 0; }
.bar:hover .hnd { opacity: 1; background: rgba(255, 255, 255, 0.28); }
</style>