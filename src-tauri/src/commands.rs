// src-tauri/src/commands.rs
// Tauri 命令层：把 todo-core 的数据结构 + 落盘能力暴露给 Vue 前端。
// 状态用内存里的 AppData（setup 时从默认 JSON 载入），每次变更后 normalize + save_data。
// 前端 invoke 参数用 snake_case（见 rename_all）。

use std::sync::Mutex;

use chrono::{Duration, Local};
use serde_json::json;
use tauri::State;

use todo_core::{
    deps, files, gantt::{build_bars, Timeline, Zoom},
    hand, logic, nl_time, AppData, Priority, Requirement, StageEvent, Subtask, Todo,
};

/// 共享后端状态：内存里的 AppData。
pub struct AppState {
    pub data: Mutex<AppData>,
}

fn now_ts() -> i64 {
    Local::now().timestamp()
}

fn stage_name(data: &AppData, id: Option<u64>) -> Option<String> {
    id.and_then(|sid| {
        data.stages
            .iter()
            .find(|s| s.id == sid)
            .map(|s| s.name.clone())
    })
}

/// 变更后统一收敛 + 落盘（复用核心的默认路径 IO）。
fn commit(data: &mut AppData) {
    data.normalize();
    if let Err(e) = todo_core::save_data(data) {
        eprintln!("[todo-core] save_data failed: {e}");
    }
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_data(state: State<AppState>) -> AppData {
    let mut data = state.data.lock().unwrap();
    // 启动加载时按设置自动清理超期 / 超量回收站条目（核心 prune_trash 是唯一口径）。
    let (days, count) = (data.settings.trash_keep_days, data.settings.trash_keep_count);
    if data.prune_trash(now_ts(), days, count) > 0 {
        commit(&mut data);
    }
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn add_todo(state: State<AppState>, title: String, list_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    let title = title.trim();
    if !title.is_empty() {
        let id = data.next_id.max(1);
        data.todos.push(Todo::new(
            id,
            title.to_string(),
            list_id,
            None,
            todo_core::Priority::None,
        ));
        data.next_id = id + 1;
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn toggle_todo(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.completed = !t.completed;
        t.completed_at = if t.completed { Some(now_ts()) } else { None };
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_todo(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.deleted_at = Some(now_ts());
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn create_requirement(state: State<AppState>, title: String, list_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    let title = title.trim();
    if !title.is_empty() {
        let id = data.next_requirement_id.max(1);
        data.requirements.push(Requirement::new(
            id,
            title.to_string(),
            list_id,
            todo_core::Priority::None,
            now_ts(),
        ));
        data.next_requirement_id = id + 1;
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_requirement(
    state: State<AppState>,
    req_id: u64,
    title: Option<String>,
    owner: Option<String>,
    priority: Option<Priority>,
    source: Option<String>,
    notes: Option<String>,
    due_at: Option<Option<i64>>,
) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(r) = data.requirements.iter_mut().find(|r| r.id == req_id) {
        if let Some(t) = title {
            let t = t.trim();
            if !t.is_empty() {
                r.title = t.to_string();
            }
        }
        if let Some(o) = owner {
            r.owner = o;
        }
        if let Some(p) = priority {
            r.priority = p;
        }
        if let Some(s) = source {
            r.source = s;
        }
        if let Some(n) = notes {
            r.notes = n;
        }
        if let Some(d) = due_at {
            r.due_at = d; // Some(Some(ts)) 设值，Some(None) 清空
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_requirement(state: State<AppState>, req_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(r) = data.requirements.iter_mut().find(|r| r.id == req_id) {
        r.deleted_at = Some(now_ts());
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn add_dev_task(state: State<AppState>, req_id: u64, title: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let title = title.trim();
    let list_id = data.requirements.iter().find(|r| r.id == req_id).map(|r| r.list_id);
    if !title.is_empty() {
        if let Some(list_id) = list_id {
            let id = data.next_id.max(1);
            let mut t = Todo::new(id, title.to_string(), list_id, None, Priority::None);
            t.requirement_id = Some(req_id);
            data.todos.push(t);
            data.next_id = id + 1;
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn move_requirement_stage(
    state: State<AppState>,
    req_id: u64,
    stage_id: Option<u64>,
) -> AppData {
    let mut data = state.data.lock().unwrap();
    let cur = data
        .requirements
        .iter()
        .find(|r| r.id == req_id)
        .and_then(|r| r.stage_id);
    let from = stage_name(&data, cur);
    let to = stage_name(&data, stage_id);
    if let Some(r) = data.requirements.iter_mut().find(|r| r.id == req_id) {
        if r.stage_id != stage_id {
            r.stage_id = stage_id;
            r.stage_log.push(StageEvent {
                at: now_ts(),
                from,
                to,
            });
            if r.stage_log.len() > todo_core::STAGE_LOG_CAP {
                let excess = r.stage_log.len() - todo_core::STAGE_LOG_CAP;
                r.stage_log.drain(0..excess);
            }
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_todo(
    state: State<AppState>,
    id: u64,
    title: Option<String>,
    owner: Option<String>,
    priority: Option<Priority>,
    start_at: Option<Option<i64>>,
    due_at: Option<Option<i64>>,
    notes: Option<String>,
    tags: Option<Vec<String>>,
    list_id: Option<u64>,
) -> AppData {
    let mut data = state.data.lock().unwrap();
    let valid_lists: Vec<u64> = data.lists.iter().map(|l| l.id).collect();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        if let Some(v) = title {
            let v = v.trim().to_string();
            if !v.is_empty() {
                t.title = v;
            }
        }
        if let Some(v) = owner {
            t.owner = v;
        }
        if let Some(v) = priority {
            t.priority = v;
        }
        if let Some(v) = start_at {
            t.start_at = v;
        }
        if let Some(v) = due_at {
            t.due_at = v;
        }
        if let Some(v) = notes {
            t.notes = v;
        }
        if let Some(v) = tags {
            t.tags = v;
        }
        if let Some(v) = list_id {
            // 仅当目标清单存在才改所属，避免指向失效清单
            if valid_lists.contains(&v) {
                t.list_id = v;
            }
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn restore_todo(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.deleted_at = None;
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn clear_trash(state: State<AppState>) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.todos.retain(|t| t.deleted_at.is_none());
    data.requirements.retain(|r| r.deleted_at.is_none());
    commit(&mut data);
    data.clone()
}

/// 按当前保留设置清理超期 / 超量回收站条目，返回永久删除的条数（供手动触发与自检）。
#[tauri::command(rename_all = "snake_case")]
pub fn prune_trash(state: State<AppState>) -> usize {
    let mut data = state.data.lock().unwrap();
    let (days, count) = (data.settings.trash_keep_days, data.settings.trash_keep_count);
    let n = data.prune_trash(now_ts(), days, count);
    if n > 0 {
        commit(&mut data);
    }
    n
}

/// 从回收站恢复需求（保留 `deleted_at` 的需求在恢复后重新出现在看板）。
#[tauri::command(rename_all = "snake_case")]
pub fn restore_requirement(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.restore_requirement(id);
    commit(&mut data);
    data.clone()
}

/// 落盘每日摘要去重日期（`YYYY-MM-DD`），避免清缓存 / 换会话后一天弹两次。
#[tauri::command(rename_all = "snake_case")]
pub fn mark_digest(state: State<AppState>, day: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.mark_digest(&day);
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn add_subtask(state: State<AppState>, todo_id: u64, title: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let title = title.trim().to_string();
    if !title.is_empty() {
        let id = data.next_subtask_id.max(1);
        if let Some(t) = data.todos.iter_mut().find(|t| t.id == todo_id) {
            t.subtasks.push(Subtask::new(id, title));
        }
        data.next_subtask_id = id + 1;
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn toggle_subtask(state: State<AppState>, todo_id: u64, subtask_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == todo_id) {
        if let Some(s) = t.subtasks.iter_mut().find(|s| s.id == subtask_id) {
            s.completed = !s.completed;
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn remove_subtask(state: State<AppState>, todo_id: u64, subtask_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == todo_id) {
        t.subtasks.retain(|s| s.id != subtask_id);
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn add_dep(state: State<AppState>, id: u64, dep_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if id != dep_id && !deps::would_cycle(&data.todos, id, dep_id) {
        if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
            if !t.deps.contains(&dep_id) {
                t.deps.push(dep_id);
            }
        }
    }
    commit(&mut data);
    data.clone()
}

/// 自然语言快速添加：解析文本里的日期/时间作为截止，整串作为标题。
#[tauri::command(rename_all = "snake_case")]
pub fn add_todo_nl(state: State<AppState>, list_id: u64, text: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let text = text.trim().to_string();
    if !text.is_empty() {
        let due = nl_time::parse_natural(&text);
        let id = data.next_id.max(1);
        data.todos
            .push(Todo::new(id, text, list_id, due, Priority::None));
        data.next_id = id + 1;
    }
    commit(&mut data);
    data.clone()
}

/// 提醒中心：等我验收 / 该催 / 已过期 / 今天 / 未来 7 天（复用 core::logic::build_reminders）。
#[tauri::command(rename_all = "snake_case")]
pub fn reminders(state: State<AppState>, per_group: usize, grace_days: i64) -> Vec<serde_json::Value> {
    let data = state.data.lock().unwrap();
    logic::build_reminders(&data.todos, now_ts(), per_group, grace_days)
        .into_iter()
        .map(|r| {
            json!({
                "id": r.id,
                "title": r.title,
                "due": r.due,
                "kind": format!("{:?}", r.kind),
                "owner": r.owner,
            })
        })
        .collect()
}

/// 每日摘要：逾期 / 等我验收 / 被阻塞 的计数（复用 core::logic::digest）。
#[tauri::command(rename_all = "snake_case")]
pub fn digest(state: State<AppState>) -> serde_json::Value {
    let data = state.data.lock().unwrap();
    let d = logic::digest(&data.todos, now_ts());
    json!({ "overdue": d.overdue, "awaiting": d.awaiting, "blocked": d.blocked })
}

// ── 流水线阶段管理（复用 core::model 的 stage CRUD）──
#[tauri::command(rename_all = "snake_case")]
pub fn add_stage(state: State<AppState>, name: String, color: u32) -> AppData {
    let mut data = state.data.lock().unwrap();
    let _ = data.add_stage(&name, color);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn rename_stage(state: State<AppState>, id: u64, new_name: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let _ = data.rename_stage(id, &new_name);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn move_stage(state: State<AppState>, id: u64, delta: i64) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.move_stage_order(id, delta);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn remove_stage(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.remove_stage(id);
    commit(&mut data);
    data.clone()
}

// ── 人员花名册（复用 core::model 的 person CRUD + core::people 字段/CSV）──
#[tauri::command(rename_all = "snake_case")]
pub fn add_person(state: State<AppState>, name: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.add_person(&name);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn rename_person(state: State<AppState>, id: u64, new_name: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.rename_person(id, &new_name, now_ts());
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn remove_person(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.remove_person(id);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn set_person_field(state: State<AppState>, id: u64, key: String, value: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(p) = data.person_by_id_mut(id) {
        p.set(&key, &value);
    }
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn add_person_field(state: State<AppState>, label: String, kind: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let fk = match kind.as_str() {
        "Number" => todo_core::people::FieldKind::Number,
        "Date" => todo_core::people::FieldKind::Date,
        "Enum" => todo_core::people::FieldKind::Enum,
        "Secret" => todo_core::people::FieldKind::Secret,
        _ => todo_core::people::FieldKind::Text,
    };
    let _ = data.add_person_field(&label, fk);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn rename_person_field(state: State<AppState>, key: String, label: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let _ = data.rename_person_field(&key, &label);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn remove_person_field(state: State<AppState>, key: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let _ = data.remove_person_field(&key);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn set_person_field_kind(state: State<AppState>, key: String, kind: String, options: Vec<String>) -> AppData {
    let mut data = state.data.lock().unwrap();
    let fk = match kind.as_str() {
        "Number" => todo_core::people::FieldKind::Number,
        "Date" => todo_core::people::FieldKind::Date,
        "Enum" => todo_core::people::FieldKind::Enum,
        "Secret" => todo_core::people::FieldKind::Secret,
        _ => todo_core::people::FieldKind::Text,
    };
    let _ = data.set_person_field_kind(&key, fk, options);
    commit(&mut data);
    data.clone()
}
/// 导出花名册 CSV（复用 core::people::to_csv，open_counts 用当前任务口径）。
#[tauri::command(rename_all = "snake_case")]
pub fn export_people_csv(state: State<AppState>) -> String {
    let data = state.data.lock().unwrap();
    todo_core::people::to_csv(&data.persons, &data.person_fields, |name| {
        data.todos
            .iter()
            .filter(|t| t.deleted_at.is_none() && !t.completed && t.owner == name)
            .count()
    })
}

// ── 全局标签管理（复用 core::model 的 rename_tag / remove_tag）──
#[tauri::command(rename_all = "snake_case")]
pub fn rename_tag(state: State<AppState>, from: String, to: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.rename_tag(&from, &to);
    commit(&mut data);
    data.clone()
}
#[tauri::command(rename_all = "snake_case")]
pub fn remove_tag(state: State<AppState>, name: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.remove_tag(&name);
    commit(&mut data);
    data.clone()
}

/// 清单排序：把某清单在有序序列里移动 delta 位（交换 order）。
#[tauri::command(rename_all = "snake_case")]
pub fn move_list(state: State<AppState>, id: u64, delta: i64) -> AppData {
    let mut data = state.data.lock().unwrap();
    let mut sorted: Vec<(u64, i64)> = data.lists.iter().map(|l| (l.id, l.order)).collect();
    sorted.sort_by_key(|(_, o)| *o);
    if let Some(i) = sorted.iter().position(|(lid, _)| *lid == id) {
        let j = (i as i64 + delta).clamp(0, sorted.len() as i64 - 1) as usize;
        if i != j {
            let item = sorted.remove(i);
            sorted.insert(j, item);
            for (k, (lid, _)) in sorted.iter().enumerate() {
                if let Some(l) = data.lists.iter_mut().find(|l| l.id == *lid) {
                    l.order = k as i64;
                }
            }
        }
    }
    commit(&mut data);
    data.clone()
}

// ── 语义分组 / 团队负载 / 附件递归大小（复用 core::logic / core::files）──
/// 每个未删任务的核心语义分组（逾期/今天/明天/近7天/更后/无日期/已完成）。
#[tauri::command(rename_all = "snake_case")]
pub fn todo_groups(state: State<AppState>) -> Vec<serde_json::Value> {
    let data = state.data.lock().unwrap();
    let now = now_ts();
    data.todos
        .iter()
        .filter(|t| t.deleted_at.is_none())
        .map(|t| json!({ "id": t.id, "group": format!("{:?}", logic::group_of(t, now)) }))
        .collect()
}

/// 团队负载（复用 core::logic::team_load）。
#[tauri::command(rename_all = "snake_case")]
pub fn team_load(state: State<AppState>) -> Vec<serde_json::Value> {
    let data = state.data.lock().unwrap();
    logic::team_load(&data.todos, now_ts())
        .into_iter()
        .map(|o| {
            json!({
                "name": o.name, "open": o.open, "overdue": o.overdue, "awaiting": o.awaiting,
            })
        })
        .collect()
}

/// 附件（目录型）递归占用统计（复用 core::model::dir_usage）。
#[tauri::command(rename_all = "snake_case")]
pub fn attachment_dir_size(state: State<AppState>, todo_id: u64, att_id: u64) -> serde_json::Value {
    let data = state.data.lock().unwrap();
    let att = data
        .todos
        .iter()
        .find(|t| t.id == todo_id)
        .and_then(|t| t.attachments.iter().find(|a| a.id == att_id))
        .cloned();
    match att {
        Some(a) => {
            let u = todo_core::dir_usage(&a.path(), 5000);
            json!({ "bytes": u.bytes, "files": u.files, "capped": u.capped })
        }
        None => json!({ "bytes": 0, "files": 0, "capped": false }),
    }
}

#[tauri::command(rename_all = "snake_case")]
pub fn remove_dep(state: State<AppState>, id: u64, dep_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.deps.retain(|d| *d != dep_id);
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn set_tags(state: State<AppState>, id: u64, tags: Vec<String>) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.tags = tags;
    }
    commit(&mut data);
    data.clone()
}

#[allow(clippy::too_many_arguments)]
#[tauri::command(rename_all = "snake_case")]
pub fn set_settings(
    state: State<AppState>,
    dark: Option<bool>,
    default_view: Option<u8>,
    scrollbar_mode: Option<u8>,
    default_zoom: Option<u8>,
    smooth_mode: Option<bool>,
    pipeline_enabled: Option<bool>,
    autostart: Option<bool>,
    close_to_taskbar: Option<bool>,
    daily_digest: Option<bool>,
    reminder_per_group: Option<usize>,
    chase_grace_days: Option<i64>,
    bar_title_chars: Option<usize>,
    calendar_cell_max: Option<usize>,
    trash_keep_days: Option<i64>,
    trash_keep_count: Option<usize>,
    backup_keep: Option<usize>,
    tags_per_row: Option<usize>,
) -> AppData {
    let mut data = state.data.lock().unwrap();
    let s = &mut data.settings;
    if let Some(v) = dark {
        s.dark = v;
    }
    if let Some(v) = default_view {
        s.default_view = v;
    }
    if let Some(v) = scrollbar_mode {
        s.scrollbar_mode = v;
    }
    if let Some(v) = default_zoom {
        s.default_zoom = v;
    }
    if let Some(v) = smooth_mode {
        s.smooth_mode = v;
    }
    if let Some(v) = pipeline_enabled {
        s.pipeline_enabled = v;
    }
    if let Some(v) = autostart {
        s.autostart = v;
    }
    if let Some(v) = close_to_taskbar {
        s.close_to_taskbar = v;
    }
    if let Some(v) = daily_digest {
        s.daily_digest = v;
    }
    if let Some(v) = reminder_per_group {
        s.reminder_per_group = v;
    }
    if let Some(v) = chase_grace_days {
        s.chase_grace_days = v;
    }
    if let Some(v) = bar_title_chars {
        s.bar_title_chars = v;
    }
    if let Some(v) = calendar_cell_max {
        s.calendar_cell_max = v;
    }
    if let Some(v) = trash_keep_days {
        s.trash_keep_days = v;
    }
    if let Some(v) = trash_keep_count {
        s.trash_keep_count = v;
    }
    if let Some(v) = backup_keep {
        s.backup_keep = v;
    }
    if let Some(v) = tags_per_row {
        s.tags_per_row = v;
    }
    // 调整回收站保留策略时立即按新口径收敛，不必等下次启动。
    if trash_keep_days.is_some() || trash_keep_count.is_some() {
        let (days, count) = (s.trash_keep_days, s.trash_keep_count);
        data.prune_trash(now_ts(), days, count);
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn add_list(state: State<AppState>, name: String, color: u32) -> AppData {
    let mut data = state.data.lock().unwrap();
    let name = name.trim().to_string();
    if !name.is_empty() {
        let id = data.next_list_id.max(1);
        let order = data.lists.len() as i64;
        data.lists.push(todo_core::TaskList::new(
            id,
            name,
            color,
            "folder".to_string(),
            order,
        ));
        data.next_list_id = id + 1;
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn rename_list(state: State<AppState>, id: u64, name: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let name = name.trim().to_string();
    if !name.is_empty() {
        if let Some(l) = data.lists.iter_mut().find(|l| l.id == id) {
            l.name = name;
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_list(state: State<AppState>, id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if id == todo_core::INBOX_LIST_ID {
        return data.clone();
    }
    data.lists.retain(|l| l.id != id);
    for t in data.todos.iter_mut() {
        if t.list_id == id {
            t.list_id = todo_core::INBOX_LIST_ID;
        }
    }
    for r in data.requirements.iter_mut() {
        if r.list_id == id {
            r.list_id = todo_core::INBOX_LIST_ID;
        }
    }
    commit(&mut data);
    data.clone()
}

#[tauri::command(rename_all = "snake_case")]
pub fn set_list_archived(state: State<AppState>, id: u64, archived: bool) -> AppData {
    let mut data = state.data.lock().unwrap();
    data.set_list_archived(id, archived);
    commit(&mut data);
    data.clone()
}

// ── 附件 ─────────────────────────────────────────────────
// 附件语义对齐 core::files：导入时把源文件/目录复制进 `<数据目录>/files/<id>/<名>`，
// 元数据（rel/size/kind）记在任务上。open/reveal 直接调用系统能力，不改动数据。

/// 把一个本地文件或目录导入为某任务的附件。`source` 是绝对路径。
#[tauri::command(rename_all = "snake_case")]
pub fn add_attachment(state: State<AppState>, todo_id: u64, source: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let path = std::path::Path::new(source.trim());
    if !path.exists() {
        // 路径无效时不落盘，直接返回原状，前端据 attachments 长度判断是否成功
        return data.clone();
    }
    let id = data.next_attachment_id.max(1);
    match files::import(path, id, now_ts()) {
        Ok(att) => {
            let mut pushed = false;
            if let Some(t) = data.todos.iter_mut().find(|t| t.id == todo_id) {
                t.attachments.push(att);
                pushed = true;
            }
            if pushed {
                data.next_attachment_id = id + 1;
            }
        }
        Err(e) => eprintln!("[todo-core] import failed: {e}"),
    }
    commit(&mut data);
    data.clone()
}

/// 删除一个附件（连带清掉磁盘上的副本）。
#[tauri::command(rename_all = "snake_case")]
pub fn remove_attachment(state: State<AppState>, todo_id: u64, att_id: u64) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == todo_id) {
        if let Some(att) = t.attachments.iter().find(|a| a.id == att_id) {
            if let Err(e) = files::remove(att) {
                eprintln!("[todo-core] attachment remove failed: {e}");
            }
        }
        t.attachments.retain(|a| a.id != att_id);
    }
    commit(&mut data);
    data.clone()
}

/// 用系统默认程序打开附件。
#[tauri::command(rename_all = "snake_case")]
pub fn open_attachment(state: State<AppState>, todo_id: u64, att_id: u64) -> Result<(), String> {
    let data = state.data.lock().unwrap();
    let att = data
        .todos
        .iter()
        .find(|t| t.id == todo_id)
        .and_then(|t| t.attachments.iter().find(|a| a.id == att_id))
        .cloned();
    match att {
        Some(a) => files::open_with_system(&a.path()).map_err(|e| e.to_string()),
        None => Err("附件不存在".to_string()),
    }
}

/// 在资源管理器中显示附件。
#[tauri::command(rename_all = "snake_case")]
pub fn reveal_attachment(state: State<AppState>, todo_id: u64, att_id: u64) -> Result<(), String> {
    let data = state.data.lock().unwrap();
    let att = data
        .todos
        .iter()
        .find(|t| t.id == todo_id)
        .and_then(|t| t.attachments.iter().find(|a| a.id == att_id))
        .cloned();
    match att {
        Some(a) => files::reveal_in_explorer(&a.path()).map_err(|e| e.to_string()),
        None => Err("附件不存在".to_string()),
    }
}

// ── 交接（台账，状态由事件日志推导，见 core::hand）─────────
// 「球在谁手上」：Handed=派给别人 → Reported=对方说做完等我验收 → Rejected=我退回。

/// 把任务指派/转交给某人（`to_owner` 为空表示收回自己），记一条 Handed 事件。
#[tauri::command(rename_all = "snake_case")]
pub fn transfer_todo(state: State<AppState>, id: u64, to_owner: String, note: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    let to = to_owner.trim().to_string();
    if !to.is_empty() {
        data.note_owner(&to);
    }
    let note = {
        let n = note.trim().to_string();
        if n.is_empty() { to.clone() } else { n }
    };
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        t.owner = to.clone();
        hand::push_event(
            &mut t.hand_log,
            hand::HandEvent {
                at: now_ts(),
                kind: hand::HandKind::Handed,
                note,
            },
        );
    }
    commit(&mut data);
    data.clone()
}

/// 对方反馈「做完了」→ 记一条 Reported 事件（球回到我这边待验收）。
#[tauri::command(rename_all = "snake_case")]
pub fn hand_report(state: State<AppState>, id: u64, note: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        hand::push_event(
            &mut t.hand_log,
            hand::HandEvent {
                at: now_ts(),
                kind: hand::HandKind::Reported,
                note: note.trim().to_string(),
            },
        );
    }
    commit(&mut data);
    data.clone()
}

/// 验收不通过，退回 → 记一条 Rejected 事件（球再回到对方手上）。
#[tauri::command(rename_all = "snake_case")]
pub fn hand_reject(state: State<AppState>, id: u64, note: String) -> AppData {
    let mut data = state.data.lock().unwrap();
    if let Some(t) = data.todos.iter_mut().find(|t| t.id == id) {
        hand::push_event(
            &mut t.hand_log,
            hand::HandEvent {
                at: now_ts(),
                kind: hand::HandKind::Rejected,
                note: note.trim().to_string(),
            },
        );
    }
    commit(&mut data);
    data.clone()
}

// ── 甘特：真实排程数据（复用 core::gantt 引擎，含缩放/刻度/今天线/进度/标签色）──
#[tauri::command(rename_all = "snake_case")]
pub fn gantt_data(
    state: State<AppState>,
    zoom_idx: u8,
    avail_w: f32,
    offset_days: i64,
) -> serde_json::Value {
    let data = state.data.lock().unwrap();
    let zoom = Zoom::from_u8(zoom_idx);
    let base = Local::now().date_naive();
    let anchor = base
        .checked_add_signed(Duration::days(offset_days))
        .unwrap_or(base);
    let todos: Vec<&Todo> = data
        .todos
        .iter()
        .filter(|t| t.deleted_at.is_none() && (t.due_at.is_some() || t.start_at.is_some()))
        .collect();
    let titles: Vec<&str> = todos.iter().map(|t| t.title.as_str()).collect();
    let tl = Timeline::new_with_titles(anchor, zoom, avail_w, &titles, data.settings.bar_title_chars);
    let bars = build_bars(&todos, &tl);
    json!({
        "total_width": tl.total_width(),
        "px_per_day": tl.px_per_day,
        "days": tl.days,
        "zoom": zoom.to_u8(),
        "zoom_label": zoom.label(),
        "start": tl.start.format("%Y-%m-%d").to_string(),
        "end": tl.end.format("%Y-%m-%d").to_string(),
        "today_x": tl.today_x,
        "top": tl
            .top
            .iter()
            .map(|c| json!({ "label": c.label, "x": c.x, "width": c.width }))
            .collect::<Vec<_>>(),
        "bottom": tl
            .bottom
            .iter()
            .map(|t| json!({
                "label": t.label, "sub": t.sub, "x": t.x, "width": t.width,
                "is_weekend": t.is_weekend, "date": t.date.format("%Y-%m-%d").to_string(),
            }))
            .collect::<Vec<_>>(),
        "bars": bars
            .iter()
            .map(|b| json!({
                "todo_id": b.todo_id, "x": b.x, "width": b.width, "progress": b.progress,
                "overdue": b.overdue, "completed": b.completed, "priority": b.priority,
                "tag_color": b.tag_color, "title": b.title,
            }))
            .collect::<Vec<_>>(),
    })
}

/// 展开目录型附件的一层子项（对齐 core::files::list_children）。
#[tauri::command(rename_all = "snake_case")]
pub fn list_attachment_children(
    state: State<AppState>,
    todo_id: u64,
    att_id: u64,
) -> Vec<serde_json::Value> {
    let data = state.data.lock().unwrap();
    let att = data
        .todos
        .iter()
        .find(|t| t.id == todo_id)
        .and_then(|t| t.attachments.iter().find(|a| a.id == att_id))
        .cloned();
    match att {
        Some(a) => files::list_children(&a)
            .into_iter()
            .map(|c| json!({ "name": c.name, "is_dir": c.is_dir, "size": c.size }))
            .collect(),
        None => Vec::new(),
    }
}

// ── 数据与备份（复用 core::model 的目录 / 导出 / 导入 / 占用统计）──
#[tauri::command(rename_all = "snake_case")]
pub fn data_info() -> serde_json::Value {
    let dir = todo_core::data_dir();
    let usage = todo_core::dir_usage(&dir, 5000);
    json!({
        "data_dir": dir.to_string_lossy().to_string(),
        "files_dir": files::files_root().to_string_lossy().to_string(),
        "bytes": usage.bytes,
        "files": usage.files,
        "capped": usage.capped,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn open_data_dir() -> Result<(), String> {
    files::open_with_system(&todo_core::data_dir()).map_err(|e| e.to_string())
}

/// 导出成套数据到用户选择的备份根目录，返回生成的备份文件夹路径。
#[tauri::command(rename_all = "snake_case")]
pub fn export_backup(state: State<AppState>, root: String) -> Result<String, String> {
    {
        let mut data = state.data.lock().unwrap();
        commit(&mut data);
    }
    let target =
        todo_core::export_to(&todo_core::data_dir(), std::path::Path::new(root.trim()), now_ts())
            .map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

/// 从备份文件夹恢复；恢复后重新载入内存态并返回最新 AppData（会先自动保留旧数据）。
#[tauri::command(rename_all = "snake_case")]
pub fn import_backup(state: State<AppState>, src: String) -> Result<AppData, String> {
    todo_core::import_from(
        std::path::Path::new(src.trim()),
        &todo_core::data_dir(),
        now_ts(),
    )?;
    let mut data = state.data.lock().unwrap();
    *data = todo_core::load_data();
    Ok(data.clone())
}

/// 把文本（CSV 等）写到指定绝对路径。供「导出」在前端拼好内容后落盘。
#[tauri::command(rename_all = "snake_case")]
pub fn save_text_file(path: String, content: String) -> Result<String, String> {
    let p = std::path::Path::new(path.trim());
    if let Some(parent) = p.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(p, content.as_bytes()).map_err(|e| e.to_string())?;
    Ok(p.to_string_lossy().to_string())
}
