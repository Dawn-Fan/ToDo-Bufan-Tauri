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
  archived?: boolean;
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
  persons?: Person[];
  person_fields?: PersonField[];
  settings?: Settings;
  /** 上次落盘的每日摘要日期（YYYY-MM-DD）。 */
  last_digest?: string | null;
  [k: string]: unknown;
}

export type FieldKind = "Text" | "Number" | "Date" | "Enum" | "Secret";
export interface PersonField {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  /** 内置列不可删除、不可改 key，只能改显示名（对齐 core::people::PersonField）。 */
  builtin?: boolean;
}
/** 人员档案：内置列是具名字段，自定义列（x_ 前缀）存在 extra（对齐 core::people::Person）。 */
export interface Person {
  id: number;
  name: string;
  phone?: string;
  id_card?: string;
  entry_date?: string;
  desktop_user?: string;
  desktop_pass?: string;
  desktop_ip?: string;
  host_type?: string;
  asset_no?: string;
  notes?: string;
  extra?: Record<string, string>;
  [k: string]: unknown;
}

// ── 甘特排程数据（core::gantt 引擎产出，字段对齐 commands.rs::gantt_data）──
export interface GanttTick {
  label: string;
  sub: string;
  x: number;
  width: number;
  is_weekend: boolean;
  date: string;
}
export interface GanttHeadCell {
  label: string;
  x: number;
  width: number;
}
export interface GanttBar {
  todo_id: number;
  x: number;
  width: number;
  progress: number;
  overdue: boolean;
  completed: boolean;
  priority: Priority;
  tag_color: number;
  title: string;
}
export interface GanttData {
  total_width: number;
  px_per_day: number;
  days: number;
  zoom: number;
  zoom_label: string;
  start: string;
  end: string;
  today_x: number | null;
  top: GanttHeadCell[];
  bottom: GanttTick[];
  bars: GanttBar[];
}

export interface AttachmentChild {
  name: string;
  is_dir: boolean;
  size: number;
}

export interface DataInfo {
  data_dir: string;
  files_dir: string;
  bytes: number;
  files: number;
  capped: boolean;
}

export type ReminderKind = "AwaitingMe" | "Chase" | "Overdue" | "Today" | "Upcoming";
export interface Reminder {
  id: number;
  title: string;
  due: number;
  kind: ReminderKind;
  owner: string;
}
export interface Digest {
  overdue: number;
  awaiting: number;
  blocked: number;
}
