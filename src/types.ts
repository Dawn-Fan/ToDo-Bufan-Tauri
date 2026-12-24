// 与 todo-core 序列化后的 JSON 结构对齐（只声明前端用到的字段）。
export type Priority = "High" | "Medium" | "Low" | "None";

export interface Settings {
  dark: boolean;
  default_view: number;
  scrollbar_mode: number;
  default_zoom: number;
  reminder_per_group: number;
  chase_grace_days: number;
  bar_title_chars: number;
  calendar_cell_max: number;
  trash_keep_days: number;
  trash_keep_count: number;
  backup_keep: number;
  tags_per_row: number;
  autostart: boolean;
  close_to_taskbar: boolean;
  daily_digest: boolean;
  smooth_mode: boolean;
  pipeline_enabled: boolean;
  [k: string]: unknown;
}

export interface TaskList {
  id: number;
  name: string;
  color: number;
  icon: string;
  order: number;
  attachments?: unknown[];
  [k: string]: unknown;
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

export interface Subtask {
  id: number;
  title: string;
  completed: boolean;
}

export type AttachmentKind = "File" | "Dir";
export interface Attachment {
  id: number;
  name: string;
  kind: AttachmentKind;
  rel: string;
  size: number;
  added_at: number;
  source: string;
}

export type HandKind = "Handed" | "Reported" | "Rejected";
export interface HandEvent {
  at: number;
  kind: HandKind;
  note: string;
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
  subtasks?: Subtask[];
  attachments?: Attachment[];
  deps?: number[];
  requirement_id?: number | null;
  deleted_at?: number | null;
  created_at: number;
  completed_at?: number | null;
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
  settings?: Settings;
  [k: string]: unknown;
}
