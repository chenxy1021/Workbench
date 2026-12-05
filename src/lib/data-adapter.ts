"use client";

import {
  AIBreakdownItem,
  AIConfigView,
  AIPrompt,
  AgentCliStatus,
  ApiResponse,
  Automation,
  BackupSyncResult,
  Bookmark,
  ExportPayload,
  FeedSnapshot,
  FeedSource,
  FocusDay,
  Goal,
  ImportPayload,
  ImportResult,
  InboxItem,
  InboxTarget,
  ListeningPort,
  NewAutomationInput,
  NewBookmarkInput,
  NewGoalInput,
  NewNoteInput,
  NewProjectInput,
  NewPromptInput,
  NewResearchInput,
  NewResourceInput,
  MulticaTasksResult,
  NewTaskInput,
  Note,
  Project,
  ProjectContextPayload,
  ProjectGitStatus,
  ProjectProgress,
  ProjectScriptsPayload,
  ResearchItem,
  Resource,
  SearchResult,
  SystemStats,
  Task,
  WorkbenchInitialData,
} from "@/types/workbench";
import { createTauriAdapter } from "./tauri-adapter";

/**
 * 数据访问适配层。
 *
 * React 视图与 hooks 只依赖这个接口：
 * - Web 运行在 Next.js 里，走 HTTP 适配器（fetch /api/...）；
 * - 桌面端（Tauri）把同一接口映射到 Rust 的 invoke() 命令，
 *   视图层不需要改一行代码。
 *
 * 这里刻意保持「薄」：适配器只做传输与错误归一化，
 * 不做缓存、乐观更新等业务逻辑，这些仍留在领域 hooks 里。
 */
export interface DataAdapter {
  bookmarks: {
    list(): Promise<Bookmark[]>;
    create(input: NewBookmarkInput): Promise<Bookmark>;
    click(id: number): Promise<Bookmark>;
    remove(id: number): Promise<void>;
  };
  tasks: {
    list(): Promise<Task[]>;
    create(input: NewTaskInput): Promise<Task>;
    update(input: Partial<Task> & { id: number }): Promise<Task>;
    remove(id: number): Promise<void>;
  };
  notes: {
    list(): Promise<Note[]>;
    create(input: NewNoteInput): Promise<Note>;
    update(input: Partial<Note> & { id: number }): Promise<Note>;
    remove(id: number): Promise<void>;
  };
  projects: {
    list(): Promise<Project[]>;
    create(input: NewProjectInput): Promise<Project>;
    update(input: Partial<Project> & { id: number }): Promise<Project>;
    /** 记录一次「打开」，用于最近使用排序 */
    touch(id: number): Promise<void>;
    /** 最近进展：Git 提交 / 非 Git 目录最近文件 / 任务回退 */
    progress(id?: number): Promise<ProjectProgress[]>;
    remove(id: number): Promise<void>;
    git(id?: number): Promise<ProjectGitStatus[]>;
    context(id: number): Promise<ProjectContextPayload>;
    /** 读取工程可一键执行的脚本；不传 id 时返回全部工程 */
    scripts(id?: number): Promise<ProjectScriptsPayload[]>;
    /** 在 Terminal 中执行解析出的脚本（脚本名须来自 scripts() 结果） */
    runScript(id: number, script: string): Promise<void>;
  };
  prompts: {
    list(): Promise<AIPrompt[]>;
    create(input: NewPromptInput): Promise<AIPrompt>;
    remove(id: number): Promise<void>;
  };
  system: {
    stats(): Promise<SystemStats>;
    open(targetPath: string, app: string): Promise<void>;
    /** 本机正在监听的端口，并标注命中的本地工程 */
    ports(): Promise<ListeningPort[]>;
    /** 结束监听该端口的进程（拒绝当前服务自身） */
    killPort(pid: number): Promise<void>;
    /** 扫描本机 Agent CLI 的安装 / 可执行 / 配置状态 */
    agents(): Promise<AgentCliStatus[]>;
  };
  search(q: string, signal?: AbortSignal): Promise<SearchResult>;
  settings: {
    getAll(): Promise<Record<string, string>>;
    set(key: string, value: string): Promise<void>;
  };
  focus: {
    record(taskId: number | null, seconds: number): Promise<void>;
    stats(days?: number): Promise<FocusDay[]>;
  };
  multica: {
    /** 只读读取本机 multica CLI 的任务列表 */
    tasks(): Promise<MulticaTasksResult>;
  };
  inbox: {
    list(): Promise<InboxItem[]>;
    create(content: string): Promise<InboxItem>;
    remove(id: number): Promise<void>;
    convert(id: number, target: InboxTarget): Promise<{ target: InboxTarget; id: number; title: string }>;
  };
  ai: {
    config(): Promise<AIConfigView>;
    saveConfig(input: {
      provider: AIConfigView["provider"];
      baseUrl?: string;
      model?: string;
      apiKey?: string;
    }): Promise<AIConfigView>;
    breakdown(text: string): Promise<AIBreakdownItem[]>;
    note(
      action: "explain" | "comment" | "convert",
      content: string,
      language?: string
    ): Promise<string>;
    commitMessage(projectId: number): Promise<string>;
  };
  feeds: {
    get(): Promise<FeedSnapshot>;
    save(sources: FeedSource[]): Promise<FeedSnapshot>;
  };
  automations: {
    list(): Promise<Automation[]>;
    create(input: NewAutomationInput): Promise<Automation>;
    update(input: Partial<Automation> & { id: number }): Promise<Automation>;
    remove(id: number): Promise<void>;
  };
  goals: {
    list(): Promise<Goal[]>;
    create(input: NewGoalInput): Promise<Goal>;
    update(input: Partial<Goal> & { id: number }): Promise<Goal>;
    remove(id: number): Promise<void>;
  };
  research: {
    list(): Promise<ResearchItem[]>;
    create(input: NewResearchInput): Promise<ResearchItem>;
    update(input: Partial<ResearchItem> & { id: number }): Promise<ResearchItem>;
    remove(id: number): Promise<void>;
  };
  resources: {
    list(): Promise<Resource[]>;
    create(input: NewResourceInput): Promise<Resource>;
    update(input: Partial<Resource> & { id: number }): Promise<Resource>;
    remove(id: number): Promise<void>;
  };
  data: {
    exportJson(): Promise<ExportPayload>;
    exportMarkdown(): Promise<string>;
    /** 导出 JSON 到指定本地 Git 仓库并 commit / push */
    syncBackup(repoPath: string): Promise<BackupSyncResult>;
    /**
     * 保存导出文件。
     * Web 端走 Blob + `<a download>`，Tauri 端应弹出原生保存框并写入磁盘。
     * 返回 false 表示用户在原生保存框中取消，调用方不应提示“已导出”。
     */
    saveExport(format: "json" | "markdown"): Promise<boolean>;
    importData(mode: "merge" | "replace", data: ImportPayload): Promise<ImportResult>;
  };
  /**
   * 一次性拉取首屏需要的全部业务数据。
   * Web 端有 SSR 时用不到；Tauri 纯静态包（`output: 'export'`）没有服务端，
   * 客户端在 initialData 为空时回退到这里，保证两端共用同一个入口。
   */
  bootstrap(): Promise<WorkbenchInitialData>;
}

/** 适配器统一抛出的错误，message 可直接展示给用户 */
export class DataAdapterError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = "DataAdapterError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new DataAdapterError(`接口返回异常（HTTP ${res.status}）`, res.status);
  }
  if (!json.success) {
    throw new DataAdapterError(json.error || `请求失败（HTTP ${res.status}）`, res.status);
  }
  return json.data as T;
}

/** Web 端触发文件下载（Tauri 端由适配器换成原生保存框） */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function jsonBody(method: "POST" | "PATCH" | "PUT", body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export const httpAdapter: DataAdapter = {
  bookmarks: {
    list: () => request<Bookmark[]>("/api/bookmarks"),
    create: (input) => request<Bookmark>("/api/bookmarks", jsonBody("POST", input)),
    click: (id) =>
      request<Bookmark>("/api/bookmarks", jsonBody("PATCH", { id, action: "click" })),
    remove: async (id) => {
      await request(`/api/bookmarks?id=${id}`, { method: "DELETE" });
    },
  },
  tasks: {
    list: () => request<Task[]>("/api/tasks"),
    create: (input) => request<Task>("/api/tasks", jsonBody("POST", input)),
    update: (input) => request<Task>("/api/tasks", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/tasks?id=${id}`, { method: "DELETE" });
    },
  },
  notes: {
    list: () => request<Note[]>("/api/notes"),
    create: (input) => request<Note>("/api/notes", jsonBody("POST", input)),
    update: (input) => request<Note>("/api/notes", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/notes?id=${id}`, { method: "DELETE" });
    },
  },
  projects: {
    list: () => request<Project[]>("/api/projects"),
    create: (input) => request<Project>("/api/projects", jsonBody("POST", input)),
    update: (input) => request<Project>("/api/projects", jsonBody("PATCH", input)),
    touch: async (id) => {
      await request("/api/projects", jsonBody("PATCH", { id }));
    },
    progress: (id) =>
      request<ProjectProgress[]>(
        id == null ? "/api/projects/progress" : `/api/projects/progress?id=${id}`
      ),
    remove: async (id) => {
      await request(`/api/projects?id=${id}`, { method: "DELETE" });
    },
    git: (id) =>
      request<ProjectGitStatus[]>(id == null ? "/api/projects/git" : `/api/projects/git?id=${id}`),
    context: (id) => request<ProjectContextPayload>(`/api/projects/context?id=${id}`),
    scripts: (id) =>
      request<ProjectScriptsPayload[]>(
        id == null ? "/api/projects/scripts" : `/api/projects/scripts?id=${id}`
      ),
    runScript: async (id, script) => {
      await request("/api/projects/scripts", jsonBody("POST", { id, script }));
    },
  },
  prompts: {
    list: () => request<AIPrompt[]>("/api/prompts"),
    create: (input) => request<AIPrompt>("/api/prompts", jsonBody("POST", input)),
    remove: async (id) => {
      await request(`/api/prompts?id=${id}`, { method: "DELETE" });
    },
  },
  system: {
    stats: () => request<SystemStats>("/api/system/stats"),
    open: async (targetPath, app) => {
      await request("/api/system/open", jsonBody("POST", { targetPath, app }));
    },
    ports: () => request<ListeningPort[]>("/api/system/ports"),
    killPort: async (pid) => {
      await request("/api/system/ports", jsonBody("POST", { pid }));
    },
    agents: () => request<AgentCliStatus[]>("/api/system/agents"),
  },
  focus: {
    record: async (taskId, seconds) => {
      await request("/api/focus", jsonBody("POST", { taskId, seconds }));
    },
    stats: (days = 84) => request<FocusDay[]>(`/api/focus?days=${days}`),
  },
  multica: {
    tasks: () => request<MulticaTasksResult>("/api/multica/tasks"),
  },
  inbox: {
    list: () => request<InboxItem[]>("/api/inbox"),
    create: (content) =>
      request<InboxItem>("/api/inbox", jsonBody("POST", { content })),
    remove: async (id) => {
      await request(`/api/inbox?id=${id}`, { method: "DELETE" });
    },
    convert: (id, target) =>
      request<{ target: InboxTarget; id: number; title: string }>(
        "/api/inbox/convert",
        jsonBody("POST", { id, target })
      ),
  },
  ai: {
    config: () => request<AIConfigView>("/api/ai/config"),
    saveConfig: (input) =>
      request<AIConfigView>("/api/ai/config", jsonBody("POST", input)),
    breakdown: async (text) => {
      const result = await request<{ tasks: AIBreakdownItem[] }>(
        "/api/ai",
        jsonBody("POST", { action: "breakdown", input: text })
      );
      return result.tasks;
    },
    note: async (action, content, language) => {
      const result = await request<{ text: string }>(
        "/api/ai",
        jsonBody("POST", { action: "note", noteAction: action, content, language })
      );
      return result.text;
    },
    commitMessage: async (projectId) => {
      const result = await request<{ text: string }>(
        "/api/ai",
        jsonBody("POST", { action: "commit", projectId })
      );
      return result.text;
    },
  },
  feeds: {
    get: () => request<FeedSnapshot>("/api/feeds"),
    save: (sources) => request<FeedSnapshot>("/api/feeds", jsonBody("PUT", { sources })),
  },
  automations: {
    list: () => request<Automation[]>("/api/automations"),
    create: (input) => request<Automation>("/api/automations", jsonBody("POST", input)),
    update: (input) => request<Automation>("/api/automations", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/automations?id=${id}`, { method: "DELETE" });
    },
  },
  goals: {
    list: () => request<Goal[]>("/api/goals"),
    create: (input) => request<Goal>("/api/goals", jsonBody("POST", input)),
    update: (input) => request<Goal>("/api/goals", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/goals?id=${id}`, { method: "DELETE" });
    },
  },
  research: {
    list: () => request<ResearchItem[]>("/api/research"),
    create: (input) => request<ResearchItem>("/api/research", jsonBody("POST", input)),
    update: (input) => request<ResearchItem>("/api/research", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/research?id=${id}`, { method: "DELETE" });
    },
  },
  resources: {
    list: () => request<Resource[]>("/api/resources"),
    create: (input) => request<Resource>("/api/resources", jsonBody("POST", input)),
    update: (input) => request<Resource>("/api/resources", jsonBody("PATCH", input)),
    remove: async (id) => {
      await request(`/api/resources?id=${id}`, { method: "DELETE" });
    },
  },
  search: (q, signal) =>
    request<SearchResult>(`/api/search?q=${encodeURIComponent(q)}`, { signal }),
  settings: {
    getAll: () => request<Record<string, string>>("/api/settings"),
    set: async (key, value) => {
      await request("/api/settings", jsonBody("PUT", { key, value }));
    },
  },
  data: {
    exportJson: () => request<ExportPayload>("/api/data/export"),
    exportMarkdown: async () => {
      const res = await fetch("/api/data/export?format=markdown");
      if (!res.ok) throw new DataAdapterError(`导出失败（HTTP ${res.status}）`, res.status);
      return res.text();
    },
    saveExport: async (format) => {
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === "json") {
        const payload = await httpAdapter.data.exportJson();
        downloadBlob(
          new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
          `workbench-${stamp}.json`
        );
      } else {
        const text = await httpAdapter.data.exportMarkdown();
        downloadBlob(new Blob([text], { type: "text/markdown" }), `workbench-${stamp}.md`);
      }
      // 浏览器下载没有“取消”信号，触发即视为已保存
      return true;
    },
    importData: (mode, data) =>
      request<ImportResult>("/api/data/import", jsonBody("POST", { mode, data })),
    syncBackup: (repoPath) =>
      request<BackupSyncResult>("/api/data/sync", jsonBody("POST", { repoPath })),
  },
  bootstrap: async () => {
    const [bookmarks, tasks, notes, projects, prompts, automations, goals, research, resources] =
      await Promise.all([
        request<Bookmark[]>("/api/bookmarks"),
        request<Task[]>("/api/tasks"),
        request<Note[]>("/api/notes"),
        request<Project[]>("/api/projects"),
        request<AIPrompt[]>("/api/prompts"),
        request<Automation[]>("/api/automations"),
        request<Goal[]>("/api/goals"),
        request<ResearchItem[]>("/api/research"),
        request<Resource[]>("/api/resources"),
      ]);
    return { bookmarks, tasks, notes, projects, prompts, automations, goals, research, resources };
  },
};

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: { invoke?: TauriInvoke };
  __TAURI__?: { invoke?: TauriInvoke };
}

function detectTauriInvoke(): TauriInvoke | null {
  if (typeof window === "undefined") return null;
  const win = window as TauriWindow;
  const invoke = win.__TAURI_INTERNALS__?.invoke ?? win.__TAURI__?.invoke;
  return typeof invoke === "function" ? invoke.bind(win.__TAURI_INTERNALS__ ?? win.__TAURI__) : null;
}

let cached: DataAdapter | null = null;

/**
 * 运行时选择适配器：检测到 Tauri 注入的 invoke 就用桌面端命令，
 * 否则退回 HTTP。惰性缓存，避免每次调用都探测。
 */
export function getDataAdapter(): DataAdapter {
  if (cached) return cached;
  const invoke = detectTauriInvoke();
  cached = invoke ? createTauriAdapter(invoke) : httpAdapter;
  return cached;
}

/** 仅用于测试 / 桌面端启动时显式注入 */
export function setDataAdapter(adapter: DataAdapter | null) {
  cached = adapter;
}
