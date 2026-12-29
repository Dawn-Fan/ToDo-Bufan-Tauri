import { reactive, computed } from "vue";
import { api } from "./backend";
import type { AppData, HandEvent, Requirement, StageDef, TaskList, Todo } from "./types";

export type ViewKey =
  | "tasks"
  | "calendar"
  | "gantt"
  | "pipeline"
  | "stats"
  | "people"
  | "reminders"
  | "settings";

export type SmartFilter =
  | "all"
  | "today"
  | "scheduled"
  | "overdue"
  | "done"
  | "inbox"
  | "trash";

export type SortKey = "smart" | "priority" | "due" | "created" | "alpha";
export type GroupKey = "none" | "priority" | "list" | "semantic";

interface State {
  data: AppData | null;
  loading: boolean;
  error: string | null;
  activeView: ViewKey;
  activeList: number | null;
  selectedReqId: number | null;
  selectedTodoId: number | null;
  paletteOpen: boolean;
  // 任务视图：智能筛选 / 搜索 / 排序 / 分组 / 显示已完成
  filter: SmartFilter;
  query: string;
  // 标签单独筛选：点任务行上的标签即只看带该标签的任务；null 表示未启用
  tagFilter: string | null;
  // 人员单独筛选：只看某负责人（owner）的任务；null 表示未启用
  ownerFilter: string | null;
  sortBy: SortKey;
  groupBy: GroupKey;
  showCompleted: boolean;
  // 甘特默认缩放档位（0 日 / 1 周 / 2 月），来自 settings.default_zoom
  zoom: number;
}

export const store = reactive<State>({
  data: null,
  loading: true,
  error: null,
  activeView: "tasks",
  activeList: null,
  selectedReqId: null,
  selectedTodoId: null,
  paletteOpen: false,
  filter: "all",
  query: "",
  tagFilter: null,
  ownerFilter: null,
  sortBy: "smart",
  groupBy: "none",
  showCompleted: true,
  zoom: 1,
});

// 导航（视图/清单/选中）——同时挂在 store 上，兼容 store.openTodo(...) 之类调用。
const nav = {
  setView: (v: ViewKey) => {
    store.activeView = v;
  },
  setList: (id: number | null) => {
    store.activeList = id;
    // 选中具体清单时切到 all 视图，让 activeList 过滤生效（否则 inbox 分支会把视图锁在收集箱，
    // 表现为“点不同清单新建的任务没进到对应清单”）
    if (id != null) store.filter = "all";
  },
  openReq: (id: number | null) => {
    store.selectedReqId = id;
  },
  closeReq: () => {
    store.selectedReqId = null;
  },
  openTodo: (id: number | null) => {
    store.selectedTodoId = id;
  },
  closeTodo: () => {
    store.selectedTodoId = null;
  },
  togglePalette: (v?: boolean) => {
    store.paletteOpen = v ?? !store.paletteOpen;
  },
  setFilter: (f: SmartFilter) => {
    store.filter = f;
    // 进入智能视图时清空“按清单”过滤，避免双重过滤造成空列表
    if (f === "inbox") store.activeList = 1;
    else if (f !== "trash") store.activeList = null;
    // 注意：只更新筛选状态，不劫持当前视图（修：日历/甘特等视图点筛选会误跳任务清单）
  },
  setQuery: (q: string) => {
    store.query = q;
  },
  setSort: (s: SortKey) => {
    store.sortBy = s;
  },
  setGroup: (g: GroupKey) => {
    store.groupBy = g;
  },
  toggleShowCompleted: () => {
    store.showCompleted = !store.showCompleted;
  },
};
Object.assign(store, nav);

// 每个命令都返回最新 AppData；统一在 apply 里落回 store。
async function apply(promise: Promise<AppData>) {
  try {
    store.data = await promise;
    store.error = null;
  } catch (e) {
    store.error = String(e);
  }
}

export const actions = {
  ...nav,
  async load() {
    store.loading = true;
    await apply(api.getData());
    store.loading = false;
    const dv = store.data?.settings?.default_view;
    if (typeof dv === "number") store.activeView = viewFromIndex(dv);
    const z = store.data?.settings?.default_zoom;
    // 甘特缩放档位：0 日 / 1 周 / 2 月（与 core Settings::clamp 的 0–2 一致）
    if (typeof z === "number") store.zoom = Math.min(2, Math.max(0, z));
  },
  refresh: (p: Promise<AppData>) => apply(p),

  // 任务
  addTodo: (title: string, listId: number) => apply(api.addTodo(title, listId)),
  toggleTodo: (id: number) => apply(api.toggleTodo(id)),
  deleteTodo: (id: number) => apply(api.deleteTodo(id)),
  updateTodo: (id: number, patch: Record<string, unknown>) =>
    apply(api.updateTodo(id, patch)),
  restoreTodo: (id: number) => apply(api.restoreTodo(id)),
  restoreRequirement: (id: number) => apply(api.restoreRequirement(id)),
  clearTrash: () => apply(api.clearTrash()),
  pruneTrash: () => api.pruneTrash(),
  markDigest: (day: string) => apply(api.markDigest(day)),
  addSubtask: (todoId: number, title: string) => apply(api.addSubtask(todoId, title)),
  toggleSubtask: (todoId: number, subtaskId: number) =>
    apply(api.toggleSubtask(todoId, subtaskId)),
  removeSubtask: (todoId: number, subtaskId: number) =>
    apply(api.removeSubtask(todoId, subtaskId)),
  addDep: (id: number, depId: number) => apply(api.addDep(id, depId)),
  removeDep: (id: number, depId: number) => apply(api.removeDep(id, depId)),
  setTags: (id: number, tags: string[]) => apply(api.setTags(id, tags)),

  // 需求 / 流水线
  createRequirement: (title: string, listId: number) =>
    apply(api.createRequirement(title, listId)),
  updateRequirement: (reqId: number, patch: Record<string, unknown>) =>
    apply(api.updateRequirement(reqId, patch)),
  deleteRequirement: (reqId: number) => {
    apply(api.deleteRequirement(reqId));
    if (store.selectedReqId === reqId) store.selectedReqId = null;
  },
  moveRequirementStage: (reqId: number, stageId: number | null) =>
    apply(api.moveRequirementStage(reqId, stageId)),
  addDevTask: (reqId: number, title: string) => apply(api.addDevTask(reqId, title)),

  // 设置
  setSettings: (patch: Record<string, unknown>) => apply(api.setSettings(patch)),
  setDark: (v: boolean) => apply(api.setSettings({ dark: v })),

  // 清单
  addList: (name: string, color: number) => apply(api.addList(name, color)),
  renameList: (id: number, name: string) => apply(api.renameList(id, name)),
  deleteList: (id: number) => apply(api.deleteList(id)),
  setListArchived: (id: number, archived: boolean) =>
    apply(api.setListArchived(id, archived)),

  // 附件
  addAttachment: (id: number, source: string) => apply(api.addAttachment(id, source)),
  removeAttachment: (id: number, attId: number) => apply(api.removeAttachment(id, attId)),
  openAttachment: (id: number, attId: number) => api.openAttachment(id, attId),
  revealAttachment: (id: number, attId: number) => api.revealAttachment(id, attId),

  // 交接（台账）
  transferTodo: (id: number, toOwner: string, note: string) =>
    apply(api.transferTodo(id, toOwner, note)),
  handReport: (id: number, note: string) => apply(api.handReport(id, note)),
  handReject: (id: number, note: string) => apply(api.handReject(id, note)),

  // 数据与备份
  importBackup: (src: string) => apply(api.importBackup(src)),

  // 自然语言时间 / 提醒 / 摘要
  addTodoNl: (listId: number, text: string) => apply(api.addTodoNl(listId, text)),
  fetchReminders: (perGroup = 5, graceDays?: number) =>
    api.reminders(perGroup, graceDays ?? store.data?.settings?.chase_grace_days ?? 0),
  fetchDigest: () => api.digest(),

  // 阶段管理
  addStage: (name: string, color: number) => apply(api.addStage(name, color)),
  renameStage: (id: number, name: string) => apply(api.renameStage(id, name)),
  moveStage: (id: number, delta: number) => apply(api.moveStage(id, delta)),
  removeStage: (id: number) => apply(api.removeStage(id)),

  // 人员花名册
  addPerson: (name: string) => apply(api.addPerson(name)),
  renamePerson: (id: number, name: string) => apply(api.renamePerson(id, name)),
  removePerson: (id: number) => apply(api.removePerson(id)),
  setPersonField: (id: number, key: string, value: string) => apply(api.setPersonField(id, key, value)),
  addPersonField: (label: string, kind: string) => apply(api.addPersonField(label, kind)),
  renamePersonField: (key: string, label: string) => apply(api.renamePersonField(key, label)),
    removePersonField: (key: string) => apply(api.removePersonField(key)),
    setPersonFieldKind: (key: string, kind: string, options: string[]) => apply(api.setPersonFieldKind(key, kind, options)),
  exportPeopleCsv: () => api.exportPeopleCsv(),

  // 标签管理 / 清单排序
  renameTag: (from: string, to: string) => apply(api.renameTag(from, to)),
  removeTag: (name: string) => apply(api.removeTag(name)),
  moveList: (id: number, delta: number) => apply(api.moveList(id, delta)),
};

// 与 core::VIEW_COUNT = 6 对齐：default_view 只覆盖前 6 个视图（设置页不参与持久化）。
const VIEW_INDEX: ViewKey[] = [
  "tasks",
  "calendar",
  "gantt",
  "pipeline",
  "stats",
  "people",
];
export function viewFromIndex(i: number): ViewKey {
  return VIEW_INDEX[i] ?? "tasks";
}
export function viewToIndex(v: ViewKey): number {
  return Math.max(0, VIEW_INDEX.indexOf(v));
}

// ---- 只读选择器 ----
export function todoById(id: number | null): Todo | null {
  if (id == null) return null;
  return store.data?.todos.find((t) => t.id === id) ?? null;
}
export function reqById(id: number | null): Requirement | null {
  if (id == null) return null;
  return store.data?.requirements.find((r) => r.id === id) ?? null;
}
export function devTasksOf(reqId: number): Todo[] {
  return (store.data?.todos ?? []).filter(
    (t) => t.requirement_id === reqId && !t.deleted_at,
  );
}
export const sortedStages = computed<StageDef[]>(() =>
  [...(store.data?.stages ?? [])].sort((a, b) => a.order - b.order),
);
export function listName(id: number): string {
  return store.data?.lists.find((l) => l.id === id)?.name ?? "—";
}
export function activeTodos(): Todo[] {
  return (store.data?.todos ?? []).filter((t) => !t.deleted_at);
}
export function allLists(): TaskList[] {
  return store.data?.lists ?? [];
}
export function allOwners(): string[] {
  const set = new Set<string>();
  for (const t of store.data?.todos ?? []) if (t.owner) set.add(t.owner);
  for (const r of store.data?.requirements ?? []) if (r.owner) set.add(r.owner);
  for (const o of store.data?.owners ?? []) set.add(o);
  return [...set];
}
export function visibleTodos(): Todo[] {
  const all = (store.data?.todos ?? []).filter((t) => !t.deleted_at);
  return store.activeList == null
    ? all
    : all.filter((t) => t.list_id === store.activeList);
}
export const activeRequirements = computed<Requirement[]>(() => {
  const all = (store.data?.requirements ?? []).filter((r) => !r.deleted_at);
  return store.activeList == null
    ? all
    : all.filter((r) => r.list_id === store.activeList);
});

// ── 任务视图：智能筛选 / 搜索 / 排序 / 分组 ─────────────────
const DAY = 86400;
const nowTs = () => Math.floor(Date.now() / 1000);
function sameDay(ts: number): boolean {
  const d = new Date(ts * 1000);
  const n = new Date();
  return (
    d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate()
  );
}
function dayStart(ts: number): number {
  const d = new Date(ts * 1000);
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000);
}
export function isOverdue(t: Todo): boolean {
  return !t.completed && !!t.due_at && t.due_at < nowTs();
}
export function isToday(t: Todo): boolean {
  return !!t.due_at && sameDay(t.due_at);
}
export function isScheduled(t: Todo): boolean {
  return !!t.due_at && t.due_at > nowTs() && !isToday(t);
}

export function smartMatch(t: Todo, f: SmartFilter): boolean {
  const dead = !!t.deleted_at;
  if (f === "trash") return dead;
  if (dead) return false;
  switch (f) {
    case "all":
      return true;
    case "today":
      return !t.completed && isToday(t);
    case "scheduled":
      return !t.completed && isScheduled(t);
    case "overdue":
      return isOverdue(t);
    case "done":
      return t.completed;
    case "inbox":
      return !t.completed && t.list_id === 1;
    default:
      return true;
  }
}

const PRIORITY_RANK: Record<string, number> = { High: 0, Medium: 1, Low: 2, None: 3 };

function sortTodos(arr: Todo[]): Todo[] {
  const a = [...arr];
  const rank = (t: Todo) => PRIORITY_RANK[t.priority || "None"] ?? 3;
  switch (store.sortBy) {
    case "priority":
      a.sort((x, y) => rank(x) - rank(y) || (x.due_at ?? 9e12) - (y.due_at ?? 9e12));
      break;
    case "due":
      a.sort((x, y) => (x.due_at ?? 9e12) - (y.due_at ?? 9e12));
      break;
    case "created":
      a.sort((x, y) => y.created_at - x.created_at);
      break;
    case "alpha":
      a.sort((x, y) => x.title.localeCompare(y.title, "zh"));
      break;
    case "smart":
    default:
      a.sort((x, y) => rank(x) - rank(y) || (x.due_at ?? 9e12) - (y.due_at ?? 9e12));
      break;
  }
  return a;
}

export function taskViewTodos(): Todo[] {
  const q = store.query.trim().toLowerCase();
  let arr = (store.data?.todos ?? []).filter((t) => smartMatch(t, store.filter));
  if (store.filter !== "trash" && store.filter !== "done" && store.filter !== "all") {
    // 智能视图默认隐藏已完成；“all”视图遵循 showCompleted
  }
  if (store.filter === "all" && !store.showCompleted) arr = arr.filter((t) => !t.completed);
  if (store.activeList != null && store.filter !== "inbox")
    arr = arr.filter((t) => t.list_id === store.activeList);
  if (store.tagFilter)
    arr = arr.filter((t) => (t.tags ?? []).includes(store.tagFilter as string));
  if (store.ownerFilter)
    arr = arr.filter((t) => t.owner === store.ownerFilter);
  if (q)
    arr = arr.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.owner || "").toLowerCase().includes(q) ||
        (t.notes || "").toLowerCase().includes(q) ||
        (t.tags ?? []).some((g) => g.toLowerCase().includes(q)),
    );
  return sortTodos(arr);
}

export interface TodoGroup {
  key: string;
  label: string;
  color?: string;
  items: Todo[];
}
export function taskViewGroups(): TodoGroup[] {
  const arr = taskViewTodos();
  if (store.groupBy === "priority") {
    const buckets: [string, string, string][] = [
      ["High", "高优先", "#c8402a"],
      ["Medium", "中优先", "#9a5b00"],
      ["Low", "低优先", "#2b6cb0"],
      ["None", "无优先级", "#636b88"],
    ];
    return buckets
      .map(([k, label, color]) => ({
        key: k,
        label,
        color,
        items: arr.filter((t) => (t.priority || "None") === k),
      }))
      .filter((g) => g.items.length);
  }
  if (store.groupBy === "list") {
    return (store.data?.lists ?? [])
      .map((l) => ({
        key: String(l.id),
        label: l.name,
        color: hexOf(l.color),
        items: arr.filter((t) => t.list_id === l.id),
      }))
      .filter((g) => g.items.length);
  }
  return [{ key: "all", label: "", items: arr }];
}

export function filterCounts(): Record<SmartFilter, number> {
  const todos = store.data?.todos ?? [];
  const c: Record<SmartFilter, number> = {
    all: 0,
    today: 0,
    scheduled: 0,
    overdue: 0,
    done: 0,
    inbox: 0,
    trash: 0,
  };
  for (const t of todos) {
    if (smartMatch(t, "all")) c.all++;
    if (smartMatch(t, "today")) c.today++;
    if (smartMatch(t, "scheduled")) c.scheduled++;
    if (smartMatch(t, "overdue")) c.overdue++;
    if (smartMatch(t, "done")) c.done++;
    if (smartMatch(t, "inbox")) c.inbox++;
    if (smartMatch(t, "trash")) c.trash++;
  }
  // 回收站同时收纳软删需求，计数保持一致。
  c.trash += (store.data?.requirements ?? []).filter((r) => !!r.deleted_at).length;
  return c;
}

export function trashedRequirements(): Requirement[] {
  return (store.data?.requirements ?? [])
    .filter((r) => !!r.deleted_at)
    .sort((a, b) => (b.deleted_at ?? 0) - (a.deleted_at ?? 0) || b.id - a.id);
}

export function listActiveCount(id: number): number {
  return (store.data?.todos ?? []).filter((t) => t.list_id === id && !t.deleted_at && !t.completed).length;
}

export function hexOf(n: number): string {
  return "#" + (n >>> 0).toString(16).padStart(6, "0");
}
/** 在 #ffffff 与深色文字之间为给定底色挑选对比度更高的前景色（WCAG 相对亮度）。 */
export function readableOn(hex: string): string {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return "#ffffff";
  const h = m[1];
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const onWhite = 1.05 / (L + 0.05);
  const onDark = (L + 0.05) / (0.0152 + 0.05);
  return onWhite >= onDark ? "#ffffff" : "#1c2032";
}
export const priColor: Record<string, string> = {
  High: "#d70015",
  Medium: "#9a5b00",
  Low: "#0062ce",
  None: "#6d6d72",
};
// 未显式配色的标签，按名称哈希稳定映射到 Apple 系统色板，避免一律灰色
const TAG_PALETTE = [
  0x007aff, 0x34c759, 0xff9500, 0xff3b30, 0x5856d6, 0xff2d55, 0x00c7be, 0xac7f5e, 0x5ac8fa, 0xaf52de,
];
// 历史“未配色”默认灰：数据里存这些值时视为没有真正配色，改用哈希色板
const TAG_GRAY_DEFAULTS = new Set([0x948b82, 0x636b88, 0x8a91a2, 0x8e8e93, 0x000000]);
export function tagColor(name: string): string {
  const tg = (store.data?.tags as { name: string; color: number }[] | undefined)?.find(
    (x) => x.name === name,
  );
  if (tg && !TAG_GRAY_DEFAULTS.has(tg.color)) return hexOf(tg.color);
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return hexOf(TAG_PALETTE[h % TAG_PALETTE.length]);
}
export function relDue(ts?: number | null): { text: string; tone: "over" | "today" | "soon" | "normal" } | null {
  if (!ts) return null;
  // dayStart 返回的是本地零点的 Unix 秒，差值需换算成天数再展示
  const diff = Math.round((dayStart(ts) - dayStart(nowTs())) / DAY);
  if (diff < 0) return { text: `逾期 ${-diff} 天`, tone: "over" };
  if (diff === 0) return { text: "今天", tone: "today" };
  if (diff === 1) return { text: "明天", tone: "soon" };
  if (diff <= 6) return { text: `${diff} 天后`, tone: "soon" };
  const d = new Date(ts * 1000);
  return { text: `${d.getMonth() + 1}/${d.getDate()}`, tone: "normal" };
}

// ── 交接状态（移植 core::hand::hand_state，从事件日志推导）─────────
export const handKindLabel: Record<string, string> = {
  Handed: "已指派",
  Reported: "对方已反馈",
  Rejected: "已退回",
};
export type HandStateKey = "Mine" | "Waiting" | "AwaitingMe" | "Done";
export function handState(t: Todo): { state: HandStateKey; label: string } {
  if (t.completed) return { state: "Done", label: "已完成" };
  if (!(t.owner || "").trim()) return { state: "Mine", label: "我的" };
  const log = (t.hand_log as HandEvent[] | undefined) ?? [];
  const last = log[log.length - 1];
  if (last && last.kind === "Reported") return { state: "AwaitingMe", label: "等我验收" };
  return { state: "Waiting", label: "等对方" };
}

// 依赖阻塞（对齐 core::logic::is_blocked）：任一前置未完成即被阻塞
export function isBlocked(t: Todo): boolean {
  if (t.completed) return false;
  const deps = (t.deps as number[] | undefined) ?? [];
  if (!deps.length) return false;
  const done = new Set((store.data?.todos ?? []).filter((x) => x.completed).map((x) => x.id));
  return deps.some((d) => !done.has(d));
}
