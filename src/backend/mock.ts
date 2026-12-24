// 浏览器内 mock 后端：镜像 src-tauri/src/commands.rs 的命令语义。
// 用途：脱离 Tauri 也能在纯浏览器里跑前端（自动化验证 / 预览）。真机走 Tauri invoke。
// 数据种子遵循 todo-core 的 AppData(v11) 结构。

import type { AppData, Priority, Requirement, Todo } from "../types";

let SEQ = { todo: 100, req: 100, stage: 100, person: 100 };
const now = () => Math.floor(Date.now() / 1000);

function seed(): AppData {
  SEQ = { todo: 100, req: 100, stage: 100, person: 100 };
  const stages = [
    mkStage(1, "讨论中", 0x1e7bff, 0),
    mkStage(2, "已接收", 0x1fa97a, 1),
    mkStage(3, "开发中", 0xe0942f, 2),
    mkStage(4, "测试中", 0x8b5cf6, 3),
    mkStage(5, "待投产", 0x0ea5e9, 4),
    mkStage(6, "已投产", 0x948b82, 5),
  ];
  const requirements: Requirement[] = [
    mkReq(1, "核心系统对账优化", 2, "张伟", "开发中", 3),
    mkReq(2, "移动端登录改版", 3, "李娜", "测试中", 4),
    mkReq(3, "支付回调幂等改造", 2, "陈静", null, null),
    mkReq(4, "评估监管新规影响", 1, "张伟", 1, 1),
  ];
  const todos: Todo[] = [
    mkTask(1, "对账规则梳理", 2, true, 1),
    mkTask(2, "批量对账接口", 2, false, 1),
    mkTask(3, "差异报表导出", 2, false, 1),
    mkTask(4, "登录页视觉稿", 3, true, 2),
    mkTask(5, "一键登录联调", 3, false, 2),
    mkTask(6, "整理周会纪要", 1, false, null), // 独立任务
    mkTask(7, "约设计评审", 1, false, null),
  ];
  return {
    version: 11,
    lists: [
      mkList(1, "收集箱", 0x948b82, "inbox", 0),
      mkList(2, "核心系统", 0x1e7bff, "briefcase", 1),
      mkList(3, "移动端", 0x1fa97a, "phone", 2),
    ],
    tags: [],
    todos,
    next_id: 100,
    next_list_id: 10,
    next_subtask_id: 100,
    next_attachment_id: 1,
    stages,
    next_stage_id: 10,
    requirements,
    next_requirement_id: 100,
    settings: {},
    owners: ["张伟", "李娜", "陈静"],
    persons: [],
    person_fields: [],
    next_person_id: 10,
    last_digest: null,
  };
}

function mkList(id: number, name: string, color: number, icon: string, order: number) {
  return { id, name, color, icon, order };
}
function mkStage(id: number, name: string, color: number, order: number) {
  return { id, name, color, order };
}
function mkReq(
  id: number,
  title: string,
  list_id: number,
  owner: string,
  priority: Priority | null,
  stage_id: number | null,
): Requirement {
  return {
    id,
    title,
    list_id,
    owner,
    priority: priority === null ? "None" : (priority as Priority),
    stage_id,
    source: "",
    notes: "",
    due_at: null,
    stage_log: [],
    created_at: now(),
    deleted_at: null,
  };
}
function mkTask(
  id: number,
  title: string,
  list_id: number,
  completed: boolean,
  requirement_id: number | null,
): Todo {
  return {
    id,
    title,
    completed,
    list_id,
    priority: "None",
    owner: "",
    due_at: null,
    tags: [],
    notes: "",
    subtasks: [],
    deps: [],
    created_at: now(),
    requirement_id,
    deleted_at: null,
  };
}

let db: AppData = seed();

// 简易 normalize：去掉软删需求不显示（这里只做最小处理，够用）。
function clone(): AppData {
  return JSON.parse(JSON.stringify(db));
}
const stageName = (id: number | null) =>
  id == null ? null : db.stages.find((s) => s.id === id)?.name ?? null;

export const mockInvoke = (cmd: string, args: Record<string, unknown> = {}): AppData => {
  switch (cmd) {
    case "get_data":
      return clone();
    case "add_todo": {
      const title = String(args.title ?? "").trim();
      const listId = Number(args.list_id ?? 1);
      if (title) {
        const id = Math.max(db.next_id, 1);
        db.todos.push(mkTask(id, title, listId, false, null));
        db.next_id = id + 1;
      }
      return clone();
    }
    case "toggle_todo": {
      const t = db.todos.find((x) => x.id === Number(args.id));
      if (t) {
        t.completed = !t.completed;
        (t as Record<string, unknown>).completed_at = t.completed ? now() : null;
      }
      return clone();
    }
    case "delete_todo": {
      const t = db.todos.find((x) => x.id === Number(args.id));
      if (t) t.deleted_at = now();
      return clone();
    }
    case "create_requirement": {
      const title = String(args.title ?? "").trim();
      const listId = Number(args.list_id ?? 1);
      if (title) {
        const id = Math.max(db.next_requirement_id, 1);
        db.requirements.push(mkReq(id, title, listId, "", null, null));
        db.next_requirement_id = id + 1;
      }
      return clone();
    }
    case "update_requirement": {
      const r = db.requirements.find((x) => x.id === Number(args.req_id));
      if (r) {
        if (args.title !== undefined && args.title !== null) r.title = String(args.title);
        if (args.owner !== undefined) r.owner = String(args.owner);
        if (args.priority !== undefined) r.priority = args.priority as Priority;
        if (args.source !== undefined) r.source = String(args.source);
        if (args.notes !== undefined) r.notes = String(args.notes);
        if (args.due_at !== undefined)
          r.due_at = args.due_at === null ? null : Number(args.due_at);
      }
      return clone();
    }
    case "delete_requirement": {
      const r = db.requirements.find((x) => x.id === Number(args.req_id));
      if (r) r.deleted_at = now();
      return clone();
    }
    case "move_requirement_stage": {
      const stageId =
        args.stage_id === null || args.stage_id === undefined ? null : Number(args.stage_id);
      const r = db.requirements.find((x) => x.id === Number(args.req_id));
      if (r && (r.stage_id ?? null) !== stageId) {
        const from = stageName(r.stage_id ?? null);
        const to = stageName(stageId);
        r.stage_id = stageId;
        r.stage_log = r.stage_log ?? [];
        r.stage_log.push({ at: now(), from, to });
        if (r.stage_log.length > 30) r.stage_log = r.stage_log.slice(-30);
      }
      return clone();
    }
    case "add_dev_task": {
      const reqId = Number(args.req_id);
      const title = String(args.title ?? "").trim();
      const req = db.requirements.find((x) => x.id === reqId);
      if (req && title) {
        const id = Math.max(db.next_id, 1);
        const t = mkTask(id, title, req.list_id, false, reqId);
        db.todos.push(t);
        db.next_id = id + 1;
      }
      return clone();
    }
    default:
      throw new Error(`mock: 未知命令 ${cmd}`);
  }
};

// 仅测试用：重置
export const mockReset = () => {
  db = seed();
};
