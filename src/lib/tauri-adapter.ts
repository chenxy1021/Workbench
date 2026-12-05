import type { DataAdapter } from "./data-adapter";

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
      touch: async (id) => {
        await cmd("touch_project", { id });
      },
      remove: async (id) => {
        await cmd("delete_project", { id });
      },
      git: (id) => cmd("project_git", { id: id ?? null }),
      context: (id) => cmd("project_context", { id }),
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
    },
    search: (q) => cmd("search", { q }),
    settings: {
      getAll: () => cmd("get_settings"),
      set: async (key, value) => {
        await cmd("set_setting", { key, value });
      },
    },
    data: {
      exportJson: () => cmd("export_data"),
      exportMarkdown: () => cmd("export_markdown"),
      importData: (mode, data) => cmd("import_data", { mode, data }),
    },
  };
}
