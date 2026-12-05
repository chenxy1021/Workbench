import type { DataAdapter } from "./data-adapter";
import type {
  AIBreakdownItem,
  AIConfigView,
  AIPrompt,
  AgentCliStatus,
  Automation,
  BackupSyncResult,
  Bookmark,
  FeedSnapshot,
  FocusDay,
  Goal,
  InboxItem,
  InboxTarget,
  ListeningPort,
  MulticaTasksResult,
  Note,
  Project,
  ProjectProgress,
  ProjectScriptsPayload,
  ResearchItem,
  Resource,
  Task,
  WorkbenchInitialData,
} from "@/types/workbench";

/**
 * Tauri 适配器骨架：与 httpAdapter 一一对应的 Rust Command 约定。
 *
 * 桌面端启动时由 `getDataAdapter()` 自动探测 `window.__TAURI_INTERNALS__.invoke`
 * 并选用本实现；Web 构建不会执行到这里。真正打包前需要按
 * `docs/tauri-integration.md` 在 `src-tauri/` 里实现同名 Command。
 */
export type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

/** 与 fetch 的取消行为对齐：调用方按 name === "AbortError" 忽略即可 */
function abortError(): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException("请求已取消", "AbortError");
  }
  const error = new Error("请求已取消");
  error.name = "AbortError";
  return error;
}

/**
 * Tauri 的 invoke 无法真正中断 IPC，但可以在结果返回时检查 signal：
 * 已取消则 reject 一个 AbortError，避免先发后到的旧结果覆盖最新输入。
 */
function withAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError());

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    // 无论成功、失败还是取消，都在 finally 里摘掉监听器：
    // { once: true } 只在 abort 触发时自动移除，正常返回时仍会残留。
    promise
      .then(
        (value) => {
          if (signal.aborted) reject(abortError());
          else resolve(value);
        },
        (error) => reject(error)
      )
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export function createTauriAdapter(invoke: TauriInvoke): DataAdapter {
  const cmd = <T>(name: string, args?: Record<string, unknown>) =>
    invoke<T>(name, args).catch((error: unknown) => {
      throw new Error(messageOf(error, `桌面端命令 ${name} 执行失败`));
    });

  return {
    bookmarks: {
      list: () => cmd("list_bookmarks"),
      create: (input) => cmd("create_bookmark", { input }),
      click: (id) => cmd("click_bookmark", { id }),
      remove: async (id) => {
        await cmd("delete_bookmark", { id });
      },
    },
    tasks: {
      list: () => cmd("list_tasks"),
      create: (input) => cmd("create_task", { input }),
      update: (input) => cmd("update_task", { input }),
      remove: async (id) => {
        await cmd("delete_task", { id });
      },
    },
    notes: {
      list: () => cmd("list_notes"),
      create: (input) => cmd("create_note", { input }),
      update: (input) => cmd("update_note", { input }),
      remove: async (id) => {
        await cmd("delete_note", { id });
      },
    },
    projects: {
      list: () => cmd("list_projects"),
      create: (input) => cmd("create_project", { input }),
      update: (input) => cmd("update_project", { input }),
      touch: async (id) => {
        await cmd("touch_project", { id });
      },
      progress: (id) => cmd<ProjectProgress[]>("project_progress", { id: id ?? null }),
      remove: async (id) => {
        await cmd("delete_project", { id });
      },
      git: (id) => cmd("project_git", { id: id ?? null }),
      context: (id) => cmd("project_context", { id }),
      scripts: (id) =>
        cmd<ProjectScriptsPayload[]>("project_scripts", { id: id ?? null }),
      runScript: async (id, script) => {
        await cmd("run_project_script", { id, script });
      },
    },
    prompts: {
      list: () => cmd("list_prompts"),
      create: (input) => cmd("create_prompt", { input }),
      remove: async (id) => {
        await cmd("delete_prompt", { id });
      },
    },
    system: {
      stats: () => cmd("system_stats"),
      open: async (targetPath, app) => {
        await cmd("open_path", { targetPath, app });
      },
      ports: () => cmd<ListeningPort[]>("list_ports"),
      killPort: async (pid) => {
        await cmd("kill_port", { pid });
      },
      agents: () => cmd<AgentCliStatus[]>("scan_agents"),
    },
    focus: {
      record: async (taskId, seconds) => {
        await cmd("record_focus", { taskId, seconds });
      },
      stats: (days = 84) => cmd<FocusDay[]>("focus_stats", { days }),
    },
    inbox: {
      list: () => cmd<InboxItem[]>("list_inbox"),
      create: (content) => cmd<InboxItem>("create_inbox", { content }),
      remove: async (id) => {
        await cmd("delete_inbox", { id });
      },
      convert: (id, target) =>
        cmd<{ target: InboxTarget; id: number; title: string }>("convert_inbox", {
          id,
          target,
        }),
    },
    ai: {
      config: () => cmd<AIConfigView>("get_ai_config"),
      saveConfig: (input) => cmd<AIConfigView>("save_ai_config", { input }),
      breakdown: async (text) => {
        const result = await cmd<{ tasks: AIBreakdownItem[] }>("ai_breakdown", { input: text });
        return result.tasks;
      },
      note: async (action, content, language) => {
        const result = await cmd<{ text: string }>("ai_note", {
          noteAction: action,
          content,
          language,
        });
        return result.text;
      },
      commitMessage: async (projectId) => {
        const result = await cmd<{ text: string }>("ai_commit_message", { projectId });
        return result.text;
      },
    },
    feeds: {
      get: () => cmd<FeedSnapshot>("get_feeds"),
      save: (sources) => cmd<FeedSnapshot>("save_feeds", { sources }),
    },
    automations: {
      list: () => cmd<Automation[]>("list_automations"),
      create: (input) => cmd<Automation>("create_automation", { input }),
      update: (input) => cmd<Automation>("update_automation", { input }),
      remove: async (id) => {
        await cmd("delete_automation", { id });
      },
    },
    goals: {
      list: () => cmd<Goal[]>("list_goals"),
      create: (input) => cmd<Goal>("create_goal", { input }),
      update: (input) => cmd<Goal>("update_goal", { input }),
      remove: async (id) => {
        await cmd("delete_goal", { id });
      },
    },
    research: {
      list: () => cmd<ResearchItem[]>("list_research"),
      create: (input) => cmd<ResearchItem>("create_research", { input }),
      update: (input) => cmd<ResearchItem>("update_research", { input }),
      remove: async (id) => {
        await cmd("delete_research", { id });
      },
    },
    resources: {
      list: () => cmd<Resource[]>("list_resources"),
      create: (input) => cmd<Resource>("create_resource", { input }),
      update: (input) => cmd<Resource>("update_resource", { input }),
      remove: async (id) => {
        await cmd("delete_resource", { id });
      },
    },
    multica: {
      // Rust 侧同样只调用固定参数的 `multica issue list --output json`
      tasks: () => cmd<MulticaTasksResult>("list_multica_tasks"),
    },
    search: (q, signal) => withAbort(cmd("search", { q }), signal),
    settings: {
      getAll: () => cmd("get_settings"),
      set: async (key, value) => {
        await cmd("set_setting", { key, value });
      },
    },
    data: {
      exportJson: () => cmd("export_data"),
      exportMarkdown: () => cmd("export_markdown"),
      // 由 Rust 侧弹原生保存框（@tauri-apps/plugin-dialog + plugin-fs）并写入磁盘；
      // 返回 false 表示用户取消保存，视图层据此跳过“已导出”提示
      saveExport: (format) => cmd<boolean>("save_export", { format }),
      importData: (mode, data) => cmd("import_data", { mode, data }),
      syncBackup: (repoPath) => cmd<BackupSyncResult>("sync_backup", { repoPath }),
    },
    bootstrap: async (): Promise<WorkbenchInitialData> => {
      const [bookmarks, tasks, notes, projects, prompts, automations, goals, research, resources] =
        await Promise.all([
          cmd<Bookmark[]>("list_bookmarks"),
          cmd<Task[]>("list_tasks"),
          cmd<Note[]>("list_notes"),
          cmd<Project[]>("list_projects"),
          cmd<AIPrompt[]>("list_prompts"),
          cmd<Automation[]>("list_automations"),
          cmd<Goal[]>("list_goals"),
          cmd<ResearchItem[]>("list_research"),
          cmd<Resource[]>("list_resources"),
        ]);
      return { bookmarks, tasks, notes, projects, prompts, automations, goals, research, resources };
    },
  };
}
