// 浏览器内 mock 后端：与 src-tauri/src/commands.rs 语义一致，供无 Tauri 环境（自动化测试/预览）使用。
import type { AppData } from "../types";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86400;
// 截止日期统一落在本地 18:00，与自然语言解析（nl_time / mockParseNatural）的默认时刻一致；
// 若直接用 now() 按天偏移，截止时间会变成启动时刻（如凌晨 00:49），看起来像日期算错。
const dueAt = (days: number) => {
  const d = new Date();
  d.setHours(18, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return Math.floor(d.getTime() / 1000);
};

function seed(): AppData {
  const t = now();
  return {
    lists: [
      { id: 1, name: "收集箱", color: 0x125fd6, icon: "inbox", order: 0, attachments: [] },
      { id: 2, name: "核心系统", color: 0x1fa97a, icon: "folder", order: 1, attachments: [] },
      { id: 3, name: "移动端", color: 0xe4573d, icon: "folder", order: 2, attachments: [] },
      { id: 4, name: "运营", color: 0xf2a10d, icon: "folder", order: 3, attachments: [] },
    ],
    tags: [
      { id: 1, name: "紧急", color: 0xe4573d },
      { id: 2, name: "前端", color: 0x125fd6 },
      { id: 3, name: "后端", color: 0x1fa97a },
      { id: 4, name: "设计", color: 0x9b59b6 },
    ],
    stages: [
      { id: 1, name: "讨论中", color: 0x8a91a2, order: 0 },
      { id: 2, name: "已接收", color: 0x125fd6, order: 1 },
      { id: 3, name: "开发中", color: 0xf2a10d, order: 2 },
      { id: 4, name: "测试中", color: 0x9b59b6, order: 3 },
      { id: 5, name: "待投产", color: 0x1fa97a, order: 4 },
      { id: 6, name: "已投产", color: 0x2ecc71, order: 5 },
    ],
    requirements: [
      { id: 1, title: "对账模块重构", list_id: 2, priority: "High", owner: "张伟", source: "客户A", stage_id: 3, stage_log: [{ at: t - 5 * DAY, from: "已接收", to: "开发中" }], created_at: t - 10 * DAY },
      { id: 2, title: "移动端登录改版", list_id: 3, priority: "Medium", owner: "李娜", source: "内部", stage_id: 2, stage_log: [{ at: t - 2 * DAY, from: "讨论中", to: "已接收" }], created_at: t - 6 * DAY },
      { id: 3, title: "数据看板需求", list_id: 4, priority: "Low", owner: "陈静", source: "运营", stage_id: 1, stage_log: [], created_at: t - 1 * DAY },
    ],
    todos: [
      { id: 1, title: "梳理对账旧逻辑", completed: true, list_id: 2, priority: "High", owner: "张伟", due_at: dueAt(-3), created_at: t - 9 * DAY, requirement_id: 1, subtasks: [], deps: [], tags: ["后端"] },
      { id: 2, title: "设计对账新表结构", completed: false, list_id: 2, priority: "High", owner: "张伟", due_at: dueAt(1), created_at: t - 8 * DAY, requirement_id: 1, subtasks: [{ id: 1, title: "字段评审", completed: false }, { id: 2, title: "索引设计", completed: true }], deps: [1], tags: ["后端"] },
      { id: 3, title: "写迁移脚本", completed: false, list_id: 2, priority: "Medium", owner: "王强", due_at: dueAt(3), created_at: t - 4 * DAY, requirement_id: 1, subtasks: [], deps: [2], tags: ["后端"] },
      { id: 4, title: "登录页视觉稿", completed: true, list_id: 3, priority: "Medium", owner: "李娜", due_at: dueAt(-1), created_at: t - 6 * DAY, requirement_id: 2, subtasks: [], deps: [], tags: ["设计", "前端"] },
      { id: 5, title: "改版交互实现", completed: false, list_id: 3, priority: "Medium", owner: "李娜", due_at: dueAt(2), created_at: t - 3 * DAY, requirement_id: 2, subtasks: [], deps: [], tags: ["前端"] },
      { id: 6, title: "看板埋点方案", completed: false, list_id: 4, priority: "Low", owner: "陈静", due_at: dueAt(5), created_at: t - 1 * DAY, requirement_id: 3, subtasks: [], deps: [], tags: [] },
      { id: 7, title: "回复客户邮件", completed: false, list_id: 1, priority: "None", owner: "", due_at: dueAt(0), created_at: t - 2 * DAY, subtasks: [], deps: [], tags: [] },
      { id: 8, title: "整理季度 OKR", completed: false, list_id: 1, priority: "Low", owner: "", start_at: dueAt(1), due_at: dueAt(7), created_at: t - 1 * DAY, subtasks: [], deps: [], tags: [] },
      { id: 9, title: "周会准备", completed: true, list_id: 1, priority: "None", owner: "张伟", due_at: dueAt(-2), created_at: t - 5 * DAY, subtasks: [], deps: [], tags: [] },
      { id: 10, title: "归档历史需求", completed: false, list_id: 1, priority: "None", owner: "", deleted_at: t - 1 * DAY, created_at: t - 20 * DAY, subtasks: [], deps: [], tags: [] },
    ],
    owners: ["张伟", "李娜", "陈静", "王强"],
    persons: [
      { id: 1, name: "张伟", phone: "13800131001", id_card: "330102199001011234", entry_date: "2024-03-01", desktop_user: "zhangwei", desktop_pass: "Zw@2025", desktop_ip: "10.20.31.44", host_type: "台式机", asset_no: "ZC-2025-0331", notes: "后端负责人", extra: {} },
      { id: 2, name: "李娜", phone: "13900132002", id_card: "330102199203031234", entry_date: "2024-06-15", desktop_user: "lina", desktop_pass: "Ln#8805", desktop_ip: "10.20.31.52", host_type: "笔记本", asset_no: "ZC-2024-0518", notes: "前端/设计", extra: {} },
      { id: 3, name: "陈静", phone: "13700133003", id_card: "", entry_date: "2025-01-06", desktop_user: "chenjing", desktop_pass: "", desktop_ip: "", host_type: "", asset_no: "", notes: "运营", extra: {} },
      { id: 4, name: "王强", phone: "", id_card: "", entry_date: "2025-04-20", desktop_user: "", desktop_pass: "", desktop_ip: "", host_type: "待分配", asset_no: "", notes: "测试", extra: {} },
    ],
    // 与 core::people::default_fields() 保持同一份默认列（10 列，2 个 Secret）。
    person_fields: [
      { key: "name", label: "姓名", kind: "Text", options: [], builtin: true },
      { key: "phone", label: "手机", kind: "Text", options: [], builtin: true },
      { key: "id_card", label: "身份证", kind: "Secret", options: [], builtin: true },
      { key: "entry_date", label: "入场时间", kind: "Date", options: [], builtin: true },
      { key: "desktop_user", label: "桌面账号", kind: "Text", options: [], builtin: true },
      { key: "desktop_pass", label: "桌面密码", kind: "Secret", options: [], builtin: true },
      { key: "desktop_ip", label: "桌面IP", kind: "Text", options: [], builtin: true },
      { key: "host_type", label: "主机类型", kind: "Enum", options: ["台式机", "笔记本", "云桌面", "待分配"], builtin: true },
      { key: "asset_no", label: "资产编号", kind: "Text", options: [], builtin: true },
      { key: "notes", label: "备注", kind: "Text", options: [], builtin: true },
    ],
    // 与 core::model::Settings::default() 一致（全部落在 clamp 区间内）。
    settings: {
      dark: false, default_view: 0, scrollbar_mode: 2, default_zoom: 1,
      reminder_per_group: 4, chase_grace_days: 3, bar_title_chars: 18,
      calendar_cell_max: 3, trash_keep_days: 30, trash_keep_count: 500,
      backup_keep: 14, tags_per_row: 3, autostart: false, close_to_taskbar: true,
      daily_digest: true, smooth_mode: false, pipeline_enabled: true,
    },
    last_digest: null,
    next_id: 100, next_list_id: 10, next_subtask_id: 100, next_attachment_id: 100,
    next_stage_id: 20, next_requirement_id: 20, next_tag_id: 20, next_person_id: 20,
  } as unknown as AppData;
}

let state: AppData = seed();
export function resetMock(): void {
  state = seed();
}
const s = (k: string) => Number(state[k] ?? 1);
const bump = (k: string) => { state[k] = s(k) + 1; };
const findTodo = (id: number) => state.todos.find((x) => x.id === id);
const findReq = (id: number) => state.requirements.find((x) => x.id === id);
const findPerson = (id: number) => (state.persons as any[]).find((x) => x.id === id);
const ret = () => clone(state);
/** 镜像 core::AppData::prune_trash：同时受保留天数与条数约束，返回永久删除数。 */
function pruneTrash(): number {
  const st = state.settings as any;
  const cutoff = now() - Math.max(0, Number(st.trash_keep_days ?? 30)) * DAY;
  const keepCount = Math.max(0, Number(st.trash_keep_count ?? 500));
  const trash = (state.todos as any[])
    .filter((t) => t.deleted_at != null)
    .sort((a, b) => (b.deleted_at ?? 0) - (a.deleted_at ?? 0) || b.id - a.id);
  const doomed = new Set<number>(
    trash.filter((t, i) => i >= keepCount || t.deleted_at < cutoff).map((t) => t.id),
  );
  state.todos = (state.todos as any[]).filter((t) => !doomed.has(t.id)) as never;
  return doomed.size;
}

// ── 人员字段读写：镜像 core::people::Person::get / set ────────────
const PERSON_BUILTIN = new Set([
  "name", "phone", "id_card", "entry_date", "desktop_user",
  "desktop_pass", "desktop_ip", "host_type", "asset_no", "notes",
]);
function personGet(p: any, key: string): string {
  if (PERSON_BUILTIN.has(key)) return String(p[key] ?? "");
  return String((p.extra ?? {})[key] ?? "");
}
function personSet(p: any, key: string, value: string): void {
  const v = String(value ?? "").trim();
  if (key === "name") return; // 改名必须走 rename_person（同步任务负责人）
  if (PERSON_BUILTIN.has(key)) { p[key] = v; return; }
  if (key.startsWith("x_")) {
    p.extra = p.extra ?? {};
    p.extra[key] = v;
  }
}
/** 镜像 core::people::csv_cell：公式注入前缀单引号 + 必要时整体加引号。 */
function csvCell(v: string): string {
  const guard = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /["\n\r,]/.test(guard) ? `"${guard.replace(/"/g, '""')}"` : guard;
}

export function mockInvoke(cmd: string, a: Record<string, unknown>): AppData {
  switch (cmd) {
    case "get_data":
      pruneTrash();
      return ret();

    case "add_todo": {
      const title = String(a.title ?? "").trim();
      if (title) {
        const id = s("next_id");
        state.todos.push({
          id, title, completed: false, list_id: Number(a.list_id ?? 1),
          priority: "None", owner: "", created_at: now(),
          subtasks: [], deps: [], tags: [],
        } as never);
        bump("next_id");
      }
      return ret();
    }

    case "toggle_todo": {
      const t = findTodo(Number(a.id));
      if (t) {
        t.completed = !t.completed;
        (t as Record<string, unknown>).completed_at = t.completed ? now() : null;
      }
      return ret();
    }

    case "delete_todo": {
      const t = findTodo(Number(a.id));
      if (t) t.deleted_at = now();
      return ret();
    }

    case "restore_todo": {
      const t = findTodo(Number(a.id));
      if (t) t.deleted_at = null;
      return ret();
    }

    case "restore_requirement": {
      const r = findReq(Number(a.id));
      if (r) r.deleted_at = null;
      return ret();
    }

    case "clear_trash":
      state.todos = state.todos.filter((t) => !t.deleted_at);
      state.requirements = state.requirements.filter((r) => !r.deleted_at);
      return ret();

    case "prune_trash":
      return pruneTrash() as never;

    case "mark_digest":
      state.last_digest = String(a.day ?? "").trim() || null;
      return ret();

    case "update_todo": {
      const t = findTodo(Number(a.id));
      if (t) {
        if (a.title !== undefined) { const v = String(a.title).trim(); if (v) t.title = v; }
        if (a.owner !== undefined) t.owner = String(a.owner);
        if (a.priority !== undefined) t.priority = a.priority as never;
        if (a.start_at !== undefined) t.start_at = (a.start_at as number | null) ?? null;
        if (a.due_at !== undefined) t.due_at = (a.due_at as number | null) ?? null;
        if (a.notes !== undefined) t.notes = String(a.notes);
        if (a.tags !== undefined) t.tags = a.tags as string[];
        if (a.list_id !== undefined) t.list_id = Number(a.list_id);
      }
      return ret();
    }

    case "add_subtask": {
      const t = findTodo(Number(a.todo_id));
      const title = String(a.title ?? "").trim();
      if (t && title) {
        (t.subtasks as { id: number; title: string; completed: boolean }[]).push({
          id: s("next_subtask_id"), title, completed: false,
        });
        bump("next_subtask_id");
      }
      return ret();
    }

    case "toggle_subtask": {
      const t = findTodo(Number(a.todo_id));
      const st = t && (t.subtasks as { id: number; completed: boolean }[]).find((x) => x.id === Number(a.subtask_id));
      if (st) st.completed = !st.completed;
      return ret();
    }

    case "remove_subtask": {
      const t = findTodo(Number(a.todo_id));
      if (t) t.subtasks = ((t.subtasks as { id: number }[]).filter((x) => x.id !== Number(a.subtask_id))) as never;
      return ret();
    }

    case "add_dep": {
      const id = Number(a.id);
      const dep = Number(a.dep_id);
      const t = findTodo(id);
      if (t && id !== dep) {
        const deps = (t.deps as number[]) ?? [];
        if (!deps.includes(dep)) deps.push(dep);
        t.deps = deps;
      }
      return ret();
    }

    case "remove_dep": {
      const t = findTodo(Number(a.id));
      if (t) t.deps = ((t.deps as number[]) ?? []).filter((d) => d !== Number(a.dep_id));
      return ret();
    }

    case "set_tags": {
      const t = findTodo(Number(a.id));
      if (t) t.tags = (a.tags as string[]) ?? [];
      return ret();
    }

    case "set_settings": {
      const st = state.settings as any;
      Object.assign(st, a);
      // 镜像 core::model::Settings::clamp：越界值在这里就被钳回，预览与真机行为一致。
      const clamp = (k: string, lo: number, hi: number) => {
        st[k] = Math.min(hi, Math.max(lo, Number(st[k] ?? lo)));
      };
      st.scrollbar_mode = Math.min(2, Math.max(0, Number(st.scrollbar_mode ?? 0)));
      st.default_view = Math.min(5, Math.max(0, Number(st.default_view ?? 0)));
      st.default_zoom = Math.min(2, Math.max(0, Number(st.default_zoom ?? 0)));
      clamp("reminder_per_group", 2, 10);
      clamp("chase_grace_days", 1, 14);
      clamp("bar_title_chars", 8, 30);
      clamp("calendar_cell_max", 1, 6);
      clamp("trash_keep_days", 7, 90);
      clamp("trash_keep_count", 50, 2000);
      clamp("backup_keep", 3, 60);
      clamp("tags_per_row", 1, 8);
      if (a.trash_keep_days !== undefined || a.trash_keep_count !== undefined) pruneTrash();
      return ret();
    }

    case "add_list": {
      const name = String(a.name ?? "").trim();
      if (name) {
        state.lists.push({ id: s("next_list_id"), name, color: Number(a.color ?? 0x125fd6), icon: "folder", order: state.lists.length, attachments: [] });
        bump("next_list_id");
      }
      return ret();
    }

    case "rename_list": {
      const l = state.lists.find((x) => x.id === Number(a.id));
      const name = String(a.name ?? "").trim();
      if (l && name) l.name = name;
      return ret();
    }

    case "delete_list": {
      const id = Number(a.id);
      if (id !== 1) {
        state.lists = state.lists.filter((l) => l.id !== id);
        state.todos.forEach((t) => { if (t.list_id === id) t.list_id = 1; });
        state.requirements.forEach((r) => { if (r.list_id === id) r.list_id = 1; });
      }
      return ret();
    }

    case "set_list_archived": {
      const id = Number(a.id);
      if (id !== 1) {
        const l = state.lists.find((x) => x.id === id);
        if (l) (l as any).archived = !!a.archived;
      }
      return ret();
    }

    case "create_requirement": {
      const title = String(a.title ?? "").trim();
      if (title) {
        state.requirements.push({
          id: s("next_requirement_id"), title, list_id: Number(a.list_id ?? 1),
          priority: "None", owner: "", source: "", stage_id: null,
          stage_log: [], created_at: now(),
        } as never);
        bump("next_requirement_id");
      }
      return ret();
    }

    case "update_requirement": {
      const r = findReq(Number(a.req_id));
      if (r) {
        if (a.title !== undefined) { const v = String(a.title).trim(); if (v) r.title = v; }
        if (a.owner !== undefined) r.owner = String(a.owner);
        if (a.priority !== undefined) r.priority = a.priority as never;
        if (a.source !== undefined) r.source = String(a.source);
        if (a.notes !== undefined) r.notes = String(a.notes);
        if (a.due_at !== undefined) r.due_at = (a.due_at as number | null) ?? null;
      }
      return ret();
    }

    case "delete_requirement": {
      const r = findReq(Number(a.req_id));
      if (r) r.deleted_at = now();
      return ret();
    }

    case "move_requirement_stage": {
      const r = findReq(Number(a.req_id));
      const to = a.stage_id == null ? null : Number(a.stage_id);
      if (r) {
        const fromId = r.stage_id ?? null;
        if (fromId !== to) {
          const name = (id: number | null) => state.stages.find((x) => x.id === id)?.name ?? "未归类";
          const log = (r.stage_log as { at: number; from: string; to: string }[]) ?? [];
          log.push({ at: now(), from: name(fromId), to: name(to) });
          while (log.length > 30) log.shift();
          r.stage_log = log;
          r.stage_id = to;
        }
      }
      return ret();
    }

    case "add_dev_task": {
      const r = findReq(Number(a.req_id));
      const title = String(a.title ?? "").trim();
      if (r && title) {
        state.todos.push({
          id: s("next_id"), title, completed: false, list_id: r.list_id,
          priority: "None", owner: "", created_at: now(), requirement_id: r.id,
          subtasks: [], deps: [], tags: [],
        } as never);
        bump("next_id");
      }
      return ret();
    }

    case "add_attachment": {
      const t = findTodo(Number(a.todo_id));
      const src = String(a.source ?? "").trim();
      if (t && src) {
        const parts = src.replace(/\\/g, "/").split("/").filter(Boolean);
        const name = parts[parts.length - 1] || src;
        const isDir = src.endsWith("/") || !/\.[^.]+$/.test(name);
        const id = s("next_attachment_id");
        const list = ((t as Record<string, unknown>).attachments as unknown[]) ?? [];
        list.push({ id, name, kind: isDir ? "Dir" : "File", rel: `${id}/${name}`, size: 0, added_at: now(), source: src });
        (t as Record<string, unknown>).attachments = list;
        bump("next_attachment_id");
      }
      return ret();
    }

    case "remove_attachment": {
      const t = findTodo(Number(a.todo_id));
      const aid = Number(a.att_id);
      if (t) {
        const list = ((t as Record<string, unknown>).attachments as { id: number }[]) ?? [];
        (t as Record<string, unknown>).attachments = list.filter((x) => x.id !== aid);
      }
      return ret();
    }

    case "open_attachment":
    case "reveal_attachment":
      return ret();

    case "transfer_todo": {
      const t = findTodo(Number(a.id));
      const to = String(a.to_owner ?? "").trim();
      if (t) {
        t.owner = to;
        if (to && !state.owners.includes(to)) state.owners.push(to);
        const log = ((t as Record<string, unknown>).hand_log as unknown[]) ?? [];
        log.push({ at: now(), kind: "Handed", note: String(a.note ?? "").trim() || to });
        while (log.length > 30) log.shift();
        (t as Record<string, unknown>).hand_log = log;
      }
      return ret();
    }

    case "hand_report": {
      const t = findTodo(Number(a.id));
      if (t) {
        const log = ((t as Record<string, unknown>).hand_log as unknown[]) ?? [];
        log.push({ at: now(), kind: "Reported", note: String(a.note ?? "").trim() });
        while (log.length > 30) log.shift();
        (t as Record<string, unknown>).hand_log = log;
      }
      return ret();
    }

    case "hand_reject": {
      const t = findTodo(Number(a.id));
      if (t) {
        const log = ((t as Record<string, unknown>).hand_log as unknown[]) ?? [];
        log.push({ at: now(), kind: "Rejected", note: String(a.note ?? "").trim() });
        while (log.length > 30) log.shift();
        (t as Record<string, unknown>).hand_log = log;
      }
      return ret();
    }

    case "gantt_data": {
      // 近似核心 gantt 引擎的产出（真机由 Rust 精确计算；此处给浏览器预览用）
      const zoom = Number(a.zoom_idx ?? 1);
      const avail = Number(a.avail_w ?? 900);
      const off = Number(a.offset_days ?? 0);
      const n = new Date();
      let span: number;
      let startD: Date;
      // 与 core 对齐：offset_days 为“天”，先算锚点日，再吸附到窗口起点（日=当天/周=周一/月=月初）
      const anchor = new Date(n.getFullYear(), n.getMonth(), n.getDate() + off);
      if (zoom === 0) {
        span = 1;
        startD = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
      } else if (zoom === 1) {
        span = 7;
        startD = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
        const wd = (startD.getDay() + 6) % 7; // 周一为一周起点
        startD.setDate(startD.getDate() - wd);
      } else {
        // 月档：锚点所在月
        startD = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
        span = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
      }
      // 与 core::day_width_for 对齐：日档整窗保底 720，周档 7 格保底 96，月档按实际天数铺满保底 22
      const pxPerDay = zoom === 0
        ? Math.max(avail, 720)
        : zoom === 1
          ? Math.max(avail / 7, 96)
          : Math.max(avail / span, 22);
      const startTs = Math.floor(startD.getTime() / 1000);
      const dow = ["日", "一", "二", "三", "四", "五", "六"];
      const bottom: unknown[] = [];
      if (zoom === 0) {
        // 日档：24 小时刻度（与 core 日档窗口=1 天对齐）
        const hourW = pxPerDay / 24;
        const isoDay = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, "0")}-${String(startD.getDate()).padStart(2, "0")}`;
        for (let h = 0; h < 24; h++)
          bottom.push({ label: String(h).padStart(2, "0"), sub: "", x: h * hourW, width: hourW, is_weekend: false, date: isoDay });
      } else
      for (let i = 0; i < span; i++) {
        const d = new Date(startD);
        d.setDate(startD.getDate() + i);
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        bottom.push({
          label: String(d.getDate()),
          sub: "周" + dow[d.getDay()],
          x: i * pxPerDay,
          width: pxPerDay,
          is_weekend: weekend,
          date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
        });
      }
      const top = [{ label: zoom === 0 ? `${startD.getMonth() + 1} 月 ${startD.getDate()} 日` : `${startD.getFullYear()} 年 ${startD.getMonth() + 1} 月`, x: 0, width: span * pxPerDay }];
      const todayTs = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() / 1000;
      const todayIdx = Math.round((todayTs - startTs) / 86400);
      const now = Math.floor(Date.now() / 1000);
      const bars = state.todos
        .filter((t) => !t.deleted_at && (t.due_at || t.start_at))
        .map((t) => {
          const s = (t.start_at ?? t.due_at!) as number;
          const e = (t.due_at ?? t.start_at!) as number;
          const subs = (t.subtasks as { completed: boolean }[]) ?? [];
          const progress = subs.length ? Math.round((subs.filter((x) => x.completed).length / subs.length) * 100) : t.completed ? 100 : 0;
          return {
            todo_id: t.id,
            x: ((s - startTs) / 86400) * pxPerDay,
            width: Math.max(pxPerDay * 0.8, ((e - s) / 86400) * pxPerDay + pxPerDay),
            progress,
            overdue: !t.completed && !!t.due_at && t.due_at < now,
            completed: t.completed,
            priority: t.priority,
            tag_color: 0,
            title: t.title,
          };
        });
      return {
        total_width: span * pxPerDay,
        px_per_day: pxPerDay,
        days: span,
        zoom,
        zoom_label: zoom === 0 ? "日" : zoom === 1 ? "周" : "月",
        start: startD.toISOString().slice(0, 10),
        end: "",
        today_x: zoom === 0 ? (todayIdx === 0 ? ((now - startTs) / 86400) * pxPerDay : null) : todayIdx >= 0 && todayIdx < span ? todayIdx * pxPerDay : null,
        top,
        bottom,
        bars,
      } as never;
    }

    case "list_attachment_children": {
      const t = findTodo(Number(a.todo_id));
      const aid = Number(a.att_id);
      const list = ((t as Record<string, unknown> | undefined)?.attachments as { id: number; kind?: string }[]) ?? [];
      const att = list.find((x) => x.id === aid);
      if (!att || att.kind !== "Dir") return [] as never;
      // 预览无法读盘，返回两个示意子项（真机由 core::files::list_children 提供）
      return [
        { name: "说明.md", is_dir: false, size: 2048 },
        { name: "assets", is_dir: true, size: 0 },
      ] as never;
    }

    case "data_info":
      return {
        data_dir: "%APPDATA%\\todo-bufan（浏览器预览为模拟）",
        files_dir: "%APPDATA%\\todo-bufan\\files",
        bytes: 0,
        files: 0,
        capped: false,
      } as never;

    case "open_data_dir":
    case "export_backup":
      return ret();

    case "save_text_file":
      return String(a.path ?? "") as never;

    case "import_backup":
      return ret();

    case "add_todo_nl": {
      const text = String(a.text ?? "").trim();
      if (text) {
        const id = s("next_id");
        state.todos.push({
          id, title: text, completed: false, list_id: Number(a.list_id ?? 1),
          priority: "None", owner: "", created_at: now(), due_at: mockParseNatural(text),
          subtasks: [], deps: [], tags: [],
        } as never);
        bump("next_id");
      }
      return ret();
    }

    case "reminders": {
      const per = Number(a.per_group ?? 5);
      const grace = Number(a.grace_days ?? 0);
      const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
      const ds = Math.floor(dayStart.getTime() / 1000);
      const de = ds + 86400, we = ds + 7 * 86400, nowT = now();
      const out: any[] = [];
      for (const t of state.todos as any[]) {
        if (t.deleted_at || t.completed) continue;
        let kind = "";
        const log = (t.hand_log as any[]) ?? [];
        const last = log[log.length - 1];
        if (t.owner && last && last.kind === "Reported") kind = "AwaitingMe";
        else if (t.owner && last && last.kind === "Handed" && t.due_at && t.due_at < nowT - grace * 86400) kind = "Chase";
        else if (t.due_at && t.due_at < ds) kind = "Overdue";
        else if (t.due_at && t.due_at < de) kind = "Today";
        else if (t.due_at && t.due_at < we) kind = "Upcoming";
        if (kind) out.push({ id: t.id, title: t.title, due: t.due_at ?? 0, kind, owner: t.owner || "" });
      }
      const order: Record<string, number> = { AwaitingMe: 0, Chase: 1, Overdue: 2, Today: 3, Upcoming: 4 };
      out.sort((x, y) => (order[x.kind] - order[y.kind]) || (x.due - y.due));
      const capped: any[] = []; const cnt: Record<string, number> = {};
      for (const r of out) { cnt[r.kind] = (cnt[r.kind] || 0) + 1; if (cnt[r.kind] <= per) capped.push(r); }
      return capped as never;
    }

    case "digest": {
      const nowT = now();
      const completed = new Set((state.todos as any[]).filter((t) => t.completed).map((t) => t.id));
      let overdue = 0, awaiting = 0, blocked = 0;
      for (const t of state.todos as any[]) {
        if (t.deleted_at || t.completed) continue;
        if (t.due_at && t.due_at < nowT) overdue++;
        const log = (t.hand_log as any[]) ?? []; const last = log[log.length - 1];
        if (t.owner && last && last.kind === "Reported") awaiting++;
        if ((t.deps || []).some((d: number) => !completed.has(d))) blocked++;
      }
      return { overdue, awaiting, blocked } as never;
    }

    case "add_stage": {
      const name = String(a.name ?? "").trim();
      if (name) {
        const order = Math.max(0, ...(state.stages as any[]).map((x) => x.order ?? 0)) + 1;
        (state.stages as any[]).push({ id: s("next_stage_id"), name, color: Number(a.color ?? 0x8a91a2), order });
        bump("next_stage_id");
      }
      return ret();
    }
    case "rename_stage": {
      const st = (state.stages as any[]).find((x) => x.id === Number(a.id));
      if (st && String(a.new_name ?? "").trim()) st.name = String(a.new_name).trim();
      return ret();
    }
    case "move_stage": {
      const arr = state.stages as any[];
      arr.sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
      const i = arr.findIndex((x) => x.id === Number(a.id));
      const j = i + Number(a.delta ?? 0);
      if (i >= 0 && j >= 0 && j < arr.length) {
        const [m] = arr.splice(i, 1);
        arr.splice(j, 0, m);
        arr.forEach((x, k) => (x.order = k));
      }
      return ret();
    }
    case "remove_stage": {
      const id = Number(a.id);
      state.stages = (state.stages as any[]).filter((x) => x.id !== id) as never;
      for (const r of state.requirements as any[]) if (r.stage_id === id) r.stage_id = null;
      return ret();
    }

    case "add_person": {
      // 对齐 core::model::AppData::add_person：空名也允许先建行再补字段。
      const name = String(a.name ?? "").trim();
      (state.persons as any[]).push({
        id: s("next_person_id"), name,
        phone: "", id_card: "", entry_date: "", desktop_user: "", desktop_pass: "",
        desktop_ip: "", host_type: "", asset_no: "", notes: "", extra: {},
      });
      bump("next_person_id");
      return ret();
    }
    case "rename_person": {
      // 对齐 core::model::AppData::rename_person：同步任务与需求负责人，并留交接记录。
      const p = findPerson(Number(a.id));
      const nn = String(a.new_name ?? "").trim();
      if (p && nn && nn !== p.name) {
        const old = p.name;
        p.name = nn;
        const ow = state.owners as string[];
        if (!ow.includes(nn)) ow.push(nn);
        for (const t of state.todos as any[]) {
          if (String(t.owner ?? "").trim() === old) {
            t.owner = nn;
            const log = (t.hand_log as any[]) ?? [];
            log.push({ at: now(), kind: "Handed", note: nn });
            while (log.length > 30) log.shift();
            t.hand_log = log;
          }
        }
        for (const r of state.requirements as any[]) {
          if (String(r.owner ?? "").trim() === old) r.owner = nn;
        }
      }
      return ret();
    }
    case "remove_person": {
      state.persons = (state.persons as any[]).filter((x) => x.id !== Number(a.id)) as never;
      return ret();
    }
    case "set_person_field": {
      const p = findPerson(Number(a.id));
      if (p) personSet(p, String(a.key), String(a.value ?? ""));
      return ret();
    }
    case "add_person_field": {
      const label = String(a.label ?? "").trim();
      const defs = state.person_fields as any[];
      if (label && !defs.some((f) => f.label === label)) {
        const key = `x_${s("next_person_id")}`;
        bump("next_person_id");
        const kind = ["Text", "Number", "Date", "Enum", "Secret"].includes(String(a.kind))
          ? String(a.kind) : "Text";
        defs.push({ key, label, kind, options: [], builtin: false });
      }
      return ret();
    }
    case "rename_person_field": {
      const key = String(a.key);
      const label = String(a.label ?? "").trim();
      const defs = state.person_fields as any[];
      const f = defs.find((x) => x.key === key);
      if (f && label && !defs.some((x) => x.key !== key && x.label === label)) f.label = label;
      return ret();
    }
    case "remove_person_field": {
      const key = String(a.key);
      const defs = state.person_fields as any[];
      const f = defs.find((x) => x.key === key);
      if (f && !f.builtin) {
        state.person_fields = defs.filter((x) => x.key !== key) as never;
        for (const p of state.persons as any[]) if (p.extra) delete p.extra[key];
      }
      return ret();
    }
    case "set_person_field_kind": {
      const key = String(a.key);
      const defs = state.person_fields as any[];
      const f = defs.find((x) => x.key === key);
      const kind = ["Text", "Number", "Date", "Enum", "Secret"].includes(String(a.kind))
        ? String(a.kind) : "Text";
      if (f && !f.builtin) {
        f.kind = kind;
        f.options = kind === "Enum"
          ? Array.from(new Set(((a.options as string[]) ?? []).map((o) => String(o).trim()).filter(Boolean)))
          : [];
      }
      return ret();
    }
    case "export_people_csv": {
      // 镜像 core::people::to_csv：按 FieldKind 排除 Secret 列、公式注入防护、BOM + CRLF。
      const cols = ((state.person_fields as any[]) ?? []).filter((f) => f.kind !== "Secret");
      const head = [...cols.map((f) => csvCell(String(f.label))), "在办任务数"];
      const lines = [head.join(",")];
      for (const p of state.persons as any[]) {
        const open = (state.todos as any[]).filter((t) => !t.deleted_at && !t.completed && t.owner === p.name).length;
        const row = [...cols.map((f) => csvCell(personGet(p, f.key))), String(open)];
        lines.push(row.join(","));
      }
      return ("\uFEFF" + lines.join("\r\n") + "\r\n") as never;
    }

    case "rename_tag": {
      const from = String(a.from), to = String(a.to ?? "").trim();
      if (to && from !== to) {
        const defs = state.tags as any[];
        const d = defs.find((x) => x.name === from);
        if (d && !defs.some((x) => x.name === to)) d.name = to;
        for (const t of state.todos as any[]) {
          const tg = (t.tags as string[]) ?? [];
          t.tags = [...new Set(tg.map((g) => (g === from ? to : g)))];
        }
      }
      return ret();
    }
    case "remove_tag": {
      const name = String(a.name);
      state.tags = (state.tags as any[]).filter((x) => x.name !== name) as never;
      for (const t of state.todos as any[]) t.tags = ((t.tags as string[]) ?? []).filter((g) => g !== name);
      return ret();
    }
    case "move_list": {
      const arr = [...(state.lists as any[])].sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
      const i = arr.findIndex((x) => x.id === Number(a.id));
      const j = Math.max(0, Math.min(arr.length - 1, i + Number(a.delta ?? 0)));
      if (i >= 0 && i !== j) {
        const [m] = arr.splice(i, 1);
        arr.splice(j, 0, m);
        arr.forEach((x, k) => (x.order = k));
      }
      // 真机 commit() 会走 normalize() 按 order 重排 lists；mock 同步维持有序，避免来回漂移。
      state.lists = arr as never;
      return ret();
    }

    case "todo_groups": {
      const nowT = now();
      const ds = new Date(); ds.setHours(0, 0, 0, 0);
      const dsTs = Math.floor(ds.getTime() / 1000);
      const day = 86400;
      return (state.todos as any[])
        .filter((t) => !t.deleted_at)
        .map((t) => {
          let g = "NoDate";
          if (t.completed) g = "Done";
          else if (t.due_at) {
            if (t.due_at < dsTs) g = "Overdue";
            else if (t.due_at < dsTs + day) g = "Today";
            else if (t.due_at < dsTs + 2 * day) g = "Tomorrow";
            else if (t.due_at < dsTs + 7 * day) g = "Next7";
            else g = "Later";
          }
          return { id: t.id, group: g };
        }) as never;
    }
    case "team_load": {
      const nowT = now();
      const map: Record<string, any> = {};
      for (const t of state.todos as any[]) {
        if (t.deleted_at || !t.owner) continue;
        const o = (map[t.owner] ||= { name: t.owner, open: 0, overdue: 0, awaiting: 0 });
        if (!t.completed) {
          o.open++;
          if (t.due_at && t.due_at < nowT) o.overdue++;
          const log = (t.hand_log as any[]) ?? [];
          if (log.length && log[log.length - 1].kind === "Reported") o.awaiting++;
        }
      }
      return Object.values(map) as never;
    }
    case "attachment_dir_size":
      return { bytes: 0, files: 0, capped: false } as never;

    default:
      throw new Error("mock 未实现命令: " + cmd);
  }
}

// 轻量自然语言时间解析（近似 core::nl_time，供浏览器预览）：今天/明天/后天/N天后/周X + HH:MM 或 H点
function mockParseNatural(text: string): number | null {
  const t = text;
  const base = new Date(); base.setHours(0, 0, 0, 0);
  let day: Date | null = null;
  const dowMap: Record<string, number> = { 日: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 天: 0 };
  if (/今天|今日/.test(t)) day = new Date(base);
  else if (/明天|明日/.test(t)) { day = new Date(base); day.setDate(day.getDate() + 1); }
  else if (/后天/.test(t)) { day = new Date(base); day.setDate(day.getDate() + 2); }
  else if (/大后天/.test(t)) { day = new Date(base); day.setDate(day.getDate() + 3); }
  else {
    const rel = t.match(/(\d+)\s*天[后之]?(?:内)?/);
    if (rel) { day = new Date(base); day.setDate(day.getDate() + Number(rel[1])); }
  }
  if (!day) {
    const wk = t.match(/(?:周|星期|礼拜)([日一二三四五六天])/);
    if (wk) {
      const target = dowMap[wk[1]];
      day = new Date(base);
      let diff = (target - day.getDay() + 7) % 7; if (diff === 0) diff = 7;
      day.setDate(day.getDate() + diff);
    }
  }
  let hour: number | null = null, min = 0;
  const hm = t.match(/(\d{1,2})[:：](\d{2})/);
  const h = t.match(/(\d{1,2})\s*点(?:半|\s*(\d{1,2})\s*分?)?/);
  if (hm) { hour = Number(hm[1]); min = Number(hm[2]); }
  else if (h) { hour = Number(h[1]); min = h[2] ? Number(h[2]) : (/半/.test(h[0]) ? 30 : 0); }
  if (!day && hour == null) return null;
  const d = day ?? new Date(base);
  d.setHours(hour ?? 18, min, 0, 0);
  return Math.floor(d.getTime() / 1000);
}