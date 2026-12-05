export type NavTab = "dashboard" | "launcher" | "kanban" | "notes" | "workspace";

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface Bookmark {
  id: number;
  title: string;
  url: string;
  icon?: string;
  category: string;
  sort_order: number;
  clicks: number;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string;
  due_date?: string | null;
  /** 状态首次变为 done 的时间，用于推进热力图 */
  completed_at?: string | null;
  /** 累计专注秒数 */
  focus_seconds?: number;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  category: string;
  is_snippet: number; // 0 or 1
  language: string;
  is_pinned: number; // 0 or 1
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  name: string;
  path: string;
  description: string;
  category: string;
  ide: string;
  last_opened?: string | null;
  created_at: string;
  exists?: boolean;
}

/** 无法读取 Git 状态时的降级原因 */
export type GitRepoReason = "missing" | "not-directory" | "not-repo" | "timeout" | "error";

export interface GitRepoStatus {
  /** 目标路径本身是否是 Git 仓库（工作区）内的一部分 */
  isRepo: boolean;
  /** 当前分支名；分离 HEAD 时固定为 "HEAD" */
  branch?: string;
  /** 是否处于分离 HEAD 状态 */
  detached?: boolean;
  /** 分离 HEAD 时的短 commit SHA */
  head?: string;
  /** 未提交变更条目数：每个已修改/已暂存/冲突文件各计一条，未跟踪目录按目录整体计一条 */
  dirtyCount?: number;
  ahead?: number;
  behind?: number;
  /** 非仓库或读取失败时的机器可读原因 */
  reason?: GitRepoReason;
  /** 读取部分状态失败时的提示 */
  error?: string;
}

export interface ProjectGitStatus {
  projectId: number;
  status: GitRepoStatus;
}

export interface AIPrompt {
  id: number;
  title: string;
  prompt: string;
  category: string;
  tags: string;
  created_at: string;
}

export interface SystemStats {
  cpu: {
    model: string;
    cores: number;
    usagePercent: number;
  };
  memory: {
    totalGb: string;
    usedGb: string;
    freeGb: string;
    usagePercent: number;
  };
  system: {
    platform: string;
    hostname: string;
    uptimeHours: string;
  };
}

export interface NewBookmarkInput {
  title: string;
  url: string;
  category?: string;
  icon?: string;
}

export interface NewTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  tags?: string;
  due_date?: string | null;
}

export interface NewNoteInput {
  title: string;
  content?: string;
  category?: string;
  is_snippet?: number;
  language?: string;
  is_pinned?: number;
}

export interface NewProjectInput {
  name: string;
  path: string;
  description?: string;
  category?: string;
  ide?: string;
}

export interface NewPromptInput {
  title: string;
  prompt: string;
  category?: string;
  tags?: string;
}

/** 仪表盘便当格子的标识：用于自定义排序 / 显隐 */
export type DashboardWidgetId =
  | "hero"
  | "monitor"
  | "launcher"
  | "tasks"
  | "note"
  | "projects"
  | "ports"
  | "agents"
  | "heatmap"
  | "inbox"
  | "feeds";

/** 本机正在监听的一个端口（开发服务器雷达） */
export interface ListeningPort {
  port: number;
  pid: number;
  /** 进程名，如 node / vite / docker */
  process: string;
  /** 进程工作目录；读不到时为空 */
  cwd?: string;
  /** 工作目录命中 projects 列表时回填 */
  projectId?: number;
  projectName?: string;
  /** 可直接在浏览器打开的本地地址 */
  url: string;
}

/** 本地 Agent CLI 的安装 / 可执行 / 已配置状态 */
export interface AgentCliStatus {
  id: string;
  name: string;
  command: string;
  installed: boolean;
  /** 能正常执行 --version（激活可用） */
  active: boolean;
  /** 检测到登录 / 配置文件，通常意味着已授权 */
  configured: boolean;
  version?: string;
  path?: string;
  configPath?: string;
  error?: string;
}

/** 从 package.json / Makefile / Cargo.toml 解析出的可执行脚本 */
export interface ProjectScript {
  name: string;
  command: string;
  source: "package.json" | "Makefile" | "Cargo.toml";
}

export interface ProjectScriptsPayload {
  projectId: number;
  name: string;
  scripts: ProjectScript[];
}

/** 一天的推进数据：专注时长 + 完成任务数 */
export interface FocusDay {
  /** YYYY-MM-DD（本地时区） */
  date: string;
  focusSeconds: number;
  completedTasks: number;
}

export type InboxKind = "link" | "code" | "text";

export interface InboxItem {
  id: number;
  content: string;
  kind: InboxKind;
  created_at: string;
}

export type InboxTarget = "bookmark" | "note" | "task";

export type AIProvider = "openai" | "anthropic" | "ollama";

/** 返回给前端的 AI 配置摘要，密钥只暴露是否存在 */
export interface AIConfigView {
  provider: AIProvider;
  baseUrl: string;
  model: string;
  hasKey: boolean;
}

export interface AIBreakdownItem {
  title: string;
  description?: string;
  priority?: TaskPriority;
}

export type FeedSourceType = "rss" | "github";

export interface FeedSource {
  id: string;
  type: FeedSourceType;
  label: string;
  url: string;
}

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt?: string;
}

export interface FeedSnapshot {
  sources: FeedSource[];
  items: FeedItem[];
  fetchedAt: string;
  /** 单个订阅源抓取失败时的提示，不影响其它源 */
  errors?: string[];
}

export interface BackupSyncResult {
  file: string;
  changed: boolean;
  commit?: string;
  pushed: boolean;
}

export interface DashboardLayout {
  order: DashboardWidgetId[];
  hidden: DashboardWidgetId[];
}

export interface SearchResult {
  notes: Note[];
  bookmarks: Bookmark[];
}

/** 统一详情抽屉承载的事项类型 */
export type DetailItem =
  | { kind: "task"; item: Task }
  | { kind: "note"; item: Note }
  | { kind: "bookmark"; item: Bookmark }
  | { kind: "project"; item: Project };

export interface ExportData {
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  prompts: AIPrompt[];
}

export interface ExportPayload {
  version: number;
  exportedAt: string;
  data: ExportData;
}

/** 导入时按字段可选，服务端会补齐默认值 */
export interface ImportPayload {
  bookmarks?: Array<{
    title: string;
    url: string;
    icon?: string;
    category?: string;
    sort_order?: number;
    clicks?: number;
  }>;
  tasks?: Array<{
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    tags?: string;
    due_date?: string | null;
  }>;
  notes?: Array<{
    title: string;
    content?: string;
    category?: string;
    is_snippet?: number;
    language?: string;
    is_pinned?: number;
  }>;
  projects?: Array<{
    name: string;
    path: string;
    description?: string;
    category?: string;
    ide?: string;
  }>;
  prompts?: Array<{
    title: string;
    prompt: string;
    category?: string;
    tags?: string;
  }>;
}

export interface ImportResult {
  bookmarks: number;
  tasks: number;
  notes: number;
  projects: number;
  prompts: number;
}

/** 一键打包的工程上下文，用于喂给 AI 提示词 */
export interface ProjectContextPayload {
  projectId: number;
  name: string;
  path: string;
  branch?: string;
  stagedDiff: string;
  recentCommits: string;
  tree: string;
  text: string;
}

/** 服务端首屏直出的初始数据，注入客户端后无需再等挂载请求 */
export interface WorkbenchInitialData {
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  prompts: AIPrompt[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
