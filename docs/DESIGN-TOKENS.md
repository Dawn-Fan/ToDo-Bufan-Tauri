# 设计 Token 与视觉规范（Apple HIG · apple-design-skill 对齐）

> 唯一实现来源：`src/style.css` 的 `:root` 与 `html.dark`；Rust 侧对应常量见 `core/src/lib.rs::theme_consts`。
> 校验脚本：`python scripts/check_design_tokens.py`（30 项 WCAG 2.1 对比度检查，失败返回非零退出码）。
> 令牌值取自 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) 的 `references/tokens.md`（Apple 语义色，2026-12-22）。

## 1. 设计原则

- **Apple 语义色**：浅色分组背景 `#f2f2f7`（systemGroupedBackground）/ 白色内嵌面板 `#ffffff`；暗色 `#000` / `#1c1c1e`。文本对齐 label / secondaryLabel / tertiaryLabel。
- **克制强调**：品牌蓝用于主操作、选中、焦点、今日线；实心按钮用 `--brand-solid`（白字 ≥4.5:1），文字/边框用 `--brand`。
- **SF 尺度与系统字体栈**：`-apple-system, "SF Pro Text", "Segoe UI", system-ui, "Microsoft YaHei UI"`；字号 11/12/13/15/22。
- **可访问性硬标准**：正文 ≥4.5:1（主文本 ≥7:1），占位符 / 非文本图形 ≥3:1，实心按钮白字 ≥4.5:1。
- **性能收敛**：结构层与内容层均禁用 `backdrop-filter`；行/卡 hover 不做位移；`list-move` 关闭。

## 2. 核心 Token

| 分组 | Token | 浅色 | 暗色 | 用途 |
|---|---|---|---|---|
| 品牌 | `--brand` | `#0062ce` | `#3f9eff` | 文字 / 边框 / 选中态 / 焦点 |
| 品牌 | `--brand-solid` | `#0071ec` | `#0974df` | 承载白字的实心按钮、徽章、今日日期 |
| 品牌 | `--brand-hover` | `#0058b8` | `#2a80f0` | 主按钮悬停 |
| 品牌 | `--brand-soft` | `rgba(0,122,255,.12)` | `rgba(10,132,255,.20)` | 选中底色 / 焦点光环 |
| 文本 | `--text` | `#1d1d1f` | `#ffffff` | 主文本 |
| 文本 | `--text-2` | `#606266` | `#c7c7cc` | 次级文本 |
| 文本 | `--text-3` | `#6d6d72` | `#98989f` | 辅助文本 / 空状态 |
| 文本 | `--text-4` | `#8e8e93` | `#7c7c82` | 占位符 / 禁用图标（非正文） |
| 语义 | `--danger` / `--hi` | `#d70015` | `#ff6961` / `#ff453a` | 危险 / 高优先级 |
| 语义 | `--warn` | `#9a5b00` | `#ff9f0a` | 警告文字 / 中优先级文字 |
| 语义 | `--mid` | `#c97814` | `#ff9f0a` | 中优先级色条（非文字） |
| 语义 | `--info` / `--lo` | `#0062ce` | `#0a84ff` | 信息 / 低优先级 |
| 语义 | `--violet` | `#5856d6` | `#a48cf5` | 跟催 / 紫色语义 |
| 语义 | `--success` | `#1f7a3d` | `#30d158` | 完成 / 成功 |
| 语义 | `--none` | `#6d6d72` | `#98989f` | 无优先级 / 中性 |
| 表面 | `--bg` / `--panel` | `#f2f2f7` / `#ffffff` | `#000000` / `#1c1c1e` | 背景 / 面板 |
| 表面 | `--solid` / `--chip` / `--input` | `#e9e9ee` / `#ececf0` / `#f7f7fa` | `#2c2c2e` / `#2c2c2e` / `#1c1c1e` | 吸顶列 / 标签 / 输入框 |
| 边框 | `--border` / `--border-strong` / `--sep` | `#e3e3e8` / `#c6c6cb` / `#ececf0` | `#38383a` / `#48484a` / `#2c2c2e` | 描边 / 分隔线 |
| 圆角 | `--r-card` / `--r-ctrl` / `--r-row` | `14px` / `10px` / `8px` | 同左 | Apple 圆角 |
| 字号 | `--fs-xs` ~ `--fs-lg` | `11 / 12 / 13 / 15 / 22px` | 同左 | 字号尺度 |
| 动效 | `--dur-fast` / `--dur-base` / `--ease-out` | `0.12s` / `0.2s` / `cubic-bezier(.32,.72,0,1)` | 同左 | 动效 token |
| 行高 | `--row-h` | `36px` | 同左 | 紧凑密度 |

## 3. 对比度基线（由脚本实算，浅色 / #ffffff，暗色 / #1d2130）

| 场景 | 浅色 | 暗色 | 阈值 |
|---|---|---|---|
| 主文本 / 面板 | `#1d1d1f` 16.83 | `#ffffff` ≥7 | ≥7.0 |
| 次级文本 | `#606266` 6.11 | `#c7c7cc` | ≥4.5 |
| 辅助文本 | `#6d6d72` 5.15 | `#98989f` 5.58 | ≥4.5 |
| 占位符 | `#8e8e93` 3.26 | `#7c7c82` 3.86 | ≥3.0 |
| 品牌文字 | `#0062ce` 5.77 | `#3f9eff` 5.75 | ≥4.5 |
| 实心按钮白字 | `#0071ec` 4.59 | `#0974df` 4.59 | ≥4.5 |
| 危险 / 成功 / 警告 / 信息文字 | 5.38 / 5.37 / 5.43 / 5.77 | 达标 | ≥4.5 |
| 跟催紫 `--violet` | `#5856d6` 5.65 | `#a48cf5` 5.83 | ≥4.5 |

> 注：Apple 原色 `#007aff`/`#ff3b30`/`#ff9500` 在白底对比不足 4.5:1，故文本/图标态改用同色相的达标深色（`#0062ce`/`#d70015`/`#c97814`），实心按钮底用 `--*-solid` 变体保证白字达标。

## 4. 修改规则

1. **唯一来源**：新增视图引用 `var(--token)`，不写裸色值；确需裸色值（ECharts canvas 不解析 CSS 变量）时，取本文件对应色值并注明。
2. **区分 `--brand` 与 `--brand-solid`**：`var(--brand)` 是蓝文字色，不能直接作为白字背景；承载白字一律用 `var(--brand-solid)`。用户可配色的标签 / 阶段 / 优先级底色不写死白字，统一走 `src/store.ts::readableOn(hex)` 按相对亮度在 `#ffffff` 与 `#1d1d1f` 间自动择优；状态类软底徽章用 `--*-soft` 底 + 对应语义文字色。
3. **不要恢复背景模糊**：`.main`、`.main *`、`.btn`、`.chip`、`.search`、`.nav` 的 `backdrop-filter: none !important` 是性能收敛底线；`.aura-bg` 已隐藏，不要再启用光斑。
4. **流畅模式**：`html.smooth` 关闭阴影与全部过渡 / 动画，`SettingsView` 文案与之保持一致。
5. **滚动条三档**：`scrollbar_mode` 0 滚动时 / 1 悬停 6px / 2 常驻 10px（默认 2），实现见 `App.vue` 与 `style.css`。
6. **Rust 侧同步**：改品牌色 / 优先级色时同步 `core/src/lib.rs::theme_consts` 与 `src/store.ts::priColor`，避免新建清单、图表与 Web UI 色值漂移。
7. **提交前校验**：运行 `python scripts/check_design_tokens.py`、`npm run build`、`npm run type-check`。
