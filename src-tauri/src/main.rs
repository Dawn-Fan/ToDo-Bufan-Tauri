// src-tauri/src/main.rs
// Todo不烦 Tauri 后端入口：装载 todo-core 数据 + 注册命令。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;

use commands::AppState;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            // 从默认路径加载 AppData（v11 JSON，和 GPUI 版完全兼容），载入内存态。
            let data = todo_core::load_data();
            app.manage(AppState {
                data: std::sync::Mutex::new(data),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_data,
            commands::add_todo,
            commands::toggle_todo,
            commands::delete_todo,
            commands::create_requirement,
            commands::update_requirement,
            commands::delete_requirement,
            commands::add_dev_task,
            commands::move_requirement_stage,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Todo不烦 (Tauri)");
}
