"use client";

import {
  AIPrompt,
  ApiResponse,
  Bookmark,
  ExportPayload,
  ImportPayload,
  ImportResult,
  NewBookmarkInput,
  NewNoteInput,
  NewProjectInput,
  NewPromptInput,
  NewTaskInput,
  Note,
  Project,
  ProjectContextPayload,
  ProjectGitStatus,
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
    /** 记录一次「打开」，用于最近使用排序 */
    touch(id: number): Promise<void>;
    remove(id: number): Promise<void>;
    git(id?: number): Promise<ProjectGitStatus[]>;
    context(id: number): Promise<ProjectContextPayload>;
  };
  prompts: {
    list(): Promise<AIPrompt[]>;
    create(input: NewPromptInput): Promise<AIPrompt>;
    remove(id: number): Promise<void>;
  };
  system: {
    stats(): Promise<SystemStats>;
    open(targetPath: string, app: string): Promise<void>;
  };
  search(q: string, signal?: AbortSignal): Promise<SearchResult>;
  settings: {
    getAll(): Promise<Record<string, string>>;
    set(key: string, value: string): Promise<void>;
  };
  data: {
    exportJson(): Promise<ExportPayload>;
    exportMarkdown(): Promise<string>;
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
    touch: async (id) => {
      await request("/api/projects", jsonBody("PATCH", { id }));
    },
    remove: async (id) => {
      await request(`/api/projects?id=${id}`, { method: "DELETE" });
    },
    git: (id) =>
      request<ProjectGitStatus[]>(id == null ? "/api/projects/git" : `/api/projects/git?id=${id}`),
    context: (id) => request<ProjectContextPayload>(`/api/projects/context?id=${id}`),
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
  },
  bootstrap: async () => {
    const [bookmarks, tasks, notes, projects, prompts] = await Promise.all([
      request<Bookmark[]>("/api/bookmarks"),
      request<Task[]>("/api/tasks"),
      request<Note[]>("/api/notes"),
      request<Project[]>("/api/projects"),
      request<AIPrompt[]>("/api/prompts"),
    ]);
    return { bookmarks, tasks, notes, projects, prompts };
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
