#  Workbench - 极客个人生产力工作台

基于 **Next.js (App Router)**、**Tailwind CSS**、**Framer Motion** 与 **SQLite** 构建的高性能个人工作台。
设计灵感汲取自 **macOS 原生毛玻璃质感**、**Raycast 全局快捷指令** 与 **Linear 极客美学**。

---

## 🌟 核心特性

- 🍏 **苹果风毛玻璃视觉 (Liquid Glassmorphism)**：高透质感卡片、深色 / 浅色 / 跟随系统三态主题（顶栏切换、本地持久化、首屏无闪烁）、动态呼吸渐变环境光晕（Ambient Mesh Glow）。
- ☀️ **今日（默认首页）**：顶部异常提醒条（自动化红/黄灯 + 7 天内到期资源）、每天固定 **今日 3 件**（第 4 件直接拒绝）、昨日未完折叠、今天/明天到期与逾期（逾期置顶标红）、缺下一步的项目就地补全、一句话收件箱。
- 🗂️ **项目中心**：卡片 / 看板双视图；项目带状态（在做 / 收尾 / 停滞 / 搁置 / 归档）、一句话下一步、最近进展（Git 提交或目录最新文件）、任务完成比；看板支持项目筛选与逾期红边。
- 🚦 **自动化健康**：默认 7 条通用示例自动线（内容发布、资讯推送、数据任务、按需剪辑、平台同步、每日签到、社群机器人）只展示最近运行、最近产出与健康灯；按 1.5x / 3x 节律判定绿 / 黄 / 红，从未运行灰灯，按需任务豁免，暂停单独标记。真实条目通过 `data/real-workspace.json` 本地导入，不写进公开种子。
- 🎯 **目标**：4 个数值目标的当前值 / 目标值 / 进度条 / 截止时间 / 数据来源与同步时间；未接入数据源时显示「待确认」，绝不伪装成 0。
- 🔎 **调研**：问题、来源链接、结论、裁决（待定 / 跟进 / 已决 / 放弃），支持筛选、搜索与就地补结论；⌘K 输入 `r 问题` 快速记录。
- 🔑 **资源与零密钥**：服务器、本机在跑服务、平台账号、API 凭证位置、到期提醒五组；**只记录凭证存在哪里，绝不存储 / 展示 / 导出密钥原文**，表单拒绝疑似 token。
- 🗓️ **内容日历**：按自然日聚合「头条 / Threads / 成片」任务（依据标题与标签关键词，不自动改任务）。
- 🧩 **Multica 任务视图**：只读本机 `multica issue list`，进行中 / 已完成筛选、数量统计、打开任务目录；不写回平台。
- 📊 **Bento Grid 便当盒仪表盘**：聚合时钟、个性化问候、实时 Apple M 系列 CPU 与内存监控指针、高频快捷直达。
- ⌨️ **全局快捷启动器 (Cmd + K)**：随时按 `⌘ + K` 唤出 Spotlight 风格弹窗，全键盘检索书签、代码片段、待办事项与本地工程。
- 🧭 **快捷启动台与书签库**：分类归档高频网站，支持点击热度统计、一键添加与移除。
- 📋 **可视化待办看板 (Kanban)**：三栏流转（待办 / 进行中 / 已完成），支持紧急/高优先级与自定义标签。
- ⏱️ **专注计时与推进热力图**：任务卡一键开始 25 分钟专注，TopBar 显示极简倒计时胶囊，结束后专注时长自动累加到任务；仪表盘提供 GitHub 风格 12 周热力图，把专注记录与完成任务数合并着色。
- 📝 **速记与代码备忘 (Notes & Snippets)**：Markdown 速记预览，支持 Shell / TypeScript / Python 等代码一键复制与顶置。
- 💻 **本地工程与 AI 工作区**：
  - 自动检测本地目录存在状态。
  - **本地 Git 状态侦测**：在工程卡片上展示当前分支、未提交变更数与领先/落后提交，支持手动刷新，非 Git 目录自动降级。
  - **一键在 Cursor / VS Code / Terminal / 访达中唤起本地项目**。
  - **工程 Scripts 快捷启动**：解析 `package.json` / `Makefile` / `Cargo.toml`，在工程卡片上生成 dev / build / test 按钮，一键拉起 Terminal。
  - **本地端口雷达**：扫描正在监听的开发端口（3000 / 5173 / 8080 等），展示进程与 PID，支持浏览器打开、一键终止；工作目录命中工程时在卡片上亮起运行中状态。
  - 精选 AI Prompt 模板库（严谨代码审查、类型推导、文案润色），支持自定义添加与一键复制；打包工程上下文时支持 `{{context}}` / `{{branch}}` / `{{commits}}` / `{{tree}}` / `{{diff}}` 变量。
- 🤖 **本地 Agent CLI 状态**：检测 Claude Code / Codex / Gemini / Cursor Agent / Aider / Ollama 的安装、可执行与登录配置状态，只读探测，不读取密钥。
- 🧠 **BYOK AI 微动作**：
  - 支持 OpenAI / Anthropic / 本地 Ollama 三类接口，Key 只保存在本地 SQLite，接口仅返回 `hasKey` 布尔值。
  - `⌘K` 输入一句话自动拆解为多条带优先级的看板任务，或直接收进收件箱。
  - 速记与代码片段一键解释、加注释、转换语言（TypeScript / Python / Go / Rust）。
  - 针对工程未提交的 `git diff` 生成规范 Commit Message。
- 📥 **快速收件箱 (Quick Inbox)**：随手丢入链接、代码或文字，自动识别类型，一键转成书签 / 笔记 / 任务。
- 📡 **信息流小组件**：订阅 RSS / Atom 或 GitHub Releases，仪表盘聚合展示、单源失败隔离、10 分钟缓存。
- ☁️ **一键 Git 备份同步**：把全部业务数据导出为 `workbench-backup.json` 写入指定本地 Git 仓库，自动 commit 并 push；只提交备份文件，不夹带仓库其它改动。
- 🗄️ **嵌入式 SQLite 持久化**：数据本地保存在 `data/workbench.sqlite`，单文件轻量可靠，毫秒级响应。

---

## 🚀 启动与使用

环境要求：Node.js 20+、pnpm 10+（`corepack enable` 可自动启用）。

```bash
# 安装依赖
pnpm install

# 启动开发服务器（默认 http://localhost:3000）
pnpm dev

# 单测 / 代码检查 / 生产构建 / 生产启动
pnpm test
pnpm lint
pnpm build
pnpm start
```

CI 在 `.github/workflows/ci.yml`：Node 22 + pnpm，依次执行 `pnpm test`、`pnpm lint`、`pnpm build`。

浏览器访问：[http://localhost:3000](http://localhost:3000)

### 数据存储
所有数据保存在本地 SQLite 文件 `data/workbench.sqlite`，首次启动自动建表并写入示例数据，schema 通过 `PRAGMA user_version` 增量迁移（当前 v5）。`data/` 已在 `.gitignore` 中忽略，不会被提交；备份时直接复制该文件即可。

### 导入真实工作区数据
1. 先启动一次 `pnpm dev`，让数据库完成 v5 迁移。
2. 复制 `data/real-workspace.example.json` 为 `data/real-workspace.json`，按真实数据填写（该文件永不入库）。
3. 运行 `pnpm import:real`。脚本会先备份到 `data/backups/pre-v2.1-<timestamp>.sqlite`，再在**单个事务**里替换数据；出错整体回滚，检测到疑似密钥原文会拒绝导入。

### 常用快捷键
- **`⌘ + K` / `Ctrl + K`**：唤醒全局聚焦搜索与命令面板
- **`ESC`**：关闭弹窗 / 搜索框

---

## 📁 项目结构

```text
Workbench/
├── data/
│   └── workbench.sqlite        # 本地 SQLite 数据文件
├── src/
│   ├── app/
│   │   ├── api/                # 本地 Node.js 后端接口
│   │   │   ├── bookmarks/      # 书签 CRUD
│   │   │   ├── tasks/          # 任务看板 CRUD
│   │   │   ├── notes/          # 速记与代码片段 CRUD
│   │   │   ├── projects/       # 本地开发项目 CRUD
│   │   │   │   ├── git/        # 本地 Git 仓库状态侦测
│   │   │   │   └── scripts/    # 工程脚本解析与一键启动
│   │   │   ├── prompts/        # AI Prompt 模板 CRUD
│   │   │   ├── focus/          # 专注记录与推进统计
│   │   │   ├── inbox/          # 快速收件箱与类型转换
│   │   │   ├── ai/             # BYOK 配置与拆解 / 解释 / Commit Message
│   │   │   ├── feeds/          # RSS / GitHub Releases 信息流
│   │   │   ├── data/           # 导入、导出与 Git 备份同步
│   │   │   ├── automations/    # 自动化与健康探针
│   │   │   ├── goals/          # 数值目标
│   │   │   ├── research/       # 调研记录
│   │   │   ├── resources/      # 资源与凭证位置（零密钥）
│   │   │   ├── multica/        # Multica 任务只读视图
│   │   │   └── system/         # 系统状态监控、端口雷达、Agent CLI 扫描
│   │   ├── globals.css         # 苹果风毛玻璃与环境光晕样式
│   │   ├── layout.tsx          # 根布局
│   │   └── page.tsx            # 工作台主入口
│   ├── components/
│   │   ├── AmbientBackground.tsx # 动态漂浮氛围光效
│   │   ├── TopBar.tsx          # macOS 状态栏、实时时钟与主题切换
│   │   ├── ThemeToggle.tsx     # 浅色 / 深色 / 跟随系统主题菜单
│   │   ├── NavigationDock.tsx  # 底部悬浮玻璃 Dock 栏
│   │   ├── CommandPalette.tsx  # Raycast 风格全局命令面板
│   │   ├── Toast.tsx           # 拟物提示消息组件
│   │   └── views/              # 核心功能模块视图
│   │       ├── TodayView.tsx     # 今日 3 件与提醒（默认首页）
│   │       ├── ProjectsHubView.tsx # 项目卡片 / 看板
│   │       ├── AutomationsView.tsx # 自动化健康
│   │       ├── GoalsView.tsx     # 目标进度
│   │       ├── ResearchView.tsx  # 调研
│   │       ├── ResourcesView.tsx # 资源与零密钥
│   │       ├── MulticaTasksView.tsx # Multica 任务（只读）
│   │       ├── ContentCalendarView.tsx # 内容日历
│   │       ├── DashboardView.tsx # Bento Grid 仪表盘
│   │       ├── LauncherView.tsx  # 快捷书签与启动台
│   │       ├── KanbanView.tsx    # 待办任务看板
│   │       ├── NotesView.tsx     # 速记与代码备忘
│   │       └── WorkspaceView.tsx # 本地工程与 AI 提示词
│   ├── lib/
│   │   ├── db.ts               # SQLite 数据库单例、增量迁移与数据种子
│   │   ├── data-adapter.ts     # 数据访问抽象（Web fetch / Tauri invoke）
│   │   ├── tauri-adapter.ts    # 桌面端 invoke 适配器（Tauri Command 契约）
│   │   ├── backup.ts           # 数据导出 / 导入（JSON、Markdown）
│   │   ├── validation.ts       # 接口入参的 zod 校验
│   │   ├── git.ts              # Git 仓库状态侦测（分支 / 未提交变更）
│   │   ├── ports.ts            # 本机端口雷达与工程目录匹配
│   │   ├── project-scripts.ts  # package.json / Makefile / Cargo.toml 脚本
│   │   ├── agent-cli.ts        # 本地 Agent CLI 安装 / 可执行 / 配置状态
│   │   ├── focus-heatmap.ts    # GitHub 风格推进热力图网格
│   │   ├── inbox.ts            # 收件箱类型识别与一键转换
│   │   ├── ai.ts               # OpenAI / Anthropic / Ollama 调用与 Prompt
│   │   ├── feeds.ts            # RSS / Atom 与 GitHub Releases 抓取
│   │   ├── backup-sync.ts      # 备份写入本地 Git 仓库并推送
│   │   ├── automations.ts      # 自动化健康判定与心跳 / 目录 / 端口探针
│   │   ├── resources.ts        # 7 天到期提醒与本机服务映射
│   │   ├── recent-files.ts     # 非 Git 目录最近修改文件
│   │   ├── content-calendar.ts # 头条 / Threads / 成片归类
│   │   ├── multica.ts          # 只读调用 multica CLI
│   │   ├── hooks/              # 按领域拆分的业务 hooks
│   │   │   ├── useBookmarks.ts   # 书签增删改查
│   │   │   ├── useTasks.ts       # 任务增删改查
│   │   │   ├── useNotes.ts       # 笔记增删改查
│   │   │   ├── useProjects.ts    # 工程管理与上下文打包
│   │   │   ├── usePrompts.ts     # AI 提示词模板
│   │   │   ├── useSystemStats.ts # 系统资源轮询
│   │   │   ├── usePorts.ts       # 端口雷达轮询
│   │   │   ├── useAgentClis.ts   # Agent CLI 状态
│   │   │   ├── useProjectScripts.ts # 工程脚本
│   │   │   ├── useFocusTimer.ts  # 专注倒计时（全局共享状态）
│   │   │   ├── useFocusStats.ts  # 推进统计
│   │   │   ├── useInbox.ts       # 快速收件箱
│   │   │   ├── useFeeds.ts       # 订阅源与信息流
│   │   │   ├── useToast.ts       # 全局提示消息
│   │   │   └── types.ts          # hooks 共享类型与错误文案
│   │   ├── useTheme.ts         # 主题状态（localStorage + 系统偏好）
│   │   ├── useWorkbench.ts     # 组合 hooks：首屏兜底与全部刷新
│   │   └── __tests__/          # Vitest 单测（db / git / DataAdapter / ports / AI / feeds 等）
│   └── types/
│       └── workbench.ts        # 全局类型定义
├── scripts/
│   ├── i18n-next-devtools.mjs  # Next.js 开发工具面板汉化
│   └── import-real-data.mjs    # 真实工作区 JSON → SQLite（自动备份 + 单事务）
└── package.json
```

---

## 🔮 未来扩展计划
- [ ] 接入 Tauri / Electron：打包为纯正的 `.dmg` macOS 独立桌面客户端。数据访问已抽象为 `DataAdapter` 并预留 Tauri `invoke` 适配器，Command 契约与打包步骤见 [docs/tauri-integration.md](docs/tauri-integration.md)。
- [ ] 桌面小组件 (Widgets) 自定义拖拽与排序。
- [x] 本地 Git 仓库状态自动侦测（分支名称、未提交变更数）。
- [x] 浅色模式与主题切换（浅色 / 深色 / 跟随系统）。
