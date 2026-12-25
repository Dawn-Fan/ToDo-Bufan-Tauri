# 贡献指南 · CONTRIBUTING（Tauri 版）

对齐原 GPUI 仓库 `CONTRIBUTING.md`：提交信息使用 **Conventional Commits**，交互改动交付前必须真实界面验收。

## 提交信息格式

```text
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

1. **字段以核心为准**：任何 JSON 落盘结构（`Attachment / HandEvent / Settings / ...`）以 `core/src` 的 Rust 结构体为唯一真源；前端 `types.ts` 只是投影，禁止臆造别名（见 [IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) §3.3）。
2. **状态可推导就别存字段**：交接态等由事件日志推导，杜绝「两套定义对不上」（§4.1）。
3. **写文本文件用 UTF-8 无 BOM**：PowerShell 禁用 `Set-Content -Encoding utf8`，用
   `[System.IO.File]::WriteAllText($p,$s,(New-Object System.Text.UTF8Encoding($false)))`（§5.1）。
4. **新命令四处同步**：`commands.rs` → `main.rs::generate_handler!` → `backend/index.ts` + `mock.ts` → `store.ts`（并补 `autotest.ts`），缺一即回归（§8.4）。
5. **文档与实现一致**：功能清单、产物名称、版本与通知行为以实际代码与配置为准；版本变更时同步更新 `README.md`、`docs/RELEASE-NOTES.md`、`.github/workflows/release.yml` 的发布说明模板与对应 Release 正文。

## 验证链（交付前按序跑）

1. `npm run type-check` 与 `npm run build` 必须成功（均为 CI 硬门禁，见 §5.4）。
2. `npm run type-check`：尽量归零，第三方泛型噪音可留。
3. 无头自测：预览页 `#autotest` 跑满（当前 62 项断言，结果写入 `#autotest-result` / `window.__AT`）。
4. **真实界面模拟点击验收**（原第 37 条）：关键交互（拖拽换列、附件导入、交接流转、深浅切换、各视图挂载）用运行时 DOM + 计算样式探针确认可观察行为，而非只看数据断言。
5. Rust 侧：本地至少 `cargo check --manifest-path core/Cargo.toml` 通过；`cargo test --manifest-path core/Cargo.toml` 全绿；`src-tauri` 由 CI 真机构建兜底。
6. 视觉 token 改动：`python scripts/check_design_tokens.py` 必须 30 项全过，并同步 [DESIGN-TOKENS.md](DESIGN-TOKENS.md) 与 `core/src/lib.rs::theme_consts`（§1.6）。

## CI / Release

- `main` 推送与 PR 触发 **CI**：`core` 单测（ubuntu）+ 前端构建（ubuntu）。
- `vX.Y.Z` tag 触发 **Release**：`windows-latest` 执行 `tauri build`，仅生成并上传 Windows x64 NSIS 安装包 `Todo-BuFan_<版本>_x64-setup.exe`（不提供 `.msi`）。
- 版本号需同时改 `package.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml`，并 `npm install --package-lock-only --offline` 同步锁文件；修改 Release 正文时不要改已有 tag 与附件。
