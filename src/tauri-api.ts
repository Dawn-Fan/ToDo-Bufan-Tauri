import { invoke } from "@tauri-apps/api/core";
import type { AppData } from "./types";

// 所有命令都返回最新的 AppData，前端拿到后整体刷新（MVP 简单可靠）。
// 参数用 snake_case（后端 command 标了 rename_all="snake_case"）。

export const getData = () => invoke<AppData>("get_data");

export const addTodo = (title: string, listId: number) =>
  invoke<AppData>("add_todo", { title, list_id: listId });

export const toggleTodo = (id: number) =>
  invoke<AppData>("toggle_todo", { id });

export const deleteTodo = (id: number) =>
  invoke<AppData>("delete_todo", { id });

export const createRequirement = (title: string, listId: number) =>
  invoke<AppData>("create_requirement", { title, list_id: listId });

export const moveRequirementStage = (reqId: number, stageId: number | null) =>
  invoke<AppData>("move_requirement_stage", { req_id: reqId, stage_id: stageId });
