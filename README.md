#  Workbench - 极客个人生产力工作台

基于 **Next.js (App Router)**、**Tailwind CSS**、**Framer Motion** 与 **SQLite** 构建的高性能个人工作台。
设计灵感汲取自 **macOS 原生毛玻璃质感**、**Raycast 全局快捷指令** 与 **Linear 极客美学**。

---

## 🌟 核心特性

- 🍏 **苹果风毛玻璃视觉 (Liquid Glassmorphism)**：高透质感卡片、深色 / 浅色 / 跟随系统三态主题（顶栏切换、本地持久化、首屏无闪烁）、动态呼吸渐变环境光晕（Ambient Mesh Glow）。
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
所有数据保存在本地 SQLite 文件 `data/workbench.sqlite`，首次启动自动建表并写入示例数据。`data/` 已在 `.gitignore` 中忽略，不会被提交；备份时直接复制该文件即可。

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
│   └── i18n-next-devtools.mjs  # Next.js 开发工具面板汉化
└── package.json
```

---

## 🔮 未来扩展计划
- [ ] 接入 Tauri / Electron：打包为纯正的 `.dmg` macOS 独立桌面客户端。数据访问已抽象为 `DataAdapter` 并预留 Tauri `invoke` 适配器，Command 契约与打包步骤见 [docs/tauri-integration.md](docs/tauri-integration.md)。
- [ ] 桌面小组件 (Widgets) 自定义拖拽与排序。
- [x] 本地 Git 仓库状态自动侦测（分支名称、未提交变更数）。
- [x] 浅色模式与主题切换（浅色 / 深色 / 跟随系统）。
