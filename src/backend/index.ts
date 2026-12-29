// 统一 API 层：在 Tauri 里走真实 invoke，否则走浏览器内 mock。
// 这样同一套前端既能被自动化测试（纯浏览器 + mock），也能在真机跑 Tauri。
import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { mockInvoke } from "./mock";
import type { AppData } from "../types";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in (window as unknown as object);

async function call(
  cmd: string,
  args: Record<string, unknown> = {},
): Promise<AppData> {
  if (isTauri) return await tauriInvoke<AppData>(cmd, args);
  // mock 为同步实现，统一以 Promise 暴露
  return Promise.resolve(mockInvoke(cmd, args));
}

// 无返回数据、仅触发副作用的命令（打开/揭示附件）。
async function callVoid(cmd: string, args: Record<string, unknown> = {}): Promise<void> {
  if (isTauri) {
    await tauriInvoke(cmd, args);
    return;
  }
  mockInvoke(cmd, args);
}

// 返回任意 JSON 的查询型命令（甘特排程、附件子项、数据信息）。
async function callRaw<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isTauri) return await tauriInvoke<T>(cmd, args);
  return mockInvoke(cmd, args) as unknown as T;
}

// 返回错误即抛出（Result<T,String>）的命令。
async function callResult<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isTauri) return await tauriInvoke<T>(cmd, args);
  return mockInvoke(cmd, args) as unknown as T;
}

export const api = {
  getData: () => call("get_data"),
  addTodo: (title: string, listId: number) =>
    call("add_todo", { title, list_id: listId }),
  toggleTodo: (id: number) => call("toggle_todo", { id }),
  deleteTodo: (id: number) => call("delete_todo", { id }),
  createRequirement: (title: string, listId: number) =>
    call("create_requirement", { title, list_id: listId }),
  updateRequirement: (reqId: number, patch: Record<string, unknown>) =>
    call("update_requirement", { req_id: reqId, ...patch }),
  deleteRequirement: (reqId: number) =>
    call("delete_requirement", { req_id: reqId }),
  moveRequirementStage: (reqId: number, stageId: number | null) =>
    call("move_requirement_stage", { req_id: reqId, stage_id: stageId }),
  addDevTask: (reqId: number, title: string) =>
    call("add_dev_task", { req_id: reqId, title }),
  updateTodo: (id: number, patch: Record<string, unknown>) =>
    call("update_todo", { id, ...patch }),
  restoreTodo: (id: number) => call("restore_todo", { id }),
  restoreRequirement: (id: number) => call("restore_requirement", { id }),
  clearTrash: () => call("clear_trash"),
  pruneTrash: () => callRaw<number>("prune_trash", {}),
  markDigest: (day: string) => call("mark_digest", { day }),
  toggleSubtask: (todoId: number, subtaskId: number) =>
    call("toggle_subtask", { todo_id: todoId, subtask_id: subtaskId }),
  addSubtask: (todoId: number, title: string) =>
    call("add_subtask", { todo_id: todoId, title }),
  removeSubtask: (todoId: number, subtaskId: number) =>
    call("remove_subtask", { todo_id: todoId, subtask_id: subtaskId }),
  addDep: (id: number, depId: number) =>
    call("add_dep", { id, dep_id: depId }),
  removeDep: (id: number, depId: number) =>
    call("remove_dep", { id, dep_id: depId }),
  setTags: (id: number, tags: string[]) => call("set_tags", { id, tags }),
  setSettings: (patch: Record<string, unknown>) => call("set_settings", patch),
  addList: (name: string, color: number) => call("add_list", { name, color }),
  renameList: (id: number, name: string) => call("rename_list", { id, name }),
  deleteList: (id: number) => call("delete_list", { id }),
  setListArchived: (id: number, archived: boolean) =>
    call("set_list_archived", { id, archived }),

  // 附件
  addAttachment: (todoId: number, source: string) =>
    call("add_attachment", { todo_id: todoId, source }),
  removeAttachment: (todoId: number, attId: number) =>
    call("remove_attachment", { todo_id: todoId, att_id: attId }),
  openAttachment: (todoId: number, attId: number) =>
    callVoid("open_attachment", { todo_id: todoId, att_id: attId }),
  revealAttachment: (todoId: number, attId: number) =>
    callVoid("reveal_attachment", { todo_id: todoId, att_id: attId }),

  // 交接
  transferTodo: (id: number, toOwner: string, note: string) =>
    call("transfer_todo", { id, to_owner: toOwner, note }),
  handReport: (id: number, note: string) =>
    call("hand_report", { id, note }),
  handReject: (id: number, note: string) =>
    call("hand_reject", { id, note }),

  // 甘特排程 / 附件展开 / 数据备份
  ganttData: (zoomIdx: number, availW: number, offsetDays: number) =>
    callRaw<import("../types").GanttData>("gantt_data", {
      zoom_idx: zoomIdx,
      avail_w: availW,
      offset_days: offsetDays,
    }),
  listAttachmentChildren: (todoId: number, attId: number) =>
    callRaw<import("../types").AttachmentChild[]>("list_attachment_children", {
      todo_id: todoId,
      att_id: attId,
    }),
  dataInfo: () => callRaw<import("../types").DataInfo>("data_info", {}),
  openDataDir: () => callVoid("open_data_dir", {}),
  exportBackup: (root: string) => callResult<string>("export_backup", { root }),
  importBackup: (src: string) => call("import_backup", { src }),
  saveTextFile: (path: string, content: string) =>
    callResult<string>("save_text_file", { path, content }),

  // 自然语言时间 / 提醒 / 摘要
  addTodoNl: (listId: number, text: string) =>
    call("add_todo_nl", { list_id: listId, text }),
  reminders: (perGroup: number, graceDays: number) =>
    callRaw<import("../types").Reminder[]>("reminders", {
      per_group: perGroup,
      grace_days: graceDays,
    }),
  digest: () => callRaw<import("../types").Digest>("digest", {}),

  // 阶段管理
  addStage: (name: string, color: number) => call("add_stage", { name, color }),
  renameStage: (id: number, name: string) => call("rename_stage", { id, new_name: name }),
  moveStage: (id: number, delta: number) => call("move_stage", { id, delta }),
  removeStage: (id: number) => call("remove_stage", { id }),

  // 人员花名册
  addPerson: (name: string) => call("add_person", { name }),
  renamePerson: (id: number, name: string) => call("rename_person", { id, new_name: name }),
  removePerson: (id: number) => call("remove_person", { id }),
  setPersonField: (id: number, key: string, value: string) =>
    call("set_person_field", { id, key, value }),
  addPersonField: (label: string, kind: string) =>
    call("add_person_field", { label, kind }),
  renamePersonField: (key: string, label: string) =>
    call("rename_person_field", { key, label }),
  removePersonField: (key: string) => call("remove_person_field", { key }),
  setPersonFieldKind: (key: string, kind: string, options: string[]) =>
    call("set_person_field_kind", { key, kind, options }),
  exportPeopleCsv: () => callResult<string>("export_people_csv", {}),

  // 标签管理 / 清单排序
  renameTag: (from: string, to: string) => call("rename_tag", { from, to }),
  removeTag: (name: string) => call("remove_tag", { name }),
  moveList: (id: number, delta: number) => call("move_list", { id, delta }),

  // 语义分组 / 团队负载 / 附件递归大小
  todoGroups: () => callRaw<{ id: number; group: string }[]>("todo_groups", {}),
  teamLoad: () => callRaw<{ name: string; open: number; overdue: number; awaiting: number }[]>("team_load", {}),
  attachmentDirSize: (todoId: number, attId: number) =>
    callRaw<{ bytes: number; files: number; capped: boolean }>("attachment_dir_size", {
      todo_id: todoId,
      att_id: attId,
    }),
};
