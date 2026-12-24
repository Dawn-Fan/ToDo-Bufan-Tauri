# 发布记 · RELEASE-NOTES（Tauri 版）

遵循 Semantic Versioning；每条含 `新增 / 变更 / 修复` 三栏，标注对应 `docs/IMPLEMENTATION-NOTES.md` 小节。

## v0.6.5
**修复 / 变更（布局与交互）**
- 满高容器：`.app` 改 `100dvh` 且 `overflow:hidden`，仅 `.main` 内部滚动并加 `scrollbar-gutter:stable`
  —— 修「点菜单时最左侧抖动」与「大片底部空白」（根因：容器未撑满视口，body 级滚动条时隐时现致横向抖动，§1.5）。
- 统一顶栏（参考 GitX 设计分割）：顶栏承载视图标题 + 命令面板/主题；导航栏去掉重复的主题/面板按钮；
  各视图去掉与顶栏重复的大标题。
- 抽屉「开始/截止」由 `date` 改 `datetime`，恢复时分选择。

## v0.6.4
**新增**
- 人员页「导出 CSV」：Tauri 用原生保存对话框写盘、浏览器用 Blob 下载；含 UTF-8 BOM 供 Excel 正确显示中文。
- 后端通用 `save_text_file(path, content)` 命令（供导出落盘）。

**变更**
- 人员页补全：卡片显示 进行中/已完成/逾期/负责需求 + 该人前 4 条进行中任务；顶部汇总条（人数/进行中/逾期/已完成）。

## v0.6.3
**修复**
- NSIS 安装包上传失败（`Error saving asset`）：根因是早前用 PowerShell `Get-Content`（按 ANSI 读）改版本号，
  把 `tauri.conf.json` 里的中文 `productName` 双重编码损坏，NSIS 产物文件名变非法字节，GitHub 拒收。
  现将 `productName` 改为纯 ASCII `Todo-BuFan`（窗口标题仍保留正确 UTF-8 中文），版本 0.6.3（§5.6）。

## v0.6.2
**修复**
- 「全部」视图此前隐藏已完成任务（`smartMatch('all')` 误判 `!completed`），导致「全量展示丢失」；
  改为显示全部非删除项，是否隐藏已完成交由工具栏「隐藏已完成」开关控制。
- 日历 / 流水线列 / 统计图表 / 人员网格撑满主区高度，消除大片底部空白。

## v0.6.1
**修复**
- 卡顿与错位：移除内容级 `backdrop-filter`（仅导航栏/侧栏保留 12px）与 `.main` 的 `zoom`；
  内容面板改近实心、吸顶列改实心、去行悬停位移与 `list-move`（§1.4）。

## v0.6.0
**新增**
- 甘特真实排程数据命令 `gantt_data`：复用 `core::gantt` 引擎（缩放日/周/月、刻度对齐、表头分组、今天线、
  进度、逾期、标签取色），前端 `GanttView` 改为按该数据渲染，并支持**拖动条形按天改期**（回写 `update_todo`，§2.3）。
- 目录型附件「展开一层」`list_attachment_children`（对齐 `core::files::list_children` / `ChildEntry`）。
- 数据与备份可见入口：`data_info`（存储位置与占用）、`open_data_dir`、`export_backup`、`import_backup`
  （复用 `core::model` 的 `data_dir / dir_usage / export_to / import_from`；导出含恢复说明、恢复前自动保留现状）。
- 设置页新增「数据与备份」分区；详情抽屉附件目录可展开子项。

**变更**
- 前端 API 层新增 `callRaw / callResult`（查询型 / 抛错型命令）；`types.ts` 增加 `GanttData / AttachmentChild / DataInfo`。
- headless autotest 由 27 例扩至 **32 例**（甘特数据形状/几何、目录附件、附件展开、数据信息）。

**修复**
- 甘特条形指针拖起时 `setPointerCapture` 在无活动指针（程序化事件）下抛错，改为 try/catch 兜底，
  保证真实与合成事件都能拖动（§2.3）。

## v0.5.0
**新增**
- 附件完整命令链：`add_attachment / remove_attachment / open_attachment / reveal_attachment`，
  复用 `core::files` 落盘与系统能力（详情抽屉 §3.1–§3.4）。
- 交接台账命令：`transfer_todo / hand_report / hand_reject`，状态由事件日志推导（§4.1–§4.2）。
- 任务详情抽屉：附件区（原生选择器 / 路径导入 / 打开 / 定位 / 移除）+ 交接区（指派、反馈、验收/退回、留痕时间线）。
- 前端 API 层新增 `callVoid`（副作用型命令）；mock 同步实现，预览与真机同一命令名。
- 移植文档：`docs/IMPLEMENTATION-NOTES.md`、`docs/RELEASE-NOTES.md`（对齐原 GPUI 仓库 `docs/` 规范）。

**变更**
- `types.ts` 的 `Attachment / HandEvent` 对齐核心真实结构（`File|Dir`、`rel/source`、`kind` 事件），
  去掉此前臆造的 `Folder/Link`、`from/to`（§3.3）。
- headless autotest 由 20 例扩至 **27 例**，覆盖附件增删、目录附件、交接三态。

**修复**
- 流水线看板卡片此前因误用 `#item` 插槽而**完全不渲染**，改用 vue-draggable-plus 默认插槽 v-for 修复（§2.1）。

## v0.4.0
**新增**
- AURA 视觉重构：`style.css` 全量重写为 token 体系（浅/深），真·毛玻璃 `backdrop-filter` + 彩色光晕层（§1.1）。
- 流畅模式开关映射到关闭模糊/光晕（§1.2）；`NConfigProvider` 联动 Naive UI 主题。
- 侧栏智能视图（全部/今天/计划/已逾期/已完成/收集箱/回收站 + 实时计数）、清单新建/改名/删除。
- 任务视图：搜索、排序、分组、显示已完成切换、右键上下文菜单、相对逾期、错峰入场动画。
- 详情抽屉：优先级分段、子任务进度环、依赖列表、快速完成。
- 需求抽屉：阶段流转条 + 留痕时间线 + 开发进度环。
- 自绘月历（月导航/今日高亮/事件条/+N）、甘特固定名列+今日线+周末底纹、主题联动 ECharts 统计、人员完成率环、AURA 设置页、分类命令面板。

**修复**
- CI/Release 系列：`package.json` BOM、`files.rs` 跨平台 cfg 隔离、`add_subtask` 借用冲突、
  WiX 中文产品名（改仅 NSIS）、Release 写权限（§5.1–§5.3）。

## v0.3.0
- Tauri 2 + Vue 3 首版：接入 `todo-core` 的 22 条命令，7 视图 + 详情/需求抽屉 + 命令面板；
  系统托盘 / 自启 / 全局热键 / 单实例 / 通知 / 附件打开等原生能力接线；NSIS 安装包 + CI 全绿。