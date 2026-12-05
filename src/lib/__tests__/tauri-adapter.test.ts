import { describe, expect, it, vi } from "vitest";
import { createTauriAdapter, type TauriInvoke } from "@/lib/tauri-adapter";

type InvokeMock = ReturnType<typeof vi.fn>;

function adapterWith(invoke: InvokeMock) {
  return createTauriAdapter(invoke as unknown as TauriInvoke);
}

describe("Tauri 适配器", () => {
  it("search 透传 q 并返回结果", async () => {
    const invoke = vi.fn(async () => ({ notes: [{ id: 1 }], bookmarks: [] }));

    const result = await adapterWith(invoke).search("git");

    expect(result).toEqual({ notes: [{ id: 1 }], bookmarks: [] });
    expect(invoke).toHaveBeenCalledWith("search", { q: "git" });
  });

  it("signal 已取消时拒绝 AbortError，丢弃后到的结果", async () => {
    const controller = new AbortController();
    controller.abort();
    const invoke = vi.fn(async () => ({ notes: [], bookmarks: [] }));

    await expect(adapterWith(invoke).search("git", controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("请求返回前取消时，即使 invoke 后来成功也拒绝 AbortError（防竞态覆盖）", async () => {
    let resolveInvoke!: (value: unknown) => void;
    const pending = new Promise((resolve) => {
      resolveInvoke = resolve;
    });
    const invoke = vi.fn(() => pending);
    const controller = new AbortController();

    const result = adapterWith(invoke).search("stale", controller.signal);
    controller.abort();
    resolveInvoke({ notes: [{ id: 99 }], bookmarks: [] });

    await expect(result).rejects.toMatchObject({ name: "AbortError" });
  });

  it("未取消时正常返回", async () => {
    const invoke = vi.fn(async () => ({ notes: [], bookmarks: [{ id: 2 }] }));
    const controller = new AbortController();

    await expect(adapterWith(invoke).search("ok", controller.signal)).resolves.toEqual({
      notes: [],
      bookmarks: [{ id: 2 }],
    });
  });

  it("saveExport 调用 save_export 命令并透传格式", async () => {
    const invoke = vi.fn(async () => true);

    await expect(adapterWith(invoke).data.saveExport("markdown")).resolves.toBe(true);

    expect(invoke).toHaveBeenCalledWith("save_export", { format: "markdown" });
  });

  it("saveExport 返回 false 表示用户在原生保存框中取消", async () => {
    const invoke = vi.fn(async () => false);

    await expect(adapterWith(invoke).data.saveExport("json")).resolves.toBe(false);
  });

  it("正常返回后移除 abort 监听器，不残留", async () => {
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, "removeEventListener");
    const invoke = vi.fn(async () => ({ notes: [], bookmarks: [] }));

    await adapterWith(invoke).search("git", controller.signal);
    // finally 在 settle 之后的微任务里执行，让出一轮事件循环再断言
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(removeListener).toHaveBeenCalledWith("abort", expect.any(Function));
  });

  it("bootstrap 并行拉取九类数据并按领域聚合", async () => {
    const payloads: Record<string, unknown[]> = {
      list_bookmarks: [{ id: 1 }],
      list_tasks: [{ id: 2 }],
      list_notes: [],
      list_projects: [{ id: 3 }],
      list_prompts: [],
      list_automations: [{ id: 4 }],
      list_goals: [],
      list_research: [{ id: 5 }],
      list_resources: [{ id: 6 }],
    };
    const invoke = vi.fn(async (command: string) => payloads[command]);

    const data = await adapterWith(invoke).bootstrap();

    expect(data).toEqual({
      bookmarks: [{ id: 1 }],
      tasks: [{ id: 2 }],
      notes: [],
      projects: [{ id: 3 }],
      prompts: [],
      automations: [{ id: 4 }],
      goals: [],
      research: [{ id: 5 }],
      resources: [{ id: 6 }],
    });
    expect(invoke).toHaveBeenCalledTimes(9);
  });

  it("invoke 失败时归一化为可展示的错误文案", async () => {
    const invoke = vi.fn(async () => {
      throw "数据库被锁定";
    });

    await expect(adapterWith(invoke).bookmarks.list()).rejects.toThrow("数据库被锁定");
  });
});
