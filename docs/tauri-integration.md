# Tauri 桌面端集成说明

本文档描述如何在不改动 React 视图的前提下，把当前 Next.js Web 工作台迁到 Tauri 桌面壳里。

核心思路：视图与 hooks 只依赖 `src/lib/data-adapter.ts` 里的 `DataAdapter` 接口。Web 端使用 `httpAdapter`（`fetch("/api/...")`），桌面端检测到 Tauri 注入的 `invoke` 后自动切换到 `createTauriAdapter()`（`src/lib/tauri-adapter.ts`）。**组件代码一行都不用改。**

---

## 1. 适配层结构

```text
React 视图 / hooks
        │  只认识 DataAdapter 接口
        ▼
src/lib/data-adapter.ts
   ├── httpAdapter        → fetch("/api/...")        Web / next dev / next start
   └── getDataAdapter()
         └── 检测 window.__TAURI_INTERNALS__.invoke
               └── createTauriAdapter(invoke)        Tauri WebView
                     └── src/lib/tauri-adapter.ts
```

判定逻辑在 `getDataAdapter()`：运行时惰性探测一次并缓存。

- Web：没有 `__TAURI_INTERNALS__`，使用 HTTP。
- Tauri：WebView 注入了 `invoke`，所有数据访问走 Rust Command。

因此两种运行方式可以共用同一份前端产物；桌面端打包时只需要保证 Command 名称与参数和下面的约定一致。

---

## 2. Rust Command 契约

`tauri-adapter.ts` 已经把下表映射好了。参数名（camelCase）与 `invoke` 的 `args` 一致，Rust 侧用 `#[serde(rename_all = "camelCase")]` 接收结构体。

| 前端方法 | Tauri Command | 参数 | 返回 |
| --- | --- | --- | --- |
| `bookmarks.list()` | `list_bookmarks` | — | `Bookmark[]` |
| `bookmarks.create(input)` | `create_bookmark` | `{ input }` | `Bookmark` |
| `bookmarks.click(id)` | `click_bookmark` | `{ id }` | `Bookmark` |
| `bookmarks.remove(id)` | `delete_bookmark` | `{ id }` | `null` |
| `tasks.list()` | `list_tasks` | — | `Task[]` |
| `tasks.create(input)` | `create_task` | `{ input }` | `Task` |
| `tasks.update(input)` | `update_task` | `{ input }` | `Task` |
| `tasks.remove(id)` | `delete_task` | `{ id }` | `null` |
| `notes.list()` | `list_notes` | — | `Note[]` |
| `notes.create(input)` | `create_note` | `{ input }` | `Note` |
| `notes.update(input)` | `update_note` | `{ input }` | `Note` |
| `notes.remove(id)` | `delete_note` | `{ id }` | `null` |
| `projects.list()` | `list_projects` | — | `Project[]` |
| `projects.create(input)` | `create_project` | `{ input }` | `Project` |
| `projects.update(input)` | `update_project` | `{ input }`（status / next_step / kind 等白名单字段） | `Project` |
| `projects.touch(id)` | `touch_project` | `{ id }` | `null` |
| `projects.remove(id)` | `delete_project` | `{ id }` | `null` |
| `projects.git(id?)` | `project_git` | `{ id: number \| null }` | `ProjectGitStatus[]` |
| `projects.progress(id?)` | `project_progress` | `{ id: number \| null }` | `ProjectProgress[]` |
| `projects.context(id)` | `project_context` | `{ id }` | `ProjectContextPayload` |
| `projects.scripts(id?)` | `project_scripts` | `{ id: number \| null }` | `ProjectScriptsPayload[]` |
| `projects.runScript(id, script)` | `run_project_script` | `{ id, script }` | `null` |
| `prompts.list()` | `list_prompts` | — | `AIPrompt[]` |
| `prompts.create(input)` | `create_prompt` | `{ input }` | `AIPrompt` |
| `prompts.remove(id)` | `delete_prompt` | `{ id }` | `null` |
| `system.stats()` | `system_stats` | — | `SystemStats` |
| `system.open(targetPath, app)` | `open_path` | `{ targetPath, app }` | `null` |
| `system.ports()` | `list_ports` | — | `ListeningPort[]` |
| `system.killPort(pid)` | `kill_port` | `{ pid }` | `null` |
| `system.agents()` | `scan_agents` | — | `AgentCliStatus[]` |
| `search(q)` | `search` | `{ q }` | `{ notes, bookmarks }` |
| `settings.getAll()` | `get_settings` | — | `Record<string, string>` |
| `settings.set(key, value)` | `set_setting` | `{ key, value }` | `null` |
| `data.exportJson()` | `export_data` | — | `ExportPayload` |
| `data.exportMarkdown()` | `export_markdown` | — | `string` |
| `data.saveExport(format)` | `save_export` | `{ format: "json" \| "markdown" }` | `boolean`（`false` = 用户取消保存） |
| `data.importData(mode, data)` | `import_data` | `{ mode, data }` | `ImportResult` |
| `data.syncBackup(repoPath)` | `sync_backup` | `{ repoPath }` | `BackupSyncResult` |
| `focus.record(taskId, seconds)` | `record_focus` | `{ taskId: number \| null, seconds }` | `null` |
| `focus.stats(days?)` | `focus_stats` | `{ days }` | `FocusDay[]` |
| `inbox.list()` | `list_inbox` | — | `InboxItem[]` |
| `inbox.create(content)` | `create_inbox` | `{ content }` | `InboxItem` |
| `inbox.remove(id)` | `delete_inbox` | `{ id }` | `null` |
| `inbox.convert(id, target)` | `convert_inbox` | `{ id, target: "bookmark" \| "note" \| "task" }` | `{ target, id, title }` |
| `ai.config()` | `get_ai_config` | — | `AIConfigView`（Key 只以 `hasKey` 布尔值返回） |
| `ai.saveConfig(input)` | `save_ai_config` | `{ input }` | `AIConfigView` |
| `ai.breakdown(text)` | `ai_breakdown` | `{ input }` | `{ tasks: AIBreakdownItem[] }` |
| `ai.note(action, content, language?)` | `ai_note` | `{ noteAction, content, language }` | `{ text }` |
| `ai.commitMessage(projectId)` | `ai_commit_message` | `{ projectId }` | `{ text }` |
| `feeds.get()` | `get_feeds` | — | `FeedSnapshot` |
| `feeds.save(sources)` | `save_feeds` | `{ sources }` | `FeedSnapshot` |
| `automations.list()` | `list_automations` | — | `Automation[]`（含探针健康状态） |
| `automations.create(input)` | `create_automation` | `{ input }` | `Automation` |
| `automations.update(input)` | `update_automation` | `{ input }` | `Automation` |
| `automations.remove(id)` | `delete_automation` | `{ id }` | `null` |
| `goals.list()` | `list_goals` | — | `Goal[]` |
| `goals.create(input)` | `create_goal` | `{ input }` | `Goal` |
| `goals.update(input)` | `update_goal` | `{ input }` | `Goal` |
| `goals.remove(id)` | `delete_goal` | `{ id }` | `null` |
| `research.list()` | `list_research` | — | `ResearchItem[]` |
| `research.create(input)` | `create_research` | `{ input }` | `ResearchItem` |
| `research.update(input)` | `update_research` | `{ input }` | `ResearchItem` |
| `research.remove(id)` | `delete_research` | `{ id }` | `null` |
| `resources.list()` | `list_resources` | — | `Resource[]` |
| `resources.create(input)` | `create_resource` | `{ input }` | `Resource` |
| `resources.update(input)` | `update_resource` | `{ input }` | `Resource` |
| `resources.remove(id)` | `delete_resource` | `{ id }` | `null` |
| `multica.tasks()` | `list_multica_tasks` | — | `MulticaTasksResult`（只读调用 `multica issue list --output json`） |

> `bootstrap()` 没有单独的 Command：Web 端并行请求 9 个 list 接口，Tauri 端即并行调用 `list_bookmarks`、`list_tasks`、`list_notes`、`list_projects`、`list_prompts`、`list_automations`、`list_goals`、`list_research`、`list_resources` 后按领域聚合。

### 自动化探针与零密钥

- `automations.probe` 三种形态：`heartbeat_file` 读取 `~/.workbench/heartbeats/<target>.json`（`lastRunAt` / `summary` 等字段）、`dir_mtime` 取目录内最新文件、`port` 复用端口雷达结果。探针只读，不执行目标脚本。
- 健康判定是纯函数：暂停 → `paused`；按需 → `on_demand`；从未观测 → `gray`；≤1.5x 节律绿、>1.5x 黄、>3x 红。
- 资源只保存 `credential_location`（例如 1Password 条目名），**不得**保存、展示或导出密钥原文；表单会拒绝 `sk-` / `ghp_` / `AKIA` / 私钥头等疑似 token，导出与导入脚本同样会拦截。复制按钮只复制 `open_url`。
- Multica 视图只读：Rust 侧同样用固定参数 `Command::new(multica).args(["issue", "list", "--output", "json"])`，不解析写操作。

错误处理：Command 返回 `Result<T, String>`，`invoke` 会 reject；`createTauriAdapter` 把 reject 收敛成 `Error(message)`，hooks 里已有的 `errorMessage(error, fallback)` 会直接展示该文案，行为与 Web 端读取 `ApiResponse.error` 一致。

---

## 3. 现有 Node 模块的替代关系

| Web 端实现 | 桌面端实现建议 |
| --- | --- |
| `src/lib/db.ts`（better-sqlite3） | `rusqlite` + `r2d2` 连接池；建表 / 迁移逻辑照搬，`data/workbench.sqlite` 路径改到 `app_data_dir()` |
| `src/lib/git.ts`（`execFile`） | `std::process::Command::new("git")`，保持数组传参、超时与输出长度上限 |
| `src/app/api/system/stats`（Node `os`） | `sysinfo` crate（CPU、内存、hostname、uptime） |
| `src/app/api/system/open`（`open -a`） | `Command::new("open").args(["-a", app, path])`；继续校验 app 白名单与路径存在性 |
| `src/lib/ports.ts`（`lsof`） | 解析 `lsof -nP -iTCP -sTCP:LISTEN -F pcn`；kill 前校验 PID 仍在监听且不是本进程 |
| `src/lib/project-scripts.ts` | 读取 `package.json` / `Makefile` / `Cargo.toml`；启动时用 `Command` 打开 Terminal，脚本名必须来自解析结果 |
| `src/lib/agent-cli.ts`（`which` / `--version`） | 用 `which` + `--version` 探测，配置项只做文件存在性判断，不读取内容 |
| `src/lib/focus-heatmap.ts` + `focus_sessions` 表 | 同一个 SQLite 文件；`record_focus` 单事务写入会话并累加 `tasks.focus_seconds`，`focus_stats` 按本地日期聚合 |
| `src/lib/inbox.ts` + `inbox_items` 表 | 同一套建表与转换逻辑；转换需先创建目标实体再删除收件箱条目，失败时保留原条目 |
| `src/lib/ai.ts`（`fetch` 各厂商接口） | `reqwest`；OpenAI / Ollama 走 `/chat/completions`，Anthropic 走 `/v1/messages`；Key 存入 settings，读取接口只返回 `hasKey` |
| `src/lib/feeds.ts`（RSS / GitHub releases） | `reqwest` 抓取并复用同一套正则解析；单源失败只记录错误，10 分钟内可缓存 |
| `src/lib/backup-sync.ts` | `git add/commit/push` 仅针对 `workbench-backup.json`，不得带入仓库其它改动 |
| `src/lib/automations.ts`（心跳 / 目录 / 端口探针） | `std::fs` 读心跳 JSON 与目录 mtime；端口复用 `list_ports`；不执行自动化脚本 |
| `src/lib/recent-files.ts` | `std::fs::read_dir` 递归（限制深度与文件数），跳过 `.git` / `node_modules` / `.next` |
| `src/lib/multica.ts`（`execFile`） | `Command::new(multica)` 固定参数、8 秒超时、输出上限；失败返回 `available: false` 而不是阻塞界面 |
| `src/lib/content-calendar.ts` | 纯前端归类，Rust 侧无需实现 |
| `scripts/import-real-data.mjs` | 桌面端可用 Rust 导入命令替代；仍需自动备份、单事务与密钥拦截 |
| `src/app/api/search`（FTS5 trigram） | 同一个 SQLite 文件里执行同样的 `MATCH` 查询；trigram 分词在 rusqlite 下同样可用 |
| `src/app/api/data/*`（`src/lib/backup.ts`） | 事务内批量插入；序列化用 `serde_json`，Markdown 拼接复用同一份模板 |
| `src/app/page.tsx` 服务端直出 | Tauri 无 Node 进程，首屏改为客户端 shell：入口传 `initialData={null}`，`useWorkbench` 在挂载后调用 `DataAdapter.bootstrap()` 拉全量数据（期间 `isBootstrapping` 为 true），或由 `main.rs` 启动时预热并缓存 |

注意：`page.tsx` 目前是 `force-dynamic` 的服务端组件，会直接读 SQLite。纯 Tauri 方案里它不能继续在服务端读库。两种可行路线见下一节。

---

## 4. 打包路线

### 路线 A：Node sidecar（改动最小，先跑通）

1. `next build` 产出 standalone server。
2. 把 `node` 可执行文件与 `.next/standalone` 作为 Tauri `externalBin` / resource 打进去。
3. Rust 在 `setup` 里拉起 sidecar（随机空闲端口），WebView 加载 `http://127.0.0.1:<port>`。
4. `DataAdapter` 保持 `httpAdapter`，现有 API、`page.tsx`、`better-sqlite3` 全部原样可用。

优点：零业务改动，一天内可出可用的 `.app`。缺点：包体大（Node 运行时 + `node_modules`），启动多一个进程，进程生命周期要自己管。

### 路线 B：纯 Rust Command（目标形态）

1. `next.config.ts` 加 `output: "export"`（或使用自定义协议直接托管 `out/`）。
2. 删除/停用 `src/app/api/**` 的服务端职责（可保留给 Web 版），数据全部走 `invoke`。
3. `page.tsx` 改为客户端入口：不再 `dbService` 直出，改为给 `WorkbenchClient` 传 `initialData={null}`；`useWorkbench` 仅在 `null` 时执行 `bootstrap()`。
4. 按第 2 节实现 Rust Command，复用同一个 SQLite 文件和迁移版本号。

优点：包体小、启动快、无 Node 依赖。缺点：需要重写数据层，并调整首屏直出逻辑。

建议先用路线 A 验证桌面交互，再把命令逐个替换到路线 B；`DataAdapter` 接口保证两条路线可以共存。

---

## 5. 最小 Tauri 骨架

以下仅为骨架，未包含在本仓库构建流程里；需要时在仓库根目录创建 `src-tauri/`。

`src-tauri/Cargo.toml`：

```toml
[package]
name = "workbench"
version = "0.1.0"
edition = "2021"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
rusqlite = { version = "0.32", features = ["bundled"] }
sysinfo = "0.33"
```

`src-tauri/tauri.conf.json`（路线 A，加载本地 Next 服务）：

```json
{
  "productName": "Workbench",
  "version": "0.1.0",
  "identifier": "com.chenxy.workbench",
  "build": {
    "beforeDevCommand": "pnpm dev",
    "devUrl": "http://localhost:3000",
    "beforeBuildCommand": "pnpm build",
    "frontendDist": "../.next"
  },
  "app": {
    "windows": [{ "title": "Workbench", "width": 1280, "height": 860 }],
    "security": { "csp": null }
  }
}
```

`src-tauri/src/main.rs`（先实现一个命令验证通路）：

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;

#[derive(Serialize)]
struct SystemStats {
    cpu: CpuStats,
    memory: MemoryStats,
    system: SysInfo,
}

#[derive(Serialize)]
struct CpuStats {
    model: String,
    cores: usize,
    usage_percent: u8,
}

#[derive(Serialize)]
struct MemoryStats {
    total_gb: String,
    used_gb: String,
    free_gb: String,
    usage_percent: u8,
}

#[derive(Serialize)]
struct SysInfo {
    platform: String,
    hostname: String,
    uptime_hours: String,
}

#[tauri::command]
fn system_stats() -> SystemStats {
    // 正式实现用 sysinfo 采集；这里先返回占位结构验证 invoke 通路
    SystemStats {
        cpu: CpuStats { model: "Apple Silicon".into(), cores: 8, usage_percent: 0 },
        memory: MemoryStats {
            total_gb: "16".into(),
            used_gb: "0".into(),
            free_gb: "16".into(),
            usage_percent: 0,
        },
        system: SysInfo {
            platform: std::env::consts::OS.into(),
            hostname: "localhost".into(),
            uptime_hours: "0".into(),
        },
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![system_stats])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

接入步骤：

```bash
pnpm add -D @tauri-apps/cli
pnpm tauri init          # 交互式生成 src-tauri/，再按上面替换配置
pnpm tauri dev           # 开发调试
pnpm tauri build         # 产出 .app / .dmg
```

---

## 6. 包体与性能预估

- 路线 B（纯 Rust）：macOS `.dmg` 约 **8–15 MB**。Tauri 使用系统 WebView，不打包 Chromium；主要体积来自 Rust 二进制（strip 后约 5–10 MB）与前端静态资源（当前约 1–2 MB）。首次启动通常 1 秒内。
- 路线 A（Node sidecar）：`.dmg` 约 **120–180 MB**，取决于 Node 运行时与 `node_modules` 裁剪程度；启动需等 sidecar 就绪，通常多 0.5–2 秒。
- 内存：纯 Rust 方案常驻内存通常在 60–120 MB（WebView + SQLite）；sidecar 方案再加 40–80 MB 的 Node 进程。
- 数据文件仍是单个 `workbench.sqlite`，迁移与备份逻辑不变。

---

## 7. 安全与权限

- `open_path` 必须继续使用应用名白名单（Cursor / VS Code / Terminal）并校验目标路径存在，不能把任意字符串拼进 shell。
- 路径参数只接受绝对路径或 `~` 开头，Rust 侧展开后再使用，禁止 `..` 逃逸到敏感目录。
- `tauri.conf.json` 的 capability 只开放 `core:default` 与必要的 shell/open 权限，不要整包开放 `shell:allow-execute`。
- `system_stats`、`search`、`export_data` 均为只读；导入类命令必须走单事务，失败回滚。
- `get_ai_config` 永远不能回传 API Key 明文，只能返回 `hasKey`；`save_ai_config` 收到空 Key 时保留旧值。
- `sync_backup` 只 `git add` / `commit` 备份文件，推送失败时返回已生成的提交号，不能静默丢弃本地提交。
- `ai_*` 命令由 Rust 侧直接请求厂商接口，渲染进程不接触 Key；请求超时与响应长度需要设上限。
