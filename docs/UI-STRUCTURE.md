# 页面框架地图 · UI-STRUCTURE（Tauri 版）

> 面向「后续想调整某个页面」：先给顶层骨架，再逐视图列出分区、对应组件文件与常见改动落点。
> 所有布局为 Vue 3 单文件组件 + `src/style.css` 的 B 方向设计 token；控件层为 shadcn-vue（生成源码在 `src/components/ui/`，Tailwind v4 + reka-ui + lucide + sonner），通过 `@theme inline` 映射到现有 hex token；设计约束见 [DESIGN-TOKENS.md](DESIGN-TOKENS.md)、[IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) §1、[REQUIREMENTS.md](REQUIREMENTS.md) §2。

## 0. 窗口与关键常量

| 项目 | 值 / 落点 |
|---|---|
| 窗口尺寸 | 默认 `1600 × 1000`，最小 `1180 × 720`（`src-tauri/tauri.conf.json`） |
| 品牌与主题 token | `src/style.css` 的 `:root` / `html.dark` 变量，品牌蓝 `#125FD6`（文字 `--brand` / 白字实心 `--brand-solid`）；Rust 侧常量 `core/src/lib.rs::theme_consts` |
| 外壳滚动 | `.app { height: 100vh; height: 100dvh; overflow: hidden }`，仅 `.main` 内部 `overflow: auto` + `scrollbar-gutter: stable`（`App.vue`） |
| 环境徽标 | `.envbadge`，由 `isTauri` 显示「Tauri 原生」或「预览 · mock」 |
| 主题联动 | `App.vue` 的 `watch`：`dark` → `html.dark`、`smooth_mode` → `html.smooth`、`scrollbar_mode` → `html.auto-scroll` / `html.hover-scroll` / 默认常驻、`autostart` → `applyAutostart()`、`default_zoom` → 甘特同步切档（`GanttView.vue`）；捕获阶段监听 `scroll` 驱动 `html.scrolling`；启动后按 `daily_digest` 每天首次推送摘要通知 |

## 1. 顶层框架（`src/App.vue`）

```text
app 根 + Toaster (vue-sonner，右下角全局反馈)
├─ .aura-bg (<i/> ×3)                 历史光晕层元素，B 方向下 display:none 不渲染
└─ .app (满高 flex 行)
   ├─ NavRail.vue                     左侧 68px 图标栏（.rail.glass）
   ├─ .mid (flex 列)
   │  ├─ header.topbar                54px 顶栏：.tb-l 标题+副标题 / .tb-r 命令面板+主题切换
   │  └─ .body (flex 行)
   │     ├─ AppSidebar.vue            216px 二级侧栏（仅任务语境展示智能视图与清单）
   │     └─ main.main                 唯一滚动区；按 store.activeView 渲染 8 视图之一
   ├─ TodoDetailDrawer.vue            任务详情抽屉（浮层）
   ├─ RequirementDrawer.vue           需求详情抽屉（浮层）
   ├─ CommandPalette.vue              命令面板（Ctrl+K，浮层）
   └─ .envbadge                       运行环境徽标
```

- 顶栏标题由 `VIEW_META[store.activeView]` 决定；任务视图副标题显示 `N 项待办 · M 项逾期`，由 `filterCounts()` 计算。
- `Ctrl+K` 由 `App.vue::onKey` 监听并切换 `store.paletteOpen`；各视图不重复渲染标题与命令面板按钮。
- 状态与命令入口集中在 `src/store.ts`：`store`（`activeView`、`activeList`、`filter`、`query`、`sortBy`、`groupBy`、`selectedTodoId`、`selectedReqId`、`paletteOpen`）与 `actions`（封装 `api` 调用并刷新 `store.data`）。

## 2. 视图路由表

| `ViewKey` | 组件文件 | 根容器 | 主要分区 |
|---|---|---|---|
| `tasks` | `src/components/TaskListView.vue` | `.tv` | `.hd` 工具栏 + `.add` 新建行 + `.groups` 分组列表 |
| `calendar` | `src/components/CalendarView.vue` | `.cal` | `.ch` 月份导航 + `.dowrow` 星期头 + `.grid` 日期格 + `.agenda` 当日议程 |
| `gantt` | `src/components/GanttView.vue` | `.gw` | `.tb` 缩放/平移工具条 + `.gantt` 时间轴 |
| `pipeline` | `src/components/PipelineBoard.vue` | `.board-wrap` | `.hd` 阶段管理 + `.board > .col` 阶段列 |
| `stats` | `src/components/StatsView.vue` | `.stats` | `.cards` 指标卡 + `.charts` ECharts 图表 |
| `people` | `src/components/PeopleView.vue` | `.pv` | `.hd` 汇总与新增 + `.grid > .pcard` 成员卡片 |
| `reminders` | `src/components/RemindersView.vue` | `.rv` | `.rhead` 标题与推送摘要 + `.dig` 每日摘要 + `.grp` 分档提醒列表 |
| `settings` | `src/components/SettingsView.vue` | `.sv` | 6 个 `.card` 设置分区 |

`NavRail.vue` 的 `items` 定义前 7 个入口，其中「流水线」受 `settings.pipeline_enabled` 控制（`.hid`）；「设置」固定在底部。

## 3. 逐视图分区与改动落点

### 3.1 图标栏与侧栏

- `NavRail.vue`：`.rail.glass` → `.logo`、`.grp > .nav`（7 个导航按钮，选中态 `.on` 带左侧蓝条）、`.spacer`、底部设置按钮。改图标或新增视图入口改这里的 `ICONS` / `items`，同时在 `store.ts::ViewKey`、`App.vue::VIEW_META` 与路由分支同步。
- `AppSidebar.vue`：`.side.glass` → 「智能视图」区（`smart` 数组 7 项 + `filterCounts()` 实时计数）、「清单」区（按 `order` 排序，`addbox` 新建、悬停 `.acts` 上移 / 下移 / 改名 / 归档 / 删除）与「已归档清单」折叠区（`archiveOpen` 控制展开，可取消归档或删除）。改智能筛选口径在 `core/src/logic.rs`。

### 3.2 任务视图（`TaskListView.vue`）

- `.hd`：搜索框（`.s-input`）、排序分段控件（`.seg`，可选 智能 / 优先级 / 截止 / 最新 / 名称）、分组选择（不分组 / 优先级 / 清单 / 按语义）、显示已完成开关；回收站模式下显示「清理过期」（`prune_trash`）与「清空回收站」按钮。
- `.add.glass-row`：自然语言新建行，调用 `actions.addTodoNl` 解析中文时间。
- `.groups > .group`：按 `groupBy` 渲染分组头 `.g-hd` 与 `TaskListView.vue` 内 `.rows > .row.glass-row` 任务行（`TransitionGroup`）；行内显示完成勾选、优先级条、标题、子任务进度、需求/依赖/阻塞标签、标签与截止信息。语义分组通过 `api.todoGroups()` 取分组映射。
- 标签折叠：行内最多直接显示 `settings.tags_per_row` 个标签（`shownTags`），其余折成 `.chip.tag.more` 的「+N」，悬浮 `title` 列出剩余标签。
- 回收站额外渲染「已删除需求」分组（`trashedRequirements()`），每条提供「恢复」按钮（`actions.restoreRequirement`）。
- 右键上下文菜单：完成 / 优先级 / 移入回收站或恢复 / 打开详情。
- 拖拽排序与性能注意：筛选列表关掉 `list-move`，行悬停不做 `transform` 位移（§1.4）。

### 3.3 日历（`CalendarView.vue`）

- `.ch`：`.mlabel` 月份标题、`.navs` 上 / 下月与「今天 / 回到今天」按钮、`.legend` 图例。
- `.dowrow`：星期表头；`.grid > .cell`：月历格（`.out` 非本月、`.wk` 周末、`.today` 今日、`.sel` 当前选中）；`.evs > .ev` 任务条（点击直接打开任务详情），超出 `calendar_cell_max` 折叠为 `+N 条`。
- `.agenda`：点击任意日期格后在日历下方展开**当天完整议程**——标题与条数、`.alist > .aitem`（勾选完成、优先级色条、标题、逾期标记、时间、负责人）；点任务打开详情；跨月日期点击会自动跳到对应月份。`today` 为响应式（定时 + 页面可见性变化刷新），不再在模块加载时冻结。

### 3.4 甘特（`GanttView.vue`）

- `.tb`：日 / 周 / 月缩放分段控件（`.seg`，初始档位读取 `settings.default_zoom`，设置变更时同步）、时间窗平移 `.nav`、`.range` 日期范围与提示。
- `.gantt.glass-strong`：`.scroll > .inner` 内包含 `.hrow` 表头（`.hname` 固定名列 / `.hright > .htop > .topc` 时间刻度）与任务条形区；条形 `pointerdown` 调 `onBarDown` 并 `try/catch` 包住 `setPointerCapture`，落点按 `deltaDays = round(dx / px_per_day)` 调 `update_todo`。
- 刻度、表头、条形的真实数据来自 `commands.rs::gantt_data`（复用 `core::gantt`）；前端 `types.ts::GanttData` 字段名须与之逐一对齐（§6.1、§8.4）。

### 3.5 流水线看板（`PipelineBoard.vue` + `RequirementCard.vue`）

- `.hd`：新增阶段输入与按钮；`.board > .col`：每阶段一列，`.col-h` 阶段头（色点、改名、删除、左右调序）、`.col-body` 卡片容器。
- `Draggable` 用**默认插槽 `v-for="req in col.reqs"`** 渲染 `RequirementCard.vue`（`.card` 含优先级条、标题、进度条、负责人、截止与开发任务数）；**没有 `#item` 插槽**（§2.1）。
- 阶段流转与留痕由 `move_requirement_stage` 写入 `stage_log`，详情见 `RequirementDrawer.vue` 的「阶段流转」与「流转留痕」。

### 3.6 统计（`StatsView.vue`）

- `.cards > .scard`：完成率等核心指标卡；`.charts > .chart`：ECharts 图表容器（`.wide` 宽图表）。图表组件来自 `vue-echarts`，数据在 `store.ts` / `commands.rs` 中准备。

### 3.7 人员（`PeopleView.vue`）

- `.hd`：人数 / 进行中 / 逾期 / 已完成汇总条（`.sum`）、新增成员、**新增自定义字段**（列名 + 类型：文本 / 数字 / 日期 / 下拉 / 敏感）与导出 CSV 按钮。
- `.grid > .pcard.glass`：成员卡片含头像、完成率环（`.ring`）、姓名编辑、统计数字、字段编辑区、负责需求 / 进行中任务列表。
- 字段规则与核心 `core::people::Person` 一致：内置列（`name`/`phone`/`id_card`/`entry_date`/`desktop_user`/`desktop_pass`/`desktop_ip`/`host_type`/`asset_no`/`notes`）读写顶层字段，自定义列（`x_` 前缀）读写 `extra`；姓名只走「改名」流程，列显示名点击 `.pfl` 进入 `.pfl-edit` 改名（`rename_person_field`，只改 `label` 不动 `key`）。`Secret` 列默认只读显示脱敏值（身份证保留前 4 后 4、密码定长 6 个圆点），聚焦后输入新值、失焦提交；`Enum` 列用下拉（如主机类型）。自定义列可删除，删除前提示将清空的已填条数。CSV 敏感列过滤与公式注入防护在 `core/src/people.rs` 生成层（§8.2）。

### 3.8 提醒（`RemindersView.vue`）

- `.rhead`：标题与「🔔 推送今日摘要」按钮（手动触发系统通知并反馈授权 / 结果），下方 `.pushtip` 显示结果。
- `.dig.glass-strong`：每日摘要卡片 `.dcard`（逾期 `.od` / 等我验收 `.aw` / 被阻塞 `.bl` / 待处理 `.tt`）。
- `.grp`：按「等我验收 / 该催了（`--violet`）/ 已逾期 / 今天 / 未来 7 天」分档，`.g-hd` 分档头与 `.rows > .ritem` 任务行；点击打开任务详情。
- 数据变化（`watch(() => store.data)`）时静默刷新提醒与摘要；`App.vue` 在开启 `settings.daily_digest` 时每天首次启动汇总一次并在有待办时推送系统通知（`src/system.ts::notifyDigest`，用 `localStorage` 按日去重，一天只尝试一次）。

### 3.9 设置（`SettingsView.vue`）

6 个 `.card` 分区，顺序为：**外观**（深色主题、流畅模式、滚动条样式）→ **视图与提醒**（默认视图、甘特默认缩放、每日摘要与通知说明、每组提醒数、跟催宽限）→ **显示密度**（甘特条标题字数、日历每格上限、标签每行数、启用流水线看板）→ **数据与系统**（开机自启、关闭最小化到托盘、回收站保留、备份保留数、清空回收站）→ **标签管理**（改名 / 删除与进行中计数）→ **数据与备份**（存储位置与占用、打开目录、导出备份、从备份恢复）。
各数值项的 stepper 上下限与 `core/src/model.rs::Settings::clamp()` 逐项一致（越界值在真机与 mock 都会被钳回）。
新增设置项的同步顺序：`core/src/model.rs::Settings` → `commands.rs::set_settings` → 本组件 `.row` → `src/types.ts` → `autotest.ts`。

## 4. 浮层 / 覆盖层

| 组件 | 职责 |
|---|---|
| `TodoDetailDrawer.vue` | 任务详情抽屉 `.dh`：标题、负责人、优先级、起止日期时间、标签、子任务、前置依赖、备注、附件区（导入 / 打开 / 定位 / 展开一层 / 占用统计）、交接区（指派 / 反馈 / 退回）与软删除 |
| `RequirementDrawer.vue` | 需求详情抽屉 `.form`：阶段流转条 `.flow`、流转留痕 `.logs`、开发进度 `.ring` 与关联开发任务 `.devlist`；由 `store.selectedReqId` 控制 |
| `CommandPalette.vue` | `Ctrl+K` 命令面板 `.panel.glass-strong`：`.qbox` 搜索框 + `.list` 分组结果，由 `store.paletteOpen` 控制；静态命令覆盖 8 个视图、7 个筛选、外观开关与 6 个默认视图；输入关键词时按分数直搜已有任务（标题前缀 / 子串 / 模糊子序列，其次负责人、标签）与已有需求（标题 / 负责人 / 来源）可一键打开，同时始终提供「新建任务 / 需求 / 清单」 |

## 5. 常见改动定位速查

| 想改什么 | 去哪里 |
|---|---|
| 品牌色 / 圆角 / 字号 / 深浅 token | `src/style.css` 的 `:root` / `html.dark`（Rust 侧同步 `core/src/lib.rs::theme_consts`，§1.3、§1.6）；规范见 [DESIGN-TOKENS.md](DESIGN-TOKENS.md) |
| 视觉对比度静态门禁 | `python scripts/check_design_tokens.py`（30 项，§1.6） |
| 流畅模式（关闭阴影与动效） | `App.vue` 的 `html.smooth` watch + `style.css` 的 `html.smooth` 规则（§1.2、§1.6） |
| 左侧导航入口 / 图标 | `NavRail.vue` 的 `ICONS` / `items`；新视图还需 `store.ts::ViewKey`、`App.vue::VIEW_META` 与路由分支 |
| 智能视图与清单排序 | `AppSidebar.vue` 的 `smart` / `lists`；筛选口径在 `core/src/logic.rs`，命令在 `commands.rs` |
| 任务行 / 详情字段 | `TaskListView.vue`、`TodoDetailDrawer.vue`；字段真源是 `core/src/model.rs::Todo` |
| 甘特刻度与条形 | `core/src/gantt.rs` + `commands.rs::gantt_data` + `GanttView.vue`（§6.1） |
| 看板拖拽与卡片 | `PipelineBoard.vue`（默认插槽 `v-for`）+ `RequirementCard.vue`（§2.1） |
| 设置项与备份入口 | `SettingsView.vue` + `core/src/model.rs::Settings` + `commands.rs::set_settings` |
| 主题 / 自启 / 全局快捷键 / 通知推送 | `App.vue`、`src/system.ts`（`notify` / `notifyDigest` / `localDayKey`）、`src-tauri/src/main.rs` |
| 新增后端命令 | `commands.rs` → `main.rs::generate_handler!` → `backend/index.ts` + `mock.ts` → `store.ts` → `autotest.ts`（§8.4） |

## 6. 不可破坏的布局约束

1. 全应用不使用 `backdrop-filter` 背景模糊与装饰渐变（B 方向，§1.4、§1.6）；承载白字的实心色一律用 `var(--brand-solid)`，不用 `var(--brand)`；用户可配色的标签 / 阶段色 / 优先级色用 `store.ts::readableOn(hex)` 自动选白字或深色字，避免浅色底白字对比度不足。
2. 不用 CSS `zoom` 做整体缩放；吸顶 / 固定列用实心 `var(--solid)` 防渗漏（§1.4）。
3. 保持 `.app { height: 100dvh; overflow: hidden }` 且只有 `.main` 滚动，预留 `scrollbar-gutter: stable`（§1.5）。
4. 行悬停不做 `transform` 位移，筛选列表关掉 `list-move`（§1.4）。
