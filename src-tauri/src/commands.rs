// src-tauri/src/commands.rs
// Tauri 命令层：把 todo-core 的数据结构 + 落盘能力暴露给 Vue 前端。
// 状态用内存里的 AppData（setup 时从默认 JSON 载入），每次变更后 normalize + save_data。
// 前端 invoke 参数用 snake_case（见 rename_all）。

use std::sync::Mutex;

use chrono::Local;
use tauri::State;

use todo_core::{AppData, Priority, Requirement, StageEvent, Todo};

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
    state.data.lock().unwrap().clone()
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
    // 阶段名在可变借用之前算好，避免借用冲突。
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
