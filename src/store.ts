// 全局应用状态：一份 AppData + 当前清单过滤 + 选中需求。变更走后端命令回填。
import { reactive, computed } from "vue";
import { api } from "./backend";
import type { AppData, Requirement, StageDef, Todo } from "./types";

interface State {
  data: AppData | null;
  loading: boolean;
  error: string | null;
  tab: "pipeline" | "tasks";
  activeList: number | null; // 侧栏清单过滤
  selectedReqId: number | null; // 需求详情抽屉
}

export const store = reactive<State>({
  data: null,
  loading: true,
  error: null,
  tab: "pipeline",
  activeList: null,
  selectedReqId: null,
});

async function apply(p: Promise<AppData>) {
  try {
    store.data = await p;
    store.error = null;
  } catch (e) {
    store.error = String(e);
  }
}

export const actions = {
  load: () => apply(api.getData()),
  setTab: (t: State["tab"]) => (store.tab = t),
  setList: (id: number | null) => (store.activeList = id),
  openReq: (id: number | null) => (store.selectedReqId = id),
  addTodo: (t: string, l: number) => apply(api.addTodo(t, l)),
  toggleTodo: (id: number) => apply(api.toggleTodo(id)),
  deleteTodo: (id: number) => apply(api.deleteTodo(id)),
  createRequirement: (t: string, l: number) => apply(api.createRequirement(t, l)),
  updateRequirement: (id: number, patch: Record<string, unknown>) =>
    apply(api.updateRequirement(id, patch)),
  deleteRequirement: (id: number) => {
    apply(api.deleteRequirement(id));
    store.selectedReqId = null;
  },
  moveRequirementStage: (id: number, s: number | null) =>
    apply(api.moveRequirementStage(id, s)),
  addDevTask: (id: number, t: string) => apply(api.addDevTask(id, t)),
};

// —— 派生选择器 ——
export const reqById = (id: number | null): Requirement | null =>
  id == null ? null : store.data?.requirements.find((r) => r.id === id && !r.deleted_at) ?? null;

export const devTasksOf = (reqId: number): Todo[] =>
  (store.data?.todos ?? []).filter((t) => t.requirement_id === reqId && !t.deleted_at);

export const sortedStages = computed<StageDef[]>(() =>
  [...(store.data?.stages ?? [])].sort((a, b) => a.order - b.order),
);

export const activeRequirements = computed<Requirement[]>(() =>
  (store.data?.requirements ?? []).filter(
    (r) =>
      !r.deleted_at &&
      (store.activeList == null || r.list_id === store.activeList),
  ),
);
