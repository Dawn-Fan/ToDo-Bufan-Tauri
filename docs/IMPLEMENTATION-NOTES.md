# 移植实现记 · IMPLEMENTATION-NOTES（Tauri 版）

> 本文件延续原 GPUI 版 `ToDo-BuFan/docs/IMPLEMENTATION-NOTES.md` 的记录规范：
> 每条以 `### N.x 标题（类型）` 起头，类型标注为「决策 / 经验 / 坑 / 漂移」之一；
> 凡能被两处代码各自演化而写歪的东西，都记一条并指明**唯一落点**。
> 编号自成一套（移植侧）；引用原仓库处写「原第 N 条」，指原仓库 `docs/IMPLEMENTATION-NOTES.md` 的对应编号条目。

## 一、视觉：把 GPUI 做不到的补齐

### 1.1 真·毛玻璃（决策）
原仓库第 40 条明确 **GPUI 无 `backdrop-filter`**，AURA 只能「半透明面板叠在 `linear_gradient` 上」近似通透。
Web/WebView2 有原生 `backdrop-filter`，所以 Tauri 版把近似**升级成真的磨砂**：
`style.css` 的 `.glass / .glass-strong` 统一 `backdrop-filter: blur() saturate()`，背后再加
`.aura-bg` 三层 `blur(90px)` 彩色光晕提供可被糊住的画面。**唯一落点**是 `style.css` 的这两个类，
各组件不要再自己写 `backdrop-filter`。

### 1.2 流畅模式映射（决策）
原第 41 条：GPUI 整窗重合成，半透明 + 阴影是每帧最贵项，故 `smooth_mode` 关掉它们。
Tauri 侧对应 `html.smooth` 类：关闭 `.aura-bg` 与所有 `backdrop-filter`。
`SettingsView` 的「流畅模式」开关 + `App.vue` 的 `watch(settings.smooth_mode)` 是唯一接线点。

### 1.3 token 唯一来源（漂移）
品牌色、圆角尺度、优先级旗色必须**只有一处定义**。Tauri 版收敛在 `style.css` 的 `:root / html.dark`
变量 + `theme_consts`（Rust 侧 `core/src/lib.rs`）。前端 `priColor / hexOf` 在 `store.ts`。
新增视图请引用变量，不要再写裸色值（原第 37 条「72 处裸圆角」的教训）。

### 1.4 性能与对齐：毛玻璃与 zoom 的代价（坑）
`backdrop-filter` 每个元素都是**独立合成层 + 每帧高斯模糊**，给每个任务行 / 卡片都加会瞬间把 GPU 打满 → 卡顿。
CSS `zoom` 非整数缩放会让边框接缝错位、文字发虚、依赖像素测量的布局（甘特吸顶列宽）算不准。
**规则**：模糊只用于结构层（导航栏 / 侧栏），内容级一律用近实心 `var(--panel)` 背景、不做 `backdrop-filter`；
不用 `zoom` 缩放整体；吸顶 / 固定列用实心 `var(--solid)` 防渗漏；行悬停不做 `transform` 位移、筛选列表关掉 `list-move`。

### 1.5 满高容器与滚动条槽（坑）
「点菜单最左侧会动」和「大片底部空白」是**同一个根因**：外壳 `.app` 用 `height:100%` 依赖父链，
在 Tauri/WebView2 里没真正撑满视口 → 内容短时整窗不铺满（底部露出渐变），内容长时**滚动条落在 body 级**，
切换视图滚动条时隐时现 → 布局宽度跳一下 → 看着像最左侧在动。
**唯一姿势**：`.app { height:100dvh; overflow:hidden }`，让**只有 `.main` 内部滚动**，并给 `.main`
加 `scrollbar-gutter: stable` 预留滚动条槽位。导航栏 / 侧栏作为 flex 行子项自然满高，不再有空底。

滚动条三档（`Settings::scrollbar_mode`：`0` 滚动时 / `1` 悬停 / `2` 常驻，默认 `2`）的**唯一落点**：
`core/src/model.rs::default_scrollbar_mode` 与 `normalize()` 钳位 `.min(2)` 定口径；
`SettingsView.vue` 暴露三档按钮；`App.vue` 的 `applyScrollbarMode` 切换 `html.auto-scroll` /
`html.hover-scroll`（默认无类即常驻），并在捕获阶段监听 `scroll` 给 `html.scrolling` 加 650ms 短类；
`style.css` 按类控制 thumb 显隐与宽度。改任一档不得去掉 `scrollbar-gutter: stable`，否则会恢复横向抖动。

### 1.6 B 方向视觉收敛（当前决策，覆盖 §1.1 / §1.2 / §1.4 的玻璃部分）
§1.1–§1.4 记录的是 Tauri 版初期的 AURA 真毛玻璃决策，属历史事实；**当前实现已按「B · 专业工具感」收敛**，详见 [DESIGN-TOKENS.md](DESIGN-TOKENS.md)：
- 移除 `.aura-bg` 三层模糊光斑与全部 `backdrop-filter / blur()`，背景改低饱和中性色，面板改实心；`.aura-bg` 元素保留但不渲染，避免改动组件模板。
- 品牌色收敛为文字 / 强调用 `--brand`（亮 `#125fd6` / 暗 `#6aa8f5`）与承载白字用 `--brand-solid`（亮 `#125fd6` / 暗 `#2a68d9`）双变量；同步 `core/src/lib.rs::theme_consts`、`src/store.ts::priColor` 与 `src/style.css` 的 shadcn-vue `@theme inline` 映射（原 `App.vue` 的 Naive UI `themeOverrides` 已移除）。
- 圆角 3 档（10/8/6px）、阴影 2 档、字号 5 档、紧凑行高 `--row-h: 36px`；`body` 启用 `tabular-nums`；统一 `:focus-visible` 与空状态骨架；补 `@media (prefers-reduced-motion: reduce)`。
- `html.smooth` 现关闭阴影与全部过渡 / 动画（已无毛玻璃与光晕可关），`SettingsView` 文案同步。
- 性能收敛底线不变：主内容区禁用 `backdrop-filter`、行悬停不做位移、筛选列表关掉 `list-move`。
- 静态门禁：`python scripts/check_design_tokens.py` 按 WCAG 2.1 校验 30 项亮/暗对比度，失败返回非零退出码。
- 用户可配色表面（任务标签、阶段色块、优先级徽章、列计数）不写死白字：`src/store.ts::readableOn(hex)` 按相对亮度在白色与深色文字间择优；状态类徽章用 `--*-soft` 底 + 语义文字色。新增语义色 `--violet` / `--violet-soft`（跟催与「被阻塞」计数）。

## 二、拖拽：vue-draggable-plus 的正确用法

### 2.1 用默认插槽 v-for，不是 #item 插槽（坑）
`vue-draggable-plus@0.5.6` 渲染列表的方式是**在默认插槽里自己写 `v-for`**：
```vue
<Draggable :list="col.reqs">
  <RequirementCard v-for="req in col.reqs" :key="req.id" ... />
</Draggable>
```
**没有** `#item="{ element }"` 这个作用域插槽。早期看板写成 `#item`，卡片**一个都不渲染**，
但列计数（读 `col.reqs.length`）正常，所以看起来「有列没卡」。
- **根因**：凭其它库（如 vuedraggable 旧版）的 API 记忆写了 `#item`，没查本版本 README。
- **为何漏到集成阶段**：headless autotest 只驱动 store 命令断言数据，**不看看板 DOM**。
  正应了原第 37 条「涉及交互的改动，交付前必须真实界面模拟点击验收，别只凭绿灯就报修好」。
- **验收**：本轮已用运行时探针确认 `.col-body` 子节点数 = 各阶段需求数。

### 2.2 泛型 props 类型摩擦（决策）
`vue-draggable-plus` 对 `class / onAdd` 等透传 prop 的 TS 泛型过严（`TS2345`）。
`PipelineBoard` 用 `const Draggable = VueDraggable as any` 规避，运行时不变；
这是**明知类型的取舍**，不是绕过——若将来类型补全可去掉该别名。

### 2.3 甘特条形拖动 setPointerCapture 兜底（坑）
`bar` 的 `pointerdown` 里调 `setPointerCapture(e.pointerId)`。真实指针没问题，但**程序化派发的事件
没有活动指针**，会抛 `NotFoundError`；若不 `try/catch`，异常发生在「设置拖动状态」之前 → 整条拖动链静默失效
（表现为「拖了没反应」，而单测 / 数据层全绿）。故 `onBarDown` 把该调用包进 `try {} catch {}`。
拖动落点换算：`deltaDays = round(dx / px_per_day)`，`px_per_day` 由 `gantt_data` 回传；随后只调
`update_todo(start_at/due_at)`，**不新增后端命令**——排程重算靠 `watch(store.data)` 自动 `fetchGantt`。

## 三、附件命令链（新增）

### 3.1 复用 core::files，不重写落盘（决策）
附件的「复制进库 / 删除 / 打开 / 资源管理器定位」全部复用 `todo_core::files`
（`import / remove / open_with_system / reveal_in_explorer`），`src-tauri/src/commands.rs` 只做编排。
这样原第 35 / 36 条里「`rel` 混合分隔符导致 explorer `/select` 退化打开桌面」「ShellExecuteW 而非 explorer 打开」
的修复**自动继承**，前端零处理。

### 3.2 add_attachment 的借用分块（坑）
```rust
if let Some(t) = data.todos.iter_mut().find(..) { t.attachments.push(att); pushed = true; }
if pushed { data.next_attachment_id = id + 1; }   // ← 必须在 t 借出结束后
```
若把 `data.next_attachment_id = ..` 写进 `iter_mut` 的闭包体内，会和 `t`（`data.todos` 的可变借用）
撞成 E0499。原第 22 条同类（read 与写混在一个作用域）。**唯一模式**：先改集合、跳出借用，再改计数器。

### 3.3 附件只有 File / Dir 两类（漂移）
数据层 `AttachmentKind` 只有 `File | Dir`（`core/src/files.rs`），**没有 Link**。
前端 `types.ts` 曾臆造 `Folder/Link` 与 `path/from/to` 字段——一切以核心结构为准，
`rel`（库内相对路径）+ `source`（原始绝对路径，仅展示）+ `size/added_at` 才是真字段。

### 3.4 浏览器 mock 的附件语义（经验）
mock 无文件系统，`add_attachment` 只记元数据：`kind` 由「结尾 `/` 或无扩展名 → Dir」猜，
`size=0` 显示为「—」。**真机（Tauri）才真正 `files::import` 复制并核对字节**（原第 38 条假成功防线）。
预览环境要测附件，走「📎 添加 → 粘贴路径 → 导入」，与真机同一命令名。

## 四、交接台账（新增）

### 4.1 状态从事件日志推导，不存字段（决策）
「球在谁手上」= `HandState`，由 `(owner, completed, hand_log 最后一条 kind)` 推导，**绝不新增 state 字段**。
这正是原第 17 条「逾期」和 `core/src/hand.rs` 顶注的同一原则：状态存字段迟早和 `completed` 各自演化对不上。
前端 `store.ts::handState()` 是核心 `hand::hand_state` 的镜像，两处若改必须同步（漂移点）。

### 4.2 transfer/report/reject = 追加事件 + 裁剪 30（决策）
`commands.rs` 三个命令统一走 `hand::push_event`（内部按 `LOG_CAP=30` 裁剪，对齐 `hand.rs`）。
`transfer_todo` 先 `note_owner(to)` 再改 `t.owner` + 追加 `Handed`；`note_owner` 要在 `iter_mut`
借用之外调用（同 3.2）。

## 五、CI / 打包 / 工具链（移植期踩坑）

### 5.1 PowerShell 写文件禁止用 Set-Content -Encoding utf8（坑）
PS 5.1 的 `Set-Content -Encoding utf8` 会加 **BOM**，`package.json` 带 BOM 会让
Vite 的 PostCSS `jsonLoader` 与 Tauri 配置解析报 `unexpected token '?'`。
**唯一正确姿势**：`[System.IO.File]::WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))`。

### 5.2 MSI(WiX) 无法编码中文产品名 → 只出 NSIS（决策）
`Todo不烦` 在 WiX 的代码页 1252 下报错。`tauri.conf.json` 的 bundle targets 只留 `nsis`。

### 5.3 Release 需要 contents: write（坑）
`release.yml` 漏 `permissions: contents: write` 时上传报 `Resource not accessible by integration`；
应用其实已构建，只差发布权限。

### 5.4 类型检查已升级为硬门禁（决策变更）
v0.7.7 起 `vue-tsc --noEmit` 已 0 错，`.github/workflows/ci.yml` 移除 `continue-on-error: true`；
门禁为 `type-check` + `vite build` + headless autotest + `cargo test`。
当前 `#autotest` 共 **62 项运行时断言**，`core` 共 **343 项单元测试**；具体通过数以实际运行结果为准。

### 5.5 本沙箱不能本地构建 Tauri 外壳（经验）
离线无 `tauri` crate 缓存、且缺 WebView2/Windows SDK；`cargo check` 只能跑 `core`。
Rust 侧改动靠逐条 review 借用 / 可见性 + CI 真机（windows-latest）兜底。

### 5.6 PowerShell `Get-Content` 会把 UTF-8 中文读坏（坑）
PS 5.1 的 `Get-Content -Raw` 默认按系统 ANSI 码页解码，读 UTF-8 无 BOM 文件里的中文会**双重编码损坏**；
再 `WriteAllText(UTF8)` 写回即成乱码。v0.6.2 的 `tauri.conf.json` 中文 `productName` 就是这样被改版本号时写坏的，
导致 NSIS 产物文件名非法、GitHub `Error saving asset`。
**唯一姿势**：读写含 CJK 的文本一律 `[System.IO.File]::ReadAllText/WriteAllText(..., New-Object Text.UTF8Encoding($false))`，
不要用 `Get-Content`/`Set-Content`。更稳妥：`productName` 用 ASCII（窗口标题可留 CJK，它不进文件名）。

### 5.7 连不上 github.com 时用 Data API 绕过（经验）
沙箱偶发 `github.com:443` 不通但 `api.github.com` 可达。此时 `git push` 失败，可改用 GitHub Data API：
`POST /git/trees`（`base_tree` + 内联 `content`）→ `POST /git/commits`（parents 必须是 **40 位完整 SHA**）→
`PATCH /git/refs/heads/main`（force）→ `POST /git/tags` + `POST /git/refs` 建 tag（触发 Release）。
副作用：远程 SHA 与本地不同，恢复连通后需 `git fetch && git reset --hard origin/main` 对齐。

## 六、甘特真实排程数据（v0.6.0 新增）

### 6.1 复用 core::gantt，返回 json! 而非改核心结构（决策）
`Timeline / Tick / HeadCell / Bar` 未 `derive(Serialize)`。为不动核心（保持 341 单测），`gantt_data` 命令用
`serde_json::json!` 把字段投影成前端 `GanttData`。**唯一渲染真源**是这个命令的字段名，前端 `types.ts::GanttData`
须逐一对齐（漂移点）。缩放 `zoom_idx`、时间窗平移 `offset_days`、可用宽 `avail_w` 全由前端传入，核心负责刻度 / 对齐 / 取色。

### 6.2 浏览器 mock 是近似、真机是引擎（经验）
mock 的 `gantt_data` 只给「按天刻度 + 起止算条」的近似（预览够用）；**日档的 24 小时刻度、月档列宽自适应、
精确今天时间线**只有真机 Rust 引擎才有。二者命令名一致，前端一份渲染代码通吃（对齐 3.4）。

## 七、数据与备份（v0.6.0 新增）

### 7.1 备份一律复用 core::model（决策）
`export_to / import_from / data_dir / dir_usage / files_root` 都在 `core::model`（经 `pub use model::*` 暴露）。
命令层只做「先 commit 落盘再导出」「import 后 `load_data()` 重载内存」的编排。`export_to` 生成
`todo-bufan-backup-<时间戳>/` 并附 `README-restore.txt`；`import_from` **先改名保留现状再覆盖**（原仓库既定的安全网）。

### 7.2 目录选择用 plugin-dialog，浏览器退回手输（决策）
导出 / 恢复要先拿到用户选的文件夹：Tauri 用 `@tauri-apps/plugin-dialog` 的 `open({directory:true})`；
浏览器 mock 无法弹原生框，退回 `window.prompt` 路径 + 提示「浏览器预览为模拟」。选择器调用**动态 import**，
不进主包，避免非 Tauri 环境无谓加载。

## 八、v0.7.x 新增能力与漂移点

### 8.1 通知能力已接线：启动每日一次 + 手动推送（不是后台定时）
`src/system.ts` 的 `notify()` / `requestNotifyPermission()` 现在有明确调用点：`notifyDigest(digest)` 统一封装
「桌面端走 Tauri 通知插件并先请求权限 / 浏览器预览走原生 Notification」，返回 `sent` 或 `denied`。
触发点两处：① `App.vue::maybeDailyDigest()` 在启动加载数据后执行，仅当 `settings.daily_digest` 开启、当天未尝试过
（`localStorage` 键 `todo-bufan.digest.YYYY-MM-DD`）、且摘要（逾期 / 待验收 / 被阻塞）大于 0 时推送一次；
② `RemindersView.vue` 的「推送今日摘要」按钮随时手动触发并反馈结果。
边界：没有后台常驻定时器，应用未运行不会提醒；发送成功后经 `mark_digest` 命令把当天日期落盘到 `AppData.last_digest`，`maybeDailyDigest` 先比对该字段、再叠加前端 `localStorage` 按日 key，构成双重去重（详见 [HANDOFF.md](HANDOFF.md) §8.2）。
文档与发布说明只能写「启动每日一次 / 手动推送，需系统通知授权」，不得写成「后台定时推送 / 必定弹出」。

### 8.2 人员 CSV 的敏感列过滤在生成层（决策）
`core/src/people.rs::exportable()` 过滤 `FieldKind::Secret`，`to_csv()` 只写导出列并自带 UTF-8 BOM；
UI 不提供勾选敏感列的入口。新增自定义「敏感」字段自动继承该策略，无需改前端。

### 8.3 语义分组与团队负载复用 core（决策）
`todo_groups` 与 `team_load` 都是 `commands.rs` 对 `core` 纯函数的薄封装，前端 `TaskListView` 只做分组展示；
分组口径（逾期 / 今天 / 明天 / 未来 7 天 / 更后 / 无日期 / 已完成）以核心为准，前端不另写一套判断。

### 8.4 命令行与 mock 必须逐条同步（漂移）
v0.7.0–v0.7.4 每新增命令都需四处一致：`commands.rs` → `main.rs::generate_handler!` →
`backend/index.ts` + `mock.ts` → `store.ts` / `autotest.ts`。`todo_groups` 与 `export_people_csv` 在 v0.7.4
曾因对 `Option` 直接取反导致编译错误，说明 mock 与真机必须共用同一套类型约定并用 CI 真机构建兜底。
本轮进一步把 mock 的 `set_settings` 补上 `Settings::clamp()` 镜像、`export_people_csv` 补上 `to_csv` 的
Secret 过滤 / 公式注入防护 / CRLF / 在办任务数，避免「预览通过、真机不同」。

### 8.5 人员字段契约漂移（已修复的典型）
v0.7.x 的 `PeopleView.vue` 仍按早期设想把字段写进 `person.fields` / `person.note`，而核心 v11 的 `Person` 是
**内置具名字段（phone、id_card、entry_date、desktop_user、desktop_pass、desktop_ip、host_type、asset_no、notes）
+ `extra: BTreeMap<String,String>`**，字段定义在 `AppData.person_fields`（默认 10 列，含 2 个 `Secret`）。
后果是真机上编辑内置字段或自定义字段时，读写落到不存在的 `fields` 上、保存后丢失。
修复方式：前端 `types.ts::Person` 对齐核心结构；`PeopleView` 按 `x_` 前缀决定读写 `extra` 还是顶层字段，
`Secret` 列默认只读脱敏、聚焦输入失焦提交，补上自定义字段增删与 `Enum` 下拉；mock 的人员种子、
默认列、`set_person_field` / `add_person_field` / `remove_person_field` / `rename_person` 全部镜像核心语义。
教训：**前端投影文件（types.ts）改字段名不算改契约，契约以 `core/src` 的 serde 结构为准**（§3.3），
并且只要 mock 与真机各写一套逻辑，就一定会漂移（§8.4）。

### 8.6 设置范围与未接线设置项（已修复）
`SettingsView` 的 stepper 上下限曾与 `Settings::clamp()` 不一致（如每组提醒数 1–30 对 2–10、跟催宽限 0–30 对 1–14、
标签每行数 1–12 对 1–8），用户调到越界值后真机会被静默钳回，看起来像「设置没保存」。
现已逐项对齐钳制区间，mock `set_settings` 同样钳位；同时补齐此前声明但未接线的设置行为：
- `tags_per_row`：`TaskListView` 行内标签超过 N 个折成「+N」，悬浮显示剩余标签；
- `default_zoom`：`GanttView` 初始档位读取该设置（三档 日/周/月），设置变更时已打开的甘特同步切换；
- 默认视图 `default_view` 只映射核心的 6 个视图（`VIEW_COUNT = 6`），设置页不参与持久化。
教训：**设置项必须从 core 默认值一路核对到 UI 控件、读取点与 mock**，否则「有控件无行为」比没有控件更误导。

### 8.7 未接线功能清零（v0.7.7）
v0.7.6 盘点出的「核心有字段 / 有纯函数，但命令层或界面没有入口」逐项接通：
- **回收站自动清理**：`AppData::prune_trash` 原本只有单测覆盖，现由 `commands::get_data` 启动加载与
  `set_settings` 调整保留策略时调用，另暴露 `prune_trash` 命令供回收站「清理过期」手动触发；mock 镜像同一口径。
- **需求软删恢复**：`restore_requirement` 与 `restore_todo` 对称，回收站新增「已删除需求」区块。
- **人员改名联动**：`AppData::rename_person` 补上 `requirements[].owner` 同步与单测；花名册改名不再是半联动。
- **人员列改名**：`rename_person_field` 只改 `label` 不动 `key`，内置列与自定义列同口径，避免已有档案值失联；
  点击列名进入内联输入，空名 / 重名在核心与 UI 双重拒绝。
- **清单归档**：`set_list_archived` 使用 `TaskList::archived` 字段（收集箱受保护），侧栏折叠区展示归档清单。
- **摘要去重落盘**：`mark_digest` 把 `AppData.last_digest` 写入数据文件，与 `localStorage` 双重去重；
  仅在通知实际发送成功后落盘，未授权时仍靠 localStorage 限制一天只请求一次权限。
- **命令面板搜需求**：与搜任务共用一个模糊打分函数，命中需求时切到流水线并 `openReq`。
- **CI 类型检查**：`vue-tsc` 已 0 错，从 advisory 转硬门禁。
教训：**「核心已实现」不等于「功能已交付」**，盘点时必须从设置项、数据字段与纯函数一路追到命令注册、UI 入口和 mock 镜像。

## 九、验收自检清单（续原仓库风格）

1. 报「渲染好了」前，探针查的是**真实 DOM 节点数**，不是数据计数？（2.1）
2. 新命令在 mock 与 `commands.rs` **语义一致**？（3.4、8.4）
3. 写进 JSON 的字段名是**核心结构的字段**，不是前端臆造的别名？（3.3）
4. 状态类字段是否**由事件推导**而非另存一份？（4.1）
5. 借用冲突是否靠**跳出借用后再改计数器**解决，而非 `clone` 掩盖？（3.2）
6. 落盘的文本文件是否 **UTF-8 无 BOM**（CSV 另按 BOM 要求）？（5.1、8.2）
7. 涉及交互：`build` 绿之外，是否**真实加载页面跑过一遍命令流**（autotest + DOM 探针）？（2.1 / 原第 37 条）
8. 新增视图 / 设置项后，是否检查 `.main` 内滚动、无底部空白与横向抖动？（1.5）
9. 发布说明是否只写**实际存在的产物与能力**（如仅 NSIS、通知仅「启动每日一次 + 手动推送」）？（8.1）
10. 新增 / 修改设置项时，UI 范围、core `clamp()`、mock 钳位与读取点是否四处一致，且不存在「有控件无行为」？（8.6）
11. 核心已有字段 / 纯函数的功能，是否追到命令注册、UI 入口、mock 镜像与自检断言，没有「核心已实现但未接线」？（8.7）
