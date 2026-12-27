# 接手指引 · HANDOFF（Tauri 版）

> 给下一个接手这个项目的 AI 工具或人：先三十秒了解全局，再按图索骥，不必重走已记录的弯路。

## 1. 三十秒了解这是什么

- **是什么**：Todo不烦（工程名 `todo-bufan-tauri`），纯本地、离线、无账号、无遥测的 Windows 桌面待办与需求交付管理应用，当前版本 **v0.7.17**，GPL-3.0。
- **技术栈**：Rust `todo-core`（UI 无关核心库）+ Tauri 2（Rust 后端与原生能力）+ Vue 3 / TypeScript / Vite（界面）+ shadcn-vue（Tailwind v4 / reka-ui / lucide / sonner）/ ECharts / vue-draggable-plus。
- **为什么重写**：GPUI 原版 [ToDo-BuFan](https://github.com/Dawn-Fan/ToDo-BuFan) 因滚动整树重建导致甘特卡顿、整窗重合成需「流畅模式」缓解、缺少 `backdrop-filter` / 原生阴影 / 托盘 API 导致界面表现受限；新界面层改用 WebView2 + CSS，核心逻辑抽成 `core/` 复用，保留 v11 数据格式与路径。
- **当前规模**：8 个视图、61 条 `#[tauri::command]`、343 项核心单测、62 项运行时断言、仅 NSIS 安装包。
- **数据**：`%APPDATA%\todo-bufan\todos.json`（`DATA_VERSION = 11`）与同级 `files/`；与原版共用，无需迁移。

## 2. 先跑起来

```bash
npm install
npm run dev                          # 浏览器预览（mock 通道，无需 Rust/Tauri）
npm run tauri dev                    # Tauri 桌面开发（需 MSVC + WebView2）
cargo test --manifest-path core/Cargo.toml
npm run build
```

预览页加 `#autotest` 运行 62 项命令流断言，结果写入 `#autotest-result` 与 `window.__AT`；右下角徽标区分「Tauri 原生」与「预览 · mock」。浏览器 mock 只模拟命令与元数据，不操作文件系统，甘特为近似数据——**真机行为必须在 Tauri 环境复核**，不能只凭 mock 绿灯交付。

## 3. 五条硬约束

1. **字段以核心为准**：任何落盘 JSON 结构以 `core/src` 的 Rust 结构体为唯一真源；`src/types.ts` 只是投影，禁止前端臆造别名（§3.3）。
2. **状态可推导就别存字段**：交接态 `HandState`、逾期、阻塞等由事件 / 时间 / 依赖推导，杜绝双份定义漂移（§4.1）。
3. **写文本文件用 UTF-8 无 BOM**：PowerShell 禁用 `Set-Content -Encoding utf8` 与 `Get-Content -Raw` 处理含中文文件，用 `[System.IO.File]::WriteAllText($p,$s,(New-Object System.Text.UTF8Encoding($false)))`（§5.1、§5.6）；人员 CSV 例外，需带 BOM。
4. **新命令四处同步**：`commands.rs` → `main.rs::generate_handler!` → `backend/index.ts` + `mock.ts` → `store.ts`，并补 `autotest.ts`，缺一即回归（§8.4）。
5. **文档与实现一致**：功能清单、产物名称、版本与通知行为以实际代码与配置为准；版本变更时同步 `README.md`、`docs/RELEASE-NOTES.md`、`.github/workflows/release.yml` 的 `releaseBody` 模板与对应 Release 正文。

## 4. 反复出现的那一类 bug

| 类别 | 症状与根因 | 唯一姿势 | 参照 |
|---|---|---|---|
| 写错库 API | 看板有列没卡：`vue-draggable-plus@0.5.6` 没有 `#item` 插槽 | 默认插槽内自写 `v-for` | §2.1 |
| 程序化事件 | 甘特拖动「拖了没反应」：无活动指针时 `setPointerCapture` 抛 `NotFoundError` | `try/catch` 兜底 | §2.3 |
| Rust 借用 | `iter_mut` 闭包内改计数器触发 E0499 | 先跳出借用，再改计数器 | §3.2、§4.2 |
| 前后端漂移 | 前端臆造 `Folder/Link`、`from/to` 字段 | 以 `core` 结构为准 | §3.3 |
| PowerShell 编码 | BOM 破坏 `package.json`；ANSI 读中文写回造成双重编码、产物名非法 | UTF-8 无 BOM 的 `ReadAllText/WriteAllText`；`productName` 用 ASCII | §5.1、§5.6 |
| `Option` 取反 | `todo_groups` / `export_people_csv` 直接 `!opt` 编译失败 | `is_none()` 判断 | §8.4 |
| 合成层开销 | 每个任务行加 `backdrop-filter` 或整体 `zoom` 导致卡顿 / 错位 | 全应用不用背景模糊（B 方向），也不用非整数 `zoom`；改色跑 `scripts/check_design_tokens.py` | §1.4、§1.6 |

## 5. 三次误诊，都栽在同一件事上

1. **「看板修好了」但卡片不显示**：`autotest` 与 `cargo test` 全绿，因为断言只驱动 store 数据、不检查看板 DOM；真实探针查 `.col-body` 子节点数才发现卡片为零。
2. **「每日摘要通知已上线」**：通知插件曾注册、`settings.daily_digest` 与 `digest` 命令都在，但 `src/system.ts::notify()` **没有任何调用点**，摘要只在「提醒」页展示。现已接线为「启动时每天首次汇总（有待处理事项才推送）+ 提醒页手动推送」；仍不是后台定时推送，应用未运行不会提醒。
3. **「发布带 `.msi`」**：模板沿用旧版文案，实际 `tauri.conf.json` 的 `bundle.targets` 只有 `nsis`，产物仅 `Todo-BuFan_<版本>_x64-setup.exe`。

共同教训：**以真实 DOM / 产物 / 调用点为准，不以「有按钮、有插件、有文案」为准。**

## 6. 发版与验收速览

- 发布流程、版本号三处同步、编码坑与一页清单见 [RELEASE-PROCESS.md](RELEASE-PROCESS.md)。
- 验证链、自动化覆盖与手动用例见 [TEST-CASES.md](TEST-CASES.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。
- CI：`main` 推送 / PR 跑 `core` 单测与前端构建；`v*` tag 在 `windows-latest` 构建并发布 NSIS 安装包。

## 7. 文档地图

| 文档 | 职责 |
|---|---|
| [README.md](../README.md) | 项目定位、重构背景、功能总览、安装与数据说明 |
| [docs/REQUIREMENTS.md](REQUIREMENTS.md) | 与实现解耦的功能规格（要做什么） |
| [docs/IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) | 关键决策、踩坑与漂移防线（怎么做的、为什么） |
| [docs/UI-STRUCTURE.md](UI-STRUCTURE.md) | 页面框架地图与常见改动落点 |
| [docs/TEST-CASES.md](TEST-CASES.md) | 自动化覆盖、手动用例与回归点 |
| [docs/RELEASE-PROCESS.md](RELEASE-PROCESS.md) | 版本号、发布流程与编码 / 打包坑 |
| [docs/MIGRATION.md](MIGRATION.md) | 换机、切换版本、数据目录搬家与开发环境迁移 |
| [docs/RELEASE-NOTES.md](RELEASE-NOTES.md) | 版本发布记（v0.3.0 – v0.7.17） |
| [docs/CONTRIBUTING.md](CONTRIBUTING.md) | 提交规范、变更铁律与验证链 |
| [docs/HANDOFF.md](HANDOFF.md) | 本文：接手速览与防坑索引 |

## 8. 已知未完成 / 待办

### 8.1 有意不做 / 产品边界

- **无重复任务 / 周期任务功能**：文档与发布说明不得宣称支持。
- **无云同步与账号体系**：按产品定位属于有意不做。
- **仅 NSIS 未签名**：无 `.msi`，无代码签名，SmartScreen 提示需用户手动放行（§5.2）。

### 8.2 运行边界（已接线，需真机复核）

- **每日摘要通知的边界**：已接线（`App.vue::maybeDailyDigest` 每天首次启动、`RemindersView.vue` 手动推送，均经 `src/system.ts::notifyDigest`），发送成功后通过 `mark_digest` 把 `YYYY-MM-DD` 落盘到 `AppData.last_digest`，并与 `localStorage` 按日 key 双重去重；无后台常驻定时器，应用未运行不会提醒。浏览器预览的通知受浏览器授权限制，真机行为需在 Tauri 环境复核。
- **核心单测与真实外壳的边界**：`src-tauri` 外壳由 CI `windows-latest` 真机构建兜底，本地离线环境通常只能跑 `core` 单测与浏览器预览；本机无 Rust/MSVC 时 Rust 侧变更须以 CI 结果为准（§5.5）。

### 8.3 v0.7.7 已补齐（原待办清零）

- **回收站自动清理已接线**：`commands::get_data` 启动加载与 `set_settings` 调整保留天数 / 条数时调用核心 `AppData::prune_trash`；回收站另提供「清理过期」手动触发 `prune_trash` 命令。
- **需求软删可恢复**：新增 `restore_requirement` 命令，回收站展示已删除需求并支持一键恢复。
- **人员改名联动需求负责人**：`AppData::rename_person` 同时同步 `todos[].owner` 与 `requirements[].owner`，并补核心单测。
- **人员列改名已开放**：新增 `rename_person_field` 命令，点击人员卡片中的列名即可改显示名（内置列与自定义列均可，只改 `label` 不动 `key`）。
- **清单归档已开放**：新增 `set_list_archived` 命令，侧栏折叠展示「已归档清单」，收集箱不可归档。
- **命令面板可搜需求**：按标题 / 负责人 / 来源匹配，一键切到流水线并打开需求详情。
- **CI 类型检查已转硬门禁**：`vue-tsc --noEmit` 0 错，`ci.yml` 移除 `continue-on-error: true`。
