# 设计规范（Apple HIG / macOS 对齐）

> 本文沉淀 `Todo不烦 (Tauri)` 的界面设计约定，配合 `DESIGN-TOKENS.md`（颜色/字号/圆角令牌）使用。
> 依据：[dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)（Apple HIG 语义色与规范），落地版本自 v0.7.17 起。

## 1. 整体气质

- **克制、留白、原生感**：浅灰分组背景 + 白色内嵌卡片 + 发丝分隔线；强调色只用于主操作、选中、焦点、今日线，不大面积铺色。
- **macOS 桌面惯例**：统一工具栏、侧栏导航、分组内嵌列表、圆角胶囊控件、SF 系统字体。
- **不做**：装饰性渐变、彩色光斑、内容层背景模糊（性能与可读性底线，见 `DESIGN-TOKENS.md` 规则 3）。

## 2. 窗口与工具栏

- 无边框窗口（`decorations:false`），自绘 `TitleBar.vue` 统一工具栏（高 46px）：
  - **左侧红绿灯**：关闭(红)/最小化(黄)/最大化(绿)，`#ff5f57 / #febc2e / #28c840`；hover 才显示符号（`getCurrentWindow()` 控制）。
  - **居中品牌**：`Todo不烦`，13px / 600 / `--label-2`。
  - **右侧动作**：命令面板、深浅主题切换。
  - 整条 `data-tauri-drag-region` 可拖拽，双击最大化/还原；按钮区加 `data-tauri-not-drag`。
- 视图标题（如「任务 · 104 项待办」）作为**内容级 viewhead**（`App.vue`），26px/700，位于工具栏下方、内容区顶部，不再单独占一行工具栏。

## 3. 导航

- 左侧 `NavRail`（图标栏）+ `AppSidebar`（清单/智能视图/标签）。
- 选中态：macOS 式圆角胶囊 + 强调色（`--selected` 软底 / 品牌文字），不再用整行高亮方块。
- 分组小标题（智能视图 / 清单 / 标签）：11px、字重 600、`--label-3`、字间距。

## 4. 列表（核心模式）

- **分组内嵌卡片**：`.rows` 是一张 `--panel` 圆角卡（`--r-card` 14px + 轻阴影），行之间用 `0.5px --separator` 发丝分隔，首尾无多余边框。
- 分区标题（`.g-hd`）：小字重标签 + 计数胶囊，置于每组卡片上方。
- 行内容：勾选圈（完成态 `--success` 实心）+ 优先级色条 + 标题 + 标签/子任务 chip + 右侧截止徽章；hover 仅换 `--fill-2` 底色，**不做位移**（防抖动）。
- 快速添加：顶部圆角输入条（`.add`），回车创建，支持中文自然语言。

## 5. 控件与表单

- 控件高 30–34px（≥ macOS 28px 命中区），圆角 `--r-ctrl` 10px。
- 输入/选择框统一浅描边（`--border`），聚焦用 `--brand-soft` 光环，不用粗蓝边。
- 危险操作用 `--danger-solid`（白字 ≥4.5:1）；主操作用 `--brand-solid`。
- 标签/阶段底色由用户配置，文字色经 `store.ts::readableOn(hex)` 按亮度自动在 `#ffffff`/`#1d1d1f` 间择优。

## 6. 颜色 / 字体 / 动效

- 全部走 CSS 变量令牌（见 `DESIGN-TOKENS.md`），禁止在组件里写裸色值（ECharts canvas 例外，取令牌同名值并注明）。
- 字体栈：`-apple-system, "SF Pro Text", "Segoe UI", system-ui, "Microsoft YaHei UI"`。
- 动效：`0.12–0.2s`，`cubic-bezier(.32,.72,0,1)`；`prefers-reduced-motion` 与 `html.smooth` 均须降级为无动画。

## 7. 可访问性底线（CI 门禁 `check_design_tokens.py` 30 项）

- 主文本 ≥7:1，正文/次级/辅助 ≥4.5:1，占位符/非文本图形 ≥3:1，实心按钮白字 ≥4.5:1。
- Apple 原色（`#007aff/#ff3b30/#ff9500`）在白底不足时用同色相达标深色替代（见令牌表）。

## 8. 各页面一致性

- 日历 / 甘特 / 流水线 / 统计 / 人员 / 提醒 / 设置 均复用上述令牌与卡片语言；新增视图请引用 `var(--token)` 并沿用「分组内嵌卡片 + 发丝分隔 + 圆角控件」范式，保持全局一致。
- **甘特**：左侧任务名列与时间轴统一 `--panel` 底色 + `0.5px --separator` 发丝分隔；行 hover 仅换 `--fill-2` 底色、不位移；条形圆角 8px、轻阴影、可抓握边缘把手。
- **标签**：每条任务的标签为彩色胶囊（非统一灰）。用户显式配色优先；未配色时按名称哈希稳定映射到 Apple 系统色板（`store.ts::TAG_PALETTE`），文字色经 `readableOn` 择优。
- **可编辑字段**：任务详情的「清单 / 负责人 / 优先级 / 起止 / 标签 / 备注」均用 shadcn 控件且**任何状态（含已完成）都可修改**；改所属清单走 `update_todo(list_id)`（Rust 侧校验目标清单存在）。

## 9. 完全遵守 Apple HIG（硬约束）

1. 一切颜色 / 字号 / 圆角 / 间距 / 动效必须来自 `style.css` 令牌，禁止组件内裸色值（ECharts canvas 例外，取同名令牌值并注明）。
2. 视觉以 macOS 桌面惯例为准：统一工具栏（红绿灯 + 居中标题 + 拖拽）、侧栏导航、分组内嵌列表、发丝分隔、圆角胶囊控件、SF 字体。
3. 可访问性优先：正文 ≥4.5:1、主文本 ≥7:1、命中区 ≥28px、`prefers-reduced-motion` 与流畅模式必须降级动画；由 `check_design_tokens.py` 门禁把关。
4. 克制用色：强调色只用于主操作 / 选中 / 焦点 / 今日线；内容层禁用背景模糊。
5. 新增或改动任一界面，先对照本规范与 `DESIGN-TOKENS.md`，不一致即视为缺陷。

## 10. 维护

- 改设计令牌 → 同步 `style.css`、`core/lib.rs::theme_consts`、`store.ts::priColor`、`DESIGN-TOKENS.md`，并跑 `check_design_tokens.py`。
- 发布说明由各版本 `RELEASE-NOTES.md` 段落自动注入 GitHub Release（见 `.github/workflows/release.yml` 的 Compose release notes 步骤）。
