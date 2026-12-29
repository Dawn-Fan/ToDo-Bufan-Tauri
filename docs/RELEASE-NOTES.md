# 发布记 · RELEASE-NOTES（Tauri 版）

本文件记录 [ToDo-Bufan-Tauri](https://github.com/Dawn-Fan/ToDo-Bufan-Tauri) 的正式发布历史，按版本倒序排列，采用「新增 / 变更 / 修复」分类，并标注对应的 [实现笔记](IMPLEMENTATION-NOTES.md) 小节与 [GitHub Releases](https://github.com/Dawn-Fan/ToDo-Bufan-Tauri/releases)。

- **版本口径**：以 GitHub Release tag、`package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml` 为准，遵循 Semantic Versioning；当前版本 **v0.7.30**。
- **发布产物**：Windows x64 NSIS 安装包 `Todo-BuFan_<版本>_x64-setup.exe`（不提供 `.msi`）。安装包未做代码签名。
- **数据兼容**：与 GPUI 原版 [ToDo-BuFan](https://github.com/Dawn-Fan/ToDo-BuFan) 共用 v11 本地数据（`%APPDATA%\todo-bufan\todos.json`），无需迁移。

## v0.7.30

**新增 / 修复**
- 人员字段可修改：自定义字段行新增「编辑字段类型」齿轮按钮，可把已有字段在 文本/数字/日期/下拉/敏感 之间切换；选「下拉」时可编辑候选项（逗号/顿号/换行分隔）。`key` 不动、已填数据全部保留。内置列（姓名/手机/身份证等）有固定语义与导出规则，仍只可改显示名、不可改类型。
  - 后端：`core::AppData::set_person_field_kind`（含单测）+ Tauri 命令 `set_person_field_kind` + 前端 api/mock/store 全链路。
- 顺带修复：人员「下拉」字段的「未填写」选项此前用 `value=""`（Radix 不接受空串，选了清不掉），改为哨兵 `__none__`。

## v0.7.29

**优化**
- 人员管理敏感字段：点眼睛显示明文后，再点进输入框可**直接接着编辑当前真实值**（预填 + 明文），不再清空重输；未点眼睛时仍保持「空草稿 + 密码点、输入即覆盖」的隐私默认。

## v0.7.28

**修复 / 优化**
- 负责人筛选选了某人后无法切回「全部人员」：根因是 shadcn/Radix Select **不接受空字符串作为选项值**，`value=""` 的「全部」项选不中。改用哨兵值 `__all__` 并在回调里映射回 `null`（负责人、标签两个下拉都修）。
- 人员管理密码（敏感）字段无法查看：新增**小眼睛**按钮，可在「脱敏显示 ↔ 明文显示」间切换（仅查看，不改数据）；有值字段才显示眼睛。预览实测 `3301**********1234` → 明文 `330102199001011234`。
- 标签筛选视图：移除筛选栏里**多余的彩色标签 chip**，标签筛选现在与负责人筛选一致，仅一个下拉框（选中态由下拉自身呈现）。

## v0.7.27

**改进（Apple HIG · 甘特图）**
- 按已确认原型对甘特图做 Apple 风格化，全部基于 shadcn 组件与既有 token：
  - 缩放档位改用 **shadcn ToggleGroup** 换装的 Apple 分段控件（灰底胶囊容器 + 选中白底浮起阴影）。
  - 表头改**毛玻璃 sticky**（backdrop blur 14px），两层日期；**今天列**用品牌蓝高亮加粗，周末列浅灰底。
  - 任务行参考 **macOS 分组列表**：行高 44px、悬停填充、左列 sticky、行前加**状态/优先级色点**（复用条形配色）。
  - 条形改**胶囊圆角 13px**（含进度遮罩 + 百分比），拖拽手柄改为**悬停才显现**；今天线加「今天」小徽标。
  - 前进/后退按钮改 ghost 图标按钮，「回到今天」保留 outline。
- 逻辑与拖拽改期交互不变；预览 DOM 计算样式已验证（分段/胶囊/色点/毛玻璃/今天高亮/百分比全部生效）。

## v0.7.26

**修复（真正的根因）**
- 甘特图任务行被横向并排摆放、内容宽达 7758px：`App.vue` 的全局（非 scoped）样式 `.body { flex:1; display:flex; min-height:0 }` 命中了 `GanttView` 里的 `.body` 容器，把本应垂直堆叠的任务行排成了一行横排——这正是真机「横向滚动条要滑很久」和「任务看起来堆叠/只剩一条」的根因（v0.7.23/24 的列宽修复只是缓解）。已把甘特容器类名 `.body` 改为 `.gbody` 消除全局污染。DOM 实测：修复前 9 行 top 全为 292、内容宽 7758px；修复后行距 42px 垂直堆叠、内容宽 1030px。
- 移除 v0.7.25 的临时诊断徽标（`.dbg`）。

## v0.7.25

**诊断（临时）**
- 甘特月视图真机只显示 1 条任务（数据里 12 月有 ~43 条带日期任务），原因未定位。本版在甘特工具栏加红色诊断徽标，显示「总数 / 有日期数 / JS 复刻窗口过滤命中数 / 后端 bars 数 / 窗口区间」，用于区分「后端 `build_bars` 只返回 1 条」还是「前端丢数据」。定位并修复后将在下一版移除该徽标。

## v0.7.24

**修复**
- 甘特月视图收尾：真机验证发现 v0.7.23 的月档保底格宽 28px 偏大——典型窗口下时间轴约 750px，÷31≈24px 小于 28px 会被保底顶起，月末 28–31 号仍溢出、需再拖一点。现将保底降到 22px，典型窗口整月完全铺满、无横向滚动；同时把浏览器 mock 的三档列宽算法与 `core::day_width_for` 精确对齐（日 720 / 周 96 / 月 22 保底）。

## v0.7.23

**修复**
- 甘特月视图「横向要拖很久 / 同一天任务堆成一块」：核心 `day_width_for` 月档此前按当月**最长标题**撑宽每一格（上限 `MONTH_MAX_DAY_W = 160px`），一条长标题就能把整月拉成近 5000px，横向滚动极久，且同一天的多条任务在超宽格里竖排成一大块色条，看着像堆叠。现改为**按可用宽度铺满整月**（`px_per_day = avail_w / 窗口实际天数`，保底 22px，窄窗口才退化横向滚动），与浏览器 mock 早已采用的算法对齐；条形标题改由左侧名称列承载。移除 `month_day_width` 与 `MONTH_MAX_DAY_W`，新增「月档铺满视口」「窄窗口保底」两条单测（`core/src/gantt.rs`）。

## v0.7.22

**修复 / 改进**
- 甘特月视图翻页不能跳到下月：前端 `pan()` 月档步长误用 1 天（核心会吸附到当月 1 号，故点了还在本月）；现对齐核心 `nav_step`（日 1 / 周 7 / 月 31 天），浏览器 mock 也改为「offset 按天推进再吸附到窗口起点」，与真机核心一致（`GanttView.vue` / `mock.ts`）。
- 甘特任务本就自上而下每任务一行（`v-for` 每 bar 一个 `.grow`），确认非"挤在一行"；若某视图只见少量行，是该窗口内相交任务少，属正常。
- 人员管理页 Apple 化：新增字段类型、枚举字段两处原生 `NativeSelect` 改为 shadcn `Select`（描边触发器 + 弹出面板），与全局一致（`PeopleView.vue`）。

## v0.7.21

**修复**
- 标签彩色化补全：历史数据里标签存的是默认灰（`0x948b82`/`0x636b88` 等），v0.7.20 的哈希兜底只覆盖"未定义"标签，导致真机标签仍偏灰；现将已知默认灰视为未配色，改用名称哈希映射到 Apple 色板，真实用户配色（如 `0x1e7bff`）保持不变（`store.ts::tagColor`）。

## v0.7.20

**改进**
- 任务标签彩色化：未显式配色的标签按名称哈希稳定映射到 Apple 系统色板（`store.ts::TAG_PALETTE`），不再一律灰色胶囊（`store.ts`）。
- 任务可修改所属清单：详情抽屉「清单」由静态展示改为 shadcn Select，任何状态（含已完成）都能改所属；`update_todo` 新增 `list_id` 参数并校验目标清单存在（`commands.rs` / `mock.ts` / `TodoDetailDrawer.vue`）。
- 甘特左侧任务列对齐 Apple：`--panel` 底色 + `0.5px` 发丝分隔、行 hover 仅换底色不位移、名称 13/500、表头统一 `--toolbar` 底色（`GanttView.vue`）。
- 设计规范沉淀：`docs/DESIGN-SPEC.md` 增补标签配色、可编辑字段、甘特规范与「完全遵守 Apple HIG」硬约束。

## v0.7.19

**任务视图打磨**
- 日期选择器加宽：开始/截止两栏改为单列布局，日期按钮不再被截断成「2026..」，可完整显示「2026-12-24」（`TodoDetailDrawer.vue`）。
- 人员 / 标签筛选改用 shadcn-vue `Select`（原生描边触发器 + 弹出面板），替换此前不够 Apple 感的原生 `<select>`（`TaskListView.vue`）。
- 新增「详细新建」：快速添加行右侧「详细新建」可展开完整表单（标题 / 清单 / 负责人 / 优先级分段 / 开始 / 截止 / 标签 / 备注），一次创建带全部字段的任务；沿用 shadcn Select 与 datetime 输入（`TaskListView.vue`）。

## v0.7.18

**界面 / 发布**
- macOS 风格统一工具栏：无边框窗口自绘顶栏，左侧红绿灯窗口按钮（关闭/最小化/最大化，hover 显符号）、居中「Todo不烦」、右侧命令面板与主题切换，整条可拖拽、双击缩放；原「标题栏 + 视图工具栏」双行合并为「统一工具栏 + 内容级视图标题」（`TitleBar.vue` / `App.vue`）。
- 任务列表对齐 Apple HIG 原型：分组内嵌卡片（`.rows` 为一张圆角卡，行间发丝分隔、首尾无多余边框、hover 仅换底色不位移）（`TaskListView.vue`）。
- GitHub Release 发布说明修复：`release.yml` 原先把发布正文写死为 v0.7.7，现改为新增「Compose release notes」步骤，按 tag 从 `docs/RELEASE-NOTES.md` 动态抽取对应版本段落注入 Release 正文（`releaseBodyPath`）。
- 设计规范沉淀：新增 `docs/DESIGN-SPEC.md`（macOS 工具栏 / 分组内嵌列表 / 控件 / 可访问性约定），并同步 `README.md` 视觉章节与文档地图至 Apple HIG 口径。

## v0.7.17

**设计系统**
- 全面对齐 Apple HIG（依 [apple-design-skill](https://github.com/dickwu/apple-design-skill) `references/tokens.md`）：`style.css` 的 `:root`/`html.dark` 令牌整体重映射为 Apple 语义色（label/secondaryLabel/tertiaryLabel、systemGroupedBackground `#f2f2f7`、accent `#0071ec`/`#0974df`、systemGray 边框），圆角升到 14/10/8、字号对齐 SF 尺度（13 基准 / 标题 22）、字体栈改为 `-apple-system / SF Pro Text` 优先、动效曲线改 `cubic-bezier(.32,.72,0,1)`。
- 为通过 WCAG 门禁（`check_design_tokens.py` 30 项），Apple 原色 `#007aff`/`#ff3b30`/`#ff9500` 在白底对比不足处改用同色相达标深色（`--brand #0062ce`、`--danger/--hi #d70015`、`--mid #c97814`、`--none #6d6d72` 等）；实心按钮底用 `--*-solid` 变体保证白字 ≥4.5:1。
- 同步 `core/src/lib.rs::theme_consts`（BRAND / FLAG_* / LIST_COLORS）与 `src/store.ts::priColor`，避免图表 / 新建清单 / 优先级色与 Web UI 漂移；更新 `docs/DESIGN-TOKENS.md` 至 Apple HIG 口径。

## v0.7.16

**改动**
- 应用图标更换为新版蓝色圆角对勾图标（源 `src-tauri/app-icon.png` 1024×1024，CI `tauri icon` 重新生成任务栏/托盘/安装包全部图标）。
- 移除导航栏左上角的蓝色 ✓ 品牌 logo（`NavRail.vue`）——标题栏已居中显示「Todo不烦」，左上角图标不再需要。

## v0.7.15

**改动**
- 自定义无边框标题栏：隐藏系统标题栏（`decorations:false`），App 顶部自绘一条居中显示「Todo不烦」的标题栏，右侧保留最小化/最大化(还原)/关闭按钮，整条可拖拽、双击最大化/还原；补齐窗口控制所需 capabilities 权限（`TitleBar.vue` / `App.vue` / `tauri.conf.json` / `capabilities/default.json`）。
- 任务详情时间选择器美化：开始/截止改为「日期描边按钮 + 时间输入框」并排、统一浅描边（去掉深浅不一与蓝色调），时间改回 `HH:MM`（不再带秒），日历弹层不再与时间框视觉打架（`TodoDetailDrawer.vue`）。

## v0.7.14

**改进**
- 任务详情的开始/截止时间设置组件对齐参考样式（shadcn「Date Picker + Time」）：日期触发按钮加下拉箭头（▼）并保留「选择日期」空态占位；时间输入框改为含秒的 `HH:MM:SS`（`step="1"`，如 10:30:00），`dateToTs` 同步解析秒位并落库（`TodoDetailDrawer.vue`）。

## v0.7.13

**修复 / 新增**
- 托盘左键点击无反应、右键菜单缺失：旧实现监听 `TrayIconEvent::Click` 做显隐切换，Windows 上该事件因左右键 + 按下/抬起多次触发导致 toggle 相互抵消（点了没反应），且右键弹菜单时也被误触发。改为左键/右键都直接弹出「显示主界面 / 退出」菜单（`main.rs`）。
- 任务列新增人员、标签筛选下拉：工具栏增加「全部人员 / 全部标签」两个筛选器，与既有行内标签点选、`store.tagFilter` 共用状态；新增 `store.ownerFilter` 并接入 `taskViewTodos` 过滤链（`TaskListView.vue` / `store.ts`）。
- 点击不同清单后新建任务未进入对应清单：`setList` 仅改 `activeList` 而 `filter` 仍停在 inbox，视图被锁在收集箱导致新任务“看不见”。现选中具体清单时切到 all 视图让 `activeList` 过滤生效（`store.ts`）。
- 清单改名不流畅：改名输入框进入时自动聚焦并全选，编辑态隐藏行内计数与操作按钮避免宽度跳动，并新增 Esc 取消（`AppSidebar.vue`）。

## v0.7.12

**改进 / 修复**
- 甘特图支持边缘拖拽单独调整起止：拖条形左缘只改开始时间、右缘只改截止时间（带 ew-resize 光标提示、起止不交叉钳制），拖中部仍为整体平移；日档按小时、周/月按天量化（`GanttView.vue`）。
- 最小化后托盘/任务栏无法唤回：最小化窗口的 `is_visible()` 仍为 true，托盘单击误走 hide 分支导致任务栏按钮消失且 `show()` 不解除最小化，窗口再也点不回来；现先判 `is_minimized()` 并 `unminimize()+show()+set_focus()`，托盘菜单「显示主窗口」同样补 `unminimize()`（`main.rs`）。

## v0.7.11

**修复 / 体验**
- 甘特图：真实拖动条形后不再误触发点击打开任务详情抽屉（位移阈值抑制 pointerup 后补发的 click；`GanttView.vue`）。
- 统计饼图：清单较多时标签重叠——启用 `labelLayout.hideOverlap`，重叠标签自动隐藏，图例仍完整展示全部清单与计数（`StatsView.vue`）。

## v0.7.10

**修复**
- 统计视图三张图表高度塌缩/自增回环：`:deep(div)` 全局规则把 echarts 内部容器 `height:auto !important` 化导致画布 0 高（真机上图表区域空白，「按清单分布纳入空清单」无从谈起）；改为图表行固定 280px + 仅直接子元素参与布局，画布尺寸稳定可读（`StatsView.vue`）。
- 甘特日视图无可拖对象时的引导：当日窗口内没有任务时原提示「暂无带起止日期的任务」有误导（任务在窗外而非无日期）；现按档位区分文案并提供「周视图」快捷切换（`GanttView.vue`）。

## v0.7.9

**修复**
- 统计视图「按清单分布」数据不全：饼图此前仅纳入含任务的清单，空清单/归档外未派任务的清单缺失；现在所有未归档清单全部计入（空清单显示 0），并新增图例逐项展示计数（`StatsView.vue`）。
- 清单（分组）视图无标签筛选入口：侧栏「清单」区下方新增「标签」筛选组，列出全部标签及在办计数，点击即按标签过滤（与任务行内标签点选共用 `store.tagFilter`）；分组视图经由 `taskViewTodos` 过滤链确认标签筛选在按清单分组态同样生效（`AppSidebar.vue`）。
- 日历等其他视图点「今日」等智能筛选被强制跳转到任务清单：`setFilter` 不再劫持当前视图，仅更新筛选状态；命令面板的筛选/打开任务命令改为显式 `setView("tasks")`，行为不变（`store.ts` / `CommandPalette.vue` / `AppSidebar.vue` 高亮不再限定任务视图）。
- 甘特图日视图无法拖拽改时间：日档窗口为 1 天、`px_per_day` 即整窗宽，前端按天取整使任何拖动被归零；现与 core `drag_delta_secs` 语义对齐——日档按小时（3600s）量化、周/月按天量化（`GanttView.vue`），并将浏览器 mock 日档对齐 Rust（1 天窗口 + 24 小时刻度，`mock.ts`）。

## v0.7.8

**修复**
- 任务列表 / 需求卡片 / 详情抽屉的相对截止显示严重失真：`relDue` 把「本地零点秒差」直接当「天数」渲染，逾期 1 天显示成「逾期 86400 天」，且「明天 / N 天后」分支永不命中；已改为按天换算（`store.ts`）。

**新增**
- 标签单独筛选：任务行内标签可点击，列表即时只显示带该标签的任务，再点或点工具栏「标签 ✕」清除；`store` 新增 `tagFilter` 状态并接入 `taskViewTodos` 过滤链。

**文档**
- 修正 `IMPLEMENTATION-NOTES.md` §8.1 关于 `AppData.last_digest`「尚无命令写入」的失真表述（`mark_digest` 已落盘，双重去重）；补齐 `HANDOFF.md` / `README.md` 文档地图与版本引用至本版。

## v0.7.7

**新增 / 接通**
- 回收站自动清理正式接线：启动加载与调整保留天数 / 条数时按核心 `prune_trash` 清理超期、超量条目，回收站新增「清理过期」手动入口（§8.7）。
- 已软删需求在回收站单列展示并可一键恢复，回收站计数同步包含需求。
- 人员列显示名可点击改名（内置列与自定义列均可，只改显示名不动 key）；人员改名同步更新需求负责人与任务负责人。
- 清单支持归档 / 取消归档，侧栏折叠展示「已归档清单」，收集箱不可归档。
- 命令面板支持直搜需求并打开详情；每日摘要去重日期 `last_digest` 落盘到数据文件，与 `localStorage` 双重去重。
- CI 前端 `vue-tsc` 类型检查升级为硬门禁。

**变更**
- `#autotest` 扩至 62 项断言（新增 9 项），`core` 单测 339 → 343 项，`#[tauri::command]` 56 → 61 条。
- 同步 [HANDOFF.md](HANDOFF.md) §8 待办清单：原「未接线 / 未落盘 / 不联动」项全部关闭，仅剩有意不做与真机复核边界。

## v0.7.6

**新增**
- 控件层全面迁移至 shadcn-vue（Tailwind v4 + reka-ui + lucide + vue-sonner），生成源码落入 `src/components/ui/`；统一右下角操作反馈 toast、Sheet 抽屉、AlertDialog 危险操作两步确认与紧凑控件尺寸。
- 设置页 / 任务详情抽屉 / 需求详情抽屉 / 命令面板 / 开发任务输入全部换用新控件；业务层内联 SVG 与手写输入控件清零，图标统一 `@lucide/vue`；附件选择改为多选。
- `check_design_tokens.py` 新增 `--danger-solid` 白字对比度校验，门禁 30 → 32 项；新增 `html.dark` → `@custom-variant dark` 与 `@theme inline` 主题映射层。

**变更**
- 彻底移除 `naive-ui` 依赖、`NConfigProvider` 与 `.n-*` 覆盖；现有 hex token 保持唯一真源，业务层强定制结构（任务行 / 甘特条 / 月历格 / 导航栏）保留手写布局。
- 主包体积由 v0.7.5 的 1,389.79 kB JS / 51.58 kB CSS 变为 1,156.6 kB JS / 97.5 kB CSS（去除 Naive 后净减约 233 kB JS）。

**修复**
- 预览种子数据的截止日期时间不再随启动时刻漂移（此前 `now() + N 天` 会出现凌晨 00:xx 的截止时间），统一落在本地 18:00；抽屉空值默认时间同步统一为 18:00，与自然语言解析口径一致。
- 恢复备份改为「先选目录再确认」两步，未选目录时确认按钮禁用，避免误触。

## v0.7.5

**新增**
- 设置项接通：「标签每行数」在任务行折叠为「+N」（悬停显示全部）；新增「甘特默认缩放」三档并让甘特初始档位与设置联动；任务排序新增「名称」；默认视图映射与核心 `VIEW_COUNT = 6` 对齐。
- 日历：点日期在下方展开当天完整议程（勾选完成 / 打开详情），「今天」响应式刷新，跨月点击自动跳月；任务条点击直接打开详情。
- 提醒与通知：数据变化自动刷新；新增「推送今日摘要」按钮；开启每日摘要时每天首次启动汇总一次并推送系统通知（需授权，无后台常驻定时器）；「该催了」改用 `--violet`。
- 命令面板：补全 8 个视图 / 7 个筛选 / 6 个默认视图命令，支持按分数直搜已有任务并一键打开，无匹配时仍可直接新建任务 / 需求 / 清单；新建清单改用品牌蓝。
- 人员：补自定义字段增删（删除前提示受影响条数）、`Secret` 列默认脱敏只读与失焦覆盖提交、`Enum` 列下拉。
- `#autotest` 扩至 53 项断言（新增自定义字段写入与清理、导出排除敏感列等）。

**变更**
- 视觉体系切换为「B · 专业工具感」：低饱和中性底 + 单一品牌蓝 `#125FD6` + 高信息密度，移除 AURA 三层光斑、背景模糊与装饰渐变；圆角收敛 3 档、阴影 2 档、字号 5 档、紧凑行高 36px，启用 `tabular-nums`、统一 `:focus-visible` 与空状态骨架（§1.6）。
- 按 WCAG 2.1 校准亮 / 暗文本与语义色，区分 `--brand`（文字 / 强调）与 `--brand-solid`（白字实心按钮）；新增 `--violet` / `--violet-soft` 跟催语义色与 `store.ts::readableOn()` 自动前景色选择；同步 Naive UI 主题、`src/store.ts::priColor` 与 `core/src/lib.rs::theme_consts`；`scripts/check_design_tokens.py` 扩至 30 项对比度静态门禁，新增 [DESIGN-TOKENS.md](DESIGN-TOKENS.md)。
- 「流畅模式」语义调整为关闭阴影与过渡 / 动画，设置页文案与文档同步；保留主内容区禁用 `backdrop-filter`、行悬停去位移等性能收敛策略与滚动条三档（默认常驻）。
- 清理残留 `backdrop-filter` / 悬停位移 / 旧品牌色与无引用的 `TaskList.vue`、`tauri-api.ts`；暗色下白字对比度不足的状态徽章改为软底语义色。

**修复**
- **人员字段保存丢失**：`PeopleView` 按核心 `Person` 契约读写（内置 10 列写顶层字段、自定义列写 `extra`），修复此前写入不存在的 `fields` / `note` 导致真机保存丢失。
- **设置范围被静默钳回**：`SettingsView` 全部 stepper 上下限对齐 `Settings::clamp()`；mock 的 `set_settings`、人员种子、默认列与 `export_people_csv` 同步核心语义（敏感列排除、公式注入防护、BOM+CRLF、在办任务数）。
- mock `move_list` 调整后同步按 `order` 重排清单数组（对齐真机 `commit() → normalize()`），修复 `#autotest` 的 `move_list` 断言此前必然失败的问题。
- 需求抽屉负责人候选改用 `allOwners()`，与任务详情口径一致。

## v0.7.4

**修复**
- 修复 `export_people_csv` 与 `todo_groups` 中对 `Option` 直接取反的编译错误，统一改为 `is_none()` 判断，恢复 Windows 构建与人员 CSV 导出、语义分组命令。

## v0.7.3

**新增**
- **语义分组**：新增 `todo_groups` 后端命令，复用 `core` 分组口径，将未删除任务按「已逾期 / 今天 / 明天 / 未来 7 天 / 更后 / 无日期 / 已完成」归类；任务视图新增「按语义」分组选项。
- **团队负载**：新增 `team_load` 命令，输出成员在办 / 逾期 / 待验收统计。
- **附件占用统计**：新增 `attachment_dir_size` 命令，对目录型附件递归统计文件数与字节数（带上限保护）。

## v0.7.2

**新增**
- **全局标签管理**：新增 `rename_tag` / `remove_tag` 命令，在设置页集中改名或删除标签，改名同步至所有任务，删除同步清理任务标签引用，并显示进行中计数。
- **清单排序**：新增 `move_list` 命令，侧栏清单支持上移 / 下移并持久化 `order`。

## v0.7.1

**新增**
- **流水线阶段管理**：新增 `add_stage` / `rename_stage` / `move_stage` / `remove_stage` 命令，看板支持新增、改名、左右调序与删除阶段。
- **人员花名册**：新增 `add_person` / `rename_person` / `remove_person` / `set_person_field` / `add_person_field` / `remove_person_field` 命令；人员页支持自定义字段、敏感字段脱敏显示与 `export_people_csv` 导出（UTF-8 BOM，敏感列在生成函数层永久排除）。

**变更**
- 人员页卡片重构：展示完成率环、负载条、进行中 / 已完成 / 逾期 / 负责需求统计与前 4 条进行中任务，顶部汇总条显示人数与总量。

## v0.7.0

**新增**
- **提醒视图**：新增 `reminders` 与 `digest` 命令，按「等我验收 / 该催了 / 已逾期 / 今天 / 未来 7 天」分档汇总待处理任务，并计算每日摘要（逾期 / 等我验收 / 被阻塞）。摘要在提醒页展示，当前不自动推送系统通知。
- **自然语言建任务**：新增 `add_todo_nl` 命令，任务顶部输入框直接解析中文时间表达式并写入截止时间。
- **依赖防环与阻塞态**：任务新增依赖后由核心层维持 DAG 并计算阻塞状态，提醒与分组口径可识别被前置任务阻塞的任务。

**变更**
- 导航栏新增「提醒」入口，`#autotest` 运行时自检扩至 49 项断言。

## v0.6.5

**修复**
- 满高容器：`.app` 改为 `100dvh` 且 `overflow: hidden`，仅 `.main` 内部滚动并预留 `scrollbar-gutter: stable`，修复「点菜单时左侧抖动」与「大片底部空白」（§1.5）。

**变更**
- 统一顶栏分区：顶栏承载视图标题与命令面板 / 主题切换，导航栏与各视图去掉重复标题和按钮。
- 任务详情抽屉的「开始 / 截止」由 `date` 改为 `datetime`，恢复时分选择。

## v0.6.4

**新增**
- 人员页「导出 CSV」：Tauri 端通过原生保存对话框写盘，浏览器预览走 Blob 下载；输出含 UTF-8 BOM，便于 Excel 正确识别中文。
- 新增通用 `save_text_file(path, content)` 后端命令。

**变更**
- 人员页补全任务清单、负责需求与顶部汇总条（人数 / 进行中 / 逾期 / 已完成）。

## v0.6.3

**修复**
- 修复 NSIS 安装包上传失败（`Error saving asset`）：此前用 PowerShell `Get-Content` 按 ANSI 读取并写回 `tauri.conf.json`，使中文 `productName` 双重编码损坏、产物文件名含非法字节；现将 `productName` 固定为纯 ASCII `Todo-BuFan`，窗口标题仍保留「Todo不烦」（§5.6）。

## v0.6.2

**修复**
- 修复「全部」视图隐藏已完成任务的问题（`smartMatch('all')` 误判 `!completed`），恢复全量展示，是否隐藏已完成统一交由工具栏开关控制。
- 日历、流水线列、统计图表与人员网格撑满主区高度，消除底部空白。

## v0.6.1

**修复**
- 卡顿与错位：移除内容级 `backdrop-filter`（仅导航栏 / 侧栏保留 12px 模糊）与 `.main` 的 `zoom`，内容面板改近实心、吸顶列改实心、取消行悬停位移与 `list-move`（§1.4）。

## v0.6.0

**新增**
- 真实甘特排程数据命令 `gantt_data`：复用 `core::gantt` 引擎（缩放日 / 周 / 月、刻度对齐、表头分组、今日线、进度、逾期、标签取色），前端 `GanttView` 按该数据渲染，支持拖动条形按天改期并回写 `update_todo`（§2.3、§6.1）。
- 目录型附件「展开一层」命令 `list_attachment_children`。
- 数据与备份可见入口：`data_info`、`open_data_dir`、`export_backup`、`import_backup`，设置页新增「数据与备份」分区（§7.1、§7.2）。

**变更**
- 前端 API 层新增 `callRaw` / `callResult`（查询型 / 抛错型命令）；`types.ts` 增加 `GanttData / AttachmentChild / DataInfo`。
- `#autotest` 无头自检由 27 项扩至 32 项。

**修复**
- 甘特条形 `pointerdown` 中 `setPointerCapture` 在程序化事件下抛 `NotFoundError` 导致拖动静默失效，改为 `try/catch` 兜底（§2.3）。

## v0.5.0

**新增**
- 附件完整命令链：`add_attachment` / `remove_attachment` / `open_attachment` / `reveal_attachment`，复用 `core::files` 落盘与系统能力（§3.1–§3.4）。
- 交接台账命令：`transfer_todo` / `hand_report` / `hand_reject`，状态由事件日志推导（§4.1、§4.2）。
- 任务详情抽屉的附件区与交接区。
- 前端 API 层新增 `callVoid`；mock 同步实现，预览与真机共用同一命令名。
- 移植文档：`docs/IMPLEMENTATION-NOTES.md`、`docs/RELEASE-NOTES.md`、`docs/CONTRIBUTING.md`。

**变更**
- `types.ts` 的 `Attachment / HandEvent` 对齐核心真实结构，移除此前臆造的 `Folder/Link`、`from/to` 字段（§3.3）。
- `#autotest` 无头自检由 20 项扩至 27 项。

**修复**
- 流水线看板卡片因误用 `#item` 作用域插槽而完全不渲染，改用默认插槽 `v-for` 修复（§2.1）。

## v0.4.0

**新增**
- AURA 视觉重构：`style.css` 全量重写为浅 / 深两套 token 体系，落地真 `backdrop-filter` 毛玻璃与彩色光晕层；「流畅模式」开关映射为关闭模糊与光晕（§1.1、§1.2）。
- 侧栏智能视图与实时计数、清单新建 / 改名 / 删除。
- 任务视图搜索、排序、分组、显示已完成切换、右键上下文菜单、相对逾期与入场动画。
- 任务详情与需求抽屉补齐、自绘月历、甘特固定名列 + 今日线 + 周末底纹、ECharts 统计、人员完成率环、AURA 设置页与分类命令面板。

**修复**
- CI / 打包：`package.json` 去 BOM、`files.rs` 跨平台 cfg 隔离、`add_subtask` 借用冲突、中文产品名改仅 NSIS 使用、Release 作业补齐 `contents: write` 权限（§5.1–§5.3）。

## v0.3.0

**新增**
- Tauri 2 + Vue 3 首版：接入 `todo-core` 的 22 条命令，覆盖任务、日历、甘特、流水线、统计、人员与设置视图，配套详情 / 需求抽屉与 `Ctrl+K` 命令面板。
- 系统托盘、开机自启、全局快捷键、单实例、通知与附件打开等原生能力接线；NSIS 安装包与 CI 流水线。
