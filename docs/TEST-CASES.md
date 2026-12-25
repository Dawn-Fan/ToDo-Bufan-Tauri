# 测试用例 / QA 清单 · TEST-CASES（Tauri 版）

> 对齐 [CONTRIBUTING.md](CONTRIBUTING.md)「验证链」与 [REQUIREMENTS.md](REQUIREMENTS.md) 的功能范围。
> 本清单分三层：**自动化门禁**、**手动功能用例**、**已知坑与回归点**。交互类改动必须做真实 DOM / 计算样式探针或人工点击核对，不能只看单测绿灯（[IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) §2.1）。

## 0. 怎么跑

```bash
# 1. 核心单测（CI 硬门禁，ubuntu-latest）
cargo test --manifest-path core/Cargo.toml

# 2. 前端构建（CI 硬门禁）
npm ci && npm run build

# 3. 类型检查（CI 硬门禁）
npm run type-check

# 4. 浏览器预览 + 运行时无头自检
npm run dev
# 打开 http://localhost:5173/#autotest，读取 #autotest-result 或 window.__AT
```

`src-tauri` 外壳由 CI 在 `windows-latest` 上通过 `release.yml` 真机构建兜底；本地需 Windows + WebView2 + MSVC toolchain 才能跑 `npm run tauri dev` / `npm run tauri build`。

## 1. 自动化测试覆盖

### 1.1 `todo-core` 单元测试（共 343 项）

| 模块 | 单测数 | 覆盖重点 |
|---|---:|---|
| `core/src/model.rs` | 120 | v1→v11 数据升级、normalize、原子写、每日备份、导出 / 恢复、残缺隔离、`location.json` |
| `core/src/gantt.rs` | 84 | 日 / 周 / 月刻度、刻度对齐、表头分组、今日线、条形几何、进度与逾期 |
| `core/src/logic.rs` | 55 | 智能筛选、排序、语义分组、提醒分档、每日摘要、团队负载 |
| `core/src/nl_time.rs` | 22 | 中文时间表达解析与边界 |
| `core/src/deps.rs` | 18 | 依赖判环、破环与阻塞态 |
| `core/src/files.rs` | 18 | 附件导入 / 删除 / 打开 / 资源管理器定位、目录浏览与占用统计 |
| `core/src/people.rs` | 16 | 自定义字段、脱敏、敏感列过滤与 CSV 导出（BOM） |
| `core/src/hand.rs` | 12 | 交接状态机、事件日志与 30 条裁剪 |

### 1.2 `#autotest` 运行时命令流自检（26 组 / 62 项断言）

在真实 Vue + `store` + mock 环境下驱动命令链，结果写入 `#autotest-result` 与 `window.__AT = { pass, total }`。

| # | 分组 | 断言 |
|---|---|---|
| 1 | 数据加载 | `get_data` |
| 2 | 新建任务 | `add_todo` |
| 3 | 字段更新 | `update_todo_fields` |
| 4 | 子任务 | `add_subtask`、`toggle_subtask`、`remove_subtask` |
| 5 | 依赖 | `add_dep`、`remove_dep` |
| 6 | 主题设置 | `set_settings_dark` |
| 7 | 清单 CRUD | `add_list`、`rename_list`、`delete_list` |
| 8 | 软删 / 恢复 | `delete_todo_soft`、`restore_todo` |
| 9 | 需求与阶段留痕 | `create_requirement`、`move_requirement_stage`、`stage_log_recorded` |
| 10 | 开发任务 | `add_dev_task`、`toggle_todo_done` |
| 11 | 需求软删 | `delete_requirement_soft` |
| 12 | 附件增 / 删 | `add_attachment`、`add_attachment_dir`、`remove_attachment` |
| 13 | 交接流转 | `transfer_owner`、`transfer_hand_log`、`hand_report`、`hand_reject` |
| 14 | 甘特排程 | `gantt_data_shape`、`gantt_bars_have_geometry` |
| 15 | 目录附件 | `dir_attachment_created`、`list_attachment_children` |
| 16 | 数据信息 | `data_info` |
| 17 | 自然语言时间 | `add_todo_nl_parsed`、`add_todo_nl_no_time` |
| 18 | 提醒与摘要 | `reminders_shape`、`digest_shape` |
| 19 | 阶段 CRUD | `add_stage`、`rename_stage`、`move_stage`、`remove_stage` |
| 20 | 人员与 CSV | `add_person`、`set_person_field`、`add_person_field`、`set_person_custom_field`、`export_people_csv_excludes_secret`、`remove_person_field`、`rename_person`、`remove_person`、`export_people_csv` |
| 21 | 标签管理 | `rename_tag`、`rename_tag_propagates`、`remove_tag` |
| 22 | 清单排序 | `move_list` |
| 23 | 回收站需求与清理 | `restore_requirement`、`delete_requirement_soft_to_trash`、`restore_requirement_again`、`prune_trash` |
| 24 | 摘要去重落盘 | `mark_digest` |
| 25 | 人员联动与列改名 | `rename_person_syncs_requirements`、`rename_person_field` |
| 26 | 清单归档 | `set_list_archived`、`archive_inbox_blocked` |

## 2. 手动功能用例（发版前逐条勾）

### 2.1 任务与智能视图

- [ ] 顶部自然语言输入「明天15点交周报」写入正确截止时间；无时间表达不臆造日期。
- [ ] 7 个智能视图计数正确；「全部」显示已完成任务；切换「显示已完成」生效。
- [ ] 搜索、排序（智能 / 优先级 / 截止 / 最新 / 名称）、分组（不分组 / 优先级 / 清单 / 语义）均生效。
- [ ] 标签数量超过 `settings.tags_per_row`（默认 3）时，行内只直接显示前 N 个，其余折成「+N」，悬浮可看剩余标签。
- [ ] 右键任务行可切换完成 / 优先级 / 移入回收站或恢复 / 打开详情。
- [ ] 子任务增 / 勾 / 删、前置依赖防环与阻塞态展示正确。
- [ ] 软删除任务与需求进入回收站并可一键恢复；清空回收站有不可撤销提示；启动加载、调整保留天数 / 条数及点「清理过期」时按 `trash_keep_days` / `trash_keep_count` 自动清理。
- [ ] 清单新建 / 改名 / 上下移 / 删除；删除清单时其下任务回落收集箱；清单归档后移入侧栏「已归档清单」折叠区、取消归档可恢复，收集箱不可归档。

### 2.2 日历与甘特

- [ ] 月历按日显示任务条，超出 `calendar_cell_max` 折叠为 `+N 条`；点击任意日期格在下方展开当天完整议程（勾选完成 / 点任务开详情都生效），跨月日期点击自动跳月。
- [ ] 日历「今天」高亮在跨天或页面重新可见后自动更新（不会停在打开应用时的那一天）。
- [ ] 甘特日 / 周 / 月缩放、刻度对齐、表头分组、今日线、周末底纹、逾期与进度正确；初始档位等于设置里的「甘特默认缩放」，在设置里改档后已打开的甘特同步切换。
- [ ] 拖动条形按天改期并回写 `update_todo`；程序化指针事件下拖动不静默失效（§2.3）。
- [ ] 甘特吸顶列不渗漏、边框接缝与文字清晰（禁用非整数 `zoom`，§1.4）。

### 2.3 流水线与需求

- [ ] 卡片实际渲染且数量等于各阶段需求数（`.col-body` 子节点数探针，§2.1）。
- [ ] 拖拽跨列与 ◀▶ 改阶段均写入 `stage_log`，需求详情抽屉留痕时间线可见。
- [ ] 阶段增删改与左右调序；新增 / 删除开发任务与完成勾选。

### 2.4 统计、人员、提醒

- [ ] 统计页完成率、分布与负载图表随数据变化刷新。
- [ ] 人员卡片统计与团队负载正确；内置字段（手机 / 身份证 / 入场时间 / 桌面账号密码 IP / 主机类型 / 资产编号 / 备注）修改后刷新页面仍保留，自定义字段写入 `extra` 并在刷新后保留。
- [ ] 敏感字段（身份证 / 桌面密码）默认只读显示脱敏值（身份证保留前 4 后 4、密码固定 6 个圆点），聚焦输入新值失焦才覆盖，点开不修改不会清空原值；主机类型用下拉选择。
- [ ] 新增自定义字段可选类型（文本 / 数字 / 日期 / 下拉 / 敏感），重名或空名被拒绝；删除自定义字段前提示将清空的已填条数，确认后列与所有人该列值一并清除；内置列不出现删除按钮。
- [ ] 点击列名可改显示名（内置列与自定义列均可），空名 / 重名被拒绝，已有档案值不丢；成员改名后任务与需求上的负责人同步为新名。
- [ ] 导出 CSV 含 UTF-8 BOM、CRLF、末列「在办任务数」，且敏感列（身份证 / 桌面密码及任何自定义敏感列）在生成层已被排除，公式前缀 `= + - @` 已加单引号降级为文本（§8.2）。
- [ ] 提醒页 5 档分类与每日摘要卡片显示；任务 / 设置变化后自动刷新列表；点「推送今日摘要」在授权后弹出系统通知并有结果提示。
- [ ] 开启「每日摘要」时，每天首次启动且存在逾期 / 待验收 / 被阻塞时推送一次系统通知（一天只尝试一次），发送成功后 `AppData.last_digest` 落盘当天日期；关闭开关后不再自动推送（§8.1）。

### 2.5 设置、附件与备份

- [ ] 深浅主题、流畅模式（关闭阴影与过渡 / 动画）切换即时生效；`python scripts/check_design_tokens.py` 32 项对比度校验全过（§1.6）。
- [ ] 每个设置项 stepper 的上下限与核心 `Settings::clamp()` 一致（例如每组提醒数 2–10、跟催宽限 1–14、标签每行数 1–8、日历每格 1–6、回收站 7–90 天 / 50–2000 条、备份 3–60 份），越界值不会在保存后被静默改掉。
- [ ] 滚动条三档（滚动时 / 悬停 / 常驻）默认「常驻」，点过其他档后能选回「常驻」，且切换后布局无横向抖动。
- [ ] 标签改名同步所有任务、删除同步清理引用；开机自启与「关闭最小化到托盘」与系统实际状态一致。
- [ ] 真机附件导入复制进 `files/`、系统打开与资源管理器定位正确；目录附件展开一层与占用统计正确。
- [ ] 设置页「数据与备份」显示正确存储位置与占用；导出备份生成 `todo-bufan-backup-<时间戳>/` 与 `README-restore.txt`；从备份恢复前自动保留现状为 `todos.before-import-*.json`。

### 2.6 原生能力与布局

- [ ] 单实例：二次启动唤起已有窗口；托盘单击显示 / 隐藏、菜单「显示主窗口 / 退出」可用。
- [ ] 全局快捷键 `CmdOrCtrl+Alt+T` 唤起窗口；`Ctrl+K` 命令面板可用。
- [ ] 命令面板覆盖 8 个视图（含提醒）与全部筛选；输入任务名 / 负责人 / 标签可按分数匹配到已有任务并「打开任务」直达详情，输入需求名 / 负责人 / 来源可匹配到「打开需求」并直达需求详情；输入任意文字回车第一项按「新建任务 / 需求 / 清单」创建，新建清单为品牌蓝。
- [ ] 切换视图无底部空白、无横向抖动，滚动条只出现在 `.main`（§1.5）。
- [ ] 右下角环境徽标区分「Tauri 原生」与「预览 · mock」。

### 2.7 安装与升级

- [ ] NSIS 安装包 `Todo-BuFan_<版本>_x64-setup.exe` 可正常安装、启动、覆盖升级；未签名时 SmartScreen 路径可继续运行。
- [ ] 已有 v11 数据（含旧 GPUI 版数据）打开后清单、阶段、任务、附件均不丢失。

## 3. 已知坑与回归点（改相关代码务必回看）

| 触发改动 | 回归点 | 参照 |
|---|---|---|
| 看板 / 拖拽列表 | `vue-draggable-plus@0.5.6` 用默认插槽 `v-for`，无 `#item` 作用域插槽 | §2.1 |
| 甘特条形拖动 | `setPointerCapture` 在程序化事件下抛 `NotFoundError`，需 `try/catch` | §2.3 |
| 附件 / 交接命令 | Rust 借用冲突：先跳出 `iter_mut` 再改计数器 | §3.2、§4.2 |
| 数据结构 | `AttachmentKind` 只有 `File / Dir`，禁止前端臆造别名 | §3.3、§8.4 |
| 交接状态 | 由事件日志推导，禁止另存 state 字段 | §4.1 |
| 文案 / 配置 | PowerShell 5.1 `Set-Content -Encoding utf8` 加 BOM、`Get-Content -Raw` 读坏中文 | §5.1、§5.6 |
| 新命令 | 四处同步 + `autotest.ts`；`Option` 用 `is_none()` 而非直接取反 | §8.4 |
| 通知 / 发布说明 | 通知仅「启动每日一次 + 提醒页手动」触发，不宣称后台定时推送；不宣称 `.msi` | §8.1、§5.2 |
| 人员字段 / 导出 | `Person` 内置列在顶层、自定义列在 `extra`（`x_` 前缀）；导出在生成层按 `FieldKind::Secret` 排除并防公式注入；mock 必须镜像同一规则 | §8.2、§8.4 |
| 设置项 | `SettingsView` 的 stepper 范围必须与 `Settings::clamp()` 一致，mock `set_settings` 同样钳位 | §1.6、§8.6 |

## 4. 记录模板

```text
日期：
版本 / 提交：
环境：Windows x64 真机 / 浏览器预览(mock) / CI
core 单测：___ / 343    #autotest：___ / 62    npm run build：PASS / FAIL
手动用例未通过项：
备注：
```
