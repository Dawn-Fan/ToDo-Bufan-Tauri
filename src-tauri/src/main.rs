// src-tauri/src/main.rs
// Todo不烦 Tauri 后端：复用 todo-core 纯逻辑 + 系统能力（单实例/自启/通知/全局热键/托盘）。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;

use commands::AppState;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            // 从磁盘加载/迁移 AppData（与 GPUI 版同一份 v11 JSON）
            let data = todo_core::load_data();
            app.manage(AppState {
                data: std::sync::Mutex::new(data),
            });

            // 系统托盘：显示/隐藏 + 退出
            let show = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .show_menu_on_left_click(false)
                .tooltip("Todo不烦")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.unminimize();
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { .. } = event {
                        if let Some(w) = tray.app_handle().get_webview_window("main") {
                            // 最小化的窗口 is_visible() 仍为 true：若直接 hide()，任务栏按钮消失，
                            // 之后 show() 又不会解除最小化，窗口将“点不回来”。先判最小化并还原。
                            if w.is_minimized().unwrap_or(false) {
                                let _ = w.unminimize();
                                let _ = w.show();
                                let _ = w.set_focus();
                            } else if w.is_visible().unwrap_or(false) {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // 关闭到任务栏：拦截关闭请求改为隐藏（由设置控制）
            if let WindowEvent::CloseRequested { api, .. } = event {
                let hide = {
                    let state = window.state::<AppState>();
                    let g = state.data.lock().unwrap();
                    g.settings.close_to_taskbar
                };
                if hide {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_data,
            commands::add_todo,
            commands::toggle_todo,
            commands::delete_todo,
            commands::update_todo,
            commands::restore_todo,
            commands::restore_requirement,
            commands::clear_trash,
            commands::prune_trash,
            commands::mark_digest,
            commands::add_subtask,
            commands::toggle_subtask,
            commands::remove_subtask,
            commands::add_dep,
            commands::remove_dep,
            commands::set_tags,
            commands::set_settings,
            commands::add_list,
            commands::rename_list,
            commands::delete_list,
            commands::set_list_archived,
            commands::create_requirement,
            commands::update_requirement,
            commands::delete_requirement,
            commands::add_dev_task,
            commands::move_requirement_stage,
            commands::add_attachment,
            commands::remove_attachment,
            commands::open_attachment,
            commands::reveal_attachment,
            commands::transfer_todo,
            commands::hand_report,
            commands::hand_reject,
            commands::gantt_data,
            commands::list_attachment_children,
            commands::data_info,
            commands::open_data_dir,
            commands::export_backup,
            commands::import_backup,
            commands::save_text_file,
            commands::add_todo_nl,
            commands::reminders,
            commands::digest,
            commands::add_stage,
            commands::rename_stage,
            commands::move_stage,
            commands::remove_stage,
            commands::add_person,
            commands::rename_person,
            commands::remove_person,
            commands::set_person_field,
            commands::add_person_field,
            commands::rename_person_field,
            commands::remove_person_field,
            commands::export_people_csv,
            commands::rename_tag,
            commands::remove_tag,
            commands::move_list,
            commands::todo_groups,
            commands::team_load,
            commands::attachment_dir_size,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Todo不烦 (Tauri)");
}