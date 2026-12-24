// 与 todo-core 序列化后的 JSON 结构对齐（只声明前端用到的字段）。
export type Priority = "High" | "Medium" | "Low" | "None";

export interface TaskList {
  id: number;
  name: string;
  color: number;
  icon: string;
  order: number;
}

export interface StageDef {
  id: number;
  name: string;
  color: number;
  order: number;
}

export interface StageEvent {
  at: number;
  from: string | null;
  to: string | null;
}

export interface Todo {
  id: number;
  title: string;
  completed: boolean;
  list_id: number;
  priority: Priority;
  owner?: string;
  due_at?: number | null;
  start_at?: number | null;
  tags?: string[];
  notes?: string;
  requirement_id?: number | null;
  deleted_at?: number | null;
  created_at: number;
  [k: string]: unknown;
}

export interface Requirement {
  id: number;
  title: string;
  list_id: number;
  priority: Priority;
  owner?: string;
  source?: string;
  notes?: string;
  due_at?: number | null;
  stage_id?: number | null;
  stage_log?: StageEvent[];
  deleted_at?: number | null;
  created_at: number;
  [k: string]: unknown;
}

export interface AppData {
  version: number;
  lists: TaskList[];
  tags: unknown[];
  todos: Todo[];
  stages: StageDef[];
  requirements: Requirement[];
  owners: string[];
  settings?: Record<string, unknown>;
  [k: string]: unknown;
}
