# 发布记 · RELEASE-NOTES（Tauri 版）

遵循 Semantic Versioning；每条含 `新增 / 变更 / 修复` 三栏，标注对应 `docs/IMPLEMENTATION-NOTES.md` 小节。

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