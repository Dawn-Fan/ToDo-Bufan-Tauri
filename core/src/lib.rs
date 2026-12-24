//! todo-core：与 UI 完全解耦的核心库。
//! 从 GPUI 版 `ToDo-BuFan` 抽出，供本仓库 Tauri 后端（`src-tauri`）复用。
//!
//! 解耦说明（相对原仓库）：
//! - 原 `model.rs` 引用 `crate::theme::BRAND / LIST_COLORS`（纯色值常量）与
//!   `crate::views::MainView::ALL.len()`（视图数量）。这里内联为 `theme_consts`
//!   模块与 `VIEW_COUNT` 常量，避免把 UI 主题 / 视图层拖进核心。
//! - 数据模型、筛选排序、自然语言时间、交接、附件、依赖、甘特排程与人员导出
//!   等纯计算与文件 IO 均已纳入本库；渲染相关代码留在 `src/` 前端。
//! - 所有增删改的「编排」（校验 → 改数据 → 落盘）由 `src-tauri/src/commands.rs`
//!   的 `#[tauri::command]` 完成，复用本库的数据结构与纯函数。

/// 主视图数量（Tasks/Calendar/Gantt/Pipeline/Stats/People），用于 `default_view` 收敛。
pub const VIEW_COUNT: u8 = 6;

/// 内联的纯色值常量（原 `theme.rs` 中与 GPUI 无关的部分）。
pub mod theme_consts {
    pub const BRAND: u32 = 0x1E7BFF;
    pub const BRAND_HOVER: u32 = 0x0F6AE8;
    pub const FLAG_HIGH: u32 = 0xE4573D;
    pub const FLAG_MEDIUM: u32 = 0xE0942F;
    pub const FLAG_LOW: u32 = 0x2E86DE;
    /// 清单配色（8 色，与原版顺序一致）。
    pub const LIST_COLORS: [u32; 8] = [
        0x1E7BFF, 0x1FA97A, 0xE0942F, 0xE4573D, 0x8B5CF6, 0x0EA5E9, 0xC9A227, 0x948B82,
    ];
}

pub mod model;
pub mod logic;
pub mod nl_time;
pub mod hand;
pub mod files;
pub mod deps;
pub mod people;
pub mod gantt;

pub use model::*;
