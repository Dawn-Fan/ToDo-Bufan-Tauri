# ToDo-BuFan（Tauri + Vue 重构）

`Todo不烦` 桌面待办的 **Rust + Tauri 2 + Vue 3 + TypeScript + Vite** 重构工作区。原 GPUI 版见 [Dawn-Fan/ToDo-Bufan](https://github.com/Dawn-Fan/ToDo-Bufan)。

## 技术栈关系

- **Tauri 2**：应用框架，把下面的 Rust 后端 + 系统 WebView 前端打包成桌面 app。
- **Rust 后端**：`src-tauri/`，用 `#[tauri::command]` 把能力暴露给前端；业务逻辑**复用 `core/`（todo-core）**。
- **Vue 3 + TypeScript 前端**：`src/`，运行在 WebView 里，用 **Vite** 构建；通过 `invoke` 调后端命令。
- **数据**：沿用原 `AppData` JSON（当前 **v11**），路径不变、零迁移。

## 目录

```
core/                     todo-core：UI 无关核心库（已验证 235 单测全绿）
src-tauri/                Tauri 后端（Rust）
  src/main.rs             入口：载入数据 + 注册命令
  src/commands.rs         命令层（get_data/add_todo/toggle/delete/create_requirement/move_requirement_stage）
  tauri.conf.json         Tauri v2 配置
  capabilities/default.json  前端 IPC 权限
src/                      Vue 3 + TS 前端
  App.vue                 顶部 Tab（看板 / 任务）
  components/PipelineBoard.vue  流水线看板（列=阶段，卡片=需求，HTML5 拖拽 + ◀▶）
  components/TaskList.vue       任务列表
  tauri-api.ts            invoke 封装
  types.ts                与核心 JSON 对齐的 TS 类型
package.json / vite.config.ts / tsconfig*.json / index.html
```

## 已验证 / 待本机验证

- ✅ **todo-core**：独立 crate 编译 + **235 单测全绿**（无 GPUI 依赖）。
- ⚠️ **src-tauri / src**：按 Tauri v2 规范手写，**尚未在本环境编译**（这台沙箱无 MSVC 工具链），需在你的机器上首次 `npm install && npm run tauri dev` 跑通验证。若有小报错，多为版本/图标问题，按下方步骤处理。

## 本机首次运行（Windows）

前置：
1. **VS Build Tools**（勾选“使用 C++ 的桌面开发”，含 MSVC 链接器 + Windows SDK）。
2. **Rust**：`rustup default stable-msvc`（注意是 **msvc**，不是 gnu）。
3. **Node 18+**。

步骤：
```bash
npm install

# 生成应用图标（把一张正方形 png 放仓库根，改名 app-icon.png；只需一次）
# 若跳过，tauri dev 一般可跑；tauri build 需要图标
npx @tauri-apps/cli icon ./app-icon.png

npm run tauri dev      # 开发（热更新）
npm run tauri build    # 打包安装包
```

## MVP 范围（当前）

后端命令：取数、加/勾/删任务、建需求、改需求阶段（带 stage_log 流转记录 + 自动落盘）。
前端：看板（拖拽 / ◀▶ 改阶段）、任务列表、新建需求/任务。数据每次操作即写回 JSON。

后续阶段（按原 GPUI 版对齐）：开发任务就地编辑、需求详情、清单/人员过滤、gantt/stats（拆纯计算并入 core）、设置与主题、系统托盘/通知/单实例等插件。

## 许可证

GPL-3.0（与原仓库一致）。

## v0.3.0 · 功能对齐 GPUI 版
- 核心 `todo-core` 复用同一份 v11 数据：新增并入 `nl_time`（自然语言时间）与 `gantt`（排程/布局/拖拽换算）两个纯计算模块，`cargo test` 341 全绿。
- 前端（Vue 3 + TypeScript + Vite）：Naive UI + vue-draggable-plus + ECharts。导航含 任务 / 日历 / 甘特 / 流水线看板 / 统计 / 人员 / 设置。
- 任务详情抽屉：标题、负责人、优先级、起止日期、标签（NDynamicTags）、子任务、依赖（前置任务）、备注、软删/恢复。
- 清单增删改、回收站清空、深浅主题（跟随 `settings.dark`）、Ctrl+K 命令面板。
- 系统集成（Tauri 插件）：单实例、开机自启、全局快捷键、系统通知、附件打开/选择对话框、系统托盘 + 关闭到任务栏。
- API 双通道：真机走 `invoke`，浏览器/预览走 mock（同一套命令语义），无头自检 20/20 通过（见 `src/autotest.ts`，URL 加 `#autotest`）。

## 开发与验证
- 本机预览（无需 Rust/Tauri）：`npm install && npm run dev`，浏览器打开即跑 mock。
- 真机构建安装包：见 `.github/workflows/release.yml`（tag `v*` 触发 windows-latest 自动 `tauri build` 并发 Release）。本机亦可 `npx tauri icon src-tauri/app-icon.png && npm run tauri build`。

## v0.4.0 · AURA 视觉重构 + 交互补齐

- **全面美化**：落地原始 GPUI 版 AURA 设计语言（品牌蓝 #1E7BFF、圆角尺度、柔影），
  并在 Web/Tauri 端实现 GPUI 无法做到的**真·毛玻璃**（`backdrop-filter` 背景模糊 + 彩色光晕层）
  与**流畅拖拽动画**。
- **设计系统**：`style.css` 重写为完整 token 体系（浅/深两套），统一 `.glass/.btn/.chip/.seg/.field`
  等组件类；`NConfigProvider` 联动 Naive UI 主题。
- **功能补齐（对齐 GPUI）**：
  - 侧栏**智能视图**：全部 / 今天 / 计划 / 已逾期 / 已完成 / 收集箱 / 回收站（带实时计数）。
  - **清单管理**：新建 / 改名 / 删除，进行中计数。
  - 任务视图：搜索、排序（智能/优先级/截止/最新）、分组（优先级/清单）、显示已完成切换、
    **右键上下文菜单**、相对逾期（今天/N 天后/逾期 N 天）、错峰入场动画。
  - 详情抽屉：优先级分段切换、子任务进度环、依赖列表、附件区、交接留痕、快速完成。
  - 流水线：修复看板卡片渲染（vue-draggable-plus 默认插槽用法），玻璃列 + 拖拽 ghost/chosen 反馈。
  - 需求抽屉：阶段流转条 + 留痕时间线 + 开发进度环。
  - 日历：自绘月历（月导航 / 今日高亮 / 每日事件条 / +N）。
  - 甘特：固定任务名列 + 今日线 + 周末底纹 + 优先级色条。
  - 统计：渐变统计卡 + 主题联动的 ECharts（环形/柱状/面积趋势）。
  - 人员：完成率环 + 负载条 + 逾期数，点击按负责人筛选。
  - 设置：AURA 分组卡片，覆盖全部设置项（外观/视图提醒/显示密度/数据与系统）。
  - 命令面板：分类 + 方向键导航。
## 开发文档
- `docs/IMPLEMENTATION-NOTES.md` 移植实现记（决策 / 坑 / 漂移，对齐原 GPUI 仓库规范）
- `docs/RELEASE-NOTES.md` 发布记
- `docs/CONTRIBUTING.md` 提交规范与验证链