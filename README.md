# ToDo-BuFan（Tauri + Vue 重构）

`Todo不烦` 桌面待办的 **Rust + Tauri + Vue** 重构工作区。原 GPUI 版见 [Dawn-Fan/ToDo-Bufan](https://github.com/Dawn-Fan/ToDo-Bufan)。

## 当前状态

本仓库目前只包含 **`core/`** —— 从原仓库抽出的、与 UI 完全解耦的**核心库**（数据模型 + 业务逻辑 + 文件 IO）。

已验证：

- 作为独立 crate 编译通过（无 GPUI 依赖）。
- **235 个单元测试全绿**——数据模型与业务逻辑（自然语言解析、重复、清单、需求/阶段、开发任务、依赖、人员、统计等）原样可复用。

它同时被两个前端共享：

- 现有 **GPUI 版**（作为参照 / 轻量版）
- 进行中的 **Tauri + Vue 版**（本仓库后续阶段）

## 目录

```
core/           todo-core：UI 无关核心库（已验证 235 测试通过）
src-tauri/      (后续) Tauri 后端，#[tauri::command] 调用 todo-core
src/            (后续) Vue 3 + Vite 前端
```

## 数据

沿用原 `AppData` JSON 格式（当前 **v11**），文件路径不变，零迁移：

- Windows：`%APPDATA%\todo-bufan\todos.json`

## 核心依赖

`serde` / `serde_json` / `chrono` / `dirs`。不含任何 GUI crate。

## 与原仓库的解耦说明

- `core/src/lib.rs` 内联了原 `theme` 里与 GPUI 无关的色值常量（`BRAND` / `LIST_COLORS` 等）与 `VIEW_COUNT`，避免把主题/视图层拖进核心。
- `gantt` / `stats` 含渲染耦合，按“纯计算 / 渲染”拆分后再并入核心（MVP 阶段任务列表与看板不依赖）。

## 本机开发（Tauri 版）前置要求

Windows 需要：VS Build Tools（MSVC 链接器 + Windows SDK）、Rust（msvc 工具链）、Node 18+。之后：

```bash
npm install
npm run tauri dev      # 开发
npm run tauri build    # 打包
```

> 许可证：GPL-3.0（与原仓库一致）。
