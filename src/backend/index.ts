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
  clearTrash: () => call("clear_trash"),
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
};
