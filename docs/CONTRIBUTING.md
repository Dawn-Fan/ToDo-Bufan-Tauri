# 贡献指南 · CONTRIBUTING（Tauri 版）

对齐原 GPUI 仓库 `CONTRIBUTING.md`：提交信息用 **Conventional Commits**，交互改动交付前必须真实界面验收。

## 提交信息格式
```
<type>(<scope>): <subject>

<body>

<footer>
```
- **type**：`feat` 新功能 / `fix` 修复 / `docs` 文档 / `style` 格式 / `refactor` 重构 /
  `perf` 性能 / `test` 测试 / `build` 构建 / `ci` CI / `chore` 杂项 / `revert` 回滚。
- **scope**：`ui` `store` `attachment` `hand` `core` `tauri` `bundle` `ci` `docs` …
- **subject**：≤72 字符，命令式，不以句号结尾。

示例：`feat(attachment): 补齐附件完整命令链，复用 core::files 落盘`

## 变更铁律
1. **字段以核心为准**：任何 JSON 落盘结构（`Attachment/HandEvent/Settings/...`）以 `core/src` 的 Rust
   结构体为唯一真源；前端 `types.ts` 只是投影，禁止臆造别名（见 IMPLEMENTATION-NOTES §3.3）。
2. **状态可推导就别存字段**：交接态等由事件日志推导，杜绝「两套定义对不上」（§4.1）。
3. **写文本文件用 UTF-8 无 BOM**：PowerShell 禁用 `Set-Content -Encoding utf8`，用
   `[System.IO.File]::WriteAllText($p,$s,(New-Object System.Text.UTF8Encoding($false)))`（§5.1）。
4. **新命令三处同步**：`commands.rs` → `backend/index.ts`+`mock.ts` → `store.ts` actions，缺一即回归。

## 验证链（交付前按序跑）
1. `npm run build` 必须成功（硬门禁；`type-check` 为 advisory，见 §5.4）。
2. `npm run type-check`：尽量归零，第三方泛型噪音可留。
3. 无头自测：预览页 `#autotest` 跑满（当前 27/27）。
4. **真实界面模拟点击验收**（原 §37）：关键交互（拖拽换列、附件导入、交接流转、深浅切换、
   各视图挂载）用运行时 DOM + 计算样式探针确认可观察行为，而非只看数据断言。
5. Rust 侧：本地至少 `cargo check --manifest-path core/Cargo.toml` 通过；`src-tauri` 由 CI 真机构建兜底。

## CI / Release
- `main` 推送触发 **CI**：core 单测（ubuntu）+ 前端 build。
- `vX.Y.Z` tag 触发 **Release**：windows-latest `tauri build` → NSIS 安装包上传 Release。
- 版本号需同时改 `package.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml`，并 `npm install --package-lock-only --offline` 同步锁。