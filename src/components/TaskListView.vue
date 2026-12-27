<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from "vue";
import { Check, ListChecks, RotateCcw, Search, Trash2 } from "@lucide/vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  store,
  actions,
  taskViewGroups,
  taskViewTodos,
  trashedRequirements,
  relDue,
  tagColor,
  readableOn,
  isOverdue,
  isBlocked,
  type SortKey,
  type GroupKey,
  type TodoGroup,
} from "../store";
import { api } from "../backend";
import type { Todo, Priority } from "../types";

const total = computed(() => taskViewGroups().reduce((n, g) => n + g.items.length, 0));
const trashedReqs = computed(() => trashedRequirements());
function pruneExpired() {
  actions.pruneTrash().then((n) => {
    toast(n ? `已永久清理 ${n} 条过期回收站条目` : "没有需要自动清理的条目");
  });
}
function fmtDeleted(ts?: number | null) {
  if (!ts) return "";
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const quick = ref("");
function submitQuick() {
  const v = quick.value.trim();
  if (v) {
    const lid = store.activeList ?? 1;
    actions.addTodoNl(lid, v);
    quick.value = "";
  }
}

// 详细新建：展开表单，一次填齐清单 / 负责人 / 优先级 / 起止 / 标签 / 备注
const showDetail = ref(false);
const dform = reactive({
  title: "",
  listId: (store.activeList ?? 1) as number,
  owner: "",
  priority: "None",
  start: "",
  due: "",
  tags: "",
  notes: "",
});
const listOpts = computed(() =>
  (store.data?.lists ?? []).filter((l) => !l.archived).map((l) => ({ id: l.id, name: l.name })),
);
async function createDetailed() {
  const title = dform.title.trim();
  if (!title) {
    toast("请输入任务标题");
    return;
  }
  const before = new Set((store.data?.todos ?? []).map((t) => t.id));
  await actions.addTodo(title, dform.listId);
  const created = (store.data?.todos ?? []).find((t) => !before.has(t.id));
  if (created) {
    const patch: Record<string, unknown> = {};
    if (dform.owner.trim()) patch.owner = dform.owner.trim();
    if (dform.priority && dform.priority !== "None") patch.priority = dform.priority;
    if (dform.start) patch.start_at = Math.floor(new Date(dform.start).getTime() / 1000);
    if (dform.due) patch.due_at = Math.floor(new Date(dform.due).getTime() / 1000);
    if (dform.tags.trim()) patch.tags = dform.tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    if (dform.notes.trim()) patch.notes = dform.notes.trim();
    if (Object.keys(patch).length) await actions.updateTodo(created.id, patch);
  }
  Object.assign(dform, { title: "", owner: "", priority: "None", start: "", due: "", tags: "", notes: "" });
  showDetail.value = false;
  toast("已创建任务");
}

const sortOpts: { k: SortKey; t: string }[] = [
  { k: "smart", t: "智能" }, { k: "priority", t: "优先级" }, { k: "due", t: "截止" },
  { k: "created", t: "最新" }, { k: "alpha", t: "名称" },
];

// 标签折叠：一行最多直接显示 settings.tags_per_row 个，其余折成「+N」。
const tagLimit = computed(() => Math.max(1, store.data?.settings?.tags_per_row ?? 3));
const shownTags = (t: Todo) => (t.tags ?? []).slice(0, tagLimit.value);
const hiddenTags = (t: Todo) => (t.tags ?? []).slice(tagLimit.value);
// 标签单独筛选：点击行内标签只看带该标签的任务，再点一次取消
function toggleTag(tag: string) {
  store.tagFilter = store.tagFilter === tag ? null : tag;
}
// 人员/标签筛选下拉选项：取自当前清单范围内的实际数据
const ownerOpts = computed(() => {
  const set = new Set<string>();
  for (const t of store.data?.todos ?? []) if (!t.deleted_at && t.owner) set.add(t.owner);
  return [...set].sort((a, b) => a.localeCompare(b, "zh"));
});
const tagOpts = computed(() => {
  const defs = (store.data?.tags as { name: string }[] | undefined) ?? [];
  const set = new Set<string>(defs.map((d) => d.name));
  for (const t of store.data?.todos ?? []) if (!t.deleted_at) (t.tags ?? []).forEach((g) => set.add(g));
  return [...set].sort((a, b) => a.localeCompare(b, "zh"));
});
const groupOpts: { k: GroupKey; t: string }[] = [
  { k: "none", t: "不分组" }, { k: "priority", t: "按优先级" }, { k: "list", t: "按清单" }, { k: "semantic", t: "按语义" },
];

const GROUP_LABEL: Record<string, { t: string; color: string }> = {
  Overdue: { t: "已逾期", color: "var(--danger)" },
  Today: { t: "今天", color: "var(--brand)" },
  Tomorrow: { t: "明天", color: "var(--info)" },
  Next7: { t: "未来 7 天", color: "var(--success)" },
  Later: { t: "更后", color: "var(--none)" },
  NoDate: { t: "无日期", color: "var(--text-4)" },
  Done: { t: "已完成", color: "var(--none)" },
};
const groupMap = ref<Record<number, string>>({});
watch(
  () => [store.groupBy, store.data],
  async () => {
    if (store.groupBy === "semantic") {
      try {
        const gs = await api.todoGroups();
        const m: Record<number, string> = {};
        for (const g of gs) m[g.id] = g.group;
        groupMap.value = m;
      } catch { /* ignore */ }
    }
  },
  { immediate: true },
);
const shownGroups = computed<TodoGroup[]>(() => {
  if (store.groupBy !== "semantic") return taskViewGroups();
  const arr = taskViewTodos();
  const order = ["Overdue", "Today", "Tomorrow", "Next7", "Later", "NoDate", "Done"];
  const m = new Map<string, Todo[]>();
  for (const t of arr) {
    const g = groupMap.value[t.id] ?? "NoDate";
    if (!m.has(g)) m.set(g, []);
    m.get(g)!.push(t);
  }
  return order
    .filter((g) => m.has(g))
    .map((g) => ({ key: g, label: GROUP_LABEL[g]?.t ?? g, color: GROUP_LABEL[g]?.color, items: m.get(g)! }));
});

// 右键菜单
const menu = reactive({ show: false, x: 0, y: 0, id: 0 });
const menuTodo = computed(() => store.data?.todos.find((t) => t.id === menu.id) ?? null);
function openMenu(e: MouseEvent, t: Todo) {
  e.preventDefault();
  menu.x = Math.min(e.clientX, window.innerWidth - 200);
  menu.y = Math.min(e.clientY, window.innerHeight - 260);
  menu.id = t.id;
  menu.show = true;
}
function closeMenu() {
  menu.show = false;
}
onMounted(() => document.addEventListener("click", closeMenu));
onBeforeUnmount(() => document.removeEventListener("click", closeMenu));
function setPri(p: Priority) {
  if (menu.id) actions.updateTodo(menu.id, { priority: p });
  closeMenu();
}
function act(fn: () => void) {
  fn();
  closeMenu();
}
</script>

<template>
  <div class="tv">
    <!-- 顶部工具条 -->
    <header class="hd">
      <div class="hd-r">
        <div class="search glass-in">
          <Search :size="16" />
          <Input v-model="store.query" class="s-input" placeholder="搜索任务 / 负责人 / 标签…" />
        </div>
        <button
          v-if="store.tagFilter"
          class="chip tag on"
          :style="{ background: tagColor(store.tagFilter), color: readableOn(tagColor(store.tagFilter)) }"
          :title="'点击取消标签筛选：' + store.tagFilter"
          @click="toggleTag(store.tagFilter)"
        >{{ store.tagFilter }} ✕</button>
        <Select :model-value="store.ownerFilter ?? ''" @update:model-value="(v: any) => (store.ownerFilter = v || null)">
          <SelectTrigger class="flt2" :class="{ on: store.ownerFilter }" title="按负责人筛选">
            <SelectValue placeholder="全部人员" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">全部人员</SelectItem>
            <SelectItem v-for="o in ownerOpts" :key="o" :value="o">{{ o }}</SelectItem>
          </SelectContent>
        </Select>
        <Select :model-value="store.tagFilter ?? ''" @update:model-value="(v: any) => (store.tagFilter = v || null)">
          <SelectTrigger class="flt2" :class="{ on: store.tagFilter }" title="按标签筛选">
            <SelectValue placeholder="全部标签" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">全部标签</SelectItem>
            <SelectItem v-for="tg in tagOpts" :key="tg" :value="tg">{{ tg }}</SelectItem>
          </SelectContent>
        </Select>
        <div class="seg">
          <button v-for="o in sortOpts" :key="o.k" :class="{ on: store.sortBy === o.k }" @click="actions.setSort(o.k)">{{ o.t }}</button>
        </div>
        <div class="seg">
          <button v-for="o in groupOpts" :key="o.k" :class="{ on: store.groupBy === o.k }" @click="actions.setGroup(o.k)">{{ o.t }}</button>
        </div>
        <Button
          v-if="store.filter === 'all'"
          variant="outline"
          size="sm"
          :class="{ 'pri-soft': store.showCompleted }"
          @click="actions.toggleShowCompleted()"
        >
          {{ store.showCompleted ? "隐藏已完成" : "显示已完成" }}
        </Button>
        <template v-if="store.filter === 'trash' && (total || trashedReqs.length)">
          <Button variant="outline" size="sm" @click="pruneExpired">清理过期</Button>
          <Button variant="outline" size="sm" class="text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]" @click="() => { actions.clearTrash(); toast('回收站已清空'); }">清空回收站</Button>
        </template>
      </div>
    </header>

    <!-- 快速添加 -->
    <div class="add glass-row anim-up">
      <span class="plus">＋</span>
      <Input
        v-model="quick"
        class="add-input"
        placeholder="快速添加任务，回车创建（支持自然语言，如「明天 15:00 交周报」）"
        @keyup.enter="submitQuick"
      />
      <Button size="sm" @click="submitQuick">添加</Button>
      <Button size="sm" variant="ghost" @click="showDetail = !showDetail">
        详细新建 {{ showDetail ? "⌃" : "⌄" }}
      </Button>
    </div>

    <!-- 详细新建表单 -->
    <div v-if="showDetail" class="detail-form glass-row anim-up">
      <div class="df-grid">
        <label class="df-f"><span>标题</span><Input v-model="dform.title" placeholder="任务标题（必填）" /></label>
        <label class="df-f"><span>清单</span>
          <Select :model-value="String(dform.listId)" @update:model-value="(v: any) => (dform.listId = Number(v))">
            <SelectTrigger class="df-ctl"><SelectValue placeholder="选择清单" /></SelectTrigger>
            <SelectContent>
              <SelectItem v-for="l in listOpts" :key="l.id" :value="String(l.id)">{{ l.name }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="df-f"><span>负责人</span><Input v-model="dform.owner" placeholder="可选" /></label>
        <label class="df-f"><span>优先级</span>
          <div class="seg">
            <button v-for="p in ['None','Low','Medium','High']" :key="p" :class="{ on: dform.priority === p }" @click="dform.priority = p">{{ p === 'None' ? '无' : p === 'Low' ? '低' : p === 'Medium' ? '中' : '高' }}</button>
          </div>
        </label>
        <label class="df-f"><span>开始</span><input type="datetime-local" class="df-dt" v-model="dform.start" /></label>
        <label class="df-f"><span>截止</span><input type="datetime-local" class="df-dt" v-model="dform.due" /></label>
        <label class="df-f"><span>标签</span><Input v-model="dform.tags" placeholder="逗号分隔，如 工作,重要" /></label>
        <label class="df-f df-wide"><span>备注</span><textarea class="df-area" v-model="dform.notes" placeholder="可选" rows="2" /></label>
      </div>
      <div class="df-actions">
        <Button variant="ghost" size="sm" @click="showDetail = false">取消</Button>
        <Button size="sm" @click="createDetailed">创建任务</Button>
      </div>
    </div>

    <!-- 列表 -->
    <div class="groups">
      <section v-if="store.filter === 'trash' && trashedReqs.length" class="group">
        <div class="g-hd">
          <span class="g-dot" style="background: var(--warn)" />
          已删除需求
          <span class="g-cnt">{{ trashedReqs.length }}</span>
        </div>
        <ul class="rows">
          <li v-for="r in trashedReqs" :key="r.id" class="row glass-row">
            <span class="flag" :class="r.priority" />
            <div class="body">
              <div class="title">{{ r.title }}</div>
              <div class="meta">
                <span class="chip req">需求</span>
                <span v-if="r.owner" class="chip">{{ r.owner }}</span>
                <span v-if="r.deleted_at" class="chip">{{ fmtDeleted(r.deleted_at) }} 删除</span>
              </div>
            </div>
            <div class="right">
              <Button size="sm" @click.stop="actions.restoreRequirement(r.id)"><RotateCcw :size="13" />恢复</Button>
            </div>
          </li>
        </ul>
      </section>
      <section v-for="(g, gi) in shownGroups" :key="g.key" class="group">
        <div v-if="g.label" class="g-hd">
          <span v-if="g.color" class="g-dot" :style="{ background: g.color }" />
          {{ g.label }}
          <span class="g-cnt">{{ g.items.length }}</span>
        </div>
        <TransitionGroup name="list" tag="ul" class="rows">
          <li
            v-for="(t, i) in g.items"
            :key="t.id"
            class="row glass-row"
            :class="{ done: t.completed, over: isOverdue(t) }"
            :style="{ animationDelay: Math.min(i, 12) * 18 + 'ms' }"
            @click="store.filter === 'trash' ? null : actions.openTodo(t.id)"
            @contextmenu="openMenu($event, t)"
          >
            <button
              class="cb"
              :class="{ on: t.completed }"
              @click.stop="actions.toggleTodo(t.id)"
            >
              <Check :size="14" :stroke-width="3" />
            </button>
            <span class="flag" :class="t.priority" />
            <div class="body">
              <div class="title">{{ t.title }}</div>
              <div class="meta">
                <span v-if="t.subtasks?.length" class="chip">
                  <ListChecks :size="11" :stroke-width="2.5" />
                  {{ t.subtasks.filter((s) => s.completed).length }}/{{ t.subtasks.length }}
                </span>
                <span v-if="t.requirement_id" class="chip req">需求内</span>
                <span v-if="t.deps?.length" class="chip dep">依赖 {{ t.deps.length }}</span>
                <span v-if="isBlocked(t)" class="chip blocked">⛔ 阻塞中</span>
                <span
                  v-for="tag in shownTags(t)"
                  :key="tag"
                  class="chip tag"
                  :class="{ on: store.tagFilter === tag }"
                  :style="{ background: tagColor(tag), color: readableOn(tagColor(tag)) }"
                  :title="'点击只看该标签的任务'"
                  @click.stop="toggleTag(tag)"
                >{{ tag }}</span>
                <span
                  v-if="hiddenTags(t).length"
                  class="chip tag more"
                  :title="'还有 ' + hiddenTags(t).length + ' 个标签：' + hiddenTags(t).join('、')"
                >+{{ hiddenTags(t).length }}</span>
              </div>
            </div>
            <div class="right">
              <span
                v-if="relDue(t.due_at)"
                class="due"
                :class="relDue(t.due_at)!.tone"
              >{{ relDue(t.due_at)!.text }}</span>
              <span v-if="t.owner" class="avatar" :title="t.owner">{{ t.owner.slice(0, 1) }}</span>
              <Button v-if="store.filter === 'trash'" size="sm" @click.stop="actions.restoreTodo(t.id)">恢复</Button>
              <button v-else class="rowdel" title="删除" @click.stop="actions.deleteTodo(t.id)">
                <Trash2 :size="16" />
              </button>
            </div>
          </li>
        </TransitionGroup>
      </section>

      <!-- 空状态 -->
      <div v-if="!total && !trashedReqs.length" class="empty anim-up">
        <div class="e-art">🗂️</div>
        <div class="e-t">这里空空如也</div>
        <div class="e-s">
          {{ store.filter === 'trash' ? '回收站是空的' : store.query ? '没有匹配的任务，试试别的关键词' : '用上方输入框创建第一个任务吧' }}
        </div>
      </div>
    </div>

    <!-- 右键菜单 -->
    <Transition name="pop">
      <div v-if="menu.show && menuTodo" class="ctx glass-strong" :style="{ left: menu.x + 'px', top: menu.y + 'px' }">
        <button v-if="!menuTodo.deleted_at" class="ctx-i" @click="act(() => actions.toggleTodo(menuTodo!.id))">
          {{ menuTodo.completed ? '标记未完成' : '标记完成' }}
        </button>
        <div class="ctx-sep" />
        <button class="ctx-i" @click="setPri('High')"><span class="flag High" /> 高优先级</button>
        <button class="ctx-i" @click="setPri('Medium')"><span class="flag Medium" /> 中优先级</button>
        <button class="ctx-i" @click="setPri('Low')"><span class="flag Low" /> 低优先级</button>
        <button class="ctx-i" @click="setPri('None')"><span class="flag None" /> 无优先级</button>
        <div class="ctx-sep" />
        <button v-if="menuTodo.deleted_at" class="ctx-i" @click="act(() => actions.restoreTodo(menuTodo!.id))">恢复</button>
        <button v-else class="ctx-i danger" @click="act(() => actions.deleteTodo(menuTodo!.id))">移入回收站</button>
        <button class="ctx-i" @click="act(() => actions.openTodo(menuTodo!.id))">打开详情…</button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.tv { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.hd { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.hd-l { display: flex; align-items: center; gap: 10px; }
.ttl { font-size: 22px; color: var(--text); }
.cnt-pill { background: var(--chip); color: var(--text-2); font-size: 13px; font-weight: 700; padding: 2px 10px; border-radius: 12px; }
.hd-r { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.search { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border-radius: var(--r-ctrl); border: 1px solid var(--border); background: var(--input); width: 200px; transition: width 0.2s, box-shadow 0.15s; }
.search:focus-within { width: 240px; box-shadow: 0 0 0 3px var(--brand-soft); border-color: var(--brand); }
.search > svg { color: var(--text-3); flex: none; }
.flt2 { height: 34px; width: 120px; border-radius: var(--r-ctrl); border: 1px solid var(--border); background: var(--input); color: var(--text); font-size: 13px; }
.flt2.on { border-color: var(--brand); color: var(--brand); background: var(--brand-soft); font-weight: 600; }
.flt2[data-slot="select-trigger"] svg { color: var(--text-3); }
.s-input { height: 32px; border: none; background: transparent; outline: none; box-shadow: none; color: var(--text); font-size: 13px; width: 100%; padding: 0; }
:deep(.s-input:focus-visible) { outline: none; box-shadow: none; }
.pri-soft { background: var(--brand-soft) !important; color: var(--brand) !important; border-color: transparent !important; }

.add { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 14px; border-radius: var(--r-card); }
.detail-form { margin-top: 10px; padding: 14px; border-radius: var(--r-card); }
.df-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; }
.df-f { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--text-3); }
.df-f > span { font-weight: 600; }
.df-wide { grid-column: 1 / -1; }
.df-ctl { height: 32px; }
.df-dt { height: 32px; padding: 0 10px; border: 1px solid var(--border); border-radius: var(--r-ctrl); background: var(--input); color: var(--text); font: inherit; font-size: 13px; }
.df-area { padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--r-ctrl); background: var(--input); color: var(--text); font: inherit; font-size: 13px; resize: vertical; }
.df-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
.plus { font-size: 20px; color: var(--brand); font-weight: 700; }
.add-input { flex: 1; height: 30px; border: none; background: transparent; outline: none; box-shadow: none; color: var(--text); font-size: 14px; padding: 0; }
:deep(.add-input:focus-visible) { outline: none; box-shadow: none; }
.add-input::placeholder { color: var(--text-4); }

.glass-row { background: var(--panel); border: 1px solid var(--border); border-radius: var(--r-row); box-shadow: var(--sh-card); }
.groups { overflow-y: auto; flex: 1; padding-right: 2px; }
.group { margin-bottom: 14px; }
.g-hd { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; color: var(--text-3); margin: 4px 6px 8px; text-transform: uppercase; letter-spacing: 0.4px; }
.g-dot { width: 10px; height: 10px; border-radius: 3px; }
.g-cnt { background: var(--chip); border-radius: 10px; padding: 0 8px; font-size: 11px; color: var(--text-2); }
.rows { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0; background: var(--panel); border-radius: var(--r-card); box-shadow: var(--sh-card); overflow: hidden; }

.row {
  display: flex; align-items: center; gap: 12px; padding: 0 14px; min-height: 56px;
  animation: fadeUp 0.3s both; transition: background 0.14s; cursor: pointer;
  border: none; border-radius: 0; box-shadow: none; border-bottom: 0.5px solid var(--separator);
}
.rows > .row:last-child { border-bottom: none; }
.row:hover { background: var(--fill-2); }
.row.done { opacity: 0.6; }
.row.over .flag { background: var(--danger) !important; }
.cb {
  width: 22px; height: 22px; flex: none; border-radius: 7px; border: 2px solid var(--border-strong);
  background: var(--panel); display: grid; place-items: center; color: transparent; transition: all 0.16s; padding: 0;
}
.cb svg { width: 14px; height: 14px; }
.cb:hover { border-color: var(--brand); }
.cb.on { background: var(--success); border-color: var(--success); color: var(--panel); animation: popIn 0.22s; }
.body { flex: 1; min-width: 0; }
.title { font-size: 14.5px; color: var(--text); font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row.done .title { text-decoration: line-through; color: var(--text-3); }
.meta { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 4px; }
.chip.req { background: var(--brand-soft); color: var(--brand); }
.chip.dep { background: var(--warn-soft); color: var(--warn); font-weight: 600; }
.chip.blocked { background: var(--danger-soft); color: var(--danger); font-weight: 600; }
.chip.tag { color: #fff; cursor: pointer; }
.chip.tag.on { box-shadow: 0 0 0 2px var(--brand-solid), 0 0 0 4px color-mix(in srgb, var(--brand-solid) 25%, transparent); }
.chip.tag.more { background: var(--chip); color: var(--text-2); cursor: help; }
.right { display: flex; align-items: center; gap: 10px; }
.due { font-size: 12px; padding: 3px 9px; border-radius: 10px; background: var(--chip); color: var(--text-2); white-space: nowrap; }
.due.over { background: var(--danger-soft); color: var(--danger); font-weight: 700; }
.due.today { background: var(--brand-soft); color: var(--brand); font-weight: 700; }
.due.soon { color: var(--warn); font-weight: 600; background: transparent; }
.rowdel { opacity: 0; border: none; background: transparent; color: var(--text-4); width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; transition: opacity 0.14s; }
.rowdel svg { width: 16px; height: 16px; }
.row:hover .rowdel { opacity: 1; }
.rowdel:hover { color: var(--danger); background: var(--danger-soft); }

.empty { text-align: center; padding: 60px 20px; color: var(--text-3); }
.e-art { font-size: 46px; opacity: 0.7; }
.e-t { font-size: 16px; font-weight: 600; color: var(--text-2); margin-top: 10px; }
.e-s { font-size: 13px; margin-top: 4px; }

.ctx { position: fixed; z-index: 60; min-width: 172px; padding: 6px; border-radius: 14px; }
.ctx-i { display: flex; align-items: center; gap: 8px; width: 100%; border: none; background: transparent; color: var(--text); padding: 8px 10px; border-radius: 9px; font-size: 13px; text-align: left; }
.ctx-i:hover { background: var(--hover); }
.ctx-i.danger { color: var(--danger); }
.ctx-i.danger:hover { background: var(--danger-soft); }
.ctx-i .flag { width: 8px; height: 8px; border-radius: 3px; }
.ctx-sep { height: 1px; background: var(--sep); margin: 5px 6px; }

/* 过渡 */
.list-enter-active, .list-leave-active { transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1); }
.list-enter-from { opacity: 0; transform: translateY(10px); }
.list-leave-to { opacity: 0; transform: translateX(20px); }
.list-move { transition: none; }
.pop-enter-active { animation: popIn 0.14s; }
.pop-leave-active { animation: popIn 0.12s reverse; }
</style>