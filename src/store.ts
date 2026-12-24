import { reactive, computed } from "vue";
import { api } from "./backend";
import type { AppData, Requirement, StageDef, TaskList, Todo } from "./types";

export type ViewKey =
  | "tasks"
  | "calendar"
  | "gantt"
  | "pipeline"
  | "stats"
  | "people"
  | "settings";

interface State {
  data: AppData | null;
  loading: boolean;
  error: string | null;
  activeView: ViewKey;
  activeList: number | null;
  selectedReqId: number | null;
  selectedTodoId: number | null;
  paletteOpen: boolean;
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
});

// 导航（视图/清单/选中）——同时挂在 store 上，兼容 store.openTodo(...) 之类调用。
const nav = {
  setView: (v: ViewKey) => {
    store.activeView = v;
  },
  setList: (id: number | null) => {
    store.activeList = id;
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
  },
  refresh: (p: Promise<AppData>) => apply(p),

  // 任务
  addTodo: (title: string, listId: number) => apply(api.addTodo(title, listId)),
  toggleTodo: (id: number) => apply(api.toggleTodo(id)),
  deleteTodo: (id: number) => apply(api.deleteTodo(id)),
  updateTodo: (id: number, patch: Record<string, unknown>) =>
    apply(api.updateTodo(id, patch)),
  restoreTodo: (id: number) => apply(api.restoreTodo(id)),
  clearTrash: () => apply(api.clearTrash()),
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
};

const VIEW_INDEX: ViewKey[] = [
  "tasks",
  "calendar",
  "gantt",
  "pipeline",
  "stats",
  "people",
  "settings",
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
