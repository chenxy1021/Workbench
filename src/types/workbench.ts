export type NavTab =
  | "today"
  | "projects"
  | "automations"
  | "goals"
  | "research"
  | "resources"
  | "dashboard"
  | "launcher"
  | "kanban"
  | "notes"
  | "workspace"
  | "multica"
  | "content-calendar";

export type ProjectStatus = "active" | "wrapping" | "stalled" | "paused" | "archived";
export type ProjectKind = "code" | "content" | "general";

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
  /** 归属项目；删除项目时置空 */
  project_id?: number | null;
  /** 今日 3 件的钉选日期（YYYY-MM-DD），跨天自然翻篇 */
  pinned_date?: string | null;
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
  status: ProjectStatus;
  /** 一句话下一步；为空的项目在今日视图「待明确项目」里提示 */
  next_step: string;
  kind: ProjectKind;
  last_opened?: string | null;
  updated_at?: string | null;
  created_at: string;
  exists?: boolean;
}

/** 项目最近进展：Git 仓库 / 非 Git 目录最近修改文件 / 任务回退 */
export interface ProjectProgress {
  projectId: number;
  source: "git" | "directory" | "task" | "none";
  at?: string;
  summary?: string;
  dirtyCount?: number;
  error?: string;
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
  project_id?: number | null;
  pinned_date?: string | null;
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
  status?: ProjectStatus;
  next_step?: string;
  kind?: ProjectKind;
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
  | "feeds"
  | "task-status"
  | "social-data"
  | "automation-alerts"
  | "goals";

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

export type AutomationHealth = "green" | "yellow" | "red" | "gray" | "on_demand" | "paused";
export type AutomationProbe = "dir_mtime" | "heartbeat_file" | "port";

export interface Automation {
  id: number;
  name: string;
  description: string;
  /** 期望运行间隔（分钟）；按需任务可忽略 */
  cadence_minutes: number;
  probe: AutomationProbe;
  /** dir_mtime 为目录路径，heartbeat_file 为心跳名，port 为端口号 */
  target: string;
  on_demand: number;
  enabled: number;
  last_run_at?: string | null;
  last_output?: string | null;
  created_at: string;
  updated_at: string;
  /** 由探针计算出的实时健康状态，不落库 */
  health?: AutomationHealth;
  /** 探针本次观测到的运行时间 / 产出摘要 */
  observed_at?: string | null;
  observed_output?: string | null;
  probe_error?: string | null;
}

export interface NewAutomationInput {
  id?: number;
  name: string;
  description?: string;
  cadence_minutes?: number;
  probe?: AutomationProbe;
  target?: string;
  on_demand?: number;
  enabled?: number;
  last_run_at?: string | null;
  last_output?: string | null;
}

export interface Goal {
  id: number;
  title: string;
  /** 当前值；无确定数据时为 null，界面显示「待确认」 */
  current_value: number | null;
  target_value: number;
  unit: string;
  deadline?: string | null;
  source: string;
  synced_at?: string | null;
  project_id?: number | null;
  created_at: string;
  updated_at: string;
}

export interface NewGoalInput {
  id?: number;
  title: string;
  current_value?: number | null;
  target_value: number;
  unit?: string;
  deadline?: string | null;
  source?: string;
  synced_at?: string | null;
  project_id?: number | null;
}

export type ResearchVerdict = "pending" | "followup" | "decided" | "dropped";

export interface ResearchItem {
  id: number;
  question: string;
  source_url: string;
  conclusion: string;
  verdict: ResearchVerdict;
  created_at: string;
  updated_at: string;
}

export interface NewResearchInput {
  question: string;
  source_url?: string;
  conclusion?: string;
  verdict?: ResearchVerdict;
}

export type ResourceType = "server" | "local_service" | "account" | "credential" | "other";
export type ResourceStatus = "online" | "offline" | "unknown" | "expired";

export interface Resource {
  id: number;
  name: string;
  type: ResourceType;
  purpose: string;
  status: ResourceStatus;
  /** 凭证存在哪里（路径 / 密码管理器条目名）；绝不存原文 */
  credential_location: string;
  expires_at?: string | null;
  /** 可安全复制的打开链接（不含密钥） */
  open_url?: string | null;
  project_id?: number | null;
  created_at: string;
  updated_at: string;
}

export interface NewResourceInput {
  name: string;
  type?: ResourceType;
  purpose?: string;
  status?: ResourceStatus;
  credential_location?: string;
  expires_at?: string | null;
  open_url?: string | null;
  project_id?: number | null;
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

export interface FocusSession {
  id: number;
  task_id?: number | null;
  seconds: number;
  started_at: string;
  created_at: string;
}

export interface ExportData {
  bookmarks: Bookmark[];
  tasks: Task[];
  notes: Note[];
  projects: Project[];
  prompts: AIPrompt[];
  inbox: InboxItem[];
  focusSessions: FocusSession[];
  automations: Automation[];
  goals: Goal[];
  research: ResearchItem[];
  resources: Resource[];
  /** 已剔除密钥类配置的 settings 快照 */
  settings: Record<string, string>;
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
    id?: number;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    tags?: string;
    due_date?: string | null;
    project_id?: number | null;
    pinned_date?: string | null;
    completed_at?: string | null;
    focus_seconds?: number;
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
    id?: number;
    name: string;
    path: string;
    description?: string;
    category?: string;
    ide?: string;
    status?: ProjectStatus;
    next_step?: string;
    kind?: ProjectKind;
    updated_at?: string | null;
  }>;
  prompts?: Array<{
    title: string;
    prompt: string;
    category?: string;
    tags?: string;
  }>;
  inbox?: Array<{ content: string; kind?: InboxKind; created_at?: string }>;
  focusSessions?: Array<{
    task_id?: number | null;
    seconds: number;
    started_at?: string;
    created_at?: string;
  }>;
  automations?: NewAutomationInput[];
  goals?: NewGoalInput[];
  research?: NewResearchInput[];
  resources?: NewResourceInput[];
  settings?: Record<string, string>;
}

export interface ImportResult {
  bookmarks: number;
  tasks: number;
  notes: number;
  projects: number;
  prompts: number;
  inbox: number;
  focusSessions: number;
  automations: number;
  goals: number;
  research: number;
  resources: number;
  settings: number;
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
  automations: Automation[];
  goals: Goal[];
  research: ResearchItem[];
  resources: Resource[];
}

/** 内容日历：由任务的标题/标签归类，不自动改写任务 */
export type ContentChannel = "toutiao" | "threads" | "video";

export interface ContentEntry {
  taskId: number;
  title: string;
  channel: ContentChannel;
  date: string;
  status: TaskStatus;
}

/** Multica 任务视图（只读，来自本机 multica CLI） */
export interface MulticaTask {
  id: string;
  identifier: string;
  title: string;
  status: string;
  statusCategory: string;
  priority: string;
  updatedAt: string;
  workdir: string | null;
}

export interface MulticaTasksResult {
  available: boolean;
  error?: string;
  activeCount: number;
  completedCount: number;
  tasks: MulticaTask[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
