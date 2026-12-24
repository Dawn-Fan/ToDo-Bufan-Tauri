# 迁移指南 · MIGRATION（Tauri 版）

> 「迁移」在本项目里有四种含义，做法与代价完全不同，动手前先分清目的。
> 数据结构与备份实现见 `core/src/model.rs`，决策见 [IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) §7.1、§7.2。

## 1. 先分清你要迁移什么

| 目的 | 要带什么 | 推荐做法 |
|---|---|---|
| A. 换一台 Windows 电脑继续使用 | `todos.json` + `files/`（及需要时 `backups/`） | 应用内「导出备份」→ 新机「从备份恢复」，见 §3 |
| B. 从 GPUI 原版 `ToDo-BuFan` 切换到本版 | 什么都不用搬 | 同一路径、同一 v11 格式，直接装新版打开，见 §2 |
| C. 把数据目录挪到别的盘 / 同步盘 | `todos.json` + `files/` + `location.json` | 用「导出备份 / 从备份恢复」或目录搬家指路牌，见 §4 |
| D. 换一台电脑继续开发构建 | 仓库 + 开发环境 | 按 §6 准备工具链，无需迁移旧版 SDK 手工步骤 |

## 2. 从 GPUI 原版切换到 Tauri 版（目的 B）

- 两版共用 `DATA_VERSION = 11` 与默认数据路径 `%APPDATA%\todo-bufan\todos.json`，附件同在 `files/`，**无需格式转换、无需导入向导**。
- 旧版已有的清单、任务、需求、6 个流水线阶段、交接日志、人员花名册与附件均可直接读取；低于 v11 的旧文件在 `AppData::normalize()` 中自动升级并补齐默认阶段。
- **注意**：不要同时运行 GPUI 原版与 Tauri 版并写同一份 `todos.json`——两版各自在内存中持有全量数据，交替写入会互相覆盖。切换前先退出旧版，确认新版本打开无误后再卸载旧版。
- 若此前在旧版自定义过数据目录（指路牌 `location.json`），Tauri 版沿用同一套指路牌机制，见 §4。

## 3. 换机使用应用（目的 A，标准路径）

1. **旧机导出**：打开「设置 → 数据与备份 → 导出备份」，选择一个目标文件夹。程序会把 `todos.json` 与 `files/` 成套复制到 `<目标文件夹>\todo-bufan-backup-<时间戳>\`，并写入 `README-restore.txt`。
2. **传过去**：复制整个 `todo-bufan-backup-<时间戳>` 文件夹到新机（U 盘、网盘、局域网均可；数据为本地明文 JSON，走不可信通道时请自行加密）。
3. **新机安装**：安装当前 NSIS 安装包 `Todo-BuFan_<版本>_x64-setup.exe`（未签名，首次运行按 SmartScreen 提示「更多信息 → 仍要运行」）。
4. **新机恢复**：「设置 → 数据与备份 → 从备份恢复」，指向备份文件夹。
   - 恢复前先 `inspect_backup` 验货：目录内必须有可解析的 `todos.json`，否则中止且不改动现状。
   - 验货通过后，先把现有 `todos.json` 改名为 `todos.before-import-<时间戳>.json` 保留，再复制备份内容；保留失败即中止恢复。
5. **核对**：确认任务数、清单数、流水线阶段、附件与人员台账都在；确认无误后可删除 `todos.before-import-*.json`。

## 4. 手动搬运与数据目录指路牌（目的 C）

默认数据目录 `%APPDATA%\todo-bufan\` 下的内容：

| 条目 | 作用 |
|---|---|
| `todos.json` | 主数据文件（v11 结构，含设置） |
| `files/` | 附件实体，按附件 ID 分目录 |
| `backups/todos-YYYYMMDD.json` | 每日启动滚动备份（默认保留 14 份，由 `backup_keep` 控制） |
| `location.json` | 指路牌：搬家后记录真实数据目录在哪 |

**搬家机制**：程序支持把数据目录挪到 `<用户选定的目录>\todo-bufan\`（`DATA_SUBDIR`），并在固定默认目录留一个几十字节的 `location.json` 指路牌；因为搬家是**复制**语义而非移动，默认目录里那份 `todos.json` 仍在，万一指路牌误删，程序会退回默认位置旧数据而非「什么都不见」，并提示重新指一次位置。

**手动搬运必须同时带齐 `todos.json` 与 `files/`**（`MIGRATE_ITEMS`）；只拷 JSON 会让附件全部失效。若使用 `--data=<绝对路径>` 指定数据文件，附件目录跟着数据文件所在目录走，保证「数据 + 附件」成套。

**安全网**：解析失败时原文件不会被覆盖，而是改名为 `todos.corrupt-<时间戳>.json` 隔离，可手工捞取；写入采用临时文件 + `sync_all` + `rename` 的原子写。

## 5. 三个真实风险（不要打包票）

1. **WebView2 与渲染差异**：新界面依赖 Windows WebView2 运行时与 GPU 合成；老机器或内网云桌面若无 WebView2 / GPU 直通，可能出现窗口异常或卡顿，可开启「流畅模式」关闭阴影与过渡动效降低开销。
2. **敏感字段明文**：人员花名册的身份证、桌面密码及自定义「敏感」列在本机 JSON 中仍为明文；界面脱敏与 CSV 生成层排除敏感列只能防误分享，防不了直接读取磁盘的人。请勿把未加密的 `todos.json` / 备份放在共享盘或公共设备上。
3. **恢复错文件夹**：`import_from` 会先保留现状再覆盖，但不能替你判断备份内容是否是你想要的；恢复前先看清备份来源，恢复后核对任务与附件数量。

## 6. 换机继续开发（目的 D）

与旧 GPUI 版不同，Tauri 版**不需要**手工装 Windows SDK 补齐 `fxc.exe`、也不需要着色器预编译；CI 在 `windows-latest` 上完成真机构建。

```bash
# 环境：Rust（MSVC toolchain）、Node.js 20+、Visual Studio Build Tools（C++ 桌面开发 + Windows SDK）、WebView2
git clone https://github.com/Dawn-Fan/ToDo-Bufan-Tauri.git
cd ToDo-Bufan-Tauri
npm ci
cargo test --manifest-path core/Cargo.toml
npm run build
npm run tauri dev        # 桌面开发
npm run tauri build      # 构建 NSIS 安装包
```

浏览器预览（`npm run dev`）走 `src/backend/mock.ts`，无需 Rust / WebView2；附件只记元数据、甘特为近似数据，真机能力需在 Tauri 环境验证（[IMPLEMENTATION-NOTES.md](IMPLEMENTATION-NOTES.md) §3.4、§6.2）。编码注意见 [RELEASE-PROCESS.md](RELEASE-PROCESS.md) 第四章。
