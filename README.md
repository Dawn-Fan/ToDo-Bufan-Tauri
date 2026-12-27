# Todo不烦（ToDo-BuFan · Tauri 版）

[![License: GPL-3.0](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Platform: Windows x64](https://img.shields.io/badge/platform-Windows%20x64-lightgrey.svg)](https://github.com/Dawn-Fan/ToDo-Bufan-Tauri/releases)
[![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8D8.svg)](https://tauri.app/)
[![Offline](https://img.shields.io/badge/100%25-offline-green.svg)](docs/RELEASE-NOTES.md)

一款**纯本地、离线、无账号、无遥测**的 Windows 桌面待办与需求交付管理应用。应用显示名为 **Todo不烦**，工程名为 `todo-bufan-tauri`，与 [GPUI 原版 ToDo-BuFan](https://github.com/Dawn-Fan/ToDo-BuFan) 共用同一份本地数据格式（`DATA_VERSION = 11`），可直接沿用原有数据，无需迁移。

## 为什么重构

原版 [ToDo-BuFan](https://github.com/Dawn-Fan/ToDo-BuFan) 使用 Rust + GPUI，功能已覆盖任务、日历、甘特、统计、人员与流水线看板，但在实际使用（尤其是弱机与内网云桌面）中暴露出两类问题：

- **渲染卡顿**：GPUI 0.3.9 的滚动容器在滚轮偏移变化时重建当前视图，甘特图数据上百条时滚动明显卡顿，只能靠滚动虚拟化补救；窗口脏了就整窗重合成，大面积半透明与阴影进一步抬高每帧开销，需提供「流畅模式」开关缓解。无 GPU 直通的虚拟机环境还可能落到软件渲染或黑屏。
- **界面表现受限**：GPUI 缺少 `backdrop-filter`、原生 `box-shadow` 与系统托盘 API，AURA 视觉只能靠半透明叠渐变近似毛玻璃，滚动条样式需维护 vendored fork，设计与实际渲染存在落差。

因此本仓库以 **Rust + Tauri 2 + Vue 3 + TypeScript + Vite** 重构界面层：用 WebView2 / CSS 实现圆角、阴影、半透明层次与流畅动画，把 UI 无关的业务逻辑抽成独立的 `core/`（todo-core）供后端复用，并保留原有数据路径与 v11 结构。

## 下载与安装

当前最新版本：**v0.7.19**（详见 [Releases](https://github.com/Dawn-Fan/ToDo-Bufan-Tauri/releases/latest) 与 [发布记](docs/RELEASE-NOTES.md)）。

1. 下载 Release 附件中的 `Todo-BuFan_0.7.19_x64-setup.exe`（Windows x64 NSIS 安装程序）；
2. 双击安装并启动。

> 当前仅发布 **NSIS `.exe` 安装包**，不提供 `.msi`。安装包未做代码签名，首次运行若出现 Windows SmartScreen 提示「已保护你的电脑」，请选择「更多信息」→「仍要运行」。

## 隐私与数据

- 任务、需求、人员台账与附件全部保存在本机，程序**不联网、不上传、无账号、无遥测**；中文自然语言时间解析在 `core` 中本地完成。
- 默认数据目录与 GPUI 原版一致：

  | 平台 | 路径 |
  |---|---|
  | Windows | `%APPDATA%\todo-bufan\todos.json` |
  | macOS | `~/Library/Application Support/todo-bufan/todos.json` |
  | Linux | `~/.config/todo-bufan/todos.json` |

- 附件实体位于数据目录同级的 `files/`，按附件 ID 分目录存放。
- 人员花名册中的敏感字段（身份证、桌面密码及自定义「敏感」列）界面默认脱敏；**导出 CSV 时在生成函数层永久排除敏感列**，界面不提供绕过入口。
- 诚实提醒：敏感字段在本机 JSON 中仍为明文存储，可防误分享，防不了直接读取磁盘的人，请自行保管设备。
- 数据安全：原子写入（临时文件 + 落盘 + 改名覆盖）、每日启动备份（按设置保留份数）、软删除回收站（默认 30 天 / 500 条，启动与调整保留策略时自动清理，任务与需求均可恢复）、导出备份与从备份恢复（恢复前自动保留现状）。详见「设置 → 数据与备份」分区。

## 主要功能

### 视图（共 8 个）

| 视图 | 内容 |
|---|---|
| 任务 | 智能视图（全部 / 今天 / 计划 / 已逾期 / 已完成 / 收集箱 / 回收站）、自定义清单（含归档 / 取消归档）、搜索、排序（智能 / 优先级 / 截止 / 最新 / 名称）、分组（不分组 / 优先级 / 清单 / 语义）、右键菜单 |
| 日历 | 月历网格，按日期显示任务条，超出折叠为 `+N` |
| 甘特 | 由 `core::gantt` 计算真实刻度与条形，支持拖动条形按天改期、今日线、周末底纹、逾期与进度展示 |
| 流水线 | 需求看板（列 = 阶段，卡片 = 需求），拖拽跨列或 ◀▶ 改阶段，阶段可增删改与排序，记录流转历史 |
| 统计 | 完成率、分布图表与负载总览（ECharts） |
| 人员 | 成员卡片：进行中 / 已完成 / 逾期 / 负责需求与进行中任务；自定义字段与列改名、脱敏显示、按负责人筛选、导出 CSV（含 UTF-8 BOM） |
| 提醒 | 按等我验收 / 该催了 / 已逾期 / 今天 / 未来 7 天分档汇总，并展示每日摘要（逾期 / 等我验收 / 被阻塞） |
| 设置 | 外观、视图与提醒、显示密度、数据与系统、标签管理、数据与备份 |

### 任务、需求与协作台账

- 中文自然语言建任务（如「今天10点开会」「下周三下午3点」），自动解析截止时间。
- 任务详情抽屉：标题、负责人、优先级、起止日期时间、标签、子任务、前置依赖（防环与阻塞态）、备注、软删除与恢复。
- 需求详情抽屉：阶段流转条、留痕时间线、开发进度、关联开发任务。
- 附件：本地文件 / 文件夹导入、打开、资源管理器定位、目录展开一层与递归占用统计。
- 委派 / 交接台账：指派 → 反馈 → 验收 / 退回，状态由事件日志推导并留痕；这是单机交接记录，不会向对方设备发送消息。
- 全局标签管理（改名 / 删除并同步任务）、清单排序与归档、流水线性能开关、深浅主题与 `Ctrl+K` 命令面板（可直接搜索任务与需求并打开详情）。

### 原生能力

Tauri 插件提供单实例、系统托盘（显示 / 隐藏 / 退出，关闭按钮可最小化到托盘）、开机自启、全局快捷键（`CmdOrCtrl+Alt+T` 唤起窗口）、通知与文件对话框能力。开启「每日摘要」后，每天首次启动会汇总逾期 / 待验收 / 被阻塞并推送一次系统通知（需授权，应用未运行时不会提醒）；也可在「提醒」视图手动点击「推送今日摘要」。

### 视觉与性能

采用 **Apple HIG / macOS** 视觉体系（依 [apple-design-skill](https://github.com/dickwu/apple-design-skill) 语义色令牌）：浅灰分组背景 + 白色内嵌卡片 + 发丝分隔线 + 克制强调蓝（`--brand #0062ce` / 实心 `--brand-solid #0071ec`），浅 / 深两套 CSS token 统一定义在 `src/style.css`，文本与语义色按 WCAG AA 校准（`python scripts/check_design_tokens.py` 校验全过）；统一工具栏（红绿灯 + 居中标题）、分组内嵌列表、SF 系统字体栈。无装饰渐变；内容层禁用背景模糊以保性能与可读。「流畅模式」关闭阴影与过渡动效。布局采用满高容器（`.app { height: 100dvh; overflow: hidden }`），仅主内容区滚动。详见 [docs/DESIGN-SPEC.md](docs/DESIGN-SPEC.md) 与 [docs/DESIGN-TOKENS.md](docs/DESIGN-TOKENS.md)。

## 目录结构

```text
core/                     todo-core：UI 无关核心库（数据模型、逻辑、时间解析、甘特、附件、交接、人员）
  src/lib.rs              模块出口、视图数量与主题常量
  src/model.rs            数据模型、v11 结构、数据目录与备份
  src/logic.rs            导航筛选、分组排序、提醒与每日摘要
  src/nl_time.rs          中文自然语言时间解析
  src/hand.rs             委派 / 交接状态机
  src/files.rs            附件落盘与目录浏览
  src/deps.rs             任务依赖（判环、破环、冲突）
  src/gantt.rs            甘特时间轴与条形布局
  src/people.rs           人员字段、脱敏与 CSV 导出
src-tauri/                Tauri 2 后端（Rust）
  src/main.rs             入口、托盘与窗口事件、命令注册
  src/commands.rs         #[tauri::command] 命令层
  tauri.conf.json         应用与打包配置（当前仅 NSIS）
  capabilities/default.json  前端 IPC 权限
src/                      Vue 3 + TypeScript 前端
  App.vue                 顶栏、视图路由与主题联动
  components/             8 个视图 + 抽屉、侧栏、导航栏、命令面板
  backend/index.ts        invoke 封装（Tauri 真机 / 浏览器 mock 双通道）
  backend/mock.ts         浏览器预览用模拟实现
  store.ts / types.ts     前端状态与数据类型
  autotest.ts             运行时无头自检（62 项断言，#autotest）
  style.css               B 方向设计 token 与组件样式
scripts/check_design_tokens.py  WCAG 对比度静态校验（32 项）
docs/                     需求规格、设计 token、实现/界面/测试/发布/迁移/交接文档与发布记
```

## 开发与验证

前置环境：Rust（MSVC toolchain）、Node.js 20+、Visual Studio Build Tools（含 C++ 桌面开发与 Windows SDK）、WebView2。

```bash
npm install
npm run dev                         # 浏览器预览（走 mock，无需 Rust/Tauri）
npm run tauri dev                   # Tauri 桌面开发
npm run tauri build                 # 构建 Windows 安装包
cargo test --manifest-path core/Cargo.toml   # 核心 crate 单元测试（343 项）
npm run type-check                  # 前端类型检查（CI 硬门禁）
npm run build                       # 前端构建（CI 硬门禁）
python scripts/check_design_tokens.py # 设计 token 对比度静态校验（32 项）
```

预览页加 `#autotest` 可运行 62 项运行时命令流自检；`npm run type-check` 与构建同属 CI 硬门禁。CI 在 `main` 推送与 PR 上运行核心单测、类型检查与前端构建；推送 `v*` tag 由 [release.yml](.github/workflows/release.yml) 在 `windows-latest` 构建并发布 NSIS 安装包。

## 文档

| 文档 | 内容 |
|---|---|
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | 需求规格：与实现解耦的功能与非功能要求 |
| [docs/DESIGN-TOKENS.md](docs/DESIGN-TOKENS.md) | 设计 token 与视觉规范（Apple HIG 语义色、WCAG AA 对比度基线） |
| [docs/DESIGN-SPEC.md](docs/DESIGN-SPEC.md) | 设计规范（macOS 统一工具栏 / 分组内嵌列表 / 控件与可访问性约定） |
| [docs/IMPLEMENTATION-NOTES.md](docs/IMPLEMENTATION-NOTES.md) | 移植实现笔记：关键决策、踩坑与漂移防线 |
| [docs/UI-STRUCTURE.md](docs/UI-STRUCTURE.md) | 页面框架地图与常见改动落点 |
| [docs/TEST-CASES.md](docs/TEST-CASES.md) | 自动化覆盖、手动用例与已知回归点 |
| [docs/RELEASE-PROCESS.md](docs/RELEASE-PROCESS.md) | 版本号、发布流程与编码 / 打包规范 |
| [docs/MIGRATION.md](docs/MIGRATION.md) | 换机使用、版本切换与数据目录迁移指南 |
| [docs/HANDOFF.md](docs/HANDOFF.md) | 接手指引：速览、硬约束与防坑索引 |
| [docs/RELEASE-NOTES.md](docs/RELEASE-NOTES.md) | 版本发布记（v0.3.0 – v0.7.19） |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | 提交规范、变更铁律与验收流程 |

## 许可证

Copyright © 2026 Dawn-Fan（Todo不烦 / ToDo-BuFan）

本项目以 **GNU 通用公共许可证第 3 版（GPL-3.0）** 发布，全文见 [LICENSE](LICENSE)。可以自由使用、研究、修改与分发；分发修改版时须同样以 GPL-3.0 开源并保留版权声明；软件按「现状」提供，不提供任何担保。
