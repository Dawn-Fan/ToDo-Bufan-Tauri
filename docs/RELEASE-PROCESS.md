# 发布流程与规范 · RELEASE-PROCESS（Tauri 版）

> 目标：把 `vX.Y.Z` 发布做成可重复、少踩坑的流程。
> 构建侧由 [.github/workflows/release.yml](../.github/workflows/release.yml) 定义，本地编码与坑位见 [IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) 第五章，历史版本内容见 [RELEASE-NOTES.md](RELEASE-NOTES.md)。

## 1. 版本号与命名规范（必须一致）

| 位置 | 形式 | 当前值 |
|---|---|---|
| `package.json` `version` | `X.Y.Z`（无 `v`） | `0.7.5` |
| `src-tauri/tauri.conf.json` `version` | `X.Y.Z`（无 `v`） | `0.7.5` |
| `src-tauri/Cargo.toml` `[package].version` | `X.Y.Z`（无 `v`） | `0.7.5` |
| git tag | `vX.Y.Z`（有 `v`） | `v0.7.5` |
| Release 标题 | `Todo不烦 (Tauri) vX.Y.Z` | `Todo不烦 (Tauri) v0.7.5` |
| 安装包附件 | `Todo-BuFan_<版本>_x64-setup.exe` | `Todo-BuFan_0.7.5_x64-setup.exe` |

遵循 Semantic Versioning。改版本号时三处 + `npm install --package-lock-only --offline` 同步锁文件；`tauri.conf.json` 的 `productName` 固定为纯 ASCII `Todo-BuFan`，窗口标题保留「Todo不烦」（§5.6）。

## 2. 发布正文规范

- 正文以实际构建产物与功能为准，引用 [README](../README.md) 与 [发布记](RELEASE-NOTES.md)，采用「新增 / 变更 / 修复」分类并写明版本号。
- **禁止沿用失真表述**：不写 `.msi`（WiX 无法编码中文产品名，只出 NSIS，§5.2）、不写「重复任务」（未实现）、不写「每日摘要通知后台定时推送」（通知只在启动每日首次与提醒页手动触发，§8.1）。
- 写明安装包**未做代码签名**，首次运行可能出现 Windows SmartScreen 提示，需「更多信息 → 仍要运行」。
- 写明数据兼容：与 GPUI 原版共用 `DATA_VERSION = 11` 与 `%APPDATA%\todo-bufan\todos.json`，无需迁移。
- `.github/workflows/release.yml` 的 `releaseBody` 模板须与当前实现同步；发版后若修订正文，**只改正文，不改已有 tag、附件与 draft/prerelease 状态**，也不改其他历史 Release 的事实内容。

## 3. 标准发布路径（首选，不绕开）

1. 完成版本号三处同步、[RELEASE-NOTES.md](RELEASE-NOTES.md) 补写本节、README 最新版本与下载文件名更新。
2. 按 [TEST-CASES.md](TEST-CASES.md) 跑完门禁：`cargo test --manifest-path core/Cargo.toml`、`npm run type-check`、`npm run build`、`#autotest` 62 项与手动用例。
3. 提交并推送到 `main`，确认 CI 通过（`core-tests` + `frontend`）。
4. 打 tag 并推送：
   ```bash
   git tag -a v0.7.5 -m "Todo不烦 (Tauri) v0.7.5"
   git push origin v0.7.5
   ```
5. `v*` tag 触发 `Release` 工作流：`windows-latest` 上 `npm ci` → `npx @tauri-apps/cli icon src-tauri/app-icon.png` → `tauri-apps/tauri-action@v0` 执行 `npm run tauri build -- --target x86_64-pc-windows-msvc`，创建正式 Release 并上传 NSIS 安装包。
6. 工作流已声明 `permissions: contents: write`；缺失会导致 `Resource not accessible by integration`（应用其实已构建，只差上传权限，§5.3）。
7. `workflow_dispatch` 手动触发只做构建，不指定 `tagName` / `releaseName`，不会误发正式 Release。

## 4. 编码坑（最容易把发布搞坏）

- **文本文件一律 UTF-8 无 BOM**：PowerShell 5.1 的 `Set-Content -Encoding utf8` 会加 BOM，导致 `package.json` 解析报 `unexpected token '?'`（§5.1）。
  ```powershell
  [System.IO.File]::WriteAllText($p, $s, (New-Object System.Text.UTF8Encoding($false)))
  ```
- **不要用 `Get-Content -Raw` 读写含中文的文本**：PS 5.1 默认按系统 ANSI 码页解码，会把 UTF-8 中文双重编码损坏。v0.6.3 曾因此把 `tauri.conf.json` 的中文 `productName` 写坏，导致 NSIS 产物文件名非法、GitHub `Error saving asset`（§5.6）。
- 同一原因，`src-tauri/Cargo.toml` 的 `description` 曾出现双重编码乱码，修复时须以 UTF-8 无 BOM 写回并核对 `tomllib` 可解析。

## 5. 打包与分发坑

| 现象 | 原因与处理 |
|---|---|
| WiX / `.msi` 报编码错误 | 中文产品名在代码页 1252 下无法编码，故 `bundle.targets` 只留 `nsis`（§5.2） |
| `Error saving asset` | 产物文件名含非法字节，核对 `productName` 为纯 ASCII 与编码无 BOM |
| 上传报 `Resource not accessible by integration` | `release.yml` 缺 `permissions: contents: write`（§5.3） |
| SmartScreen「已保护你的电脑」 | 安装包未做代码签名，属预期；文档需告知用户「更多信息 → 仍要运行」 |
| 沙箱无法本地构建 Tauri 外壳 | 离线缺 crate 缓存 / WebView2 / Windows SDK；靠 CI `windows-latest` 兜底（§5.5） |

如遇 `github.com:443` 偶发不通但 `api.github.com` 可达，可用 GitHub Data API 提交（`POST /git/trees` → `POST /git/commits` → `PATCH /git/refs/heads/main`），但会造成远程 SHA 与本地不同，恢复连通后需 `git fetch && git reset --hard origin/main` 对齐（§5.7）。**优先使用标准 `git push`。**

## 6. 发布一页清单

- [ ] 版本号三处一致，锁文件同步，tag 未重复
- [ ] `RELEASE-NOTES.md` 已补写本节，`README.md` 最新版本与下载文件名已更新
- [ ] `release.yml` 的 `releaseBody` 模板与当前实现一致
- [ ] 核心单测、前端构建、`#autotest` 与手动用例全通过
- [ ] `main` 上 CI 全绿
- [ ] 所有修改文件 UTF-8 无 BOM（CSV 例外）
- [ ] tag `vX.Y.Z` 已推送，Release 工作流成功且附件名正确
- [ ] 检查 Release 正文无失真描述；如需修正仅更新正文

## 7. 历史 Release 维护原则

- 修订已发布 Release 时，**仅更新正文**（如修正失真文案、补齐变更说明），保留 tag、附件、发布时间与 draft/prerelease 状态。
- 不修改其他历史 Release 的记录；历史版本做过什么以当时的提交与 tag 为准，不事后美化或抹除。
