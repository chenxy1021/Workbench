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
